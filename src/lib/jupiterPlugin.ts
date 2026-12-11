export type JupiterFormProps = {
  initialInputMint?: string;
  initialOutputMint?: string;
  initialAmount?: string;
  fixedMint?: string;
  referralAccount?: string;
  referralFee?: number;
};

export type JupiterInitOptions = {
  displayMode: "modal" | "integrated" | "widget";
  integratedTargetId?: string;
  formProps?: JupiterFormProps;
};

declare global {
  interface Window {
    Jupiter?: {
      init: (options: JupiterInitOptions) => void;
      close?: () => void;
    };
  }
}

const SCRIPT_ID = "veto-jupiter-plugin-script";
const SCRIPT_SRC = "https://plugin.jup.ag/plugin-v1.js";
const WSOL_MINT = "So11111111111111111111111111111111111111112";

const REFERRAL_ACCOUNT =
  process.env.NEXT_PUBLIC_JUPITER_REFERRAL_ACCOUNT?.trim() || "";
const RAW_FEE_BPS = Number(
  process.env.NEXT_PUBLIC_JUPITER_REFERRAL_FEE_BPS || "50"
);
const REFERRAL_FEE_BPS = Number.isFinite(RAW_FEE_BPS)
  ? Math.max(50, Math.min(255, Math.round(RAW_FEE_BPS)))
  : 50;

let loadPromise: Promise<void> | null = null;

export function loadJupiterPlugin(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser required"));
  }
  if (window.Jupiter?.init) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.Jupiter?.init) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          loadPromise = null;
          reject(new Error("Failed to load Jupiter Plugin"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loadPromise = null;
      reject(new Error("Failed to load Jupiter Plugin"));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function openJupiterSwapModal(params: {
  outputMint: string;
  solAmount?: number;
}) {
  await loadJupiterPlugin();
  if (!window.Jupiter?.init) {
    throw new Error("Jupiter Plugin unavailable");
  }

  const lamports =
    params.solAmount && params.solAmount > 0
      ? String(Math.round(params.solAmount * 1_000_000_000))
      : undefined;

  const formProps: JupiterFormProps = {
    initialInputMint: WSOL_MINT,
    initialOutputMint: params.outputMint,
    ...(lamports ? { initialAmount: lamports } : {}),
    ...(REFERRAL_ACCOUNT
      ? {
          referralAccount: REFERRAL_ACCOUNT,
          referralFee: REFERRAL_FEE_BPS,
        }
      : {}),
  };

  window.Jupiter.init({
    displayMode: "modal",
    formProps,
  });
}

export function isReferralConfigured(): boolean {
  return Boolean(REFERRAL_ACCOUNT);
}
