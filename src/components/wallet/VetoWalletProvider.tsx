"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  PhantomProvider,
  AddressType,
  darkTheme,
  lightTheme,
} from "@phantom/react-sdk";

const APP_ID = process.env.NEXT_PUBLIC_PHANTOM_APP_ID?.trim() || "";

const WalletReadyContext = createContext(false);

export function useWalletReady() {
  return useContext(WalletReadyContext);
}

class WalletErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export default function VetoWalletProvider({
  children,
  walletButton,
}: {
  children: React.ReactNode;
  walletButton?: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setMounted(true);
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

  const config = useMemo(() => {
    if (APP_ID) {
      const redirectUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback`
          : "https://mintcheck-solana.vercel.app/auth/callback";
      return {
        providers: ["google", "apple", "injected", "deeplink"] as (
          | "google"
          | "apple"
          | "injected"
          | "deeplink"
        )[],
        appId: APP_ID,
        addressTypes: [AddressType.solana],
        authOptions: { redirectUrl },
      };
    }
    return {
      providers: ["injected"] as "injected"[],
      addressTypes: [AddressType.solana],
    };
  }, []);

  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <WalletErrorBoundary fallback={<>{children}</>}>
      <PhantomProvider
        config={config}
        theme={isDark ? darkTheme : lightTheme}
        appName="Veto"
        appIcon="https://mintcheck-solana.vercel.app/api/icon/192"
      >
        <WalletReadyContext.Provider value={true}>
          {children}
          {walletButton}
        </WalletReadyContext.Provider>
      </PhantomProvider>
    </WalletErrorBoundary>
  );
}
