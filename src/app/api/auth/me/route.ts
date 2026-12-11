import { NextResponse } from "next/server";
import { getDiscordSession, isDiscordConfigured } from "@/lib/discordAuth";

export async function GET() {
  const user = await getDiscordSession();
  return NextResponse.json(
    { user, configured: isDiscordConfigured() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
