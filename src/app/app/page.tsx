import { Suspense } from "react";
import VetoScanner from "@/components/scanner/VetoScanner";

async function AppLoader({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  const params = await searchParams;
  const initialMint = typeof params.mint === "string" ? params.mint : undefined;
  return <VetoScanner initialMint={initialMint} />;
}

export default function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F2FF]" />}>
      <AppLoader searchParams={searchParams} />
    </Suspense>
  );
}
