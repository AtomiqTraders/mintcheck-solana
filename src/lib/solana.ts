import { Connection, PublicKey } from "@solana/web3.js";
import type { SolanaAuthorityReport } from "./types";

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

export function isValidSolanaAddress(address: string): boolean {
  try {
    const pk = new PublicKey(address.trim());
    return PublicKey.isOnCurve(pk.toBytes()) || pk.toBase58() === address.trim();
  } catch {
    return false;
  }
}

export async function inspectSolanaMint(
  mintAddress: string,
  rpcUrlOverride?: string
): Promise<SolanaAuthorityReport> {
  const rpcUrl = rpcUrlOverride || process.env.SOLANA_RPC_URL || DEFAULT_RPC;
  const checkedAt = new Date().toISOString();
  const safeRpcLabel = rpcUrl.includes("devnet.solana.com") ? "Solana Devnet RPC (getParsedAccountInfo)" : rpcUrl.includes("mainnet-beta.solana.com")
    ? "Solana Mainnet RPC (getParsedAccountInfo)"
    : "Custom Solana RPC (getParsedAccountInfo)";

  try {
    const connection = new Connection(rpcUrl, "confirmed");
    const pubkey = new PublicKey(mintAddress.trim());
    const accountInfo = await connection.getParsedAccountInfo(pubkey);

    if (!accountInfo.value) {
      return {
        validMint: false,
        program: "unknown",
        decimals: null,
        mintAuthority: null,
        freezeAuthority: null,
        hasPermanentDelegate: false,
        hasTransferFee: false,
        checkedAt,
        rpcEndpoint: safeRpcLabel,
        error: "Account not found on Solana mainnet",
      };
    }

    const data = accountInfo.value.data;
    if (!("parsed" in data) || data.parsed?.type !== "mint") {
      return {
        validMint: false,
        program: "unknown",
        decimals: null,
        mintAuthority: null,
        freezeAuthority: null,
        hasPermanentDelegate: false,
        hasTransferFee: false,
        checkedAt,
        rpcEndpoint: safeRpcLabel,
        error: "Address exists on Solana, but is not an SPL Token Mint",
      };
    }

    const info = data.parsed.info as {
      decimals?: number;
      mintAuthority?: string | null;
      freezeAuthority?: string | null;
      extensions?: Array<{ extension?: string }>;
    };

    const program =
      data.program === "spl-token-2022"
        ? "spl-token-2022"
        : data.program === "spl-token"
          ? "spl-token"
          : "unknown";

    const extensions = Array.isArray(info.extensions) ? info.extensions : [];
    const hasPermanentDelegate = extensions.some(
      (ext) => ext.extension === "permanentDelegate"
    );
    const hasTransferFee = extensions.some(
      (ext) => ext.extension === "transferFeeConfig"
    );
    const hasTransferHook = extensions.some(
      (ext) => ext.extension === "transferHook"
    );
    const hasDefaultFrozenState = extensions.some(
      (ext) =>
        ext.extension === "defaultAccountState" &&
        (ext as { state?: { state?: string } }).state?.state === "frozen"
    );
    const hasMintCloseAuthority = extensions.some(
      (ext) => ext.extension === "mintCloseAuthority"
    );

    return {
      validMint: true,
      program,
      decimals: typeof info.decimals === "number" ? info.decimals : null,
      mintAuthority: info.mintAuthority ?? null,
      freezeAuthority: info.freezeAuthority ?? null,
      hasPermanentDelegate,
      hasTransferFee,
      hasTransferHook,
      hasDefaultFrozenState,
      hasMintCloseAuthority,
      checkedAt,
      rpcEndpoint: safeRpcLabel,
    };
  } catch (err) {
    return {
      validMint: false,
      program: "unknown",
      decimals: null,
      mintAuthority: null,
      freezeAuthority: null,
      hasPermanentDelegate: false,
      hasTransferFee: false,
      checkedAt,
      rpcEndpoint: safeRpcLabel,
      error: err instanceof Error ? err.message : "Solana RPC query failed",
    };
  }
}
