import { NextRequest, NextResponse } from "next/server";
import { fetchCoinGeckoTokenBundle } from "@/lib/coingecko";
import { buildMintCheckReport } from "@/lib/scorer";
import { inspectSolanaMint, isValidSolanaAddress } from "@/lib/solana";
import { enrichHoldersFromRpc } from "@/lib/rpcHolders";

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get("mint")?.trim();

  if (!mint) {
    return NextResponse.json(
      { error: "Missing ?mint=<solana_token_address> query parameter" },
      { status: 400 }
    );
  }

  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: "Invalid Solana token mint address" },
      { status: 400 }
    );
  }

  try {
    const [cg, solana] = await Promise.all([
      fetchCoinGeckoTokenBundle(mint),
      inspectSolanaMint(mint),
    ]);

    if (!cg.tokenData && !solana.validMint) {
      return NextResponse.json(
        {
          error:
            "Token not found on CoinGecko Solana onchain index or Solana mainnet RPC.",
        },
        { status: 404 }
      );
    }

    const report = buildMintCheckReport(mint, cg, solana);
    await enrichHoldersFromRpc(mint, report);
    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to inspect Solana token",
      },
      { status: 500 }
    );
  }
}
