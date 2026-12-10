import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const WSOL_MINT = "So11111111111111111111111111111111111111112";

type RouteStep = {
  swapInfo?: { label?: string };
};

type JupQuoteRaw = {
  inAmount?: string;
  outAmount?: string;
  inUsdValue?: number | string;
  outUsdValue?: number | string;
  priceImpact?: number | string;
  priceImpactPct?: number | string;
  router?: string;
  feeBps?: number;
  slippageBps?: number;
  routePlan?: RouteStep[];
  error?: string;
  errorMessage?: string;
};

type QuotePayload = {
  mint: string;
  solAmount: number;
  inUsdValue: number | null;
  outTokens: number;
  outUsdValue: number | null;
  jupExecPriceUsd: number | null;
  cgMarketPriceUsd: number | null;
  solPriceUsd: number | null;
  priceGapPct: number | null;
  priceImpactPct: number | null;
  safeSize1PctUsd: number | null;
  safeSize3PctUsd: number | null;
  router: string;
  routeLabels: string[];
  feeBps: number | null;
  sellable: boolean;
  roundTripLossPct: number | null;
  transferFeePct: number | null;
  status: "CLEAN" | "WATCH" | "VETO";
  headline: string;
};

async function fetchTokenMintMeta(mint: string): Promise<{ decimals: number; transferFeePct: number | null }> {
  if (mint === WSOL_MINT) return { decimals: 9, transferFeePct: null };
  try {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [mint, { encoding: "jsonParsed" }],
      }),
      cache: "no-store",
    });
    if (!res.ok) return { decimals: 6, transferFeePct: null };
    const json = (await res.json()) as {
      result?: {
        value?: {
          data?: {
            parsed?: {
              info?: {
                decimals?: number;
                extensions?: Array<{
                  extension?: string;
                  state?: {
                    newerTransferFee?: { transferFeeBasisPoints?: number };
                    olderTransferFee?: { transferFeeBasisPoints?: number };
                  };
                }>;
              };
            };
          };
        };
      };
    };
    const info = json.result?.value?.data?.parsed?.info;
    const dec = info?.decimals;
    const decimals = typeof dec === "number" && dec >= 0 && dec <= 18 ? dec : 6;
    let transferFeePct: number | null = null;
    const feeExt = (info?.extensions || []).find((e) => e.extension === "transferFeeConfig");
    const bps = feeExt?.state?.newerTransferFee?.transferFeeBasisPoints ?? feeExt?.state?.olderTransferFee?.transferFeeBasisPoints;
    if (typeof bps === "number" && bps > 0) transferFeePct = bps / 100;
    return { decimals, transferFeePct };
  } catch {
    return { decimals: 6, transferFeePct: null };
  }
}

async function fetchCgPrices(mint: string) {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const path = `/onchain/networks/solana/tokens/multi/${encodeURIComponent(
    `${WSOL_MINT},${mint}`
  )}`;
  const targets: { url: string; headers: HeadersInit }[] = apiKey
    ? [
        {
          url: `https://pro-api.coingecko.com/api/v3${path}`,
          headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
        },
        {
          url: `https://api.coingecko.com/api/v3${path}`,
          headers: { "x-cg-demo-api-key": apiKey, Accept: "application/json" },
        },
      ]
    : [
        {
          url: `https://api.coingecko.com/api/v3${path}`,
          headers: { Accept: "application/json" },
        },
      ];

  for (const t of targets) {
    try {
      const res = await fetch(t.url, { headers: t.headers, cache: "no-store" });
      if (!res.ok) continue;
      const body = (await res.json()) as {
        data?: Array<{
          attributes?: { address?: string; price_usd?: string | null };
        }>;
      };
      let solPriceUsd: number | null = null;
      let tokenPriceUsd: number | null = null;
      for (const item of body.data || []) {
        const addr = item.attributes?.address;
        const p = item.attributes?.price_usd
          ? Number(item.attributes.price_usd)
          : null;
        if (p !== null && Number.isFinite(p) && p > 0) {
          if (addr === WSOL_MINT) solPriceUsd = p;
          if (addr === mint) tokenPriceUsd = p;
        }
      }
      return { solPriceUsd, tokenPriceUsd };
    } catch {
      continue;
    }
  }
  return { solPriceUsd: null, tokenPriceUsd: null };
}

async function fetchJupiterOrder(inputMint: string, outputMint: string, amount: string) {
  const jupKey = process.env.JUPITER_API_KEY || "";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (jupKey) headers["x-api-key"] = jupKey;

  const urls = [
    `https://api.jup.ag/swap/v2/order?inputMint=${encodeURIComponent(inputMint)}&outputMint=${encodeURIComponent(outputMint)}&amount=${amount}`,
    `https://api.jup.ag/swap/v1/quote?inputMint=${encodeURIComponent(inputMint)}&outputMint=${encodeURIComponent(outputMint)}&amount=${amount}&slippageBps=100`,
  ];

  let lastErr = "No live Jupiter route available for this token.";
  for (const url of urls) {
    try {
      const res = await fetch(url, { headers, cache: "no-store" });
      const data = (await res.json().catch(() => null)) as JupQuoteRaw | null;
      if (res.ok && data && data.outAmount && Number(data.outAmount) > 0) {
        return { ok: true as const, data };
      }
      if (res.status === 429) {
        lastErr = "Jupiter rate limit hit briefly — tap retry in 2 seconds.";
      } else if (data?.errorMessage || data?.error) {
        lastErr = data.errorMessage || data.error || lastErr;
      }
    } catch {
      continue;
    }
  }
  return { ok: false as const, error: lastErr };
}

export async function GET(req: NextRequest) {
  const mint = (req.nextUrl.searchParams.get("mint") || "").trim();
  const rawSol = Number(req.nextUrl.searchParams.get("sol") || "1");

  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: "Invalid Solana token mint." },
      { status: 400 }
    );
  }
  if (mint === WSOL_MINT) {
    return NextResponse.json(
      { error: "Quote guard compares SOL swaps into another SPL token." },
      { status: 400 }
    );
  }
  if (!Number.isFinite(rawSol) || rawSol <= 0 || rawSol > 500) {
    return NextResponse.json(
      { error: "Enter a SOL amount between 0.01 and 500." },
      { status: 400 }
    );
  }

  const lamports = Math.max(
    1_000_000,
    Math.round(rawSol * 1_000_000_000)
  ).toString();

  const [jupRes, cgPrices, mintMeta] = await Promise.all([
    fetchJupiterOrder(WSOL_MINT, mint, lamports),
    fetchCgPrices(mint),
    fetchTokenMintMeta(mint),
  ]);
  const { decimals, transferFeePct } = mintMeta;

  if (!jupRes.ok) {
    return NextResponse.json({ error: jupRes.error }, { status: 502 });
  }

  const q = jupRes.data;
  const outTokens = Number(q.outAmount) / Math.pow(10, decimals);
  const sellRes = await fetchJupiterOrder(mint, WSOL_MINT, String(q.outAmount));
  const sellable = sellRes.ok;
  let roundTripLossPct: number | null = null;
  if (sellRes.ok && sellRes.data.outAmount) {
    const backSol = Number(sellRes.data.outAmount) / 1_000_000_000;
    if (Number.isFinite(backSol) && backSol >= 0) {
      roundTripLossPct = Math.max(0, ((rawSol - backSol) / rawSol) * 100);
    }
  }
  if (!Number.isFinite(outTokens) || outTokens <= 0) {
    return NextResponse.json(
      { error: "Zero output returned by route." },
      { status: 502 }
    );
  }

  const jupInUsd = q.inUsdValue !== undefined ? Number(q.inUsdValue) : null;
  const jupOutUsd = q.outUsdValue !== undefined ? Number(q.outUsdValue) : null;
  const inUsdValue =
    jupInUsd !== null && Number.isFinite(jupInUsd) && jupInUsd > 0
      ? jupInUsd
      : cgPrices.solPriceUsd !== null
        ? rawSol * cgPrices.solPriceUsd
        : null;

  const jupExecPriceUsd = inUsdValue !== null ? inUsdValue / outTokens : null;
  const cgMarketPriceUsd = cgPrices.tokenPriceUsd;

  let priceGapPct: number | null = null;
  if (
    jupExecPriceUsd !== null &&
    cgMarketPriceUsd !== null &&
    cgMarketPriceUsd > 0
  ) {
    priceGapPct =
      ((jupExecPriceUsd - cgMarketPriceUsd) / cgMarketPriceUsd) * 100;
  }

  let priceImpactPct: number | null = null;
  const rawImpact = q.priceImpact ?? q.priceImpactPct;
  if (rawImpact !== undefined && rawImpact !== "") {
    const n = Number(rawImpact);
    if (Number.isFinite(n)) {
      priceImpactPct = Math.abs(n);
    }
  }

  // Approximate safe entry USD before 1% or 3% impact/gap based on sampled quote
  const effectivePenalty = Math.max(
    priceGapPct !== null && priceGapPct > 0 ? priceGapPct : 0,
    priceImpactPct ?? 0
  );
  let safeSize1PctUsd: number | null = null;
  let safeSize3PctUsd: number | null = null;
  if (inUsdValue !== null && inUsdValue > 0 && effectivePenalty > 0.05) {
    safeSize1PctUsd = Math.max(25, (inUsdValue * 1.0) / effectivePenalty);
    safeSize3PctUsd = Math.max(50, (inUsdValue * 3.0) / effectivePenalty);
  } else if (inUsdValue !== null && inUsdValue > 0) {
    safeSize1PctUsd = inUsdValue;
    safeSize3PctUsd = inUsdValue * 3;
  }

  const routeLabels = Array.from(
    new Set(
      (q.routePlan || [])
        .map((step) => step.swapInfo?.label || "")
        .filter(Boolean)
    )
  ).slice(0, 4);

  const worstPenalty = effectivePenalty;
  let status: QuotePayload["status"] = "CLEAN";
  let headline = "Live Jupiter route tracks CoinGecko market price closely.";
  if (!sellable) {
    status = "VETO";
    headline = "Reverse sell route failed — possible honeypot or frozen pool.";
  } else if (transferFeePct !== null && transferFeePct >= 5) {
    status = "VETO";
    headline = `High Token-2022 transfer tax (${transferFeePct.toFixed(1)}%) detected on-chain.`;
  } else if (roundTripLossPct !== null && roundTripLossPct >= 12) {
    status = "VETO";
    headline = `Severe round-trip loss (${roundTripLossPct.toFixed(1)}%) — high tax or thin exit.`;
  } else if (worstPenalty >= 5) {
    status = "VETO";
    headline = `Wide swap penalty (${worstPenalty.toFixed(1)}%) — reduce size or skip this pool.`;
  } else if (
    worstPenalty >= 1.5 ||
    (roundTripLossPct !== null && roundTripLossPct >= 4) ||
    (transferFeePct !== null && transferFeePct >= 1)
  ) {
    status = "WATCH";
    headline =
      roundTripLossPct !== null && roundTripLossPct >= 4
        ? `Noticeable round-trip cost (${roundTripLossPct.toFixed(1)}%) at ${rawSol} SOL.`
        : `Noticeable spread/impact (${worstPenalty.toFixed(1)}%) at ${rawSol} SOL.`;
  }

  const payload: QuotePayload = {
    mint,
    solAmount: rawSol,
    inUsdValue,
    outTokens,
    outUsdValue:
      jupOutUsd !== null && Number.isFinite(jupOutUsd) ? jupOutUsd : null,
    jupExecPriceUsd,
    cgMarketPriceUsd,
    solPriceUsd: cgPrices.solPriceUsd,
    priceGapPct,
    priceImpactPct,
    safeSize1PctUsd,
    safeSize3PctUsd,
    router: q.router || "Metis",
    routeLabels,
    feeBps: typeof q.feeBps === "number" ? q.feeBps : null,
    sellable,
    roundTripLossPct,
    transferFeePct,
    status,
    headline,
  };

  return NextResponse.json(payload);
}
