# Veto — Solana Pre-Swap Safety & Token Audit Suite

**Veto** is a mobile-first Solana token audit, discovery, comparison, and wallet risk/PnL tool built with **Next.js (App Router, Turbopack)**, **TypeScript**, **Tailwind CSS**, and **Motion**.

---

## Core Modes & Features

### 1. Token Scanner, Swap Guard & Live Tape (`/app` & `/check/[mint]`)
* **Safety Verdicts (`SAFE` / `CAUTION` / `HIGH RISK`):** Checks liquidity, non-LP whale concentration, and SPL / Token-2022 mint, freeze, and permanent delegate authorities.
* **Pre-Swap Quote & Safe-Size Guard:** Estimates swap price/slippage impact (`1%` / `3%` thresholds) and safe sizing before execution.
* **Risk Diffs & Watchlist:** Compares score, liquidity, and whale share against prior scans for saved/recent tokens.
* **10s Auto-Refreshing DEX Tape:** Streams live trades with in-app trader bag and Solana PnL inspection.
* **One-Tap Copy Receipt & Quick Compare:** Copies a formatted audit summary or jumps straight into a rival comparison.

### 2. Rug Radar & Safe Gems (`/radar`)
* **New Pools:** Screens newly created Solana liquidity pools.
* **Safe Gems:** Filters tokens via CoinGecko Megafilter layered with batched Solana RPC authority checks.

### 3. Side-by-Side Token Compare (`/compare`)
* Compares two Solana tokens across safety score, DEX liquidity, swap impact, top non-LP whale share, 24h buy pressure, and authority status via shareable `/compare?a=...&b=...` URLs.

### 4. Wallet X-Ray, PnL & Smart-Money Feed (`/wallet`)
* Audits SPL and Token-2022 holdings alongside Solana Net PnL, Win Rate, and tier badges.
* Supports **Batch Refresh (`Refresh All`)**, sorting by **Net PnL** or **Win Rate**, and a **Smart-Money Token Activity** feed.

### 5. Solana Blinks, Score Cards & PWA (`/blink/[mint]`)
* Exposes Solana Actions/Blinks endpoints, dynamic score cards, and installable PWA support.

---

## Tech Stack

* **Framework:** Next.js (App Router + Turbopack), React, TypeScript
* **Styling & Motion:** Tailwind CSS, Motion, Lucide Icons
* **Data:** CoinGecko API routes (`/api/search`, `/api/radar`, `/api/quote`, `/api/security`, `/api/brief`, `/api/wallet`) + Solana Mainnet RPC

---

## Local Development

```bash
npm install
npm run dev
```

Create a local .env.local for your RPC/API keys (never commit secrets).

Verify types and build:

```bash
npx tsc --noEmit && npm run build
```

---

## Disclaimer

Veto provides informational onchain risk signals and quote estimates for research purposes only—not financial, legal, or investment advice.
