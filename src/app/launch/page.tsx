import type { Metadata } from "next";
import LaunchGate from "@/components/launch/LaunchGate";

export const metadata: Metadata = {
  title: "Veto Safe Launch — Rug-Proof Solana Token Minter",
  description:
    "Sign in with Discord to launch and track rug-proof Solana SPL tokens with Mint Authority revoked, Freeze Authority disabled, and immutable metadata.",
};

export default function LaunchPage() {
  return <LaunchGate />;
}
