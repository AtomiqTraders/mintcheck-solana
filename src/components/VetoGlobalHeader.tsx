"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { VetoNavTabs, type VetoTab } from "@/components/VetoNavTabs";

function resolveActiveTab(pathname: string): VetoTab {
  if (pathname.startsWith("/radar")) return "radar";
  if (pathname.startsWith("/compare")) return "compare";
  if (pathname.startsWith("/wallet")) return "wallet";
  if (pathname.startsWith("/coins")) return "coins";
  if (pathname.startsWith("/launch")) return "launch";
  return "token";
}

function VetoGlobalHeaderInner() {
  const pathname = usePathname() || "/";

  if (pathname === "/") return null;

  const active = resolveActiveTab(pathname);

  return (
    <div className="sticky top-0 z-[100] w-full px-3 pt-3 pb-2 pointer-events-none">
      <header className="pointer-events-auto mx-auto flex w-full max-w-5xl items-center justify-between gap-2 rounded-full border border-black/10 bg-white/95 px-3 py-2 shadow-sm backdrop-blur-md">
        <Link
          href="/app"
          className="flex items-center gap-2.5 pl-0.5 text-[#141416] transition hover:opacity-85"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#B7AAFF]">
            <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path
                d="M6.5 8.5L13.2 24H16.8L23.5 8.5H19.4L15 19.3L10.6 8.5H6.5Z"
                fill="#141416"
              />
              <circle cx="24.5" cy="22.3" r="2.2" fill="#141416" />
            </svg>
          </span>
          <span className="text-lg font-black tracking-tight">veto</span>
        </Link>

        <VetoNavTabs active={active} />
      </header>
    </div>
  );
}

export function VetoGlobalHeader() {
  return (
    <Suspense fallback={null}>
      <VetoGlobalHeaderInner />
    </Suspense>
  );
}
