const CANONICAL_MINTS: Record<string, string> = {
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  SOL: "So11111111111111111111111111111111111111112",
  WSOL: "So11111111111111111111111111111111111111112",
  JUP: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  WIF: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  RAY: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
  PYTH: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
  JTO: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
  WBTC: "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",
};

const SPAM_RE =
  /(https?:\/\/|\.(com|io|xyz|org|net|app|gg)\b|claim|airdrop|voucher|reward|redeem|bonus|visit)/i;

export type SpoofSignal = {
  kind: "IMPERSONATOR" | "SPAM_AIRDROP" | null;
  label: string | null;
  reason: string | null;
};

export function detectSpoofRisk(input: {
  mint: string;
  symbol?: string | null;
  name?: string | null;
  liquidityUsd?: number | null;
  valueUsd?: number | null;
}): SpoofSignal {
  const cleanSym = (input.symbol || "").replace(/^\$/, "").trim().toUpperCase();
  const cleanName = (input.name || "").trim();

  const canonical = CANONICAL_MINTS[cleanSym];
  if (canonical && input.mint && input.mint !== canonical) {
    return {
      kind: "IMPERSONATOR",
      label: "IMPERSONATOR",
      reason: `Uses the $${cleanSym} ticker, but its mint does not match the canonical Solana mainnet address.`,
    };
  }

  if (SPAM_RE.test(cleanSym) || SPAM_RE.test(cleanName)) {
    return {
      kind: "SPAM_AIRDROP",
      label: "SPAM AIRDROP",
      reason: "Token name or symbol matches common phishing/claim-site airdrop patterns.",
    };
  }

  const lowLiq =
    input.liquidityUsd !== undefined &&
    input.liquidityUsd !== null &&
    input.liquidityUsd < 500;
  const dustVal =
    input.valueUsd !== undefined &&
    input.valueUsd !== null &&
    input.valueUsd < 0.25;

  if (lowLiq && dustVal) {
    return {
      kind: "SPAM_AIRDROP",
      label: "DUST / SPOOF",
      reason: "Near-zero liquidity and dust value — typical unsolicited airdrop.",
    };
  }

  return { kind: null, label: null, reason: null };
}
