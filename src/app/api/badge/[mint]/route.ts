import { NextRequest, NextResponse } from "next/server";

function escXml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const cleanMint = decodeURIComponent(mint || "").trim();
  const theme = req.nextUrl.searchParams.get("theme") === "light" ? "light" : "dark";

  let symbol = (req.nextUrl.searchParams.get("symbol") || "").toUpperCase().slice(0, 12);
  let verified = false;

  const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (sbUrl && sbKey && cleanMint) {
    try {
      const r = await fetch(
        `${sbUrl.replace(/\/$/, "")}/rest/v1/veto_launches?select=symbol&mint_address=eq.${encodeURIComponent(cleanMint)}&limit=1`,
        {
          headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
          next: { revalidate: 300 },
        }
      );
      if (r.ok) {
        const rows = (await r.json()) as Array<{ symbol?: string }>;
        if (rows?.[0]) {
          verified = true;
          if (!symbol && rows[0].symbol) {
            symbol = rows[0].symbol.toUpperCase().slice(0, 12);
          }
        }
      }
    } catch {
      // fall back to generic audited badge
    }
  }

  const label = verified
    ? symbol
      ? `Veto Verified · $${symbol}`
      : "Veto Verified Launch"
    : symbol
      ? `Audited on Veto · $${symbol}`
      : "Audited on Veto";

  const width = Math.max(210, 86 + label.length * 7.8);
  const bg = theme === "light" ? "#FFFFFF" : "#141416";
  const border = theme === "light" ? "#E5E2F5" : "#2D2942";
  const text = theme === "light" ? "#141416" : "#FFFFFF";
  const dot = verified ? "#10B981" : "#AB9FF2";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width)}" height="40" viewBox="0 0 ${Math.round(width)} 40" role="img" aria-label="${escXml(label)}">
  <rect x="0.5" y="0.5" width="${Math.round(width) - 1}" height="39" rx="19.5" fill="${bg}" stroke="${border}" />
  <rect x="7" y="7" width="26" height="26" rx="8" fill="#B7AAFF" />
  <path d="M12.3 13.9L17.7 26.5H20.6L26.0 13.9H22.7L19.1 22.7L15.6 13.9H12.3Z" fill="#141416" />
  <circle cx="26.8" cy="25.1" r="1.8" fill="#141416" />
  <circle cx="44" cy="20" r="4" fill="${dot}" />
  <text x="55" y="24.5" fill="${text}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" font-weight="800">${escXml(label)}</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
