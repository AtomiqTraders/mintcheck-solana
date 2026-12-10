import { NextRequest, NextResponse } from "next/server";
import { fetchCoinGeckoTokenBundle } from "@/lib/coingecko";
import { buildMintCheckReport } from "@/lib/scorer";
import { inspectSolanaMint, isValidSolanaAddress } from "@/lib/solana";

type CgTokenAttr = {
  address?: string;
  image_url?: string | null;
  price_usd?: string | null;
  fdv_usd?: string | null;
};

type CgPoolAttr = {
  reserve_in_usd?: string | null;
  price_change_percentage?: { h24?: string | null };
  transactions?: { h24?: { buys?: number; sells?: number } };
};

type CgMultiResponse = {
  data?: Array<{
    attributes?: CgTokenAttr;
    relationships?: {
      top_pools?: { data?: Array<{ id?: string }> };
    };
  }>;
  included?: Array<{
    id?: string;
    type?: string;
    attributes?: CgPoolAttr;
  }>;
};

type ExtraMarketMeta = {
  imageUrl: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  priceChange24h: number | null;
  buys24h: number;
  sells24h: number;
};

async function fetchMultiMarketMeta(mints: string[]) {
  const result = new Map<string, ExtraMarketMeta>();
  const path = `/onchain/networks/solana/tokens/multi/${encodeURIComponent(mints.join(","))}?include=top_pools`;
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
      if (!res.ok) continue;
      const body = (await res.json()) as CgMultiResponse;

      const poolMap = new Map<string, CgPoolAttr>();
      for (const inc of body.included || []) {
        if (inc.type === "pool" && inc.id && inc.attributes) {
          poolMap.set(inc.id, inc.attributes);
        }
      }

      for (const item of body.data || []) {
        const attr = item.attributes;
        if (!attr?.address) continue;
        const topPoolId = item.relationships?.top_pools?.data?.[0]?.id || "";
        const pool = topPoolId ? poolMap.get(topPoolId) : undefined;
        const priceNum = attr.price_usd ? Number(attr.price_usd) : null;
        const fdvNum = attr.fdv_usd ? Number(attr.fdv_usd) : null;
        const chgNum = pool?.price_change_percentage?.h24
          ? Number(pool.price_change_percentage.h24)
          : null;

        result.set(attr.address, {
          imageUrl: attr.image_url || null,
          priceUsd: priceNum !== null && Number.isFinite(priceNum) ? priceNum : null,
          fdvUsd: fdvNum !== null && Number.isFinite(fdvNum) ? fdvNum : null,
          priceChange24h: chgNum !== null && Number.isFinite(chgNum) ? chgNum : null,
          buys24h: pool?.transactions?.h24?.buys ?? 0,
          sells24h: pool?.transactions?.h24?.sells ?? 0,
        });
      }
      break;
    } catch {
      continue;
    }
  }
  return result;
}

export type CompareSide = {
  mint: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  verdict: "SAFE" | "CAUTION" | "HIGH_RISK";
  score: number;
  summary: string;
  priceUsd: number | null;
  priceChange24h: number | null;
  fdvUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  topWhalePct: number | null;
  mintAuthActive: boolean;
  freezeAuthActive: boolean;
  authoritiesClean: boolean;
  buys24h: number;
  sells24h: number;
  buyPressurePct: number | null;
  slippage1kPct: number | null;
};

export type ComparePayload = {
  comparedAt: string;
  a: CompareSide;
  b: CompareSide;
  winner: "a" | "b" | "tie";
  winnerReason: string;
};

async function buildSide(mint: string, meta?: ExtraMarketMeta): Promise<CompareSide> {
  const [cg, sol] = await Promise.all([
    fetchCoinGeckoTokenBundle(mint),
    inspectSolanaMint(mint),
  ]);
  const r = buildMintCheckReport(mint, cg, sol);
  const liq = r.token.totalReserveUsd;
  const slippage1kPct =
    liq !== null && liq > 0 ? (1000 / (liq / 2 + 1000)) * 100 : null;

  const buys24h = meta?.buys24h ?? 0;
  const sells24h = meta?.sells24h ?? 0;
  const totalTx = buys24h + sells24h;
  const buyPressurePct =
    totalTx > 0 ? Math.round((buys24h / totalTx) * 100) : null;

  const mintAuthActive = Boolean(r.solana.mintAuthority);
  const freezeAuthActive = Boolean(r.solana.freezeAuthority);

  return {
    mint,
    name: r.token.name,
    symbol: r.token.symbol,
    imageUrl: meta?.imageUrl || null,
    verdict: r.verdict,
    score: r.score,
    summary: r.summary,
    priceUsd: meta?.priceUsd ?? null,
    priceChange24h: meta?.priceChange24h ?? null,
    fdvUsd: meta?.fdvUsd ?? null,
    liquidityUsd: liq,
    volume24hUsd: r.token.volume24hUsd,
    topWhalePct: r.holders.topHolderNonLpPct,
    mintAuthActive,
    freezeAuthActive,
    authoritiesClean: !mintAuthActive && !freezeAuthActive,
    buys24h,
    sells24h,
    buyPressurePct,
    slippage1kPct,
  };
}

export async function GET(req: NextRequest) {
  const aMint = (req.nextUrl.searchParams.get("a") || "").trim();
  const bMint = (req.nextUrl.searchParams.get("b") || "").trim();

  if (!isValidSolanaAddress(aMint) || !isValidSolanaAddress(bMint)) {
    return NextResponse.json(
      { error: "Select two valid Solana tokens to compare." },
      { status: 400 }
    );
  }
  if (aMint === bMint) {
    return NextResponse.json(
      { error: "Pick two different Solana tokens for a head-to-head comparison." },
      { status: 400 }
    );
  }

  try {
    const metaMap = await fetchMultiMarketMeta([aMint, bMint]);
    const [a, b] = await Promise.all([
      buildSide(aMint, metaMap.get(aMint)),
      buildSide(bMint, metaMap.get(bMint)),
    ]);

    let winner: "a" | "b" | "tie" = "tie";
    let winnerReason = "Both tokens have matching safety scores and similar liquidity profiles.";

    if (a.score !== b.score) {
      winner = a.score > b.score ? "a" : "b";
      const w = winner === "a" ? a : b;
      const l = winner === "a" ? b : a;
      const reasons: string[] = [];
      reasons.push(`higher Veto score (${w.score} vs ${l.score})`);
      if ((w.liquidityUsd || 0) > (l.liquidityUsd || 0) * 1.2) {
        reasons.push("deeper DEX liquidity");
      }
      if (w.authoritiesClean && !l.authoritiesClean) {
        reasons.push("revoked mint & freeze keys");
      }
      if (
        w.topWhalePct !== null &&
        l.topWhalePct !== null &&
        w.topWhalePct + 2 < l.topWhalePct
      ) {
        reasons.push("lower non-LP whale concentration");
      }
      winnerReason = `$${w.symbol} leads on pre-swap safety with ${reasons.slice(0, 2).join(" and ")}.`;
    } else if ((a.liquidityUsd || 0) !== (b.liquidityUsd || 0)) {
      winner = (a.liquidityUsd || 0) > (b.liquidityUsd || 0) ? "a" : "b";
      const w = winner === "a" ? a : b;
      winnerReason = `Tied on Veto score (${a.score}/100), with $${w.symbol} edging ahead on deeper DEX liquidity and lower swap impact.`;
    }

    const payload: ComparePayload = {
      comparedAt: new Date().toISOString(),
      a,
      b,
      winner,
      winnerReason,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not compare tokens.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
