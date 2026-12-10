import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Veto — Solana Token Safety",
    short_name: "Veto",
    description:
      "Pre-swap Solana token safety audits, Wallet X-Ray, and Solana Blinks.",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F2FF",
    theme_color: "#F5F2FF",
    icons: [
      { src: "/api/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/api/icon/192", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/api/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/api/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
