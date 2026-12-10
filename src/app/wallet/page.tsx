import { Suspense } from "react";
import WalletXRay from "@/components/wallet/WalletXRay";

async function WalletLoader({
  searchParams,
}: {
  searchParams: Promise<{ address?: string }>;
}) {
  const params = await searchParams;
  const initialAddress =
    typeof params.address === "string" ? params.address : undefined;
  return <WalletXRay initialAddress={initialAddress} />;
}

export default function WalletPage({
  searchParams,
}: {
  searchParams: Promise<{ address?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F2FF]" />}>
      <WalletLoader searchParams={searchParams} />
    </Suspense>
  );
}
