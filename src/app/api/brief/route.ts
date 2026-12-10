import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

type CgPoolAttr = {
  reserve_in_usd?: string | null;
  fdv_usd?: string | null;
  pool_created_at?: string | null;
  volume_usd?: { h1?: string | null; h24?: string | null };
  price_change_percentage?: {
    m5?: string | null;
    h1?: string | null;
    h6?: string | null;
    h24?: string | null;
  };
  transactions?: {
    h1?: { buys?: number; sells?: number };
    h24?: { buys?: number; sells?: number };
  };
};

type CgTokenPayload = {
  data?: {
    attributes?: {
      symbol?: string;
      name?: string;
      price_usd?: string | null;
      fdv_usd?: string | null;
      total_reserve_in_usd?: string | null;
    };
  };
  included?: Array<{ type?: string; attributes?: CgPoolAttr }>;
};

type CgHolderItem = {
  attributes?: {
    percentage?: string | number | null;
    label?: string | null;
  };
};

export type BriefBullet = {
  label: string;
  text: string;
  tone: "positive" | "caution" | "risk";
  source: "CoinGecko Pools" | "CoinGecko Holders" | "Solana RPC";
};

export type SwapBriefPayload = {
  mint: string;
  symbol: string;
  generatedAt: string;
  stance: "CLEAR" | "SIZE_SMALL" | "HOLD_OFF";
  stanceLabel: string;
  moveHeadline: string;
  moveDirection: "up" | "down" | "flat";
  priceChange1h: number | null;
  priceChange24h: number | null;
  volToLiqRatio: number | null;
  bullets: BriefBullet[];
  shareText: string;
};

function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

async function fetchCgJson(path: string) {
  const apiKey = process.env.COINGECKO_API_KEY || "";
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
      if (res.ok) return await res.json();
    } catch {
      continue;
    }
  }
  return null;
}

async function fetchRpcMintInfo(mint: string) {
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
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: {
        value?: {
          data?: {
            parsed?: {
              info?: {
                mintAuthority?: string | null;
                freezeAuthority?: string | null;
                extensions?: Array<{ extension?: string }>;
              };
            };
          };
        };
      };
    };
    return json.result?.value?.data?.parsed?.info ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const mint = (req.nextUrl.searchParams.get("mint") || "").trim();
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: "Invalid Solana mint." }, { status: 400 });
  }

  const [tokenRaw, holdersRaw, rpcInfo] = await Promise.all([
    fetchCgJson(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}?include=top_pools`
    ),
    fetchCgJson(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/top_holders?holders=15`
    ),
    fetchRpcMintInfo(mint),
  ]);

  const tokenData = tokenRaw as CgTokenPayload | null;
  if (!tokenData?.data?.attributes) {
    return NextResponse.json(
      { error: "Could not build live brief for this token." },
      { status: 502 }
    );
  }

  const attr = tokenData.data.attributes;
  const symbol = attr.symbol || mint.slice(0, 4);
  const topPool = (tokenData.included || []).find((i) => i.type === "pool")?.attributes;

  const chg1h = toNum(topPool?.price_change_percentage?.h1);
  const chg24h = toNum(topPool?.price_change_percentage?.h24);
  const vol1h = toNum(topPool?.volume_usd?.h1);
  const vol24h = toNum(topPool?.volume_usd?.h24);
  const liqUsd =
    toNum(attr.total_reserve_in_usd) ?? toNum(topPool?.reserve_in_usd);
  const buys1h = topPool?.transactions?.h1?.buys ?? 0;
  const sells1h = topPool?.transactions?.h1?.sells ?? 0;
  const buys24h = topPool?.transactions?.h24?.buys ?? 0;
  const sells24h = topPool?.transactions?.h24?.sells ?? 0;

  const volToLiqRatio =
    vol24h !== null && liqUsd !== null && liqUsd > 0 ? vol24h / liqUsd : null;

  // Find largest non-LP holder %
  const holderList = ((holdersRaw as { data?: CgHolderItem[] } | null)?.data || []);
  let topNonLpPct: number | null = null;
  for (const h of holderList) {
    const lbl = (h.attributes?.label || "").toLowerCase();
    if (
      lbl.includes("pool") ||
      lbl.includes("raydium") ||
      lbl.includes("orca") ||
      lbl.includes("meteora") ||
      lbl.includes("pump") ||
      lbl.includes("vault") ||
      lbl.includes("burn")
    ) {
      continue;
    }
    const pct = toNum(h.attributes?.percentage);
    if (pct !== null) {
      topNonLpPct = pct;
      break;
    }
  }

  const mintAuthActive = Boolean(rpcInfo?.mintAuthority);
  const freezeAuthActive = Boolean(rpcInfo?.freezeAuthority);
  const extNames = (rpcInfo?.extensions || [])
    .map((e) => e.extension || "")
    .filter(Boolean);
  const hasPermDelegate = extNames.includes("permanentDelegate");

  // 1. Build "Why Did It Move?" Headline
  const primaryMove = chg24h ?? chg1h ?? 0;
  const moveDirection: SwapBriefPayload["moveDirection"] =
    primaryMove >= 2 ? "up" : primaryMove <= -2 ? "down" : "flat";

  const totalTx1h = buys1h + sells1h;
  const buyPct1h = totalTx1h > 0 ? Math.round((buys1h / totalTx1h) * 100) : null;
  const totalTx24h = buys24h + sells24h;
  const buyPct24h =
    totalTx24h > 0 ? Math.round((buys24h / totalTx24h) * 100) : null;

  let moveHeadline = `$${symbol} is trading flat with balanced DEX flow.`;
  if (chg24h !== null && Math.abs(chg24h) >= 10) {
    const dirWord = chg24h > 0 ? "surged" : "dropped";
    const flowNote =
      buyPct24h !== null
        ? `on ${buyPct24h}% buy-side flow (${buys24h.toLocaleString()}B / ${sells24h.toLocaleString()}S)`
        : "across active Solana pools";
    moveHeadline = `$${symbol} ${dirWord} ${chg24h > 0 ? "+" : ""}${chg24h.toFixed(1)}% in 24h ${flowNote} with ${fmtUsd(vol24h)} volume.`;
  } else if (chg1h !== null && Math.abs(chg1h) >= 3) {
    const dirWord = chg1h > 0 ? "jumped" : "slipped";
    moveHeadline = `$${symbol} ${dirWord} ${chg1h > 0 ? "+" : ""}${chg1h.toFixed(1)}% over the last hour (${buys1h} buys vs ${sells1h} sells, ${fmtUsd(vol1h)} 1h vol).`;
  } else if (vol24h !== null && vol24h > 0) {
    moveHeadline = `$${symbol} moved ${primaryMove >= 0 ? "+" : ""}${primaryMove.toFixed(1)}% over 24h on ${fmtUsd(vol24h)} DEX volume (${buyPct24h ?? 50}% buys).`;
  }

  // 2. Build 3 Grounded Source-Cited Bullets
  const bullets: BriefBullet[] = [];

  // Bullet A: Liquidity & Activity (CoinGecko Pools)
  if (liqUsd === null || liqUsd < 10_000) {
    bullets.push({
      label: "Thin Depth",
      text: `Only ${fmtUsd(liqUsd)} in pool reserves—orders above $250 face steep slippage.`,
      tone: "risk",
      source: "CoinGecko Pools",
    });
  } else if (volToLiqRatio !== null && volToLiqRatio >= 3) {
    bullets.push({
      label: "High Turnover",
      text: `${fmtUsd(vol24h)} 24h volume on ${fmtUsd(liqUsd)} liquidity (${volToLiqRatio.toFixed(1)}x turnover)—expect fast candles${buyPct1h !== null ? ` (${buyPct1h}% 1h buys)` : ""}.`,
      tone: "caution",
      source: "CoinGecko Pools",
    });
  } else {
    bullets.push({
      label: "Pool Depth",
      text: `${fmtUsd(liqUsd)} in DEX liquidity backing ${fmtUsd(vol24h)} in 24h volume${buyPct24h !== null ? ` (${buyPct24h}% buys)` : ""}.`,
      tone: liqUsd >= 100_000 ? "positive" : "caution",
      source: "CoinGecko Pools",
    });
  }

  // Bullet B: Whale Concentration (CoinGecko Holders)
  if (topNonLpPct !== null) {
    if (topNonLpPct >= 15) {
      bullets.push({
        label: "Whale Risk",
        text: `Largest non-LP wallet holds ${topNonLpPct.toFixed(1)}% of supply—a single exit can crush the pool.`,
        tone: "risk",
        source: "CoinGecko Holders",
      });
    } else if (topNonLpPct >= 6) {
      bullets.push({
        label: "Top Holder",
        text: `Top non-LP wallet holds ${topNonLpPct.toFixed(1)}% of supply—worth watching before sizing up.`,
        tone: "caution",
        source: "CoinGecko Holders",
      });
    } else {
      bullets.push({
        label: "Distributed",
        text: `Largest non-LP holder controls just ${topNonLpPct.toFixed(1)}% of supply—low single-wallet dump risk.`,
        tone: "positive",
        source: "CoinGecko Holders",
      });
    }
  }

  // Bullet C: Contract Authorities (Solana RPC)
  if (mintAuthActive || freezeAuthActive || hasPermDelegate) {
    const activeFlags = [
      mintAuthActive ? "Mint Authority" : "",
      freezeAuthActive ? "Freeze Authority" : "",
      hasPermDelegate ? "Permanent Delegate" : "",
    ].filter(Boolean);
    bullets.push({
      label: "Live Keys",
      text: `${activeFlags.join(" & ")} still active on-chain—supply or holder balances remain controllable.`,
      tone: "risk",
      source: "Solana RPC",
    });
  } else {
    bullets.push({
      label: "Keys Revoked",
      text: "Mint & freeze authorities are revoked on Solana mainnet with no permanent delegate extension.",
      tone: "positive",
      source: "Solana RPC",
    });
  }

  // 3. Overall Stance
  const riskCount = bullets.filter((b) => b.tone === "risk").length;
  const cautionCount = bullets.filter((b) => b.tone === "caution").length;

  let stance: SwapBriefPayload["stance"] = "CLEAR";
  let stanceLabel = "Clear to Quote";
  if (riskCount > 0) {
    stance = "HOLD_OFF";
    stanceLabel = "Veto / Hold Off";
  } else if (cautionCount > 0) {
    stance = "SIZE_SMALL";
    stanceLabel = "Size Small";
  }

  const shareText = [
    `Veto Brief · $${symbol} (${stanceLabel})`,
    moveHeadline,
    ...bullets.map((b) => `- ${b.label}: ${b.text} [${b.source}]`),
    `https://mintcheck-solana.vercel.app/check/${mint}`,
  ].join("\n");

  const payload: SwapBriefPayload = {
    mint,
    symbol,
    generatedAt: new Date().toISOString(),
    stance,
    stanceLabel,
    moveHeadline,
    moveDirection,
    priceChange1h: chg1h,
    priceChange24h: chg24h,
    volToLiqRatio,
    bullets,
    shareText,
  };

  return NextResponse.json(payload);
}
