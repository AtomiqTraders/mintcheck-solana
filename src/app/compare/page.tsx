import { Suspense } from "react";
import TokenCompare from "@/components/compare/TokenCompare";

async function CompareLoader({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const params = await searchParams;
  return (
    <TokenCompare
      initialA={typeof params.a === "string" ? params.a : undefined}
      initialB={typeof params.b === "string" ? params.b : undefined}
    />
  );
}

export default function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F2FF]" />}>
      <CompareLoader searchParams={searchParams} />
    </Suspense>
  );
}
