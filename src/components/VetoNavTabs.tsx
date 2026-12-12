"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X, Check } from "lucide-react";

export type VetoTab = "token" | "radar" | "compare" | "wallet" | "coins" | "launch";

const TABS: { id: VetoTab; href: string; label: string; desc: string }[] = [
  { id: "token", href: "/app", label: "Token", desc: "Audit any Solana mint" },
  { id: "radar", href: "/radar", label: "Radar", desc: "Live new launches" },
  { id: "compare", href: "/compare", label: "VS", desc: "Side-by-side compare" },
  { id: "wallet", href: "/wallet", label: "Wallet", desc: "Portfolio X-Ray" },
  { id: "coins", href: "/coins", label: "Coins", desc: "Tracked Veto launches" },
  { id: "launch", href: "/launch", label: "Launch", desc: "Safe Launch studio" },
];

export function VetoNavTabs({ active }: { active: VetoTab }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const current = TABS.find((t) => t.id === active) || TABS[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Switch Veto tab"
        className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-black"
      >
        {open ? (
          <X className="h-3.5 w-3.5 text-[#AB9FF2]" />
        ) : (
          <Menu className="h-3.5 w-3.5 text-[#AB9FF2]" />
        )}
        <span>{current.label}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-3xl border border-black/10 bg-white/95 p-2 shadow-xl backdrop-blur-md">
          <div className="space-y-1">
            {TABS.map((t) => {
              const isActive = t.id === active;
              return (
                <Link
                  key={t.id}
                  href={t.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-3 py-2 transition ${
                    isActive
                      ? "bg-[#F5F2FF] text-[#141416]"
                      : "text-black/70 hover:bg-[#F8F7FC] hover:text-[#141416]"
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold leading-tight">{t.label}</div>
                    <div className="text-[10px] font-medium text-black/45">{t.desc}</div>
                  </div>
                  {isActive && <Check className="h-3.5 w-3.5 text-[#6B5CE7]" />}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
