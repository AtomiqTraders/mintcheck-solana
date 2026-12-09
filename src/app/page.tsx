import { Suspense } from "react";
import MintCheckApp from "@/components/MintCheckApp";

async function MintCheckLoader({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  const params = await searchParams;
  const initialMint = typeof params.mint === "string" ? params.mint : undefined;
  return <MintCheckApp initialMint={initialMint} />;
}

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070B14]" />}>
      <MintCheckLoader searchParams={searchParams} />
    </Suspense>
  );
}
