import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

function shortAddr(s: string, head = 6, tail = 6) {
  if (!s || s.length <= head + tail + 3) return s || "—";
  return `${s.slice(0, head)}...${s.slice(-tail)}`;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const name = (sp.get("name") || "Veto Token").slice(0, 32);
  const symbol = (sp.get("symbol") || "TOKEN").toUpperCase().slice(0, 12);
  const mint = (sp.get("mint") || "").trim();
  const supply = (sp.get("supply") || "1,000,000,000").slice(0, 24);
  const network = sp.get("network") === "devnet" ? "DEVNET" : "MAINNET";
  const sig = (sp.get("sig") || "").trim();
  const image = (sp.get("image") || "").trim();
  const dateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #111116 0%, #1B1730 55%, #141418 100%)",
          color: "#FFFFFF",
          padding: "48px 56px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top Row: Brand + Seal */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "#AB9FF2",
                color: "#141416",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: "24px",
              }}
            >
              V.
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "14px",
                  letterSpacing: "0.18em",
                  color: "#AB9FF2",
                  fontWeight: 800,
                }}
              >
                VETO VERIFIED LAUNCH CERTIFICATE
              </span>
              <span style={{ fontSize: "13px", color: "rgba(255,255,255,0.55)" }}>
                On-Chain Anti-Rug Proof · Issued {dateStr}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                padding: "8px 18px",
                borderRadius: "999px",
                background:
                  network === "DEVNET"
                    ? "rgba(171,159,242,0.18)"
                    : "rgba(16,185,129,0.18)",
                border:
                  network === "DEVNET"
                    ? "1px solid rgba(171,159,242,0.5)"
                    : "1px solid rgba(16,185,129,0.5)",
                color: network === "DEVNET" ? "#D6CEFF" : "#6EE7B7",
                fontSize: "14px",
                fontWeight: 800,
                letterSpacing: "0.08em",
              }}
            >
              SOLANA {network}
            </div>
            <div
              style={{
                padding: "8px 18px",
                borderRadius: "999px",
                background: "#10B981",
                color: "#06281E",
                fontSize: "14px",
                fontWeight: 900,
                letterSpacing: "0.06em",
              }}
            >
              RUG-PROOF VERIFIED
            </div>
          </div>
        </div>

        {/* Center: Token Identity */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "28px",
            marginTop: "10px",
          }}
        >
          {image ? (
            <img
              src={image}
              width={112}
              height={112}
              style={{
                borderRadius: "28px",
                border: "3px solid rgba(171,159,242,0.55)",
                objectFit: "cover",
              }}
            />
          ) : (
            <div
              style={{
                width: "112px",
                height: "112px",
                borderRadius: "28px",
                background: "linear-gradient(135deg, #6B5CE7, #AB9FF2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "44px",
                fontWeight: 900,
                color: "#FFFFFF",
              }}
            >
              {symbol.slice(0, 2)}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "16px" }}>
              <span
                style={{
                  fontSize: "52px",
                  fontWeight: 900,
                  letterSpacing: "-0.03em",
                  lineHeight: 1.05,
                }}
              >
                {name}
              </span>
              <span
                style={{
                  fontSize: "30px",
                  fontWeight: 800,
                  color: "#AB9FF2",
                }}
              >
                ${symbol}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                gap: "28px",
                fontSize: "18px",
                color: "rgba(255,255,255,0.72)",
              }}
            >
              <span>Fixed Supply: {supply}</span>
              {mint ? <span>Mint: {shortAddr(mint, 8, 8)}</span> : null}
              {sig ? <span>Tx: {shortAddr(sig, 6, 6)}</span> : null}
            </div>
          </div>
        </div>

        {/* Guarantees Grid */}
        <div
          style={{
            display: "flex",
            gap: "16px",
          }}
        >
          {[
            "Mint Authority Revoked",
            "Freeze Authority Disabled",
            "Immutable Metaplex PDA",
            "On-Chain Veto Stamp",
          ].map((label) => (
            <div
              key={label}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "16px 18px",
                borderRadius: "18px",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                fontSize: "15px",
                fontWeight: 700,
                color: "#E8E4FF",
              }}
            >
              <span style={{ color: "#34D399", fontSize: "18px", fontWeight: 900 }}>
                ✓
              </span>
              <span>{label}</span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: "18px",
            fontSize: "15px",
            color: "rgba(255,255,255,0.55)",
          }}
        >
          <span>mintcheck-solana.vercel.app/launch</span>
          <span style={{ color: "#AB9FF2", fontWeight: 700 }}>
            Verify live at /check/{mint ? shortAddr(mint, 6, 6) : "mint"}
          </span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
