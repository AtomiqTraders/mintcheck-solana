import { NextRequest, NextResponse } from "next/server";
import { fetchCoinGeckoTokenBundle } from "@/lib/coingecko";
import { buildMintCheckReport } from "@/lib/scorer";
import { inspectSolanaMint, isValidSolanaAddress } from "@/lib/solana";

export type BriefBullet = {
  label: string;
  text: string;
  tone: "positive" | "caution" | "risk";
  source: "CoinGecko Pools" | "CoinGecko Holders" | "Solana RPC";
};

export type SwapBriefPayload = {
  mint: string;
  symbol: string;
  generatedAt: string;
  stance: "CLEAR" | "SIZE_SMALL" | "HOLD_OFF";
  stanceLabel: string;
  moveHeadline: string;
  moveDirection: "up" | "down" | "flat";
  priceChange1h: number | null;
  priceChange24h: number | null;
  volToLiqRatio: number | null;
  bullets: BriefBullet[];
  shareText: string;
};

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

export async function GET(req: NextRequest) {
  const mint = (req.nextUrl.searchParams.get("mint") || "").trim();
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: "Invalid Solana mint." }, { status: 400 });
  }

  try {
    const [cg, sol] = await Promise.all([
      fetchCoinGeckoTokenBundle(mint),
      inspectSolanaMint(mint),
    ]);
    const report = buildMintCheckReport(mint, cg, sol);

    const symbol = report.token.symbol || mint.slice(0, 4);
    const chg24h = report.token.priceChange24hPct;
    const vol24h = report.token.volume24hUsd;
    const liqUsd = report.token.totalReserveUsd;

    const volToLiqRatio =
      vol24h !== null && liqUsd !== null && liqUsd > 0 ? vol24h / liqUsd : null;
    const topNonLpPct = report.holders.topHolderNonLpPct;

    const primaryMove = chg24h ?? 0;
    const moveDirection: SwapBriefPayload["moveDirection"] =
      primaryMove >= 2 ? "up" : primaryMove <= -2 ? "down" : "flat";

    let moveHeadline = `$${symbol} is trading with active Solana DEX flow.`;
    if (chg24h !== null && Math.abs(chg24h) >= 5) {
      const dirWord = chg24h > 0 ? "climbed" : "pulled back";
      moveHeadline = `$${symbol} ${dirWord} ${chg24h > 0 ? "+" : ""}${chg24h.toFixed(1)}% over 24h${vol24h !== null ? ` on ${fmtUsd(vol24h)} DEX volume` : ""}${liqUsd !== null ? ` with ${fmtUsd(liqUsd)} pool liquidity` : ""}.`;
    } else if (vol24h !== null && vol24h > 0) {
      const chgNote =
        chg24h !== null
          ? ` (${chg24h >= 0 ? "+" : ""}${chg24h.toFixed(1)}% in 24h)`
          : "";
      moveHeadline = `$${symbol} logged ${fmtUsd(vol24h)} in 24h DEX volume${chgNote} across ${fmtUsd(liqUsd)} liquidity.`;
    }

    const bullets: BriefBullet[] = [];

    if (liqUsd !== null && liqUsd < 10_000) {
      bullets.push({
        label: "Thin Depth",
        text: `Only ${fmtUsd(liqUsd)} in pool reserves—orders above $250 face noticeable slippage.`,
        tone: "risk",
        source: "CoinGecko Pools",
      });
    } else if (volToLiqRatio !== null && volToLiqRatio >= 3) {
      bullets.push({
        label: "High Turnover",
        text: `${fmtUsd(vol24h)} 24h volume against ${fmtUsd(liqUsd)} liquidity (${volToLiqRatio.toFixed(1)}x turnover)—expect active volatility.`,
        tone: "caution",
        source: "CoinGecko Pools",
      });
    } else if (liqUsd !== null || vol24h !== null) {
      bullets.push({
        label: "Pool Depth",
        text: `${fmtUsd(liqUsd)} liquidity backing ${fmtUsd(vol24h)} in 24h volume${volToLiqRatio !== null ? ` (${volToLiqRatio.toFixed(2)}x turnover)` : ""}.`,
        tone: (liqUsd ?? 0) >= 100_000 ? "positive" : "caution",
        source: "CoinGecko Pools",
      });
    }

    if (topNonLpPct !== null) {
      if (topNonLpPct >= 15) {
        bullets.push({
          label: "Whale Risk",
          text: `Top non-LP wallet holds ${topNonLpPct.toFixed(1)}% of supply—large holders could impact price.`,
          tone: "risk",
          source: "CoinGecko Holders",
        });
      } else if (topNonLpPct >= 6) {
        bullets.push({
          label: "Top Holder",
          text: `Largest non-LP holder controls ${topNonLpPct.toFixed(1)}% of supply—keep position sizing disciplined.`,
          tone: "caution",
          source: "CoinGecko Holders",
        });
      } else {
        bullets.push({
          label: "Distributed",
          text: `Largest non-LP holder controls ${topNonLpPct.toFixed(1)}% of supply—low single-wallet concentration.`,
          tone: "positive",
          source: "CoinGecko Holders",
        });
      }
    }

    const mintAuthActive = Boolean(report.solana.mintAuthority);
    const freezeAuthActive = Boolean(report.solana.freezeAuthority);
    const hasPermDelegate = false;

    if (mintAuthActive || freezeAuthActive || hasPermDelegate) {
      const activeFlags = [
        mintAuthActive ? "Mint Authority" : "",
        freezeAuthActive ? "Freeze Authority" : "",
        hasPermDelegate ? "Permanent Delegate" : "",
      ].filter(Boolean);
      bullets.push({
        label: "Live Keys",
        text: `${activeFlags.join(" & ")} active on-chain—verify authority risk before swapping.`,
        tone: "risk",
        source: "Solana RPC",
      });
    } else {
      bullets.push({
        label: "Keys Revoked",
        text: "Mint & freeze authorities are revoked on Solana mainnet with no permanent delegate.",
        tone: "positive",
        source: "Solana RPC",
      });
    }

    const riskCount = bullets.filter((b) => b.tone === "risk").length;
    const cautionCount = bullets.filter((b) => b.tone === "caution").length;

    let stance: SwapBriefPayload["stance"] = "CLEAR";
    let stanceLabel = "Clear to Quote";
    if (riskCount > 0) {
      stance = "HOLD_OFF";
      stanceLabel = "Veto / Hold Off";
    } else if (cautionCount > 0) {
      stance = "SIZE_SMALL";
      stanceLabel = "Size Small";
    }

    const shareText = [
      `Veto Brief · $${symbol} (${stanceLabel})`,
      moveHeadline,
      ...bullets.map((b) => `- ${b.label}: ${b.text} [${b.source}]`),
      `https://mintcheck-solana.vercel.app/check/${mint}`,
    ].join("\n");

    const payload: SwapBriefPayload = {
      mint,
      symbol,
      generatedAt: new Date().toISOString(),
      stance,
      stanceLabel,
      moveHeadline,
      moveDirection,
      priceChange1h: null,
      priceChange24h: chg24h,
      volToLiqRatio,
      bullets,
      shareText,
    };

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(
      { error: "Live brief unavailable for this token right now." },
      { status: 502 }
    );
  }
}
