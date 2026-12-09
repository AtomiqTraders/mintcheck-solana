"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";

const STAGES = [
  "Reading Solana Mainnet RPC account...",
  "Checking mint & freeze authorities...",
  "Separating LP pools from whale wallets...",
  "Pulling 24h OHLCV & CoinGecko depth...",
];

export default function ScanLoader() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStep((s) => (s + 1) % STAGES.length);
    }, 650);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mb-6 flex flex-col items-center rounded-[32px] border border-black/5 bg-white px-6 py-9 text-center shadow-[0_20px_50px_-20px_rgba(20,20,22,0.12)]"
    >
      <div className="relative mb-5 flex h-16 w-16 items-center justify-center">
        {[0, 1, 2].map((ring) => (
          <motion.span
            key={ring}
            initial={{ scale: 0.4, opacity: 0.7 }}
            animate={{ scale: 1.75, opacity: 0 }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              delay: ring * 0.45,
              ease: "easeOut",
            }}
            className="absolute inset-0 rounded-full border-2 border-[#AB9FF2]"
          />
        ))}
        <span className="relative h-4 w-4 rounded-full bg-[#141416]" />
      </div>

      <AnimatePresence mode="wait">
        <motion.p
          key={step}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="text-sm font-extrabold text-[#141416]"
        >
          {STAGES[step]}
        </motion.p>
      </AnimatePresence>
      <p className="mt-1 font-mono text-[11px] text-black/45">
        LIVE ONCHAIN AUDIT
      </p>
    </motion.div>
  );
}
