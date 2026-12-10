import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";
import { fetchWalletPnl } from "@/lib/walletPnl";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const WSOL_MINT = "So11111111111111111111111111111111111111112";

const KNOWN_STABLECOINS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
]);

type RpcResponse<T> = { result?: T; error?: { message?: string } };

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = (await res.json()) as RpcResponse<T>;
  if (json.error) throw new Error(json.error.message || "Solana RPC error");
  return json.result as T;
}

type CgTokenAttr = {
  address?: string;
  name?: string;
  symbol?: string;
  image_url?: string | null;
  price_usd?: string | null;
  total_reserve_in_usd?: string | null;
  volume_usd?: { h24?: string | null };
};

async function fetchCgMulti(mints: string[]) {
  const map = new Map<string, CgTokenAttr>();
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 25) {
    chunks.push(mints.slice(i, i + 25));
  }

  for (const chunk of chunks) {
    const joined = encodeURIComponent(chunk.join(","));
    const path = `/onchain/networks/solana/tokens/multi/${joined}`;
    const urls: Array<{ url: string; headers: Record<string, string> }> = [];
    if (apiKey) {
      urls.push({
        url: `https://pro-api.coingecko.com/api/v3${path}`,
        headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
      });
      urls.push({
        url: `https://api.coingecko.com/api/v3${path}`,
        headers: { "x-cg-demo-api-key": apiKey, Accept: "application/json" },
      });
    } else {
      urls.push({
        url: `https://api.coingecko.com/api/v3${path}`,
        headers: { Accept: "application/json" },
      });
    }

    for (const attempt of urls) {
      try {
        const res = await fetch(attempt.url, {
          headers: attempt.headers,
          cache: "no-store",
        });
        if (!res.ok) continue;
        const body = (await res.json()) as {
          data?: Array<{ attributes?: CgTokenAttr }>;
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
  }
  return map;
}

type ParsedTokenAccount = {
  account: {
    data: {
      program?: string;
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: { uiAmount?: number | null; decimals?: number };
        };
      };
    };
  };
};

type ParsedMintAccount = {
  data?: {
    program?: string;
    parsed?: {
      info?: {
        mintAuthority?: string | null;
        freezeAuthority?: string | null;
        extensions?: Array<{ extension?: string }>;
      };
    };
  };
} | null;

export type WalletHolding = {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  program: "spl-token" | "spl-token-2022";
  balance: number;
  priceUsd: number | null;
  valueUsd: number | null;
  liquidityUsd: number | null;
  score: number;
  verdict: "SAFE" | "CAUTION" | "HIGH_RISK";
  flags: string[];
  isDust: boolean;
};

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.trim() || "";
  if (!isValidSolanaAddress(address)) {
    return NextResponse.json(
      { error: "Enter a valid Solana wallet address." },
      { status: 400 }
    );
  }

  try {
    const [balRes, splRes, t22Res] = await Promise.all([
      rpc<{ value: number }>("getBalance", [address]),
      rpc<{ value: ParsedTokenAccount[] }>("getTokenAccountsByOwner", [
        address,
        { programId: SPL_TOKEN_PROGRAM },
        { encoding: "jsonParsed" },
      ]),
      rpc<{ value: ParsedTokenAccount[] }>("getTokenAccountsByOwner", [
        address,
        { programId: TOKEN_2022_PROGRAM },
        { encoding: "jsonParsed" },
      ]).catch(() => ({ value: [] as ParsedTokenAccount[] })),
    ]);

    const solBalance = (balRes?.value || 0) / 1_000_000_000;

    // Aggregate non-zero fungible holdings (skip likely 1/1 NFTs)
    const agg = new Map<
      string,
      { balance: number; program: "spl-token" | "spl-token-2022" }
    >();

    const ingest = (
      accounts: ParsedTokenAccount[],
      program: "spl-token" | "spl-token-2022"
    ) => {
      for (const acc of accounts) {
        const info = acc.account?.data?.parsed?.info;
        const mint = info?.mint;
        const amt = info?.tokenAmount?.uiAmount ?? 0;
        const decimals = info?.tokenAmount?.decimals ?? 0;
        if (!mint || amt <= 0) continue;
        if (decimals === 0 && amt === 1) continue;
        const prev = agg.get(mint);
        agg.set(mint, { balance: (prev?.balance || 0) + amt, program });
      }
    };

    ingest(splRes?.value || [], "spl-token");
    ingest(t22Res?.value || [], "spl-token-2022");

    const allMints = Array.from(agg.keys()).slice(0, 50);

    const [cgMap, mintInfosRes, walletPnl] = await Promise.all([
      fetchCgMulti([WSOL_MINT, ...allMints]),
      allMints.length > 0
        ? rpc<{ value: ParsedMintAccount[] }>("getMultipleAccounts", [
            allMints,
            { encoding: "jsonParsed" },
          ])
        : Promise.resolve({ value: [] as ParsedMintAccount[] }),
      fetchWalletPnl(address, true),
    ]);

    const solPrice = Number(cgMap.get(WSOL_MINT)?.price_usd || 0) || null;
    const solValueUsd = solPrice !== null ? solBalance * solPrice : null;

    const holdings: WalletHolding[] = allMints.map((mint, idx) => {
      const entry = agg.get(mint)!;
      const cg = cgMap.get(mint);
      const mintInfo = mintInfosRes?.value?.[idx]?.data?.parsed?.info;

      const priceUsd = cg?.price_usd ? Number(cg.price_usd) : null;
      const valueUsd =
        priceUsd !== null && Number.isFinite(priceUsd)
          ? entry.balance * priceUsd
          : null;
      const liquidityUsd = cg?.total_reserve_in_usd
        ? Number(cg.total_reserve_in_usd)
        : null;

      const isStable = KNOWN_STABLECOINS.has(mint);
      const hasMintAuth = Boolean(mintInfo?.mintAuthority);
      const hasFreezeAuth = Boolean(mintInfo?.freezeAuthority);
      const extensions = (mintInfo?.extensions || [])
        .map((e) => e.extension || "")
        .filter(Boolean);
      const hasPermDelegate = extensions.includes("permanentDelegate");
      const hasTransferFee = extensions.includes("transferFeeConfig");

      let score = 100;
      const flags: string[] = [];

      if (isStable) {
        flags.push("Issuer-managed stablecoin");
      } else {
        if (hasMintAuth) {
          score -= 35;
          flags.push("Mint authority active");
        }
        if (hasFreezeAuth) {
          score -= 35;
          flags.push("Freeze authority active");
        }
      }
      if (hasPermDelegate) {
        score -= 45;
        flags.push("Token-2022 permanent delegate");
      }
      if (hasTransferFee) {
        score -= 15;
        flags.push("Transfer fee extension");
      }

      const isDust =
        (valueUsd !== null && valueUsd < 1) ||
        (priceUsd === null && (liquidityUsd === null || liquidityUsd < 1000));

      if (liquidityUsd === null || liquidityUsd < 5_000) {
        score -= 30;
        flags.push(
          liquidityUsd === null ? "Unindexed / no active DEX pool" : "Thin liquidity (<$5K)"
        );
      } else if (liquidityUsd < 50_000) {
        score -= 15;
        flags.push("Modest liquidity (<$50K)");
      }

      score = Math.max(0, Math.min(100, score));
      const verdict: WalletHolding["verdict"] =
        score >= 80 ? "SAFE" : score >= 50 ? "CAUTION" : "HIGH_RISK";

      return {
        mint,
        symbol: cg?.symbol || `${mint.slice(0, 4)}`,
        name: cg?.name || `Unknown (${mint.slice(0, 4)}...${mint.slice(-4)})`,
        imageUrl: cg?.image_url || null,
        program: entry.program,
        balance: entry.balance,
        priceUsd,
        valueUsd,
        liquidityUsd,
        score,
        verdict,
        flags,
        isDust,
      };
    });

    // Sort: priced holdings by USD descending, then high-risk unpriced
    holdings.sort((a, b) => {
      const av = a.valueUsd ?? -1;
      const bv = b.valueUsd ?? -1;
      if (av !== bv) return bv - av;
      return a.score - b.score;
    });

    const tokensUsd = holdings.reduce((acc, h) => acc + (h.valueUsd || 0), 0);
    const totalValueUsd = (solValueUsd || 0) + tokensUsd;
    const atRiskUsd = holdings
      .filter((h) => h.verdict !== "SAFE")
      .reduce((acc, h) => acc + (h.valueUsd || 0), 0);

    const safeCount = holdings.filter((h) => h.verdict === "SAFE").length;
    const cautionCount = holdings.filter((h) => h.verdict === "CAUTION").length;
    const highRiskCount = holdings.filter((h) => h.verdict === "HIGH_RISK").length;
    const dustCount = holdings.filter((h) => h.isDust).length;

    // Weighted health score (native SOL counts as 100)
    let healthScore = 100;
    if (totalValueUsd > 0) {
      const weighted =
        (solValueUsd || 0) * 100 +
        holdings.reduce((acc, h) => acc + (h.valueUsd || 0) * h.score, 0);
      healthScore = Math.round(weighted / totalValueUsd);
    } else if (holdings.length > 0) {
      healthScore = Math.round(
        holdings.reduce((acc, h) => acc + h.score, 0) / holdings.length
      );
    }

    return NextResponse.json({
      address,
      scannedAt: new Date().toISOString(),
      solBalance,
      solPrice,
      solValueUsd,
      totalValueUsd,
      atRiskUsd,
      healthScore,
      totalTokenCount: agg.size,
      scannedTokenCount: holdings.length,
      counts: { safeCount, cautionCount, highRiskCount, dustCount },
      pnl: walletPnl,
      holdings,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to scan wallet.";
    return NextResponse.json(
      { error: `Wallet scan failed: ${msg}` },
      { status: 502 }
    );
  }
}
