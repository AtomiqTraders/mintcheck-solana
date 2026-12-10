import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

export type WalletTag = {
  isFresh: boolean;
  isCreator: boolean;
  txCount: number | null;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      mint?: string;
      addresses?: string[];
      creatorAddress?: string | null;
    };

    const mint = typeof body.mint === "string" ? body.mint.trim() : "";
    const rawAddrs = Array.isArray(body.addresses) ? body.addresses : [];
    const addresses = Array.from(
      new Set(rawAddrs.filter((a) => typeof a === "string" && isValidSolanaAddress(a)))
    ).slice(0, 10);

    if (addresses.length === 0) {
      return NextResponse.json({ tags: {} });
    }

    const batch: Array<Record<string, unknown>> = [];
    if (isValidSolanaAddress(mint)) {
      batch.push({
        jsonrpc: "2.0",
        id: "mint",
        method: "getAccountInfo",
        params: [mint, { encoding: "jsonParsed" }],
      });
    }

    for (const addr of addresses) {
      batch.push({
        jsonrpc: "2.0",
        id: addr,
        method: "getSignaturesForAddress",
        params: [addr, { limit: 12 }],
      });
    }

    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batch),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ tags: {} });
    }

    const results = (await res.json()) as Array<{
      id?: string;
      result?: unknown;
    }>;

    let mintAuthority: string | null =
      body.creatorAddress && isValidSolanaAddress(body.creatorAddress)
        ? body.creatorAddress
        : null;

    const mintRes = results.find((r) => r.id === "mint") as
      | {
          result?: {
            value?: {
              data?: {
                parsed?: { info?: { mintAuthority?: string | null } };
              };
            };
          };
        }
      | undefined;

    const onChainAuth = mintRes?.result?.value?.data?.parsed?.info?.mintAuthority;
    if (!mintAuthority && typeof onChainAuth === "string") {
      mintAuthority = onChainAuth;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const tags: Record<string, WalletTag> = {};

    for (const addr of addresses) {
      const r = results.find((item) => item.id === addr);
      const sigs = Array.isArray(r?.result)
        ? (r.result as Array<{ blockTime?: number | null }>)
        : null;

      const txCount = sigs ? sigs.length : null;
      const oldestBlockTime =
        sigs && sigs.length > 0 ? sigs[sigs.length - 1]?.blockTime ?? null : null;
      const isRecentWallet =
        oldestBlockTime !== null && nowSec - oldestBlockTime < 48 * 3600;
      const isFresh =
        txCount !== null && txCount < 12 && (txCount <= 5 || isRecentWallet);

      tags[addr] = {
        isFresh,
        isCreator: Boolean(mintAuthority && addr === mintAuthority),
        txCount,
      };
    }

    return NextResponse.json({ tags });
  } catch {
    return NextResponse.json({ tags: {} });
  }
}
