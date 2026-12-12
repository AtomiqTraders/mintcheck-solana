import { NextRequest, NextResponse } from "next/server";

interface RpcResponse<T> {
  result?: T;
  error?: { message?: string };
}

export interface ClusterWallet {
  owner: string;
  pct: number;
}

export interface FundingCluster {
  funder: string;
  isDev: boolean;
  wallets: ClusterWallet[];
  combinedPct: number;
}

export interface ClusterAuditResult {
  mint: string;
  network: "mainnet" | "devnet";
  devWallet: string | null;
  devHoldingPct: number | null;
  top10Pct: number;
  checkedHolders: number;
  clusters: FundingCluster[];
  riskLevel: "CLEAN" | "WATCH" | "BUNDLED";
  summary: string;
}

function getRpcUrl(network: "mainnet" | "devnet") {
  if (network === "devnet") {
    return (
      process.env.SOLANA_DEVNET_RPC_URL ||
      process.env.NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL ||
      "https://api.devnet.solana.com"
    );
  }
  return (
    process.env.HELIUS_RPC_URL ||
    process.env.SOLANA_RPC_URL ||
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ||
    "https://api.mainnet-beta.solana.com"
  );
}

async function rpcCall<T>(
  rpcUrl: string,
  method: string,
  params: unknown[],
  timeoutMs = 4500
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RpcResponse<T>;
    return data.result ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractFeePayer(tx: {
  transaction?: {
    message?: {
      accountKeys?: Array<string | { pubkey?: string; signer?: boolean }>;
    };
  };
} | null): string | null {
  const keys = tx?.transaction?.message?.accountKeys;
  if (!Array.isArray(keys) || keys.length === 0) return null;
  const first = keys[0];
  if (typeof first === "string") return first;
  return first?.pubkey || null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const cleanMint = decodeURIComponent(mint || "").trim();
  const network: "mainnet" | "devnet" =
    req.nextUrl.searchParams.get("network") === "devnet" ? "devnet" : "mainnet";

  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(cleanMint)) {
    return NextResponse.json({ error: "Invalid mint address" }, { status: 400 });
  }

  const rpcUrl = getRpcUrl(network);

  // 1. Fetch total supply & top token accounts in parallel
  const [supplyRes, largestRes] = await Promise.all([
    rpcCall<{ value?: { uiAmount?: number | null; uiAmountString?: string } }>(
      rpcUrl,
      "getTokenSupply",
      [cleanMint]
    ),
    rpcCall<{
      value?: Array<{
        address: string;
        uiAmount?: number | null;
        uiAmountString?: string;
      }>;
    }>(rpcUrl, "getTokenLargestAccounts", [cleanMint]),
  ]);

  const totalSupply = Number(
    supplyRes?.value?.uiAmount ?? supplyRes?.value?.uiAmountString ?? 0
  );
  const largest = (largestRes?.value || []).slice(0, 10);

  if (!totalSupply || largest.length === 0) {
    const empty: ClusterAuditResult = {
      mint: cleanMint,
      network,
      devWallet: null,
      devHoldingPct: null,
      top10Pct: 0,
      checkedHolders: 0,
      clusters: [],
      riskLevel: "WATCH",
      summary: "Could not read holder accounts from RPC right now. Try re-scanning.",
    };
    return NextResponse.json(empty);
  }

  // 2. Resolve actual owner wallets for the top 10 token accounts
  const multiRes = await rpcCall<{
    value?: Array<{
      data?: {
        parsed?: {
          info?: {
            owner?: string;
          };
        };
      };
    } | null>;
  }>(rpcUrl, "getMultipleAccounts", [
    largest.map((a) => a.address),
    { encoding: "jsonParsed" },
  ]);

  const ownerPctMap = new Map<string, number>();
  largest.forEach((acc, i) => {
    const amt = Number(acc.uiAmount ?? acc.uiAmountString ?? 0);
    const pct = totalSupply > 0 ? (amt / totalSupply) * 100 : 0;
    const owner = multiRes?.value?.[i]?.data?.parsed?.info?.owner || acc.address;
    ownerPctMap.set(owner, (ownerPctMap.get(owner) || 0) + pct);
  });

  const holders: ClusterWallet[] = Array.from(ownerPctMap.entries())
    .map(([owner, pct]) => ({ owner, pct: Number(pct.toFixed(2)) }))
    .sort((a, b) => b.pct - a.pct);

  const top10Pct = Number(
    Math.min(
      100,
      holders.reduce((sum, h) => sum + h.pct, 0)
    ).toFixed(2)
  );

  // 3. Identify deployer / dev wallet (Supabase veto_launches first, then earliest RPC tx)
  let devWallet: string | null = null;
  const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (sbUrl && sbKey) {
    try {
      const r = await fetch(
        `${sbUrl.replace(/\/$/, "")}/rest/v1/veto_launches?select=*&mint_address=eq.${encodeURIComponent(cleanMint)}&limit=1`,
        {
          headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
          next: { revalidate: 120 },
        }
      );
      if (r.ok) {
        const rows = (await r.json()) as Array<Record<string, unknown>>;
        const row = rows?.[0];
        if (row) {
          const candidate =
            row.creator_wallet || row.deployer_wallet || row.wallet_address;
          if (typeof candidate === "string" && candidate.length >= 32) {
            devWallet = candidate;
          }
        }
      }
    } catch {
      // fall through to RPC
    }
  }

  if (!devWallet) {
    const mintSigs = await rpcCall<Array<{ signature: string }>>(
      rpcUrl,
      "getSignaturesForAddress",
      [cleanMint, { limit: 25 }]
    );
    const oldestSig = mintSigs?.[mintSigs.length - 1]?.signature;
    if (oldestSig) {
      const tx = await rpcCall<{
        transaction?: {
          message?: {
            accountKeys?: Array<string | { pubkey?: string }>;
          };
        };
      }>(rpcUrl, "getTransaction", [
        oldestSig,
        { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
      ]);
      devWallet = extractFeePayer(tx);
    }
  }

  // 4. Calculate exact Dev Wallet holding %
  let devHoldingPct: number | null = null;
  if (devWallet) {
    if (ownerPctMap.has(devWallet)) {
      devHoldingPct = Number((ownerPctMap.get(devWallet) || 0).toFixed(2));
    } else {
      const devAccts = await rpcCall<{
        value?: Array<{
          account?: {
            data?: {
              parsed?: {
                info?: {
                  tokenAmount?: { uiAmount?: number | null };
                };
              };
            };
          };
        }>;
      }>(rpcUrl, "getTokenAccountsByOwner", [
        devWallet,
        { mint: cleanMint },
        { encoding: "jsonParsed" },
      ]);
      const devAmt = (devAccts?.value || []).reduce(
        (sum, item) =>
          sum +
          Number(item.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0),
        0
      );
      devHoldingPct = Number(((devAmt / totalSupply) * 100).toFixed(2));
    }
  }

  // 5. Trace funding sources for up to 7 top holder wallets to spot shared funders / bundles
  const toTrace = holders.filter((h) => h.owner !== devWallet).slice(0, 7);
  const funderGroups = new Map<string, ClusterWallet[]>();

  await Promise.all(
    toTrace.map(async (holder) => {
      const sigs = await rpcCall<Array<{ signature: string }>>(
        rpcUrl,
        "getSignaturesForAddress",
        [holder.owner, { limit: 10 }],
        3500
      );
      const oldest = sigs?.[sigs.length - 1]?.signature;
      if (!oldest) return;
      const tx = await rpcCall<{
        transaction?: {
          message?: {
            accountKeys?: Array<string | { pubkey?: string }>;
          };
        };
      }>(
        rpcUrl,
        "getTransaction",
        [oldest, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }],
        3500
      );
      const funder = extractFeePayer(tx);
      if (!funder || funder === holder.owner) return;
      const list = funderGroups.get(funder) || [];
      list.push(holder);
      funderGroups.set(funder, list);
    })
  );

  const clusters: FundingCluster[] = Array.from(funderGroups.entries())
    .filter(([funder, wallets]) => wallets.length >= 2 || (devWallet && funder === devWallet))
    .map(([funder, wallets]) => ({
      funder,
      isDev: Boolean(devWallet && funder === devWallet),
      wallets,
      combinedPct: Number(
        wallets.reduce((sum, w) => sum + w.pct, 0).toFixed(2)
      ),
    }))
    .sort((a, b) => b.combinedPct - a.combinedPct);

  const hasDevCluster = clusters.some((c) => c.isDev && c.combinedPct >= 5);
  const maxClusterPct = clusters[0]?.combinedPct || 0;

  let riskLevel: "CLEAN" | "WATCH" | "BUNDLED" = "CLEAN";
  let summary =
    "No shared funding clusters detected among top holders and dev supply looks contained.";

  if (
    (devHoldingPct !== null && devHoldingPct >= 20) ||
    hasDevCluster ||
    maxClusterPct >= 15
  ) {
    riskLevel = "BUNDLED";
    summary = hasDevCluster
      ? "Deployer wallet funded one or more top holder wallets—high insider/bundle risk."
      : devHoldingPct !== null && devHoldingPct >= 20
        ? `Deployer still holds ${devHoldingPct}% of total supply.`
        : `Multiple top holders share a common funder controlling ${maxClusterPct}% of supply.`;
  } else if (
    (devHoldingPct !== null && devHoldingPct >= 8) ||
    clusters.length > 0 ||
    top10Pct >= 50
  ) {
    riskLevel = "WATCH";
    summary =
      clusters.length > 0
        ? `Detected ${clusters.length} shared funding cluster${clusters.length > 1 ? "s" : ""} among top holders.`
        : `Top 10 wallets hold ${top10Pct}% of supply—monitor distribution closely.`;
  }

  const payload: ClusterAuditResult = {
    mint: cleanMint,
    network,
    devWallet,
    devHoldingPct,
    top10Pct,
    checkedHolders: holders.length,
    clusters,
    riskLevel,
    summary,
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
    },
  });
}
