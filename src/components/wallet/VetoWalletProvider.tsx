"use client";

import { useEffect, useState } from "react";
import {
  PhantomProvider,
  AddressType,
  darkTheme,
  lightTheme,
} from "@phantom/react-sdk";

const APP_ID = process.env.NEXT_PUBLIC_PHANTOM_APP_ID?.trim() || "";

export default function VetoWalletProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () =>
      setIsDark(document.documentElement.classList.contains("dark"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);

  const redirectUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback`
      : "https://mintcheck-solana.vercel.app/auth/callback";

  const config = APP_ID
    ? {
        providers: ["google", "apple", "injected", "deeplink"] as (
          | "google"
          | "apple"
          | "injected"
          | "deeplink"
        )[],
        appId: APP_ID,
        addressTypes: [AddressType.solana],
        authOptions: { redirectUrl },
      }
    : {
        providers: ["injected", "deeplink"] as ("injected" | "deeplink")[],
        addressTypes: [AddressType.solana],
      };

  return (
    <PhantomProvider
      config={config}
      theme={isDark ? darkTheme : lightTheme}
      appName="Veto"
      appIcon="https://mintcheck-solana.vercel.app/api/icon/192"
    >
      {children}
    </PhantomProvider>
  );
}
