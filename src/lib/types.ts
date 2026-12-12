export type RiskLevel = "SAFE" | "CAUTION" | "HIGH_RISK";

export type CheckSeverity = "pass" | "warn" | "fail" | "info";

export interface SafetyCheckItem {
  id: string;
  label: string;
  status: CheckSeverity;
  value: string;
  explanation: string;
  source: string;
}

export interface HolderEntry {
  rank: number;
  address: string;
  label: string | null;
  percentage: number;
  valueUsd: number | null;
  isLiquidityOrBurn: boolean;
}

export interface SolanaAuthorityReport {
  validMint: boolean;
  program: "spl-token" | "spl-token-2022" | "unknown";
  decimals: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  hasPermanentDelegate: boolean;
  hasTransferFee: boolean;
  hasTransferHook?: boolean;
  hasDefaultFrozenState?: boolean;
  hasMintCloseAuthority?: boolean;
  checkedAt: string;
  rpcEndpoint: string;
  error?: string;
}

export interface MintCheckReport {
  mint: string;
  checkedAt: string;
  verdict: RiskLevel;
  score: number; // 0 (highest risk) to 100 (safest)
  headline: string;
  summary: string;
  token: {
    name: string;
    symbol: string;
    imageUrl: string | null;
    coingeckoCoinId: string | null;
    gtVerified: boolean;
    gtScore: number | null;
    priceUsd: number | null;
    fdvUsd: number | null;
    marketCapUsd: number | null;
    totalReserveUsd: number | null;
    volume24hUsd: number | null;
    priceChange24hPct: number | null;
    launchpadCompleted: boolean | null;
    websites: string[];
    twitterHandle: string | null;
    telegramHandle: string | null;
  discordUrl?: string | null;
  };
  topPool: {
    name: string;
    address: string;
    reserveUsd: number | null;
    createdAt: string | null;
    ageHours: number | null;
    buys24h: number;
    sells24h: number;
    buys1h: number;
    sells1h: number;
  } | null;
  solana: SolanaAuthorityReport;
  holders: {
    totalCount: number | null;
    topHolderNonLpPct: number | null;
    top10NonLpPct: number | null;
    lastUpdatedAt: string | null;
    list: HolderEntry[];
  };
  ohlcv24h: number[];
  checks: SafetyCheckItem[];
  citations: {
    label: string;
    endpoint: string;
    fetchedAt: string;
  }[];
}

export interface TrendingTokenItem {
  mint: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number | null;
  priceChange24hPct: number | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  poolName: string;
}
