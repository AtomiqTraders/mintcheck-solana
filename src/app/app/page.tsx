import { Suspense } from "react";
import MintCheckApp from "@/components/MintCheckApp";

async function AppLoader({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  const params = await searchParams;
  const initialMint = typeof params.mint === "string" ? params.mint : undefined;
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <MintCheckApp initialMint={initialMint} />
    </div>
  );
}

export default function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070B14]" />}>
      <AppLoader searchParams={searchParams} />
    </Suspense>
  );
}
