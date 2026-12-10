import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";

type SearchPool = {
  attributes?: {
    name?: string;
    base_token_price_usd?: string | null;
    reserve_in_usd?: string | null;
    volume_usd?: { h24?: string | null };
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
};

type SearchInc = {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
  };
};

export type TokenSearchResult = {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  dexName: string;
};

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const apiKey = process.env.COINGECKO_API_KEY || "";
  const path = `/onchain/search/pools?query=${encodeURIComponent(q)}&network=solana&include=base_token,dex&page=1`;
  const attempts: Array<{ url: string; headers: Record<string, string> }> = [];

  if (apiKey) {
    attempts.push({
      url: `https://pro-api.coingecko.com/api/v3${path}`,
      headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
    });
    attempts.push({
      url: `https://api.coingecko.com/api/v3${path}`,
      headers: { "x-cg-demo-api-key": apiKey, Accept: "application/json" },
    });
  } else {
    attempts.push({
      url: `https://api.coingecko.com/api/v3${path}`,
      headers: { Accept: "application/json" },
    });
  }

  for (const a of attempts) {
    try {
      const res = await fetch(a.url, { headers: a.headers, cache: "no-store" });
      if (!res.ok) continue;
      const body = (await res.json()) as {
        data?: SearchPool[];
        included?: SearchInc[];
      };

      const tokenMap = new Map<string, SearchInc["attributes"]>();
      const dexMap = new Map<string, string>();
      for (const inc of body.included || []) {
        if (inc.type === "token" && inc.attributes) tokenMap.set(inc.id, inc.attributes);
        if (inc.type === "dex" && inc.attributes?.name) dexMap.set(inc.id, inc.attributes.name);
      }

      const byMint = new Map<string, TokenSearchResult>();
      for (const pool of body.data || []) {
        const baseId = pool.relationships?.base_token?.data?.id || "";
        const t = tokenMap.get(baseId);
        const mint =
          t?.address || (baseId.startsWith("solana_") ? baseId.slice(7) : "");
        if (!isValidSolanaAddress(mint)) continue;

        const liq = pool.attributes?.reserve_in_usd
          ? Number(pool.attributes.reserve_in_usd)
          : 0;
        const prev = byMint.get(mint);
        if (prev && (prev.liquidityUsd || 0) >= liq) continue;

        const dexId = pool.relationships?.dex?.data?.id || "";
        byMint.set(mint, {
          mint,
          symbol: t?.symbol || (pool.attributes?.name || "").split("/")[0]?.trim() || mint.slice(0, 4),
          name: t?.name || pool.attributes?.name || mint.slice(0, 8),
          imageUrl: t?.image_url || null,
          priceUsd: pool.attributes?.base_token_price_usd
            ? Number(pool.attributes.base_token_price_usd)
            : null,
          liquidityUsd: Number.isFinite(liq) ? liq : null,
          volume24hUsd: pool.attributes?.volume_usd?.h24
            ? Number(pool.attributes.volume_usd.h24)
            : null,
          dexName: dexMap.get(dexId) || dexId || "Solana DEX",
        });
      }

      const results = Array.from(byMint.values())
        .sort((a, b) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0))
        .slice(0, 6);

      return NextResponse.json({ results });
    } catch {
      continue;
    }
  }

  return NextResponse.json({ results: [] });
}
