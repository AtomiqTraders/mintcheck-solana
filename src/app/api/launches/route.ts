import { notifyNewLaunch } from "@/lib/launchAlerts";
import { NextRequest, NextResponse } from "next/server";
import { getDiscordSession } from "@/lib/discordAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isValidSolanaAddress } from "@/lib/solana";

type LaunchRow = {
  discord_id: string;
  mint_address: string;
  name: string;
  symbol: string;
  supply: string;
  network: "mainnet-beta" | "devnet";
  signature: string;
  discord_username: string;
  discord_avatar: string | null;
  image_url: string | null;
  metadata_uri: string | null;
  description?: string | null;
  website?: string | null;
  twitter?: string | null;
  telegram?: string | null;
  discord?: string | null;
  created_at: string;
};

function getErrMsg(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

function sanitizeUrl(raw: unknown, maxLen = 200): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().slice(0, maxLen);
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function mapRow(r: LaunchRow, viewerDiscordId: string | null) {
  return {
    mintAddress: r.mint_address,
    name: r.name,
    symbol: r.symbol,
    supply: r.supply,
    network: r.network,
    signature: r.signature,
    creatorUsername: r.discord_username,
    creatorAvatar: r.discord_avatar,
    imageUrl: r.image_url,
    metadataUri: r.metadata_uri,
    description: r.description || null,
    website: r.website || null,
    twitter: r.twitter || null,
    telegram: r.telegram || null,
    discord: r.discord || null,
    isOwner: Boolean(viewerDiscordId && r.discord_id === viewerDiscordId),
    createdAt: new Date(r.created_at).getTime(),
  };
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ launches: [], dbConnected: false });
  }

  const user = await getDiscordSession();
  const mine = req.nextUrl.searchParams.get("mine") === "1";

  try {
    if (mine) {
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const { data, error } = await supabase
        .from("veto_launches")
        .select("*")
        .eq("discord_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return NextResponse.json(
        {
          launches: ((data || []) as LaunchRow[]).map((r) =>
            mapRow(r, user.id)
          ),
          dbConnected: true,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const networkFilter = req.nextUrl.searchParams.get("network");
    let query = supabase
      .from("veto_launches")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (networkFilter === "mainnet-beta" || networkFilter === "devnet") {
      query = query.eq("network", networkFilter);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json(
      {
        launches: ((data || []) as LaunchRow[]).map((r) =>
          mapRow(r, user?.id || null)
        ),
        dbConnected: true,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          getErrMsg(err, "Failed to load launches."),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getDiscordSession();
  if (!user) {
    return NextResponse.json(
      { error: "Discord login required to save a launch." },
      { status: 401 }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ saved: false, dbConnected: false });
  }

  try {
    const body = (await req.json()) as {
      mintAddress?: string;
      name?: string;
      symbol?: string;
      supply?: string;
      network?: string;
      signature?: string;
      imageUrl?: string | null;
      metadataUri?: string | null;
      description?: string | null;
      website?: string | null;
      twitter?: string | null;
      telegram?: string | null;
      discord?: string | null;
    };

    const mintAddress = (body.mintAddress || "").trim();
    const signature = (body.signature || "").trim();
    const name = (body.name || "").trim().slice(0, 32);
    const symbol = (body.symbol || "").trim().toUpperCase().slice(0, 10);
    const supply = String(body.supply || "0").replace(/[^\d]/g, "");
    const network = body.network === "devnet" ? "devnet" : "mainnet-beta";

    if (!isValidSolanaAddress(mintAddress) || !signature || !name || !symbol) {
      return NextResponse.json(
        { error: "Invalid launch payload." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("veto_launches")
      .upsert(
        {
          discord_id: user.id,
          discord_username: user.username,
          discord_avatar: user.avatarUrl,
          mint_address: mintAddress,
          name,
          symbol,
          supply,
          network,
          signature,
          image_url: body.imageUrl || null,
          metadata_uri: body.metadataUri || null,
          description: (body.description || "").trim().slice(0, 280) || null,
          website: sanitizeUrl(body.website),
          twitter: sanitizeUrl(body.twitter),
          telegram: sanitizeUrl(body.telegram),
          discord: sanitizeUrl(body.discord),
        },
        { onConflict: "mint_address" }
      )
      .select("*")
      .single();

    if (error) throw error;

    // Fire-and-forget Discord / Telegram webhook alert (non-blocking)
    const _alertSrc = (body ?? {}) as Record<string, unknown>;
    await notifyNewLaunch({
      mintAddress: String(_alertSrc.mint_address || _alertSrc.mintAddress || _alertSrc.mint || ""),
      name: String(_alertSrc.name || "Solana Token"),
      symbol: String(_alertSrc.symbol || "TOKEN"),
      network: String(_alertSrc.network || "mainnet"),
      supply: (_alertSrc.supply ?? _alertSrc.totalSupply) as string | number | undefined,
      imageUrl: (_alertSrc.image_url || _alertSrc.imageUrl || null) as string | null,
      creatorUsername: (_alertSrc.creator_username || _alertSrc.creatorUsername || null) as string | null,
      website: (_alertSrc.website || null) as string | null,
      twitter: (_alertSrc.twitter || null) as string | null,
    }).catch(() => {});

    return NextResponse.json({
      saved: true,
      dbConnected: true,
      launch: mapRow(data as LaunchRow, user.id),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          getErrMsg(err, "Failed to save launch to database."),
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getDiscordSession();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in with Discord to edit your token details." },
      { status: 401 }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as {
      mintAddress?: string;
      description?: string;
      website?: string;
      twitter?: string;
      telegram?: string;
      discord?: string;
    };

    const mintAddress = (body.mintAddress || "").trim();
    if (!isValidSolanaAddress(mintAddress)) {
      return NextResponse.json(
        { error: "Invalid mint address." },
        { status: 400 }
      );
    }

    const updates = {
      description: (body.description || "").trim().slice(0, 280) || null,
      website: sanitizeUrl(body.website),
      twitter: sanitizeUrl(body.twitter),
      telegram: sanitizeUrl(body.telegram),
      discord: sanitizeUrl(body.discord),
    };

    const { data, error } = await supabase
      .from("veto_launches")
      .update(updates)
      .eq("mint_address", mintAddress)
      .eq("discord_id", user.id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { error: "Token not found or you are not its Discord creator." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      updated: true,
      launch: mapRow(data as LaunchRow, user.id),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          getErrMsg(err, "Failed to update token details."),
      },
      { status: 500 }
    );
  }
}
