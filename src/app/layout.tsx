import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import ThemeToggle from "@/components/ThemeToggle";
import VetoWalletProvider from "@/components/wallet/VetoWalletProvider";
import VetoWalletButton from "@/components/wallet/VetoWalletButton";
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

export const viewport: Viewport = {
  themeColor: "#F5F2FF",
};

export const metadata: Metadata = {
  appleWebApp: {
    capable: true,
    title: "Veto",
    statusBarStyle: "default",
  },
  metadataBase: new URL("https://mintcheck-solana.vercel.app"),
  title: "Veto — Pre-Swap Solana Token Safety & Blinks",
  description:
    "Check mint authorities, DEX liquidity, and whale concentration on any Solana token in seconds. Powered by CoinGecko Onchain API and Solana RPC.",
  icons: {
    icon: [
      { url: "/api/icon/192", sizes: "192x192", type: "image/png" },
      { url: "/api/icon/512", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/api/icon/180", sizes: "180x180", type: "image/png" }],
  },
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
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("veto-theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark");}}catch(e){}})();` }} />
      </head>
      <body className="min-h-screen bg-[#F5F2FF] font-sans text-[#141416] antialiased selection:bg-[#AB9FF2]/40">
        <VetoWalletProvider walletButton={<VetoWalletButton />}>
          <PwaRegister />
          {children}
          <ThemeToggle />
        </VetoWalletProvider>
      </body>
    </html>
  );
}
