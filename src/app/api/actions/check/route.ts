import { NextRequest, NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { ACTION_HEADERS } from "@/lib/blinkHeaders";
import { fetchCoinGeckoTokenBundle } from "@/lib/coingecko";
import { buildMintCheckReport } from "@/lib/scorer";
import { inspectSolanaMint, isValidSolanaAddress } from "@/lib/solana";

const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);
const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

function fmtUsdShort(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: ACTION_HEADERS });
}

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const fallbackIcon = `${origin}/icon.svg`;
  const mint = req.nextUrl.searchParams.get("mint")?.trim();

  if (!mint) {
    return NextResponse.json(
      {
        type: "action",
        icon: fallbackIcon,
        title: "Veto — Pre-Swap Solana Token Safety",
        description:
          "Paste any Solana token mint to verify mint/freeze authorities, pool liquidity, and whale concentration (Powered by Coingecko API + Solana RPC).",
        label: "Check Token",
        links: {
          actions: [
            {
              label: "Record Onchain Safety Receipt",
              href: `${origin}/api/actions/check?mint={mint}`,
              parameters: [
                {
                  name: "mint",
                  label: "Paste Solana Token Mint Address",
                  required: true,
                },
              ],
            },
          ],
        },
      },
      { headers: ACTION_HEADERS }
    );
  }

  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { message: "Invalid Solana token mint address" },
      { status: 400, headers: ACTION_HEADERS }
    );
  }

  try {
    const [cg, solana] = await Promise.all([
      fetchCoinGeckoTokenBundle(mint),
      inspectSolanaMint(mint),
    ]);
    const report = buildMintCheckReport(mint, cg, solana);

    const icon =
      report.token.imageUrl && report.token.imageUrl.startsWith("https://")
        ? report.token.imageUrl
        : fallbackIcon;

    const mintAuthLabel = report.solana.mintAuthority ? "ACTIVE" : "Revoked";
    const freezeAuthLabel = report.solana.freezeAuthority ? "ACTIVE" : "Revoked";
    const whaleLabel =
      report.holders.topHolderNonLpPct !== null
        ? `${report.holders.topHolderNonLpPct.toFixed(1)}%`
        : "N/A";

    return NextResponse.json(
      {
        type: "action",
        icon,
        title: `Veto: ${report.token.symbol} — ${report.verdict.replace("_", " ")} (${report.score}/100)`,
        description: `${report.headline}. Liquidity: ${fmtUsdShort(report.token.totalReserveUsd)} | Mint Auth: ${mintAuthLabel} | Freeze Auth: ${freezeAuthLabel} | Top Non-LP Whale: ${whaleLabel}. Data powered by Coingecko API & Solana RPC.`,
        label: `Sign ${report.verdict.replace("_", " ")} Receipt`,
        links: {
          actions: [
            {
              type: "transaction",
              label: `Attest ${report.token.symbol} (${report.score}/100) Onchain`,
              href: `${origin}/api/actions/check/${encodeURIComponent(mint)}`,
            },
          ],
        },
      },
      { headers: ACTION_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Failed to inspect token",
      },
      { status: 500, headers: ACTION_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get("mint")?.trim();

  if (!mint || !isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { message: "Missing or invalid Solana token mint address" },
      { status: 400, headers: ACTION_HEADERS }
    );
  }

  let accountStr = "";
  try {
    const body = (await req.json()) as { account?: string };
    accountStr = body.account?.trim() || "";
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON body" },
      { status: 400, headers: ACTION_HEADERS }
    );
  }

  if (!accountStr || !isValidSolanaAddress(accountStr)) {
    return NextResponse.json(
      { message: "Valid signer 'account' public key is required" },
      { status: 400, headers: ACTION_HEADERS }
    );
  }

  try {
    const [cg, solana] = await Promise.all([
      fetchCoinGeckoTokenBundle(mint),
      inspectSolanaMint(mint),
    ]);
    const report = buildMintCheckReport(mint, cg, solana);

    const payer = new PublicKey(accountStr);
    const connection = new Connection(
      process.env.SOLANA_RPC_URL || DEFAULT_RPC,
      "confirmed"
    );
    const { blockhash } = await connection.getLatestBlockhash("confirmed");

    const memoText = `Veto|mint=${mint}|sym=${report.token.symbol}|verdict=${report.verdict}|score=${report.score}|liq=${Math.round(report.token.totalReserveUsd ?? 0)}|ts=${report.checkedAt}`;

    const ix = new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
      data: Buffer.from(memoText, "utf-8"),
    });

    const tx = new Transaction({
      feePayer: payer,
      recentBlockhash: blockhash,
    }).add(ix);

    const rawTx = await tx.serialize({ requireAllSignatures: false, verifySignatures: false });
    const serialized = Buffer.from(rawTx).toString("base64");

    return NextResponse.json(
      {
        type: "transaction",
        transaction: serialized,
        message: `Veto ${report.verdict.replace("_", " ")} (${report.score}/100) for ${report.token.symbol} — records a zero-transfer Solana Memo receipt.`,
      },
      { headers: ACTION_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : "Failed to build Solana Action transaction",
      },
      { status: 500, headers: ACTION_HEADERS }
    );
  }
}
