import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { isDiscordConfigured, OAUTH_STATE_COOKIE } from "@/lib/discordAuth";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;

  if (!isDiscordConfigured()) {
    return NextResponse.redirect(
      new URL("/launch?auth_error=discord_not_configured", origin)
    );
  }

  const clientId = process.env.DISCORD_CLIENT_ID!.trim();
  const redirectUri = `${origin}/api/auth/discord/callback`;
  const state = crypto.randomBytes(16).toString("hex");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify",
    state,
  });

  const res = NextResponse.redirect(
    `https://discord.com/oauth2/authorize?${params.toString()}`
  );
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
    maxAge: 600,
  });
  return res;
}
