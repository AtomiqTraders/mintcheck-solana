"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Download, Check, Share, MoreVertical, X } from "lucide-react";
import type { BeforeInstallPromptEvent } from "@/components/PwaRegister";

export default function InstallAppButton({
  variant = "hero",
}: {
  variant?: "hero" | "cta";
}) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent || "";
    setIsIos(/iphone|ipad|ipod/i.test(ua));

    if (window.__vetoInstallPrompt) {
      setDeferred(window.__vetoInstallPrompt);
    }

    const onReady = () => {
      if (window.__vetoInstallPrompt) {
        setDeferred(window.__vetoInstallPrompt);
      }
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      setShowGuide(false);
    };

    window.addEventListener("veto-install-ready", onReady);
    window.addEventListener("veto-app-installed", onInstalled);
    return () => {
      window.removeEventListener("veto-install-ready", onReady);
      window.removeEventListener("veto-app-installed", onInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstall = async () => {
    const promptEvent = deferred || window.__vetoInstallPrompt;
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        window.__vetoInstallPrompt = null;
        setDeferred(null);
        setInstalled(true);
      }
      return;
    }
    setShowGuide((prev) => !prev);
  };

  return (
    <div className={variant === "hero" ? "mt-4 flex flex-col items-center" : "inline-flex flex-col items-center"}>
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={handleInstall}
        className={
          variant === "hero"
            ? "inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/90 px-4 py-2 text-xs font-extrabold text-[#141416] shadow-xs transition hover:bg-white"
            : "inline-flex items-center gap-2 rounded-full bg-[#AB9FF2] px-6 py-3.5 text-sm font-extrabold text-[#141416] transition hover:brightness-95"
        }
      >
        <Download className="h-3.5 w-3.5 text-[#6B5CE7]" />
        {deferred ? "Install Veto App" : "Add Veto to Home Screen"}
      </motion.button>

      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="mt-3 w-full max-w-sm rounded-3xl border border-black/10 bg-white p-4 text-left shadow-lg"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#141416]">
                Install Veto as an App
              </span>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-full p-1 text-black/45 hover:bg-black/5 hover:text-[#141416]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {isIos ? (
              <ol className="mt-2 space-y-1.5 text-xs text-black/65">
                <li className="flex items-center gap-1.5">
                  <Share className="h-3.5 w-3.5 shrink-0 text-[#6B5CE7]" />
                  <span>1. Tap the <strong>Share</strong> icon in Safari.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>2. Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-2 space-y-1.5 text-xs text-black/65">
                <li className="flex items-center gap-1.5">
                  <MoreVertical className="h-3.5 w-3.5 shrink-0 text-[#6B5CE7]" />
                  <span>1. Open Chrome menu (<strong>⋮</strong>) at the top right.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span>
                </li>
              </ol>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
