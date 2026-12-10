import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

type CgPoolItem = {
  id: string;
  attributes?: {
    address?: string;
    name?: string;
    pool_created_at?: string | null;
    base_token_price_usd?: string | null;
    fdv_usd?: string | null;
    reserve_in_usd?: string | null;
    volume_usd?: { h1?: string | null; h24?: string | null };
    price_change_percentage?: { h1?: string | null; h24?: string | null };
    transactions?: {
      h1?: { buys?: number; sells?: number };
      h24?: { buys?: number; sells?: number };
    };
    community_sus_report?: number | null;
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
};

type CgIncludedItem = {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
  };
};

type ParsedMintAccount = {
  data?: {
    parsed?: {
      info?: {
        mintAuthority?: string | null;
        freezeAuthority?: string | null;
        extensions?: Array<{ extension?: string }>;
      };
    };
  };
} | null;

export type RadarLaunch = {
  poolAddress: string;
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  dexName: string;
  createdAt: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume1hUsd: number | null;
  volume24hUsd: number | null;
  fdvUsd: number | null;
  priceChange1h: number | null;
  buys1h: number;
  sells1h: number;
  mintAuthActive: boolean;
  freezeAuthActive: boolean;
  hasPermDelegate: boolean;
  rpcChecked: boolean;
  score: number;
  verdict: "CLEAN" | "WATCH" | "RUG_RISK";
  flags: string[];
};

async function fetchCgPools(mode: "new" | "gems") {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const attempts: { url: string; headers: HeadersInit; sourceLabel: string }[] = [];

  if (mode === "gems") {
    const megaPath =
      "/onchain/pools/megafilter?networks=solana&checks=good_gt_score,has_social&reserve_in_usd_min=25000&h24_volume_usd_min=25000&sort=h6_trending&include=base_token,dex&page=1";
    const fallbackPath =
      "/onchain/networks/solana/trending_pools?include=base_token,dex&page=1";

    if (apiKey) {
      attempts.push({
        url: `https://pro-api.coingecko.com/api/v3${megaPath}`,
        headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
        sourceLabel: "CoinGecko Megafilter (GT 75+ · Socials · $25K+ Liq)",
      });
      attempts.push({
        url: `https://pro-api.coingecko.com/api/v3${fallbackPath}`,
        headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
        sourceLabel: "CoinGecko Trending Solana Pools",
      });
    }
    attempts.push({
      url: `https://api.coingecko.com/api/v3${fallbackPath}`,
      headers: apiKey
        ? { "x-cg-demo-api-key": apiKey, Accept: "application/json" }
        : { Accept: "application/json" },
      sourceLabel: "CoinGecko Trending Solana Pools",
    });
  } else {
    const newPath =
      "/onchain/networks/solana/new_pools?include=base_token,dex&include_gt_community_data=true&page=1";
    if (apiKey) {
      attempts.push({
        url: `https://pro-api.coingecko.com/api/v3${newPath}`,
        headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
        sourceLabel: "CoinGecko Live New Solana Pools",
      });
      attempts.push({
        url: `https://api.coingecko.com/api/v3${newPath}`,
        headers: { "x-cg-demo-api-key": apiKey, Accept: "application/json" },
        sourceLabel: "CoinGecko Live New Solana Pools",
      });
    } else {
      attempts.push({
        url: `https://api.coingecko.com/api/v3${newPath}`,
        headers: { Accept: "application/json" },
        sourceLabel: "CoinGecko Live New Solana Pools",
      });
    }
  }

  for (const a of attempts) {
    try {
      const res = await fetch(a.url, { headers: a.headers, cache: "no-store" });
      if (!res.ok) continue;
      const body = (await res.json()) as {
        data?: CgPoolItem[];
        included?: CgIncludedItem[];
      };
      if (body.data && body.data.length > 0) {
        return { ...body, sourceLabel: a.sourceLabel };
      }
    } catch {
      continue;
    }
  }
  throw new Error("Could not fetch Solana pools from CoinGecko.");
}

async function fetchMintAccounts(mints: string[]) {
  if (mints.length === 0) return { checked: false, accounts: [] as ParsedMintAccount[] };
  try {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getMultipleAccounts",
        params: [mints, { encoding: "jsonParsed" }],
      }),
      cache: "no-store",
    });
    if (!res.ok) return { checked: false, accounts: [] as ParsedMintAccount[] };
    const json = (await res.json()) as { result?: { value?: ParsedMintAccount[] } };
    return { checked: true, accounts: json.result?.value || [] };
  } catch {
    return { checked: false, accounts: [] as ParsedMintAccount[] };
  }
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("mode") === "gems" ? "gems" : "new";

  try {
    const payload = await fetchCgPools(mode);
    const tokenMap = new Map<string, CgIncludedItem["attributes"]>();
    const dexMap = new Map<string, string>();

    for (const inc of payload.included || []) {
      if (inc.type === "token" && inc.attributes) {
        tokenMap.set(inc.id, inc.attributes);
      } else if (inc.type === "dex" && inc.attributes?.name) {
        dexMap.set(inc.id, inc.attributes.name);
      }
    }

    const candidates: Array<{
      pool: CgPoolItem;
      mint: string;
      tokenAttr: CgIncludedItem["attributes"];
      dexName: string;
    }> = [];
    const seenMints = new Set<string>();

    for (const pool of payload.data || []) {
      const baseId = pool.relationships?.base_token?.data?.id || "";
      const tokenAttr = tokenMap.get(baseId);
      const mint =
        tokenAttr?.address ||
        (baseId.startsWith("solana_") ? baseId.slice(7) : "");
      if (!isValidSolanaAddress(mint) || seenMints.has(mint)) continue;
      seenMints.add(mint);

      const dexId = pool.relationships?.dex?.data?.id || "";
      const dexName = dexMap.get(dexId) || dexId || "Solana DEX";
      candidates.push({ pool, mint, tokenAttr, dexName });
    }

    const mints = candidates.map((c) => c.mint);
    const rpcRes = await fetchMintAccounts(mints);

    const launches: RadarLaunch[] = candidates.map((c, idx) => {
      const attr = c.pool.attributes || {};
      const mintInfo = rpcRes.accounts[idx]?.data?.parsed?.info;

      const mintAuthActive = Boolean(mintInfo?.mintAuthority);
      const freezeAuthActive = Boolean(mintInfo?.freezeAuthority);
      const extensions = (mintInfo?.extensions || [])
        .map((e) => e.extension || "")
        .filter(Boolean);
      const hasPermDelegate = extensions.includes("permanentDelegate");
      const hasTransferFee = extensions.includes("transferFeeConfig");

      const liquidityUsd = attr.reserve_in_usd ? Number(attr.reserve_in_usd) : null;
      const volume1hUsd = attr.volume_usd?.h1 ? Number(attr.volume_usd.h1) : null;
      const volume24hUsd = attr.volume_usd?.h24 ? Number(attr.volume_usd.h24) : null;
      const fdvUsd = attr.fdv_usd ? Number(attr.fdv_usd) : null;
      const priceUsd = attr.base_token_price_usd
        ? Number(attr.base_token_price_usd)
        : null;
      const priceChange1h = attr.price_change_percentage?.h1
        ? Number(attr.price_change_percentage.h1)
        : null;
      const buys1h = attr.transactions?.h1?.buys ?? 0;
      const sells1h = attr.transactions?.h1?.sells ?? 0;
      const susReports = attr.community_sus_report ?? 0;

      let score = 100;
      const flags: string[] = [];

      if (mintAuthActive) {
        score -= 40;
        flags.push("Mint authority live");
      }
      if (freezeAuthActive) {
        score -= 40;
        flags.push("Freeze authority live");
      }
      if (hasPermDelegate) {
        score -= 45;
        flags.push("Token-2022 permanent delegate");
      }
      if (hasTransferFee) {
        score -= 15;
        flags.push("Transfer fee tax");
      }
      if (liquidityUsd === null || liquidityUsd < 5_000) {
        score -= 30;
        flags.push("Thin liquidity (<$5K)");
      } else if (liquidityUsd < 25_000) {
        score -= 15;
        flags.push("Early liquidity (<$25K)");
      }
      if (buys1h >= 12 && sells1h === 0) {
        score -= 35;
        flags.push("0 sells in 1h (honeypot risk)");
      }
      if (susReports > 0) {
        score -= 25;
        flags.push(`${susReports} community warning${susReports > 1 ? "s" : ""}`);
      }

      score = Math.max(0, Math.min(100, score));
      const verdict: RadarLaunch["verdict"] =
        score >= 80 ? "CLEAN" : score >= 50 ? "WATCH" : "RUG_RISK";

      const fallbackSymbol = (attr.name || "").split("/")[0]?.trim() || c.mint.slice(0, 4);

      return {
        poolAddress: attr.address || "",
        mint: c.mint,
        symbol: c.tokenAttr?.symbol || fallbackSymbol,
        name: c.tokenAttr?.name || attr.name || fallbackSymbol,
        imageUrl: c.tokenAttr?.image_url || null,
        dexName: c.dexName,
        createdAt: attr.pool_created_at || null,
        priceUsd: priceUsd !== null && Number.isFinite(priceUsd) ? priceUsd : null,
        liquidityUsd:
          liquidityUsd !== null && Number.isFinite(liquidityUsd) ? liquidityUsd : null,
        volume1hUsd:
          volume1hUsd !== null && Number.isFinite(volume1hUsd) ? volume1hUsd : null,
        volume24hUsd:
          volume24hUsd !== null && Number.isFinite(volume24hUsd) ? volume24hUsd : null,
        fdvUsd: fdvUsd !== null && Number.isFinite(fdvUsd) ? fdvUsd : null,
        priceChange1h:
          priceChange1h !== null && Number.isFinite(priceChange1h)
            ? priceChange1h
            : null,
        buys1h,
        sells1h,
        mintAuthActive,
        freezeAuthActive,
        hasPermDelegate,
        rpcChecked: rpcRes.checked,
        score,
        verdict,
        flags,
      };
    });

    // For Safe Gems, sort highest safety score first, then liquidity
    if (mode === "gems") {
      launches.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.liquidityUsd || 0) - (a.liquidityUsd || 0);
      });
    }

    const summary = {
      total: launches.length,
      clean: launches.filter((l) => l.verdict === "CLEAN").length,
      watch: launches.filter((l) => l.verdict === "WATCH").length,
      rugRisk: launches.filter((l) => l.verdict === "RUG_RISK").length,
    };

    return NextResponse.json({
      mode,
      sourceLabel: payload.sourceLabel,
      updatedAt: new Date().toISOString(),
      rpcChecked: rpcRes.checked,
      summary,
      launches,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Radar feed unavailable.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
