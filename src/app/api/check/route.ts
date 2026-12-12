import { NextRequest, NextResponse } from "next/server";
import { fetchCoinGeckoTokenBundle } from "@/lib/coingecko";
import { buildMintCheckReport } from "@/lib/scorer";
import { inspectSolanaMint, isValidSolanaAddress } from "@/lib/solana";
import { enrichHoldersFromRpc } from "@/lib/rpcHolders";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const DEVNET_RPC = "https://api.devnet.solana.com";

type LaunchMetaRow = {
  name: string;
  symbol: string;
  network: string;
  image_url: string | null;
  description: string | null;
  website: string | null;
  twitter: string | null;
  telegram: string | null;
  discord: string | null;
};

function cleanHandle(val: string | null, kind: "x" | "tg"): string | null {
  if (!val) return null;
  const s = val.trim();
  if (!s) return null;
  if (kind === "x") {
    return s
      .replace(/^https?:\/\/(www\.)?(x\.com|twitter\.com)\//i, "")
      .replace(/^@/, "")
      .split(/[/?#]/)[0] || null;
  }
  return s
    .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0] || null;
}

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
    const [cg, mainnetSolana] = await Promise.all([
      fetchCoinGeckoTokenBundle(mint),
      inspectSolanaMint(mint),
    ]);

    let solana = mainnetSolana;
    let isDevnet = false;

    if (!cg.tokenData && !mainnetSolana.validMint) {
      const devnetSolana = await inspectSolanaMint(mint, DEVNET_RPC);
      if (devnetSolana.validMint) {
        solana = devnetSolana;
        isDevnet = true;
      } else {
        return NextResponse.json(
          {
            error:
              "Token not found on CoinGecko, Solana Mainnet RPC, or Solana Devnet RPC.",
          },
          { status: 404 }
        );
      }
    }

    const report = buildMintCheckReport(mint, cg, solana);

    if (!isDevnet) {
      await enrichHoldersFromRpc(mint, report);
    }

    // Enrich with Veto Safe Launch record (name, logo, and post-launch editable socials)
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data } = await supabase
        .from("veto_launches")
        .select(
          "name,symbol,network,image_url,description,website,twitter,telegram,discord"
        )
        .eq("mint_address", mint)
        .maybeSingle();

      const row = data as LaunchMetaRow | null;
      if (row) {
        if (!cg.tokenData) {
          report.token.name = row.name || report.token.name;
          report.token.symbol = row.symbol || report.token.symbol;
        }
        if (!report.token.imageUrl) {
          report.token.imageUrl =
            row.image_url ||
            `${req.nextUrl.origin}/api/launch/icon?s=${encodeURIComponent(
              row.symbol || "VETO"
            )}&bg=6B5CE7`;
        }
        if (row.website && !report.token.websites.includes(row.website)) {
          report.token.websites = [row.website, ...report.token.websites];
        }
        const xHandle = cleanHandle(row.twitter, "x");
        if (xHandle && !report.token.twitterHandle) {
          report.token.twitterHandle = xHandle;
        }
        const tgHandle = cleanHandle(row.telegram, "tg");
        if (tgHandle && !report.token.telegramHandle) {
          report.token.telegramHandle = tgHandle;
        }
        if (row.discord && !report.token.discordUrl) {
          report.token.discordUrl = row.discord;
        }
        report.checks.unshift({
          id: "veto-safe-launch",
          label: "Veto Safe Launch Verified",
          status: "pass",
          value: row.network === "devnet" ? "Devnet Launch" : "Mainnet Launch",
          explanation:
            row.description ||
            "Launched via Veto Safe Launch with Mint Authority revoked, Freeze Authority disabled, and immutable Metaplex metadata.",
          source: "Veto Launch Registry",
        });
      }
    }

    if (isDevnet) {
      report.headline = `[DEVNET] ${report.headline}`;
      report.summary = `Audited on Solana Devnet RPC. ${report.summary}`;
      report.checks.unshift({
        id: "solana-devnet",
        label: "Solana Devnet Token",
        status: "info",
        value: "Devnet",
        explanation:
          "This mint exists on Solana Devnet (test network). Authority checks are verified live on Devnet RPC; DEX liquidity data is mainnet-only.",
        source: "Solana Devnet RPC",
      });
    }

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
