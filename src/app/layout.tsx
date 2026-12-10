import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mintcheck-solana.vercel.app"),
  title: "Veto — Pre-Swap Solana Token Safety & Blinks",
  description:
    "Check mint authorities, DEX liquidity, and whale concentration on any Solana token in seconds. Powered by CoinGecko Onchain API and Solana RPC.",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "Veto — Know every Solana token before you swap",
    description: "3-second Solana mint authority audits, DEX liquidity depth, non-LP whale splits, and shareable Solana Blinks.",
    images: [{ url: "/api/og/home", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Veto — Know every Solana token before you swap",
    description: "3-second Solana mint authority audits, DEX liquidity depth, non-LP whale splits, and shareable Solana Blinks.",
    images: ["/api/og/home"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-[#F5F2FF] font-sans text-[#141416] antialiased selection:bg-[#AB9FF2]/40">
        {children}
      </body>
    </html>
  );
}
