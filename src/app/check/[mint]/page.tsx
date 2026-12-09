import { Suspense } from "react";
import VetoScanner from "@/components/scanner/VetoScanner";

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
