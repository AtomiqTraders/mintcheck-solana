import type { Metadata } from "next";
import { Suspense } from "react";
import VetoScanner from "@/components/scanner/VetoScanner";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mint: string }>;
}): Promise<Metadata> {
  const { mint } = await params;
  const clean = decodeURIComponent(mint);
  const short = clean.length > 10 ? `${clean.slice(0, 4)}...${clean.slice(-4)}` : clean;
  const ogUrl = `/api/og/${encodeURIComponent(clean)}`;

  return {
    title: `Veto Audit · ${short} — Solana Token Safety`,
    description:
      "Live pre-swap Solana safety verdict: mint & freeze authorities, DEX liquidity, and non-LP whale concentration.",
    openGraph: {
      title: `Veto Audit · ${short}`,
      description: "Live Solana token safety score powered by CoinGecko API & Solana RPC.",
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `Veto Audit · ${short}`,
      description: "Live Solana token safety score powered by CoinGecko API & Solana RPC.",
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
