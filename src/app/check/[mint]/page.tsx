import { Suspense } from "react";
import MintCheckApp from "@/components/MintCheckApp";

async function MintRouteLoader({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await params;
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <MintCheckApp initialMint={decodeURIComponent(mint)} />
    </div>
  );
}

export default function CheckMintPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070B14]" />}>
      <MintRouteLoader params={params} />
    </Suspense>
  );
}
