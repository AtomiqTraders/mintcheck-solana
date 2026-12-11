import { NextRequest, NextResponse } from "next/server";
import {
  isDiscordConfigured,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  signSession,
} from "@/lib/discordAuth";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;

  if (!isDiscordConfigured()) {
    return NextResponse.redirect(
      new URL("/launch?auth_error=discord_not_configured", origin)
    );
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const storedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !storedState || state !== storedState) {
    return NextResponse.redirect(
      new URL("/launch?auth_error=invalid_state", origin)
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/discord/callback`;
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!.trim(),
        client_secret: process.env.DISCORD_CLIENT_SECRET!.trim(),
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
      cache: "no-store",
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        new URL("/launch?auth_error=token_exchange_failed", origin)
      );
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(
        new URL("/launch?auth_error=missing_token", origin)
      );
    }

    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      cache: "no-store",
    });

    if (!userRes.ok) {
      return NextResponse.redirect(
        new URL("/launch?auth_error=profile_fetch_failed", origin)
      );
    }

    const u = (await userRes.json()) as {
      id: string;
      username: string;
      global_name?: string | null;
      avatar?: string | null;
    };

    const avatarUrl = u.avatar
      ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128`
      : null;

    const sessionToken = signSession({
      id: u.id,
      username: u.username,
      globalName: u.global_name ?? null,
      avatarUrl,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
    });

    const res = NextResponse.redirect(new URL("/launch", origin));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    res.cookies.set(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch {
    return NextResponse.redirect(
      new URL("/launch?auth_error=oauth_error", origin)
    );
  }
}
