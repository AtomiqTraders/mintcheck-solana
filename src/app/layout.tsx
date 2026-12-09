import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MintCheck — Pre-Swap Solana Token Safety",
  description:
    "Instant plain-English Solana token risk checks backed by live CoinGecko Onchain API data and direct Solana RPC authority audits.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.className} min-h-screen bg-[#070B14] text-slate-100 antialiased selection:bg-emerald-500/30`}
      >
        {children}
      </body>
    </html>
  );
}
