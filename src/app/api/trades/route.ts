import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";

type RawTradeAttr = {
  tx_hash?: string;
  tx_from_address?: string;
  block_timestamp?: string;
  kind?: string;
  volume_in_usd?: string;
  price_from_in_usd?: string;
  price_to_in_usd?: string;
  is_anomalous?: boolean;
};

type RawTradeItem = {
  id?: string;
  attributes?: RawTradeAttr;
};

export type LiveTrade = {
  id: string;
  txHash: string;
  trader: string;
  timestamp: string;
  kind: "buy" | "sell";
  volumeUsd: number;
  isWhale: boolean;
  isAnomalous: boolean;
};

type FetchTarget = {
  url: string;
  headers: Record<string, string>;
};

function buildTargets(path: string): FetchTarget[] {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  if (apiKey) {
    return [
      {
        url: `https://pro-api.coingecko.com/api/v3${path}`,
        headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
      },
      {
        url: `https://api.coingecko.com/api/v3${path}`,
        headers: { "x-cg-demo-api-key": apiKey, Accept: "application/json" },
      },
    ];
  }
  return [
    {
      url: `https://api.coingecko.com/api/v3${path}`,
      headers: { Accept: "application/json" },
    },
  ];
}

async function fetchJson(path: string) {
  for (const t of buildTargets(path)) {
    try {
      const res = await fetch(t.url, { headers: t.headers, cache: "no-store" });
      if (!res.ok) continue;
      return await res.json();
    } catch {
      continue;
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const mint = (req.nextUrl.searchParams.get("mint") || "").trim();
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: "Invalid Solana mint." }, { status: 400 });
  }

  // 1. Try Analyst+ all-pools token trades endpoint first
  let body = (await fetchJson(
    `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/trades?per_page=40&include_anomalous=true`
  )) as { data?: RawTradeItem[] } | null;

  // 2. Fallback: look up top pool and fetch pool trades
  if (!body?.data?.length) {
    const poolsBody = (await fetchJson(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`
    )) as { data?: Array<{ attributes?: { address?: string } }> } | null;
    const poolAddr = poolsBody?.data?.[0]?.attributes?.address;
    if (poolAddr) {
      body = (await fetchJson(
        `/onchain/networks/solana/pools/${encodeURIComponent(poolAddr)}/trades`
      )) as { data?: RawTradeItem[] } | null;
    }
  }

  const rawList = (body?.data || []).slice(0, 40);
  const trades: LiveTrade[] = rawList
    .map((item, idx) => {
      const a = item.attributes || {};
      const vol = Number(a.volume_in_usd || 0);
      const kind: "buy" | "sell" =
        (a.kind || "").toLowerCase() === "sell" ? "sell" : "buy";
      return {
        id: item.id || `${a.tx_hash || "tx"}-${idx}`,
        txHash: a.tx_hash || "",
        trader: a.tx_from_address || "",
        timestamp: a.block_timestamp || "",
        kind,
        volumeUsd: Number.isFinite(vol) ? vol : 0,
        isWhale: vol >= 1000,
        isAnomalous: Boolean(a.is_anomalous),
      };
    })
    .filter((t) => Boolean(t.txHash));

  let buyVolumeUsd = 0;
  let sellVolumeUsd = 0;
  let whaleCount = 0;
  let anomalousCount = 0;

  const traderSides = new Map<string, Set<string>>();
  for (const t of trades) {
    if (t.kind === "buy") buyVolumeUsd += t.volumeUsd;
    else sellVolumeUsd += t.volumeUsd;
    if (t.isWhale) whaleCount += 1;
    if (t.isAnomalous) anomalousCount += 1;
    if (t.trader) {
      const prev = traderSides.get(t.trader) || new Set<string>();
      prev.add(t.kind);
      traderSides.set(t.trader, prev);
    }
  }

  // Count wallets both buying and selling inside this short tape window
  let roundTripWallets = 0;
  traderSides.forEach((sides) => {
    if (sides.size > 1) roundTripWallets += 1;
  });

  return NextResponse.json({
    mint,
    updatedAt: new Date().toISOString(),
    summary: {
      totalTrades: trades.length,
      buyVolumeUsd,
      sellVolumeUsd,
      whaleCount,
      anomalousCount,
      uniqueTraders: traderSides.size,
      roundTripWallets,
    },
    trades,
  });
}
