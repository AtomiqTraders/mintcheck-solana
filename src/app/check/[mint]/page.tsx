import type { Metadata } from "next";
import { Suspense } from "react";
import VetoScanner from "@/components/scanner/VetoScanner";
import { HolderClusterCard } from "@/components/scanner/HolderClusterCard";


export async function generateMetadata({
  params,
}: {
  params: Promise<{ mint: string }>;
}): Promise<Metadata> {
  const { mint } = await params;
  const cleanMint = decodeURIComponent(mint || "").trim();
  const baseUrl = "https://mintcheck-solana.vercel.app";

  let name = "Solana Token";
  let symbol = cleanMint.slice(0, 4).toUpperCase() || "SOL";
  let image = "";
  let network = "mainnet";
  let vetoVerified = false;
  let liq = "Live RPC";

  // 1. Check veto_launches in Supabase first (fast + handles Devnet & Mainnet Veto coins)
  const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (sbUrl && sbKey && cleanMint) {
    try {
      const r = await fetch(
        `${sbUrl.replace(/\/$/, "")}/rest/v1/veto_launches?select=name,symbol,image_url,network&mint_address=eq.${encodeURIComponent(cleanMint)}&limit=1`,
        {
          headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
          next: { revalidate: 120 },
        }
      );
      if (r.ok) {
        const rows = await r.json();
        if (rows?.[0]) {
          name = rows[0].name || name;
          symbol = rows[0].symbol || symbol;
          image = rows[0].image_url || "";
          network = rows[0].network || "mainnet";
          vetoVerified = true;
        }
      }
    } catch {}
  }

  // 2. Enrich with DexScreener if Mainnet
  if (cleanMint && network !== "devnet") {
    try {
      const r = await fetch(
        `https://api.dexscreener.com/tokens/v1/solana/${encodeURIComponent(cleanMint)}`,
        { next: { revalidate: 120 } }
      );
      if (r.ok) {
        const pairs = await r.json();
        if (Array.isArray(pairs) && pairs[0]) {
          const top = pairs.sort(
            (a: { liquidity?: { usd?: number } }, b: { liquidity?: { usd?: number } }) =>
              (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0)
          )[0];
          if (!vetoVerified) {
            name = top.baseToken?.name || name;
            symbol = top.baseToken?.symbol || symbol;
            image = top.info?.imageUrl || image;
          }
          const usd = Number(top.liquidity?.usd || 0);
          if (usd >= 1_000_000) liq = `${(usd / 1_000_000).toFixed(2)}M`;
          else if (usd >= 1_000) liq = `${(usd / 1_000).toFixed(1)}K`;
          else if (usd > 0) liq = `${usd.toFixed(0)}`;
        }
      }
    } catch {}
  }

  const ogParams = new URLSearchParams({
    mint: cleanMint,
    name,
    symbol,
    liq,
    network,
    ...(vetoVerified ? { veto: "1" } : {}),
    ...(image ? { image } : {}),
  });
  const ogUrl = `${baseUrl}/api/og/check?${ogParams.toString()}`;
  const title = `${symbol} (${name}) — Veto Solana Audit`;
  const description = vetoVerified
    ? `Veto Safe Launch verified token (${symbol}). Mint & Freeze authorities revoked on Solana ${network}. Inspect live audit on Veto.`
    : `Live Solana security audit for ${symbol} (${name}). Check mint/freeze authority, liquidity depth (${liq}), and holder risk on Veto.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${baseUrl}/check/${cleanMint}`,
      siteName: "Veto",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: title }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}


async function MintRouteLoader({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await params;
  return <VetoScanner initialMint={decodeURIComponent(mint)} />;
}

export default function CheckMintPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F2FF]" />}>
      <MintRouteLoader params={params} />
    </Suspense>
  );
}
