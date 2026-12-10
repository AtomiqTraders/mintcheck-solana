export type WalletPnlToken = {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number;
  totalPnlUsd: number;
  buyCount: number;
  sellCount: number;
  buyUsd: number;
  sellUsd: number;
};

export type WalletPnlSummary = {
  totalRealizedPnlUsd: number;
  totalUnrealizedPnlUsd: number;
  netPnlUsd: number;
  totalTokensTraded: number;
  winCount: number;
  lossCount: number;
  winRatePct: number | null;
  totalBuyCount: number;
  totalSellCount: number;
  tier: "SMART_MONEY" | "PROFITABLE" | "UNDERWATER" | "ACTIVE";
  topWinners: WalletPnlToken[];
  topLosers: WalletPnlToken[];
  tokenLookup: Record<string, WalletPnlToken>;
};

type RawTokenStat = {
  network?: string;
  token_address?: string;
  address?: string;
  token_symbol?: string;
  symbol?: string;
  token_name?: string;
  name?: string;
  realized_pnl_usd?: string | number | null;
  unrealized_pnl_usd?: string | number | null;
  total_buy_count?: number;
  total_sell_count?: number;
  total_buy_usd?: string | number | null;
  total_sell_usd?: string | number | null;
};

type RawPnlResponse = {
  data?: {
    attributes?: {
      total_realized_pnl_usd?: string | number | null;
      total_unrealized_pnl_usd?: string | number | null;
      total_tokens?: number;
      token_stats?: RawTokenStat[];
    };
  };
};

type MultiMeta = {
  symbol: string;
  name: string;
  imageUrl: string | null;
};

function toNum(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function fetchTokenMeta(mints: string[]) {
  const out: Record<string, MultiMeta> = {};
  const unique = Array.from(new Set(mints.filter(Boolean))).slice(0, 20);
  if (unique.length === 0) return out;

  const apiKey = process.env.COINGECKO_API_KEY || "";
  const path = `/onchain/networks/solana/tokens/multi/${encodeURIComponent(unique.join(","))}`;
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
        data?: Array<{
          attributes?: {
            address?: string;
            symbol?: string;
            name?: string;
            image_url?: string | null;
          };
        }>;
      };
      for (const item of body.data || []) {
        const a = item.attributes;
        if (a?.address) {
          out[a.address] = {
            symbol: a.symbol || a.address.slice(0, 4),
            name: a.name || a.address.slice(0, 8),
            imageUrl: a.image_url || null,
          };
        }
      }
      break;
    } catch {
      continue;
    }
  }
  return out;
}

export async function fetchWalletPnl(
  address: string,
  enrichTokens = true
): Promise<WalletPnlSummary | null> {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  if (!apiKey) return null;

  const url = `https://pro-api.coingecko.com/api/v3/onchain/wallets/${encodeURIComponent(
    address
  )}/pnl?networks=solana&per_page=100&sort=realized_pnl_usd_desc`;

  try {
    const res = await fetch(url, {
      headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;

    const json = (await res.json()) as RawPnlResponse;
    const attr = json.data?.attributes;
    if (!attr) return null;

    const totalRealizedPnlUsd = toNum(attr.total_realized_pnl_usd);
    const totalUnrealizedPnlUsd = toNum(attr.total_unrealized_pnl_usd);
    const netPnlUsd = totalRealizedPnlUsd + totalUnrealizedPnlUsd;
    const rawStats = attr.token_stats || [];
    const totalTokensTraded = attr.total_tokens ?? rawStats.length;

    if (
      totalTokensTraded === 0 &&
      totalRealizedPnlUsd === 0 &&
      totalUnrealizedPnlUsd === 0
    ) {
      return null;
    }

    let winCount = 0;
    let lossCount = 0;
    let totalBuyCount = 0;
    let totalSellCount = 0;

    const parsed: WalletPnlToken[] = rawStats
      .map((s) => {
        const mint = (s.token_address || s.address || "").trim();
        const realized = toNum(s.realized_pnl_usd);
        const unrealized = toNum(s.unrealized_pnl_usd);
        const total = realized + unrealized;
        const buys = s.total_buy_count ?? 0;
        const sells = s.total_sell_count ?? 0;

        totalBuyCount += buys;
        totalSellCount += sells;
        if (total > 0.5) winCount += 1;
        else if (total < -0.5) lossCount += 1;

        return {
          mint,
          symbol: s.token_symbol || s.symbol || (mint ? mint.slice(0, 4) : "TKN"),
          name: s.token_name || s.name || (mint ? `${mint.slice(0, 4)}..${mint.slice(-4)}` : "Token"),
          imageUrl: null,
          realizedPnlUsd: realized,
          unrealizedPnlUsd: unrealized,
          totalPnlUsd: total,
          buyCount: buys,
          sellCount: sells,
          buyUsd: toNum(s.total_buy_usd),
          sellUsd: toNum(s.total_sell_usd),
        };
      })
      .filter((t) => Boolean(t.mint));

    const decided = winCount + lossCount;
    const winRatePct = decided > 0 ? Math.round((winCount / decided) * 100) : null;

    const winners = [...parsed]
      .filter((t) => t.totalPnlUsd > 0)
      .sort((a, b) => b.totalPnlUsd - a.totalPnlUsd)
      .slice(0, 4);

    const losers = [...parsed]
      .filter((t) => t.totalPnlUsd < 0)
      .sort((a, b) => a.totalPnlUsd - b.totalPnlUsd)
      .slice(0, 3);

    if (enrichTokens && (winners.length > 0 || losers.length > 0)) {
      const meta = await fetchTokenMeta([
        ...winners.map((w) => w.mint),
        ...losers.map((l) => l.mint),
      ]);
      for (const item of [...winners, ...losers]) {
        const m = meta[item.mint];
        if (m) {
          item.symbol = m.symbol;
          item.name = m.name;
          item.imageUrl = m.imageUrl;
        }
      }
    }

    const tokenLookup: Record<string, WalletPnlToken> = {};
    for (const item of parsed) {
      tokenLookup[item.mint] = item;
    }

    let tier: WalletPnlSummary["tier"] = "ACTIVE";
    if (netPnlUsd >= 1_000 && (winRatePct === null || winRatePct >= 50)) {
      tier = "SMART_MONEY";
    } else if (netPnlUsd > 0) {
      tier = "PROFITABLE";
    } else if (netPnlUsd < -50) {
      tier = "UNDERWATER";
    }

    return {
      totalRealizedPnlUsd,
      totalUnrealizedPnlUsd,
      netPnlUsd,
      totalTokensTraded,
      winCount,
      lossCount,
      winRatePct,
      totalBuyCount,
      totalSellCount,
      tier,
      topWinners: winners,
      topLosers: losers,
      tokenLookup,
    };
  } catch {
    return null;
  }
}
