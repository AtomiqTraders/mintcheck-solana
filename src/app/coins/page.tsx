import CoinsTracker from "@/components/coins/CoinsTracker";

export const metadata = {
  title: "Tracked Coins — Veto Safe Launch Registry",
  description:
    "Browse Mainnet and Devnet Veto Safe Launch tokens, open live safety audits, download certificates, and update creator socials.",
};

export default function CoinsPage() {
  return <CoinsTracker />;
}
