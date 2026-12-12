import { NextRequest, NextResponse } from "next/server";

export interface LaunchMarketStat {
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24h: number | null;
  fdv: number | null;
  priceChange24h: number | null;
  pairUrl: string | null;
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("mints") || "").trim();
  const mints = raw
    .split(",")
    .map((m) => m.trim())
    .filter((m) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(m))
    .slice(0, 30);

  if (mints.length === 0) {
    return NextResponse.json({ markets: {} });
  }

  try {
    const res = await fetch(
      `https://api.dexscreener.com/tokens/v1/solana/${mints.join(",")}`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) {
      return NextResponse.json({ markets: {} });
    }
    const pairs = (await res.json()) as Array<{
      baseToken?: { address?: string };
      priceUsd?: string;
      liquidity?: { usd?: number };
      volume?: { h24?: number };
      fdv?: number;
      marketCap?: number;
      priceChange?: { h24?: number };
      url?: string;
    }>;

    const markets: Record<string, LaunchMarketStat> = {};
    if (Array.isArray(pairs)) {
      for (const pair of pairs) {
        const addr = pair.baseToken?.address;
        if (!addr) continue;
        const liq = Number(pair.liquidity?.usd || 0);
        const existing = markets[addr];
        if (!existing || liq > (existing.liquidityUsd || 0)) {
          markets[addr] = {
            priceUsd: pair.priceUsd ? Number(pair.priceUsd) : null,
            liquidityUsd: liq || null,
            volume24h: pair.volume?.h24 ? Number(pair.volume.h24) : null,
            fdv: Number(pair.marketCap || pair.fdv || 0) || null,
            priceChange24h:
              typeof pair.priceChange?.h24 === "number"
                ? pair.priceChange.h24
                : null,
            pairUrl: pair.url || null,
          };
        }
      }
    }

    return NextResponse.json(
      { markets },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch {
    return NextResponse.json({ markets: {} });
  }
}
