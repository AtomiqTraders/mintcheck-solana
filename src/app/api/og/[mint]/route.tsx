import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { fetchCoinGeckoTokenBundle } from "@/lib/coingecko";
import { buildMintCheckReport } from "@/lib/scorer";
import { inspectSolanaMint, isValidSolanaAddress } from "@/lib/solana";

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ mint: string }> }
) {
  const { mint: raw } = await params;
  const mint = decodeURIComponent(raw).trim();

  let title = "Veto — Solana Token Safety";
  let symbol = "SOLANA";
  let verdict = "LIVE AUDIT";
  let score = 100;
  let badgeBg = "#E9E3FF";
  let badgeColor = "#4C3DC9";
  let barColor = "#AB9FF2";
  let liq = "Live DEX";
  let vol = "24h Flow";
  let auth = "RPC Checked";
  let whale = "Ex-LP";
  let summary = "Pre-swap Solana token safety verdicts powered by CoinGecko API and direct Solana RPC.";

  if (isValidSolanaAddress(mint)) {
    try {
      const [cg, sol] = await Promise.all([
        fetchCoinGeckoTokenBundle(mint),
        inspectSolanaMint(mint),
      ]);
      const r = buildMintCheckReport(mint, cg, sol);
      title = r.token.name.slice(0, 26);
      symbol = `$${r.token.symbol.toUpperCase().slice(0, 12)}`;
      verdict = r.verdict.replace("_", " ");
      score = r.score;
      liq = fmtUsd(r.token.totalReserveUsd);
      vol = fmtUsd(r.token.volume24hUsd);
      auth = r.solana.mintAuthority || r.solana.freezeAuthority ? "ACTIVE" : "REVOKED";
      whale = r.holders.topHolderNonLpPct !== null ? `${r.holders.topHolderNonLpPct.toFixed(1)}%` : "N/A";
      summary = r.summary.slice(0, 130);

      if (r.verdict === "SAFE") {
        badgeBg = "#D1FAE5"; badgeColor = "#047857"; barColor = "#10B981";
      } else if (r.verdict === "CAUTION") {
        badgeBg = "#FEF3C7"; badgeColor = "#B45309"; barColor = "#F59E0B";
      } else {
        badgeBg = "#FFE4E6"; badgeColor = "#BE123C"; barColor = "#F43F5E";
      }
    } catch {}
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F5F2FF",
          padding: "48px",
          fontFamily: "sans-serif",
          color: "#141416",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "14px",
                background: "#AB9FF2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 900,
              }}
            >
              V.
            </div>
            <span style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-0.04em" }}>veto</span>
          </div>
          <div
            style={{
              display: "flex",
              background: "#141416",
              color: "#FFFFFF",
              padding: "10px 20px",
              borderRadius: "999px",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            Solana Pre-Swap Audit
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#FFFFFF",
            borderRadius: "36px",
            padding: "40px",
            border: "2px solid rgba(20,20,22,0.06)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "52px", fontWeight: 900, letterSpacing: "-0.04em" }}>{title}</span>
              <span style={{ fontSize: "24px", fontWeight: 700, color: "#6B5CE7", marginTop: "4px" }}>
                {isValidSolanaAddress(mint) ? `${symbol} · ${mint.slice(0, 6)}...${mint.slice(-4)}` : "SOLANA MAINNET · INSTANT TOKEN AUDIT"}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
              }}
            >
              <div
                style={{
                  display: "flex",
                  background: badgeBg,
                  color: badgeColor,
                  padding: "12px 26px",
                  borderRadius: "999px",
                  fontSize: "26px",
                  fontWeight: 900,
                }}
              >
                {verdict} · {score}/100
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              width: "100%",
              height: "16px",
              borderRadius: "999px",
              background: "#F5F2FF",
              marginTop: "26px",
              overflow: "hidden",
            }}
          >
            <div style={{ width: `${score}%`, height: "100%", background: barColor, borderRadius: "999px" }} />
          </div>

          <span style={{ fontSize: "22px", color: "#45454D", marginTop: "22px", lineHeight: 1.4 }}>
            {summary}
          </span>

          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "28px", paddingTop: "22px", borderTop: "2px solid #F3F2F8" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", color: "#71717A", fontWeight: 700 }}>LIQUIDITY</span>
              <span style={{ fontSize: "26px", fontWeight: 800 }}>{liq}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", color: "#71717A", fontWeight: 700 }}>24H VOLUME</span>
              <span style={{ fontSize: "26px", fontWeight: 800 }}>{vol}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", color: "#71717A", fontWeight: 700 }}>AUTHORITIES</span>
              <span style={{ fontSize: "26px", fontWeight: 800 }}>{auth}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", color: "#71717A", fontWeight: 700 }}>TOP WHALE</span>
              <span style={{ fontSize: "26px", fontWeight: 800 }}>{whale}</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", color: "#52525B", fontWeight: 600 }}>
          <span>mintcheck-solana.vercel.app</span>
          <span>Powered by Coingecko API · Solana RPC</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
