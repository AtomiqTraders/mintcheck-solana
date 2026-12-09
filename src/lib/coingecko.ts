import type { TrendingTokenItem } from "./types";

const CG_PRO_BASE = "https://pro-api.coingecko.com/api/v3";

function getApiKey(): string {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    throw new Error("COINGECKO_API_KEY is not configured in environment");
  }
  return key;
}

async function cgFetch<T>(path: string): Promise<{ data: T | null; status: number }> {
  const res = await fetch(`${CG_PRO_BASE}${path}`, {
    headers: {
      "x-cg-pro-api-key": getApiKey(),
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    return { data: null, status: res.status };
  }
  const json = (await res.json()) as T;
  return { data: json, status: res.status };
}

export interface CGTokenBundle {
  tokenData: Record<string, unknown> | null;
  tokenInfo: Record<string, unknown> | null;
  topHolders: Record<string, unknown> | null;
  ohlcv24h: number[];
  fetchedAt: string;
}

export async function fetchCoinGeckoTokenBundle(
  mint: string
): Promise<CGTokenBundle> {
  const addr = encodeURIComponent(mint.trim());
  const fetchedAt = new Date().toISOString();

  const [tokenRes, infoRes, holdersRes] = await Promise.all([
    cgFetch<Record<string, unknown>>(
      `/onchain/networks/solana/tokens/${addr}?include=top_pools`
    ),
    cgFetch<Record<string, unknown>>(
      `/onchain/networks/solana/tokens/${addr}/info`
    ),
    cgFetch<Record<string, unknown>>(
      `/onchain/networks/solana/tokens/${addr}/top_holders?holders=20`
    ),
  ]);

  const inc = (tokenRes.data as { included?: Array<{ type?: string; attributes?: { address?: string } }> } | null)?.included;
  const poolAddr = inc?.find((i) => i.type === "pool")?.attributes?.address;
  let ohlcv24h: number[] = [];
  if (poolAddr) {
    const oRes = await cgFetch<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
      `/onchain/networks/solana/pools/${encodeURIComponent(poolAddr)}/ohlcv/hour?aggregate=1&limit=24`
    );
    const list = oRes.data?.data?.attributes?.ohlcv_list;
    if (Array.isArray(list)) {
      ohlcv24h = [...list].reverse().map((r) => Number(r[4])).filter((n) => Number.isFinite(n));
    }
  }
  return {
    tokenData: tokenRes.data,
    tokenInfo: infoRes.data,
    topHolders: holdersRes.data,
    ohlcv24h,
    fetchedAt,
  };
}

export async function fetchTrendingSolanaTokens(): Promise<{
  items: TrendingTokenItem[];
  fetchedAt: string;
}> {
  const fetchedAt = new Date().toISOString();
  const res = await cgFetch<{
    data?: Array<{
      attributes?: {
        name?: string;
        base_token_price_usd?: string;
        reserve_in_usd?: string;
        price_change_percentage?: { h24?: string };
        volume_usd?: { h24?: string };
      };
      relationships?: {
        base_token?: { data?: { id?: string } };
      };
    }>;
    included?: Array<{
      id?: string;
      type?: string;
      attributes?: {
        address?: string;
        name?: string;
        symbol?: string;
        image_url?: string | null;
      };
    }>;
  }>("/onchain/networks/solana/trending_pools?include=base_token&duration=24h");

  if (!res.data?.data) {
    return { items: [], fetchedAt };
  }

  const tokenMap = new Map<
    string,
    { address: string; name: string; symbol: string; imageUrl: string | null }
  >();
  for (const inc of res.data.included ?? []) {
    if (inc.type === "token" && inc.id && inc.attributes?.address) {
      tokenMap.set(inc.id, {
        address: inc.attributes.address,
        name: inc.attributes.name || "Unknown",
        symbol: inc.attributes.symbol || "???",
        imageUrl: inc.attributes.image_url ?? null,
      });
    }
  }

  const seen = new Set<string>();
  const items: TrendingTokenItem[] = [];

  for (const pool of res.data.data) {
    const baseId = pool.relationships?.base_token?.data?.id;
    if (!baseId) continue;
    const tok = tokenMap.get(baseId);
    if (!tok || seen.has(tok.address)) continue;
    // Skip wrapped SOL and USDC so trending highlights real tokens to check
    if (
      tok.address === "So11111111111111111111111111111111111111112" ||
      tok.address === "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
    ) {
      continue;
    }
    seen.add(tok.address);

    const attrs = pool.attributes;
    items.push({
      mint: tok.address,
      name: tok.name,
      symbol: tok.symbol,
      imageUrl: tok.imageUrl,
      priceUsd: attrs?.base_token_price_usd
        ? Number(attrs.base_token_price_usd)
        : null,
      priceChange24hPct: attrs?.price_change_percentage?.h24
        ? Number(attrs.price_change_percentage.h24)
        : null,
      reserveUsd: attrs?.reserve_in_usd ? Number(attrs.reserve_in_usd) : null,
      volume24hUsd: attrs?.volume_usd?.h24 ? Number(attrs.volume_usd.h24) : null,
      poolName: attrs?.name || `${tok.symbol} Pool`,
    });

    if (items.length >= 8) break;
  }

  return { items, fetchedAt };
}
