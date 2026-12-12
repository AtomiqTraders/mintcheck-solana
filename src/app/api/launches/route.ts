import { NextRequest, NextResponse } from "next/server";
import { getDiscordSession } from "@/lib/discordAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isValidSolanaAddress } from "@/lib/solana";

type LaunchRow = {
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
  created_at: string;
};

function mapRow(r: LaunchRow) {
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
    createdAt: new Date(r.created_at).getTime(),
  };
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ launches: [], dbConnected: false });
  }

  const mine = req.nextUrl.searchParams.get("mine") === "1";

  try {
    if (mine) {
      const user = await getDiscordSession();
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
          launches: ((data || []) as LaunchRow[]).map(mapRow),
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
      .limit(20);

    if (networkFilter === "mainnet-beta" || networkFilter === "devnet") {
      query = query.eq("network", networkFilter);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json(
      {
        launches: ((data || []) as LaunchRow[]).map(mapRow),
        dbConnected: true,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load launches.",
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
        },
        { onConflict: "mint_address" }
      )
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({
      saved: true,
      dbConnected: true,
      launch: mapRow(data as LaunchRow),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save launch to database.",
      },
      { status: 500 }
    );
  }
}
