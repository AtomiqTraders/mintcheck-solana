"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("veto-theme", next ? "dark" : "light");
    } catch {}
  };

  if (!mounted) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className="fixed right-4 bottom-5 z-50 flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white/90 text-[#141416] shadow-lg backdrop-blur-md transition active:scale-95 hover:scale-105 dark:border-white/15 dark:bg-[#1B1929]/90 dark:text-[#F4F3FA]"
    >
      {dark ? <Sun className="h-4.5 w-4.5 text-[#AB9FF2]" /> : <Moon className="h-4.5 w-4.5 text-[#6B5CE7]" />}
    </button>
  );
}
