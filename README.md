# Just Sweep It

Find the leftover balances in every wallet you own, on every network SODAX swaps on, and sweep the
ones you pick into one token on one network. Stocks and ETFs included. 0.15% partner fee, non-custodial.

Live: https://just-sweep-it-app.vercel.app · Demo (no wallet): https://just-sweep-it-app.vercel.app/sweep?demo=1

## How it works

- **Registry**: networks and tokens come from `GET /v1/swaps/tokens`; prices from `GET /v1/be/oracle/latest`
  joined on each token's hub asset. Stocks are flagged from the API (`isRwa`, plus xStock / Robinhood Token names).
  Nothing is hard-coded.
- **Wallets**: `@sodax/wallet-sdk-react` 2.4.0 with all 14 families enabled (EVM x15, Solana, Sui, Stellar, ICON,
  Injective, NEAR, Stacks, Bitcoin, Tron, XRP, TON, Zcash, Cardano).
- **Scan**: EVM and Solana on the server (`/api/discover`, Alchemy / Helius, public RPC fallback); every other
  family in the browser through the kit's `XService.getBalances`.
- **Sweep**: each fragment runs the SODAX API submit-tx flow (quote, deadline, allowance/check, approve, trustline,
  intents, sign, submit-tx, submit-tx/status) through a same-origin proxy (`app/api/sodax/[...path]`) that holds the
  key and stamps the partner fee.
- **Recovery**: unfilled intents are re-handed (`submit-tx` is idempotent) or cancelled with `intents/cancel`.
- **The one SDK exception**: the HTTP API has no endpoint for hub-wallet balances/withdrawal or partner fee claiming,
  so `/fees` lazy-loads `@sodax/sdk` 2.4.0 for those two actions only (`lib/hub/sdk.ts`).

## Layout

- `app/page.tsx`: landing (live counts, every network, every stock listing)
- `app/sweep`, `components/app/Sweeper.tsx`: scan, select, teller window, clearing queue, returned items
- `app/fees`, `components/app/Fees.tsx`: partner fee statement, claim, hub recovery
- `lib/sweep/*`: API client, per-family signing, executor, queue, pending-sweep persistence
- `lib/server/*`: keyed SODAX fetch, registry, discovery, rate limit

## Run

```bash
pnpm install
cp .env.example .env.local   # SODAX_API_KEY at minimum
pnpm dev                     # http://localhost:3302
pnpm typecheck && pnpm test && pnpm build
```
