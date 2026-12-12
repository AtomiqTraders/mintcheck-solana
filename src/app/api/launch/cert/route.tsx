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
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    const png = await sharp(buf)
      .resize(224, 224, { fit: "cover" })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return "";
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const name = (sp.get("name") || "Veto Token").slice(0, 32);
  const symbol = (sp.get("symbol") || "TOKEN").toUpperCase().slice(0, 12);
  const mint = (sp.get("mint") || "").trim();
  const supply = (sp.get("supply") || "1,000,000,000").slice(0, 24);
  const network = sp.get("network") === "devnet" ? "DEVNET" : "MAINNET";
  const sig = (sp.get("sig") || "").trim();
  const rawImage = (sp.get("image") || "").trim();
  const isDownload = sp.get("download") === "1";

  const logoDataUri = rawImage ? await toPngDataUri(rawImage) : "";

  const dateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const safeFileSymbol =
    symbol.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "token";

  const headers: Record<string, string> = {
    "Cache-Control": "public, max-age=300",
  };
  if (isDownload) {
    headers["Content-Disposition"] =
      `attachment; filename="veto-cert-${safeFileSymbol}.png"`;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#141320",
          backgroundImage:
            "linear-gradient(135deg, #111116 0%, #1E1938 55%, #141418 100%)",
          color: "#FFFFFF",
          padding: "48px 56px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Row: Brand + Seal */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "14px",
            }}
          >
            {/* Veto Brand Mark */}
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
              <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                <path
                  d="M6.5 8.5L13.2 24H16.8L23.5 8.5H19.4L15 19.3L10.6 8.5H6.5Z"
                  fill="#141416"
                />
                <circle cx="24.5" cy="22.3" r="2.2" fill="#141416" />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: "14px",
                  color: "#AB9FF2",
                  fontWeight: 800,
                }}
              >
                VETO VERIFIED LAUNCH CERTIFICATE
              </div>
              <div
                style={{
                  fontSize: "13px",
                  color: "rgba(255,255,255,0.6)",
                  marginTop: "2px",
                }}
              >
                {`On-Chain Anti-Rug Proof · Issued ${dateStr}`}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: "999px",
                backgroundColor:
                  network === "DEVNET"
                    ? "rgba(171,159,242,0.2)"
                    : "rgba(16,185,129,0.2)",
                border:
                  network === "DEVNET"
                    ? "1px solid rgba(171,159,242,0.5)"
                    : "1px solid rgba(16,185,129,0.5)",
                color: network === "DEVNET" ? "#D6CEFF" : "#6EE7B7",
                fontSize: "14px",
                fontWeight: 800,
              }}
            >
              {`SOLANA ${network}`}
            </div>
            <div
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: "999px",
                backgroundColor: "#10B981",
                color: "#06281E",
                fontSize: "14px",
                fontWeight: 900,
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
            flexDirection: "row",
            alignItems: "center",
            gap: "28px",
          }}
        >
          {logoDataUri ? (
            <img
              src={logoDataUri}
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
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: "16px",
              }}
            >
              <div style={{ fontSize: "50px", fontWeight: 900, color: "#FFFFFF" }}>
                {name}
              </div>
              <div style={{ fontSize: "30px", fontWeight: 800, color: "#AB9FF2" }}>
                {`$${symbol}`}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                gap: "24px",
                fontSize: "18px",
                color: "rgba(255,255,255,0.75)",
              }}
            >
              <div>{`Fixed Supply: ${supply}`}</div>
              {mint ? <div>{`Mint: ${shortAddr(mint, 8, 8)}`}</div> : null}
              {sig ? <div>{`Tx: ${shortAddr(sig, 6, 6)}`}</div> : null}
            </div>
          </div>
        </div>

        {/* Guarantees Row */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: "16px",
            width: "100%",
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
                flexDirection: "row",
                alignItems: "center",
                gap: "10px",
                padding: "16px 18px",
                borderRadius: "18px",
                backgroundColor: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.14)",
                fontSize: "15px",
                fontWeight: 700,
                color: "#E8E4FF",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M20 6L9 17L4 12"
                  stroke="#34D399"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div>{label}</div>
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
            paddingTop: "18px",
            fontSize: "15px",
            color: "rgba(255,255,255,0.55)",
          }}
        >
          <div>mintcheck-solana.vercel.app/launch</div>
          <div style={{ color: "#AB9FF2", fontWeight: 700 }}>
            {`Verify live at /check/${mint ? shortAddr(mint, 6, 6) : "mint"}`}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers }
  );
}
