import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const sym = (sp.get("s") || "VETO").trim().slice(0, 6).toUpperCase();
  const emoji = (sp.get("e") || "").trim().slice(0, 4);
  const rawBg = (sp.get("bg") || "6B5CE7").replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
  const bg = rawBg.length === 6 ? `#${rawBg}` : "#6B5CE7";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: `radial-gradient(circle at 25% 20%, ${bg} 0%, #141416 100%)`,
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        {emoji ? (
          <div style={{ fontSize: 210, lineHeight: 1 }}>{emoji}</div>
        ) : (
          <div style={{ fontSize: 150, fontWeight: 800, letterSpacing: -4 }}>
            {sym}
          </div>
        )}
        {emoji && (
          <div
            style={{
              marginTop: 22,
              fontSize: 48,
              fontWeight: 800,
              letterSpacing: 3,
              opacity: 0.9,
            }}
          >
            ${sym}
          </div>
        )}
      </div>
    ),
    { width: 512, height: 512 }
  );
}
