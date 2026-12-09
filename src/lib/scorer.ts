import type { CGTokenBundle } from "./coingecko";
import type {
  HolderEntry,
  MintCheckReport,
  RiskLevel,
  SafetyCheckItem,
  SolanaAuthorityReport,
} from "./types";

function toNum(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function fmtUsd(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(2)}`;
}

function isLpOrBurnLabel(label: string | null): boolean {
  if (!label) return false;
  const l = label.toLowerCase();
  return (
    l === "lp" ||
    l.includes("pool") ||
    l.includes("liquidity") ||
    l.includes("raydium") ||
    l.includes("orca") ||
    l.includes("meteora") ||
    l.includes("pump") ||
    l.includes("burn") ||
    l.includes("dead") ||
    l.includes("vault") ||
    l.includes("amm")
  );
}

export function buildMintCheckReport(
  mint: string,
  cg: CGTokenBundle,
  solana: SolanaAuthorityReport
): MintCheckReport {
  const checkedAt = new Date().toISOString();
  const dataObj = (cg.tokenData as { data?: { attributes?: Record<string, unknown> }; included?: Array<Record<string, unknown>> } | null);
  const attrs = dataObj?.data?.attributes ?? {};
  const included = Array.isArray(dataObj?.included) ? dataObj.included : [];

  const infoAttrs =
    ((cg.tokenInfo as { data?: { attributes?: Record<string, unknown> } } | null)
      ?.data?.attributes) ?? {};

  const holdersAttrs =
    ((cg.topHolders as { data?: { attributes?: Record<string, unknown> } } | null)
      ?.data?.attributes) ?? {};

  // Parse primary top pool
  const firstPool = included.find((item) => item.type === "pool") as
    | { attributes?: Record<string, unknown> }
    | undefined;
  const pAttrs = firstPool?.attributes ?? {};
  const pCreatedAt =
    typeof pAttrs.pool_created_at === "string" ? pAttrs.pool_created_at : null;
  const ageHours = pCreatedAt
    ? Math.max(0, (Date.now() - new Date(pCreatedAt).getTime()) / 3_600_000)
    : null;
  const txns = (pAttrs.transactions ?? {}) as Record<
    string,
    { buys?: number; sells?: number }
  >;
  const priceChangeMap = (pAttrs.price_change_percentage ?? {}) as Record<
    string,
    string
  >;

  const topPool = firstPool
    ? {
        name: String(pAttrs.name ?? "Primary Pool"),
        address: String(pAttrs.address ?? ""),
        reserveUsd: toNum(pAttrs.reserve_in_usd),
        createdAt: pCreatedAt,
        ageHours,
        buys24h: Number(txns.h24?.buys ?? 0),
        sells24h: Number(txns.h24?.sells ?? 0),
        buys1h: Number(txns.h1?.buys ?? 0),
        sells1h: Number(txns.h1?.sells ?? 0),
      }
    : null;

  // Parse Analyst-tier top holders
  const rawHolders = Array.isArray(holdersAttrs.holders)
    ? (holdersAttrs.holders as Array<Record<string, unknown>>)
    : [];

  const holderList: HolderEntry[] = rawHolders.slice(0, 15).map((h, i) => {
    const label = typeof h.label === "string" ? h.label : null;
    return {
      rank: Number(h.rank ?? i + 1),
      address: String(h.address ?? ""),
      label,
      percentage: toNum(h.percentage) ?? 0,
      valueUsd: toNum(h.value),
      isLiquidityOrBurn: isLpOrBurnLabel(label),
    };
  });

  const nonLpHolders = holderList.filter((h) => !h.isLiquidityOrBurn);
  const topHolderNonLpPct =
    nonLpHolders.length > 0 ? nonLpHolders[0].percentage : null;
  const top10NonLpPct =
    nonLpHolders.length > 0
      ? Number(
          nonLpHolders
            .slice(0, 10)
            .reduce((acc, h) => acc + h.percentage, 0)
            .toFixed(2)
        )
      : null;

  const infoHolders = (infoAttrs.holders ?? {}) as { count?: number };
  const totalHolderCount = toNum(infoHolders.count);

  // Core token metrics
  const totalReserveUsd = toNum(attrs.total_reserve_in_usd) ?? topPool?.reserveUsd ?? null;
  const volume24hUsd = toNum(
    (attrs.volume_usd as Record<string, unknown> | undefined)?.h24
  );
  const fdvUsd = toNum(attrs.fdv_usd);
  const marketCapUsd = toNum(attrs.market_cap_usd);
  const priceUsd = toNum(attrs.price_usd);
  const priceChange24hPct = toNum(priceChangeMap.h24);
  const gtScore = toNum(infoAttrs.gt_score);
  const gtVerified = Boolean(infoAttrs.gt_verified);
  const launchpadDetails = attrs.launchpad_details as
    | { completed?: boolean }
    | undefined;
  const launchpadCompleted =
    typeof launchpadDetails?.completed === "boolean"
      ? launchpadDetails.completed
      : null;

  const checks: SafetyCheckItem[] = [];
  let score = 100;
  let hasCriticalFlag = false;

  // 1. Mint Authority (Solana RPC)
  if (!solana.validMint) {
    score -= 40;
    hasCriticalFlag = true;
    checks.push({
      id: "mint-authority",
      label: "Solana Mint Verification",
      status: "fail",
      value: "Unverified / Invalid Mint",
      explanation: solana.error || "Could not verify SPL token mint on Solana.",
      source: solana.rpcEndpoint,
    });
  } else if (solana.mintAuthority) {
    score -= 30;
    hasCriticalFlag = true;
    checks.push({
      id: "mint-authority",
      label: "Mint Authority",
      status: "fail",
      value: "Active (Can Mint More)",
      explanation:
        "An active authority wallet can still create unlimited new tokens and dilute holders.",
      source: solana.rpcEndpoint,
    });
  } else {
    checks.push({
      id: "mint-authority",
      label: "Mint Authority",
      status: "pass",
      value: "Revoked",
      explanation: "Supply is fixed—no wallet can mint additional tokens.",
      source: solana.rpcEndpoint,
    });
  }

  // 2. Freeze Authority (Solana RPC)
  if (solana.validMint) {
    if (solana.freezeAuthority) {
      score -= 30;
      hasCriticalFlag = true;
      checks.push({
        id: "freeze-authority",
        label: "Freeze Authority",
        status: "fail",
        value: "Active (Can Freeze Wallets)",
        explanation:
          "An authority wallet can freeze token accounts, blocking holders from selling.",
        source: solana.rpcEndpoint,
      });
    } else {
      checks.push({
        id: "freeze-authority",
        label: "Freeze Authority",
        status: "pass",
        value: "Revoked",
        explanation: "No external wallet can freeze your token balance.",
        source: solana.rpcEndpoint,
      });
    }
  }

  // 3. Token-2022 Permanent Delegate check
  if (solana.hasPermanentDelegate) {
    score -= 35;
    hasCriticalFlag = true;
    checks.push({
      id: "permanent-delegate",
      label: "Token-2022 Permanent Delegate",
      status: "fail",
      value: "Enabled",
      explanation:
        "A permanent delegate can transfer or burn tokens directly from any holder's wallet.",
      source: solana.rpcEndpoint,
    });
  }

  // 4. Liquidity Depth (CoinGecko Onchain)
  if (totalReserveUsd === null || totalReserveUsd < 10_000) {
    score -= 30;
    hasCriticalFlag = true;
    checks.push({
      id: "liquidity",
      label: "DEX Liquidity Depth",
      status: "fail",
      value: fmtUsd(totalReserveUsd),
      explanation:
        "Under $10K in pool liquidity means severe price impact and high exit risk.",
      source: "CoinGecko /onchain/networks/solana/tokens/{address}",
    });
  } else if (totalReserveUsd < 50_000) {
    score -= 15;
    checks.push({
      id: "liquidity",
      label: "DEX Liquidity Depth",
      status: "warn",
      value: fmtUsd(totalReserveUsd),
      explanation:
        "Moderate liquidity ($10K–$50K). Larger swaps may face noticeable slippage.",
      source: "CoinGecko /onchain/networks/solana/tokens/{address}",
    });
  } else {
    checks.push({
      id: "liquidity",
      label: "DEX Liquidity Depth",
      status: "pass",
      value: fmtUsd(totalReserveUsd),
      explanation: "Healthy onchain pool depth for standard consumer swaps.",
      source: "CoinGecko /onchain/networks/solana/tokens/{address}",
    });
  }

  // 5. Whale / Top Holder Concentration (CoinGecko Analyst top_holders)
  if (topHolderNonLpPct !== null) {
    if (topHolderNonLpPct >= 20 || (top10NonLpPct !== null && top10NonLpPct >= 55)) {
      score -= 25;
      hasCriticalFlag = topHolderNonLpPct >= 25 || hasCriticalFlag;
      checks.push({
        id: "holder-concentration",
        label: "Whale Concentration (Excl. LP)",
        status: "fail",
        value: `Top #1: ${topHolderNonLpPct.toFixed(1)}% · Top 10: ${top10NonLpPct?.toFixed(1)}%`,
        explanation:
          "Heavy supply sits in non-LP wallets. A single large sell could crash the pool.",
        source: "CoinGecko Analyst /tokens/{address}/top_holders",
      });
    } else if (topHolderNonLpPct >= 8 || (top10NonLpPct !== null && top10NonLpPct >= 30)) {
      score -= 10;
      checks.push({
        id: "holder-concentration",
        label: "Whale Concentration (Excl. LP)",
        status: "warn",
        value: `Top #1: ${topHolderNonLpPct.toFixed(1)}% · Top 10: ${top10NonLpPct?.toFixed(1)}%`,
        explanation:
          "Notable top-wallet concentration outside known liquidity pools.",
        source: "CoinGecko Analyst /tokens/{address}/top_holders",
      });
    } else {
      checks.push({
        id: "holder-concentration",
        label: "Whale Concentration (Excl. LP)",
        status: "pass",
        value: `Top #1: ${topHolderNonLpPct.toFixed(1)}% · Top 10: ${top10NonLpPct?.toFixed(1)}%`,
        explanation: "Supply is well-distributed across non-LP holders.",
        source: "CoinGecko Analyst /tokens/{address}/top_holders",
      });
    }
  } else {
    checks.push({
      id: "holder-concentration",
      label: "Whale Concentration",
      status: "info",
      value: "Unavailable",
      explanation: "Top holder breakdown is not yet indexed for this token.",
      source: "CoinGecko Analyst /tokens/{address}/top_holders",
    });
  }

  // 6. Pool Age & Launchpad Status
  if (launchpadCompleted === false) {
    score -= 15;
    checks.push({
      id: "pool-age",
      label: "Pool Maturity",
      status: "warn",
      value: "Active Bonding Curve",
      explanation:
        "Token has not yet graduated from its launchpad bonding curve to a full DEX pool.",
      source: "CoinGecko /onchain/networks/solana/tokens/{address}",
    });
  } else if (ageHours !== null) {
    if (ageHours < 24) {
      score -= 15;
      checks.push({
        id: "pool-age",
        label: "Primary Pool Age",
        status: "warn",
        value: `${ageHours.toFixed(1)} hours old`,
        explanation:
          "Brand-new pool (<24h). Most rug pulls occur within the first day of trading.",
        source: "CoinGecko /onchain/networks/solana/tokens/{address}?include=top_pools",
      });
    } else {
      const days = Math.floor(ageHours / 24);
      checks.push({
        id: "pool-age",
        label: "Primary Pool Age",
        status: days >= 7 ? "pass" : "info",
        value: `${days} day${days === 1 ? "" : "s"} old`,
        explanation:
          days >= 7
            ? "Pool has survived past the initial launch window."
            : "Pool is less than a week old—still early.",
        source: "CoinGecko /onchain/networks/solana/tokens/{address}?include=top_pools",
      });
    }
  }

  // 7. 24h Trading Activity / One-Sided Flow
  if (topPool) {
    const totalTx = topPool.buys24h + topPool.sells24h;
    if (totalTx === 0) {
      score -= 10;
      checks.push({
        id: "activity",
        label: "24h Pool Activity",
        status: "warn",
        value: "0 trades",
        explanation: "No recorded buys or sells in the primary pool over the last 24h.",
        source: "CoinGecko /onchain/networks/solana/tokens/{address}?include=top_pools",
      });
    } else if (topPool.buys24h >= 15 && topPool.sells24h === 0) {
      score -= 25;
      hasCriticalFlag = true;
      checks.push({
        id: "activity",
        label: "24h Pool Activity",
        status: "fail",
        value: `${topPool.buys24h} buys / 0 sells`,
        explanation:
          "Possible honeypot pattern—multiple buys recorded with zero completed sells.",
        source: "CoinGecko /onchain/networks/solana/tokens/{address}?include=top_pools",
      });
    } else {
      checks.push({
        id: "activity",
        label: "24h Pool Activity",
        status: "pass",
        value: `${topPool.buys24h.toLocaleString()} buys · ${topPool.sells24h.toLocaleString()} sells`,
        explanation: "Two-way trading confirmed on the primary Solana DEX pool.",
        source: "CoinGecko /onchain/networks/solana/tokens/{address}?include=top_pools",
      });
    }
  }

  // 8. CoinGecko / GeckoTerminal Trust Signal
  if (attrs.coingecko_coin_id || gtVerified) {
    checks.push({
      id: "cg-listing",
      label: "CoinGecko Verification",
      status: "pass",
      value: gtVerified ? "GT Verified" : "Listed on CoinGecko",
      explanation: `Indexed under CoinGecko ID "${attrs.coingecko_coin_id || "verified"}"${
        gtScore !== null ? ` with GT Score ${gtScore.toFixed(0)}/100.` : "."
      }`,
      source: "CoinGecko /onchain/networks/solana/tokens/{address}/info",
    });
  } else {
    score -= 5;
    checks.push({
      id: "cg-listing",
      label: "CoinGecko Verification",
      status: "info",
      value: gtScore !== null ? `Unverified · GT Score ${gtScore.toFixed(0)}/100` : "Unverified Onchain Token",
      explanation:
        "Not formally listed or GT Verified yet—rely strictly on onchain liquidity and authority checks.",
      source: "CoinGecko /onchain/networks/solana/tokens/{address}/info",
    });
  }

  score = Math.max(0, Math.min(100, score));

  let verdict: RiskLevel = "SAFE";
  if (score < 50 || (hasCriticalFlag && score < 70)) {
    verdict = "HIGH_RISK";
  } else if (score < 80 || hasCriticalFlag) {
    verdict = "CAUTION";
  }

  const symbol = String(attrs.symbol || infoAttrs.symbol || "TOKEN");
  const name = String(attrs.name || infoAttrs.name || "Unknown Solana Token");

  const headline =
    verdict === "SAFE"
      ? `${symbol} clears core onchain safety checks`
      : verdict === "CAUTION"
        ? `Use caution before swapping ${symbol}`
        : `High risk detected on ${symbol}`;

  const failLabels = checks.filter((c) => c.status === "fail").map((c) => c.label);
  const warnLabels = checks.filter((c) => c.status === "warn").map((c) => c.label);

  const summary =
    failLabels.length > 0
      ? `Flagged issues: ${failLabels.join(", ")}. Double-check liquidity (${fmtUsd(totalReserveUsd)}) and authority status before risking funds.`
      : warnLabels.length > 0
        ? `No hard red flags, but watch out for: ${warnLabels.join(", ")}. Current pool liquidity is ${fmtUsd(totalReserveUsd)}.`
        : `Mint and freeze authorities are revoked, pool liquidity sits at ${fmtUsd(totalReserveUsd)}, and two-way trading is active on Solana.`;

  return {
    mint,
    checkedAt,
    verdict,
    score,
    headline,
    summary,
    token: {
      name,
      symbol,
      imageUrl:
        (typeof attrs.image_url === "string" ? attrs.image_url : null) ||
        (typeof infoAttrs.image_url === "string" ? infoAttrs.image_url : null),
      coingeckoCoinId:
        typeof attrs.coingecko_coin_id === "string"
          ? attrs.coingecko_coin_id
          : null,
      gtVerified,
      gtScore,
      priceUsd,
      fdvUsd,
      marketCapUsd,
      totalReserveUsd,
      volume24hUsd,
      priceChange24hPct,
      launchpadCompleted,
      websites: Array.isArray(infoAttrs.websites)
        ? (infoAttrs.websites as string[])
        : [],
      twitterHandle:
        typeof infoAttrs.twitter_handle === "string"
          ? infoAttrs.twitter_handle
          : null,
      telegramHandle:
        typeof infoAttrs.telegram_handle === "string"
          ? infoAttrs.telegram_handle
          : null,
    },
    topPool,
    solana,
    holders: {
      totalCount: totalHolderCount,
      topHolderNonLpPct,
      top10NonLpPct,
      lastUpdatedAt:
        typeof holdersAttrs.last_updated_at === "string"
          ? holdersAttrs.last_updated_at
          : null,
      list: holderList,
    },
    ohlcv24h: cg.ohlcv24h,
    checks,
    citations: [
      {
        label: "Token Market & Top Pools",
        endpoint: `/onchain/networks/solana/tokens/${mint}?include=top_pools`,
        fetchedAt: cg.fetchedAt,
      },
      {
        label: "Token Metadata & GT Score",
        endpoint: `/onchain/networks/solana/tokens/${mint}/info`,
        fetchedAt: cg.fetchedAt,
      },
      {
        label: "Top Holders (Analyst Tier)",
        endpoint: `/onchain/networks/solana/tokens/${mint}/top_holders`,
        fetchedAt: cg.fetchedAt,
      },
      {
        label: "Direct Onchain Authority Audit",
        endpoint: solana.rpcEndpoint,
        fetchedAt: solana.checkedAt,
      },
    ],
  };
}
