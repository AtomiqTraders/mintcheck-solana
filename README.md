# MintCheck — Pre-Swap Solana Token Safety + Blink

Mobile-first Solana token safety checker and Solana Action/Blink built from scratch for Long Tail: Consumer Apps with Coingecko Data.

## Links
- Live App: (add Vercel URL)
- Solana Blink: https://<your-domain>/api/actions/check?mint=<SOLANA_MINT>
- Demo Video: (add <= 3 min link)

## How Coingecko API is Used
All market, liquidity, holder, and metadata checks run server-side via Coingecko Pro Onchain API (network: solana):
- /onchain/networks/solana/tokens/{address}?include=top_pools (price, FDV, liquidity, pool age, 24h buys/sells)
- /onchain/networks/solana/tokens/{address}/info (metadata, holder count, GT verification, GT score)
- /onchain/networks/solana/tokens/{address}/top_holders (Analyst tier whale vs LP concentration)
- /onchain/networks/solana/trending_pools?include=base_token&duration=24h (one-tap trending tokens)

## How Solana is Used
- Direct Solana Mainnet RPC (getParsedAccountInfo via @solana/web3.js) to verify Mint Authority, Freeze Authority, and Token-2022 permanent delegate / transfer fee extensions.
- Solana Actions / Blinks (/actions.json and /api/actions/check) supporting zero-transfer Solana Memo Program safety receipts.

## Local Setup
1. git clone https://github.com/AtomiqTraders/mintcheck-solana.git && cd mintcheck-solana
2. npm install
3. cp .env.example .env.local (set COINGECKO_API_KEY)
4. npm run dev

## Screenshots
(Add 2-4 screenshots after deployment)

## Attribution
Powered by Coingecko API (https://www.coingecko.com/en/api) and GeckoTerminal (https://www.geckoterminal.com).
