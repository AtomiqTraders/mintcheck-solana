import type { Metadata } from "next";
import SafeLaunchStudio from "@/components/launch/SafeLaunchStudio";

export const metadata: Metadata = {
  title: "Veto Safe Launch — Rug-Proof Solana Token Minter",
  description:
    "Launch a fixed-supply Solana SPL token with Mint Authority revoked and Freeze Authority disabled in one atomic transaction.",
};

export default function LaunchPage() {
  return <SafeLaunchStudio />;
}
