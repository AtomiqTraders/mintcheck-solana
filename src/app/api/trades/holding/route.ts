import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";
import { fetchWalletPnl } from "@/lib/walletPnl";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const WSOL_MINT = "So11111111111111111111111111111111111111112";

type RpcEnvelope = {
  result?: unknown;
  error?: { message?: string };
};

async function rpcCall(method: string, params: unknown[]) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const json = (await res.json()) as RpcEnvelope;
  if (json.error) throw new Error(json.error.message || "RPC error");
  return json.result;
}

type CgTokenInfo = {
  address?: string;
  symbol?: string;
  name?: string;
  image_url?: string | null;
  price_usd?: string | null;
};

async function fetchCgPrices(mints: string[]) {
  const map = new Map<string, CgTokenInfo>();
  if (mints.length === 0) return map;

  const unique = Array.from(new Set(mints)).slice(0, 25);
  const path = `/onchain/networks/solana/tokens/multi/${encodeURIComponent(unique.join(","))}`;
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
      const body = (await res.json()) as {
        data?: Array<{ attributes?: CgTokenInfo }>;
      };
      for (const item of body.data || []) {
        const addr = item.attributes?.address;
        if (addr && item.attributes) map.set(addr, item.attributes);
      }
      break;
    } catch {
      continue;
    }
  }
  return map;
}

type ParsedTokenRow = {
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: { uiAmount?: number | null; decimals?: number };
        };
      };
    };
  };
};

export type TraderHoldingSnapshot = {
  wallet: string;
  mint: string;
  solBalance: number;
  solValueUsd: number | null;
  totalTokensHeld: number;
  isLowSol: boolean;
  currentToken: {
    balance: number;
    valueUsd: number | null;
    supplyPct: number | null;
    status: "STILL_HOLDING" | "EXITED";
  };
  traderPnl?: {
    netPnlUsd: number;
    winRatePct: number | null;
    tokensTraded: number;
    tier: "SMART_MONEY" | "PROFITABLE" | "UNDERWATER" | "ACTIVE";
    tokenPnlUsd: number | null;
  } | null;
  otherHoldings: Array<{
    mint: string;
    symbol: string;
    name: string;
    imageUrl: string | null;
    balance: number;
    valueUsd: number;
  }>;
};

export async function GET(req: NextRequest) {
  const wallet = (req.nextUrl.searchParams.get("wallet") || "").trim();
  const mint = (req.nextUrl.searchParams.get("mint") || "").trim();

  if (!isValidSolanaAddress(wallet) || !isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: "Valid wallet and token mint required." },
      { status: 400 }
    );
  }

  try {
    const [balRaw, targetRaw, supplyRaw, allSplRaw, pnlRaw] = await Promise.all([
      rpcCall("getBalance", [wallet]),
      rpcCall("getTokenAccountsByOwner", [
        wallet,
        { mint },
        { encoding: "jsonParsed" },
      ]),
      rpcCall("getTokenSupply", [mint]).catch(() => null),
      rpcCall("getTokenAccountsByOwner", [
        wallet,
        { programId: SPL_TOKEN_PROGRAM },
        { encoding: "jsonParsed" },
      ]).catch(() => ({ value: [] })),
      fetchWalletPnl(wallet, false),
    ]);

    const solLamports = (balRaw as { value?: number } | null)?.value || 0;
    const solBalance = solLamports / 1_000_000_000;

    // Exact balance of the currently audited token (supports SPL & Token-2022)
    const targetAccounts =
      (targetRaw as { value?: ParsedTokenRow[] } | null)?.value || [];
    let currentBalance = 0;
    for (const acc of targetAccounts) {
      const amt = acc.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0;
      if (amt > 0) currentBalance += amt;
    }

    const totalSupply =
      (supplyRaw as { value?: { uiAmount?: number | null } } | null)?.value
        ?.uiAmount ?? null;
    const supplyPct =
      totalSupply && totalSupply > 0
        ? (currentBalance / totalSupply) * 100
        : null;

    // Aggregate other non-zero fungible SPL balances
    const allSplAccounts =
      (allSplRaw as { value?: ParsedTokenRow[] } | null)?.value || [];
    const otherMap = new Map<string, number>();
    for (const acc of allSplAccounts) {
      const info = acc.account?.data?.parsed?.info;
      const m = info?.mint;
      const amt = info?.tokenAmount?.uiAmount ?? 0;
      const dec = info?.tokenAmount?.decimals ?? 0;
      if (!m || amt <= 0) continue;
      if (dec === 0 && amt === 1) continue;
      if (m !== mint) {
        otherMap.set(m, (otherMap.get(m) || 0) + amt);
      }
    }

    const sampleOtherMints = Array.from(otherMap.keys()).slice(0, 20);
    const cgMap = await fetchCgPrices([WSOL_MINT, mint, ...sampleOtherMints]);

    const solPrice = Number(cgMap.get(WSOL_MINT)?.price_usd || 0) || null;
    const solValueUsd = solPrice !== null ? solBalance * solPrice : null;

    const tokenPrice = Number(cgMap.get(mint)?.price_usd || 0) || null;
    const currentValueUsd =
      tokenPrice !== null ? currentBalance * tokenPrice : null;

    const otherHoldings = sampleOtherMints
      .map((m) => {
        const bal = otherMap.get(m) || 0;
        const cg = cgMap.get(m);
        const price = Number(cg?.price_usd || 0);
        const valueUsd = Number.isFinite(price) && price > 0 ? bal * price : 0;
        return {
          mint: m,
          symbol: cg?.symbol || m.slice(0, 4),
          name: cg?.name || m.slice(0, 8),
          imageUrl: cg?.image_url || null,
          balance: bal,
          valueUsd,
        };
      })
      .filter((h) => h.valueUsd >= 1)
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .slice(0, 4);

    const payload: TraderHoldingSnapshot = {
      wallet,
      mint,
      solBalance,
      solValueUsd,
      totalTokensHeld: otherMap.size + (currentBalance > 0 ? 1 : 0),
      isLowSol: solBalance < 0.05,
      currentToken: {
        balance: currentBalance,
        valueUsd: currentValueUsd,
        supplyPct,
        status: currentBalance > 0 ? "STILL_HOLDING" : "EXITED",
      },
      traderPnl: pnlRaw
        ? {
            netPnlUsd: pnlRaw.netPnlUsd,
            winRatePct: pnlRaw.winRatePct,
            tokensTraded: pnlRaw.totalTokensTraded,
            tier: pnlRaw.tier,
            tokenPnlUsd: pnlRaw.tokenLookup[mint]?.totalPnlUsd ?? null,
          }
        : null,
      otherHoldings,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Could not load trader holding.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
