# Veto — Pre-Swap Solana Token Safety Companion

**Veto** is a mobile-first consumer safety app, Solana Blink, and installable PWA that helps Solana users avoid rugs, thin liquidity, and risky wallet exposure before signing a swap.

- **Live App:** https://mintcheck-solana.vercel.app
- **Track:** Long Tail: Consumer Apps with Coingecko Data (Superteam Earn)

## Core Features

1. **Token Audit & Ticker Search (`/app`, `/check/[mint]`):** Search by ticker (`BONK`, `WIF`, `JUP`) or mint for instant `SAFE / CAUTION / HIGH RISK` verdicts (`0–100`), LP vs. whale separation, `$1K` swap impact, hourly OHLCV, and local Watchlist + Recent Scans.
2. **Auto-Refreshing Live DEX Tape & In-App Trader Inspector:** Streams live Solana DEX swaps every 10s with whale (`$1K+`) alerts, rapid flip flags, and an in-app holding drawer showing each trader's live bag, `%` of supply, SOL balance, and CoinGecko Solana PnL.
3. **Rug Radar & Safe Gems (`/radar`):** Screens fresh Solana DEX launches (`new_pools`) and CoinGecko **Pools Megafilter** Safe Gems (`good_gt_score`, `has_social`, `$25K+` liquidity & volume) with batched Solana RPC authority checks.
4. **Head-to-Head Token Compare (`/compare`):** Parallel audit of any two Solana tokens across 6 battle metrics with shareable `/compare?a=...&b=...` links.
5. **Wallet X-Ray & Solana PnL (`/wallet`):** Phantom/Solflare/Backpack connect or read-only paste for batched SPL + Token-2022 risk audits paired with CoinGecko Solana Net PnL, Realized/Unrealized, and Win Rate.
6. **Solana Blinks & Dynamic OG Score Cards (`/blink/[mint]`, `/api/actions/check`, `/api/og/[mint]`):** Live `GET`/`POST` Solana Action endpoint and 1200x630 shareable Score Cards.

## How Coingecko API Is Used

All market, pool, holder, trade, Megafilter, and Wallet PnL data is fetched live server-side from the CoinGecko Onchain API (keys are never exposed to the browser):

- `GET /onchain/networks/solana/tokens/{address}?include=top_pools` — Price, FDV, liquidity reserves & pools
- `GET /onchain/networks/solana/tokens/{address}/info` — Socials, verification & GT score
- `GET /onchain/networks/solana/tokens/{address}/top_holders` — Non-LP whale concentration *(Analyst+)*
- `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` — Hourly price/volume trend
- `GET /onchain/networks/solana/tokens/{address}/trades` — Live DEX tape & anomaly flags *(Analyst+)*
- `GET /onchain/networks/solana/tokens/multi/{addresses}` — Batch pricing for Wallet X-Ray, Compare & Trader Drawer
- `GET /onchain/networks/solana/new_pools` & `trending_pools` — Live fresh launches & discovery
- `GET /onchain/pools/megafilter` — Safe Gems pre-filtered Solana pools *(Analyst+)*
- `GET /onchain/search/pools` — Instant Solana ticker/name search
- `GET /onchain/wallets/{address}/pnl?networks=solana` — Solana Net PnL, Win Rate & Smart-Money tiers *(Analyst+)*

## How Solana Is Used

- **Mainnet RPC Authority & Extension Audits:** `getAccountInfo` and batched `getMultipleAccounts` (`jsonParsed`) check live `mintAuthority`, `freezeAuthority`, and Token-2022 `permanentDelegate` / `transferFeeConfig`.
- **Portfolio & Trader Bag Inspection:** `getBalance`, `getTokenAccountsByOwner` (SPL + Token-2022), and `getTokenSupply`.
- **Wallets & Blinks:** Phantom/Solflare/Backpack connection with mobile deep links + live `GET`/`POST` Solana Action at `/api/actions/check`.

## Local Setup

1. Run `git clone https://github.com/AtomiqTraders/mintcheck-solana.git && cd mintcheck-solana`
2. Run `npm install && cp .env.example .env.local`
3. Add your `COINGECKO_API_KEY` inside `.env.local` (never commit real keys)
4. Run `npm run dev` and open `http://localhost:3000`

## Attribution

Powered by [Coingecko API](https://www.coingecko.com/en/api?utm_source=veto&utm_medium=referral). Built from scratch for the **Long Tail: Consumer Apps with Coingecko Data** hackathon.
