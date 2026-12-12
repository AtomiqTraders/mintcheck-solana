import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import sharp from "sharp";

function shortAddr(s: string, head = 6, tail = 6) {
  if (!s || s.length <= head + tail + 3) return s || "N/A";
  return `${s.slice(0, head)}...${s.slice(-tail)}`;
}

async function toPngDataUri(url: string): Promise<string> {
  if (!/^https?:\/\//i.test(url)) return "";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    const png = await sharp(buf)
      .resize(200, 200, { fit: "cover" })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return "";
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mint = (sp.get("mint") || "").trim();
  const name = (sp.get("name") || "Solana Token").slice(0, 32);
  const symbol = (sp.get("symbol") || "SOL").toUpperCase().slice(0, 12);
  const scoreRaw = Number(sp.get("score"));
  const hasScore = Number.isFinite(scoreRaw) && sp.has("score");
  const score = hasScore ? Math.max(0, Math.min(100, Math.round(scoreRaw))) : null;
  const risk = (sp.get("risk") || (score !== null ? (score >= 80 ? "LOW RISK" : score >= 55 ? "MEDIUM RISK" : "HIGH RISK") : "LIVE AUDIT")).toUpperCase();
  const liq = (sp.get("liq") || "Live RPC").slice(0, 20);
  const network = sp.get("network") === "devnet" ? "DEVNET" : "MAINNET";
  const vetoVerified = sp.get("veto") === "1";
  const rawImage = (sp.get("image") || "").trim();

  const logoDataUri = rawImage ? await toPngDataUri(rawImage) : "";

  const isLow = risk.includes("LOW") || (score !== null && score >= 80);
  const isHigh = risk.includes("HIGH") || (score !== null && score < 55);
  const badgeBg = isLow ? "#10B981" : isHigh ? "#EF4444" : "#F59E0B";
  const badgeFg = isLow ? "#052E21" : "#FFFFFF";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#12111C",
          backgroundImage:
            "linear-gradient(135deg, #101016 0%, #1F193A 55%, #121218 100%)",
          color: "#FFFFFF",
          padding: "48px 56px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "14px",
                backgroundColor: "#B7AAFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                <path
                  d="M6.5 8.5L13.2 24H16.8L23.5 8.5H19.4L15 19.3L10.6 8.5H6.5Z"
                  fill="#141416"
                />
                <circle cx="24.5" cy="22.3" r="2.2" fill="#141416" />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: "20px", fontWeight: 900, color: "#FFFFFF" }}>
                veto
              </div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#AB9FF2" }}>
                {`SOLANA ${network} SECURITY AUDIT`}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "10px" }}>
            {vetoVerified ? (
              <div
                style={{
                  display: "flex",
                  padding: "8px 18px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(171,159,242,0.2)",
                  border: "1px solid rgba(171,159,242,0.5)",
                  color: "#DDD6FE",
                  fontSize: "14px",
                  fontWeight: 800,
                }}
              >
                VETO SAFE LAUNCH
              </div>
            ) : null}
            <div
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: "999px",
                backgroundColor: badgeBg,
                color: badgeFg,
                fontSize: "15px",
                fontWeight: 900,
              }}
            >
              {risk}
            </div>
          </div>
        </div>

        {/* Center: Token + Score */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            gap: "32px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "26px" }}>
            {logoDataUri ? (
              <img
                src={logoDataUri}
                width={116}
                height={116}
                style={{
                  borderRadius: "28px",
                  border: "3px solid rgba(171,159,242,0.55)",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                style={{
                  width: "116px",
                  height: "116px",
                  borderRadius: "28px",
                  backgroundColor: "#6B5CE7",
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

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "14px" }}>
                <div style={{ fontSize: "48px", fontWeight: 900, color: "#FFFFFF" }}>
                  {name}
                </div>
                <div style={{ fontSize: "28px", fontWeight: 800, color: "#AB9FF2" }}>
                  {`$${symbol}`}
                </div>
              </div>
              <div style={{ fontSize: "18px", color: "rgba(255,255,255,0.68)" }}>
                {mint ? `Mint: ${shortAddr(mint, 10, 10)}` : "Solana Token Security Report"}
              </div>
            </div>
          </div>

          {score !== null ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                width: "180px",
                height: "140px",
                borderRadius: "28px",
                backgroundColor: "rgba(255,255,255,0.06)",
                border: "2px solid rgba(171,159,242,0.35)",
              }}
            >
              <div style={{ fontSize: "52px", fontWeight: 900, color: "#FFFFFF" }}>
                {`${score}`}
              </div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#AB9FF2" }}>
                VETO SCORE / 100
              </div>
            </div>
          ) : null}
        </div>

        {/* Bottom Stats Strip */}
        <div style={{ display: "flex", flexDirection: "row", gap: "16px", width: "100%" }}>
          {[
            { k: "LIQUIDITY", v: liq },
            { k: "AUTHORITY AUDIT", v: vetoVerified ? "Mint & Freeze Revoked" : "On-Chain RPC Check" },
            { k: "NETWORK", v: `Solana ${network}` },
          ].map((item) => (
            <div
              key={item.k}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                padding: "16px 20px",
                borderRadius: "18px",
                backgroundColor: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <div style={{ fontSize: "12px", fontWeight: 800, color: "rgba(255,255,255,0.5)" }}>
                {item.k}
              </div>
              <div style={{ fontSize: "18px", fontWeight: 800, color: "#EDE9FE" }}>
                {item.v}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: "16px",
            fontSize: "15px",
            color: "rgba(255,255,255,0.55)",
          }}
        >
          <div>mintcheck-solana.vercel.app</div>
          <div style={{ color: "#AB9FF2", fontWeight: 700 }}>
            Inspect full holder, LP &amp; authority audit live
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
