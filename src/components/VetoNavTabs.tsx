"use client";

import Link from "next/link";

export type VetoTab = "token" | "radar" | "compare" | "wallet" | "coins" | "launch";

const TABS: { id: VetoTab; href: string; label: string }[] = [
  { id: "token", href: "/app", label: "Token" },
  { id: "radar", href: "/radar", label: "Radar" },
  { id: "compare", href: "/compare", label: "VS" },
  { id: "wallet", href: "/wallet", label: "Wallet" },
  { id: "coins", href: "/coins", label: "Coins" },
  { id: "launch", href: "/launch", label: "Launch" },
];

export function VetoNavTabs({ active }: { active: VetoTab }) {
  return (
    <nav
      aria-label="Primary navigation"
      className="grid w-full grid-cols-6 items-center gap-0.5 rounded-full bg-[#F5F2FF] p-1 text-center text-[11px] font-extrabold text-black/60 sm:flex sm:w-auto sm:gap-1"
    >
      {TABS.map((t) => {
        const isActive = t.id === active;
        return (
          <Link
            key={t.id}
            href={t.href}
            className={`whitespace-nowrap rounded-full px-1.5 py-1 transition sm:px-2.5 ${
              isActive
                ? "bg-white text-[#141416] shadow-2xs"
                : "text-black/60 hover:text-[#141416]"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
