import { NextRequest, NextResponse } from "next/server";

type LaunchSocialRow = {
  description?: string | null;
  website?: string | null;
  twitter?: string | null;
  telegram?: string | null;
  discord?: string | null;
};

async function fetchDbSocials(
  mint: string,
  symbol: string,
  name: string
): Promise<LaunchSocialRow | null> {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  try {
    const query = mint
      ? `mint_address=eq.${encodeURIComponent(mint)}`
      : `symbol=eq.${encodeURIComponent(symbol)}&name=eq.${encodeURIComponent(name)}&order=created_at.desc`;

    const res = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/veto_launches?select=description,website,twitter,telegram,discord&${query}&limit=1`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as LaunchSocialRow[];
    return rows?.[0] || null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const name = (sp.get("n") || "Veto Token").slice(0, 32);
  const symbol = (sp.get("s") || "TOKEN").slice(0, 12);
  const image = sp.get("i") || "";
  const mint = (sp.get("m") || sp.get("mint") || "").trim();

  const db = await fetchDbSocials(mint, symbol, name);

  const description = (db?.description || sp.get("d") || "").trim();
  const website = (db?.website || sp.get("w") || "").trim();
  const twitter = (db?.twitter || sp.get("x") || "").trim();
  const telegram = (db?.telegram || sp.get("tg") || "").trim();
  const discord = (db?.discord || sp.get("dc") || "").trim();

  const extensions: Record<string, string> = {};
  if (website) extensions.website = website;
  if (twitter) extensions.twitter = twitter;
  if (telegram) extensions.telegram = telegram;
  if (discord) extensions.discord = discord;

  const payload: Record<string, unknown> = {
    name,
    symbol,
    description,
    image,
    ...(website ? { external_url: website } : {}),
    ...(Object.keys(extensions).length > 0 ? { extensions } : {}),
    attributes: [
      { trait_type: "Launchpad", value: "Veto Safe Launch" },
      { trait_type: "Mint Authority", value: "Revoked" },
      { trait_type: "Freeze Authority", value: "Disabled" },
    ],
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
