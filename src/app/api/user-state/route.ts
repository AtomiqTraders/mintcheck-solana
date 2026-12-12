import { NextRequest, NextResponse } from "next/server";
import { getDiscordSession } from "@/lib/discordAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type UserStateRow = {
  discord_id: string;
  watchlist: unknown;
  tracked_wallets: unknown;
  updated_at: string;
};

export async function GET() {
  const user = await getDiscordSession();
  if (!user) {
    return NextResponse.json({ authenticated: false, dbConnected: false });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ authenticated: true, dbConnected: false });
  }

  try {
    const { data, error } = await supabase
      .from("veto_user_state")
      .select("watchlist, tracked_wallets")
      .eq("discord_id", user.id)
      .maybeSingle();

    if (error) throw error;

    const row = data as UserStateRow | null;
    return NextResponse.json(
      {
        authenticated: true,
        dbConnected: true,
        watchlist: Array.isArray(row?.watchlist) ? row.watchlist : [],
        trackedWallets: Array.isArray(row?.tracked_wallets)
          ? row.tracked_wallets
          : [],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load synced user state.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const user = await getDiscordSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ saved: false, dbConnected: false });
  }

  try {
    const body = (await req.json()) as {
      watchlist?: unknown;
      trackedWallets?: unknown;
    };

    const existingRes = await supabase
      .from("veto_user_state")
      .select("watchlist, tracked_wallets")
      .eq("discord_id", user.id)
      .maybeSingle();

    const currentRow = existingRes.data as UserStateRow | null;
    const nextWatchlist = Array.isArray(body.watchlist)
      ? body.watchlist.slice(0, 25)
      : Array.isArray(currentRow?.watchlist)
        ? currentRow.watchlist
        : [];
    const nextTracked = Array.isArray(body.trackedWallets)
      ? body.trackedWallets.slice(0, 25)
      : Array.isArray(currentRow?.tracked_wallets)
        ? currentRow.tracked_wallets
        : [];

    const { error } = await supabase
      .from("veto_user_state")
      .upsert(
        {
          discord_id: user.id,
          watchlist: nextWatchlist,
          tracked_wallets: nextTracked,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "discord_id" }
      );

    if (error) throw error;

    return NextResponse.json({
      saved: true,
      dbConnected: true,
      watchlist: nextWatchlist,
      trackedWallets: nextTracked,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to sync user state to Supabase.",
      },
      { status: 500 }
    );
  }
}
