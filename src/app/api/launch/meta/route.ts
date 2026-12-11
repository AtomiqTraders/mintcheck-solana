import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const origin = req.nextUrl.origin || "https://mintcheck-solana.vercel.app";

  const name = (sp.get("n") || "Veto Safe Token").trim().slice(0, 32);
  const symbol = (sp.get("s") || "VETO").trim().slice(0, 10).toUpperCase();
  const description = (
    sp.get("d") ||
    `${name} ($${symbol}) — Launched via Veto Safe Launch with Mint Authority revoked, Freeze Authority disabled, and immutable metadata.`
  )
    .trim()
    .slice(0, 280);

  const customImg = (sp.get("i") || "").trim();
  const emoji = (sp.get("e") || "").trim();
  const bg = (sp.get("bg") || "6B5CE7").trim();

  const image =
    customImg.startsWith("https://") || customImg.startsWith("http://")
      ? customImg
      : `${origin}/api/launch/icon?s=${encodeURIComponent(symbol)}&bg=${encodeURIComponent(
          bg
        )}${emoji ? `&e=${encodeURIComponent(emoji)}` : ""}`;

  const website = (sp.get("w") || "").trim();
  const twitter = (sp.get("x") || "").trim();
  const telegram = (sp.get("t") || "").trim();
  const discord = (sp.get("dc") || "").trim();

  const extensions: Record<string, string> = {};
  if (website) extensions.website = website;
  if (twitter) extensions.twitter = twitter;
  if (telegram) extensions.telegram = telegram;
  if (discord) extensions.discord = discord;

  return NextResponse.json(
    {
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
        { trait_type: "Metadata", value: "Immutable" },
      ],
    },
    {
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
