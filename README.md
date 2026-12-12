# Veto — Solana Token Safety, Safe Launch & Creator Hub

Veto (`mintcheck-solana`) is a mobile-first Next.js App Router web application for auditing Solana tokens pre-swap, tracking fresh DEX launches, inspecting wallet risk and PnL, publishing Solana Blinks/Actions, and launching fixed-supply SPL tokens with enforced anti-rug guarantees.

## Routes & API Endpoints

- **Pages:** `/`, `/app`, `/check/[mint]`, `/radar`, `/compare`, `/wallet`, `/launch`, `/blink/[mint]`, `/actions.json`
- **Auth:** `/api/auth/discord`, `/api/auth/discord/callback`, `/api/auth/me`, `/api/auth/logout`
- **Safe Launch:** `/api/launch/prepare`, `/api/launch/broadcast`, `/api/launch/upload`, `/api/launch/meta`, `/api/launch/icon`
- **Supabase Persistence:** `/api/launches` (`veto_launches`) and `/api/user-state` (`veto_user_state`)
- **Scanner & Analytics:** `/api/check`, `/api/trending`, `/api/radar`, `/api/compare`, `/api/security`, `/api/trades`, `/api/trades/holding`, `/api/wallet`, `/api/wallet-tags`, `/api/search`, `/api/quote`, `/api/brief`, `/api/actions/check`, `/api/icon/[size]`, `/api/og/[mint]`

## Environment Variables (Vercel)

- `DISCORD_CLIENT_ID` (Normal)
- `DISCORD_CLIENT_SECRET` (Sensitive)
- `VETO_AUTH_SECRET` (Sensitive)
- `SUPABASE_URL` (Normal)
- `SUPABASE_SECRET_KEY` (Sensitive)
- `SOLANA_RPC_URL` (Optional / Normal)
- `PINATA_JWT` (Optional / Sensitive; falls back to `catbox.moe`)
