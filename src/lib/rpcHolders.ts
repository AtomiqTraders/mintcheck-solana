import type { MintCheckReport } from "@/lib/types";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

const KNOWN_LP_OR_BURN = new Map<string, string>([
  ["11111111111111111111111111111111", "Burn"],
  ["1nc1nerator11111111111111111111111111111111", "Burn"],
  ["5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1", "Raydium LP"],
  ["GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL", "Raydium CPMM"],
  ["HLnpSz9h2S4hiLQ43rnSD9XkcUThA7B8hQMKmDaiTLcC", "Meteora LP"],
  ["6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", "Pump.fun Curve"],
]);

async function rpcCall(method: string, params: unknown[]) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { result?: unknown };
  return json.result ?? null;
}

type HolderEntry = MintCheckReport["holders"]["list"][number];

export async function enrichHoldersFromRpc(
  mint: string,
  report: MintCheckReport
): Promise<void> {
  if (report.holders.list.length > 0) return;

  try {
    const [largestRaw, supplyRaw] = await Promise.all([
      rpcCall("getTokenLargestAccounts", [mint]),
      rpcCall("getTokenSupply", [mint]),
    ]);

    const accounts =
      (
        largestRaw as {
          value?: Array<{
            address?: string;
            amount?: string;
            uiAmount?: number | null;
          }>;
        } | null
      )?.value || [];

    const totalSupply =
      (supplyRaw as { value?: { uiAmount?: number | null } } | null)?.value
        ?.uiAmount ?? null;

    if (accounts.length === 0 || !totalSupply || totalSupply <= 0) return;

    const topAccounts = accounts
      .filter((a) => a.address && (a.uiAmount ?? 0) > 0)
      .slice(0, 10);

    if (topAccounts.length === 0) return;

    // Resolve actual wallet owners for the top token accounts
    const multiRaw = (await rpcCall("getMultipleAccounts", [
      topAccounts.map((a) => a.address),
      { encoding: "jsonParsed" },
    ])) as {
      value?: Array<{
        data?: { parsed?: { info?: { owner?: string } } };
      } | null>;
    } | null;

    const owners = multiRaw?.value || [];
    const priceUsd = report.token.priceUsd;
    const tokenMeta = report.token as Record<string, unknown>;
    const primaryPool = (typeof tokenMeta.primaryPoolAddress === "string" ? tokenMeta.primaryPoolAddress : typeof tokenMeta.poolAddress === "string" ? tokenMeta.poolAddress : null);

    const list: HolderEntry[] = topAccounts.map((acc, idx) => {
      const owner =
        owners[idx]?.data?.parsed?.info?.owner || acc.address || "";
      const uiAmt = acc.uiAmount ?? 0;
      const pct = (uiAmt / totalSupply) * 100;
      const knownLabel = KNOWN_LP_OR_BURN.get(owner) || null;
      const isPrimaryPool = Boolean(primaryPool && owner === primaryPool);
      const isLiquidityOrBurn = Boolean(knownLabel || isPrimaryPool);
      const label = knownLabel || (isPrimaryPool ? "Pool LP" : null);

      return {
        rank: idx + 1,
        address: owner,
        label,
        percentage: Number(pct.toFixed(4)),
        valueUsd:
          priceUsd !== null && Number.isFinite(priceUsd)
            ? uiAmt * priceUsd
            : null,
        isLiquidityOrBurn,
        
      } as HolderEntry;
    });

    report.holders.list = list;
    const nonLp = list.filter((h) => !h.isLiquidityOrBurn);
    if (report.holders.topHolderNonLpPct === null && nonLp.length > 0) {
      report.holders.topHolderNonLpPct = nonLp[0].percentage;
    }
    if (report.holders.top10NonLpPct === null && nonLp.length > 0) {
      report.holders.top10NonLpPct = nonLp.reduce(
        (sum, h) => sum + h.percentage,
        0
      );
    }

    report.citations.push({
      label: "Solana RPC · Top Holders Fallback",
      endpoint: "getTokenLargestAccounts + getMultipleAccounts",
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal fallback
  }
}
