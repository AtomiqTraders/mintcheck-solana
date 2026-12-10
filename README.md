# Veto — Pre-Swap Solana Token Safety & Blinks

Mobile-first Solana token risk scanner and Solana Action / Blink app built for **Long Tail: Consumer Apps with Coingecko Data**.

## Live Links
- **Live App:** https://mintcheck-solana.vercel.app/
- **Example Audit:** https://mintcheck-solana.vercel.app/check/Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump
- **In-App Blink Preview:** https://mintcheck-solana.vercel.app/blink/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN
- **Solana Action Endpoint:** https://mintcheck-solana.vercel.app/api/actions/check/{mint}

## How Coingecko API is Used
All market, pool, chart, and holder intelligence runs server-side via the **Coingecko Pro Onchain API** (`solana`):
- `/onchain/networks/solana/tokens/{address}?include=top_pools` — Price, FDV, DEX liquidity, pool age, and 24h buy/sell honeypot flow.
- `/onchain/networks/solana/tokens/{address}/info` — Metadata, holder count, GT verification, and GeckoTerminal score.
- `/onchain/networks/solana/tokens/{address}/top_holders` — Whale concentration with labeled LP/pool vaults separated out.
- `/onchain/networks/solana/pools/{pool_address}/ohlcv/hour` — Live 24h price sparklines.
- `/onchain/networks/solana/trending_pools?include=base_token&duration=24h` — Real-time trending Solana pools.

## How Solana is Used
- **Direct Mainnet RPC Audits (`@solana/web3.js`):** Inspects raw SPL and Token-2022 mint accounts for active Mint Authority, Freeze Authority, and Token-2022 permanent delegate / transfer fee extensions.
- **Solana Actions & Blinks (`/actions.json`, `/api/actions/check/[mint]`, `/blink/[mint]`):** Spec v2.2.1 compliant GET/POST endpoints returning zero-transfer **Solana Memo Program** attestation transactions, complete with an in-app live Blink preview and transaction simulator.

## Local Setup
1. `git clone https://github.com/AtomiqTraders/mintcheck-solana.git && cd mintcheck-solana`
2. `npm install`
3. `cp .env.example .env.local` and set `COINGECKO_API_KEY`
4. `npm run dev`

## Attribution
Market and on-chain data powered by [Coingecko API](https://www.coingecko.com/en/api) and [GeckoTerminal](https://www.geckoterminal.com).
