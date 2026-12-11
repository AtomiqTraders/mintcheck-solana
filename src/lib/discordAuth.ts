import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "veto_discord_session";
export const OAUTH_STATE_COOKIE = "veto_discord_state";

export type DiscordSessionUser = {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
  exp: number;
};

export function isDiscordConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID?.trim() &&
      process.env.DISCORD_CLIENT_SECRET?.trim()
  );
}

function getSecret(): string {
  return (
    process.env.VETO_AUTH_SECRET?.trim() ||
    process.env.DISCORD_CLIENT_SECRET?.trim() ||
    "veto-local-dev-secret-change-me"
  );
}

export function signSession(user: DiscordSessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined): DiscordSessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as DiscordSessionUser;
    if (!parsed?.id || !parsed?.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getDiscordSession(): Promise<DiscordSessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  return verifySession(raw);
}
