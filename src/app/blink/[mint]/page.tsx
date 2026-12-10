import { Suspense } from "react";
import BlinkPreviewClient from "@/components/scanner/BlinkPreviewClient";

async function BlinkLoader({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await params;
  return <BlinkPreviewClient mint={decodeURIComponent(mint)} />;
}

export default function BlinkPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F2FF]" />}>
      <BlinkLoader params={params} />
    </Suspense>
  );
}
