# Product
<!-- impeccable:product-schema 1 -->

> Written by an agent from the repository and hazy's brief (no live interview was possible). Facts marked (inferred) are the agent's reading, not confirmed answers.

## Platform
web

## Users
Crypto users who have touched many networks: airdrop farmers, NFT flippers, DeFi tourists, SODAX community members. They hold small leftover balances ("dust", "fragments") on chains they no longer use. The job: find everything worth moving and consolidate it into one token on one network, without bridging each fragment by hand. (inferred from product copy)

## Product Purpose
Just Sweep It scans a connected wallet on every network SODAX can swap on, prices each balance, flags what is worth moving versus what fees would eat, and walks each selected fragment into a single output token through SODAX intents, one signature at a time. Success: a cleaner wallet, honest fee math before any signature, and nothing ever lost (stuck intents can be cancelled, stranded hub assets withdrawn).

## Positioning
Not a bridge and not an aggregator: a consolidator. It reads every chain family the SODAX wallet kit can connect (EVM, Solana, Sui, Stellar, ICON, Injective, NEAR, Stacks, Bitcoin, XRP, TON, ...) and settles through the SODAX solver network over the SODAX HTTP API, so one queue can drain fragments from very different chains into one destination.

## Operating Context
Users connect one wallet per chain family, scan, select fragments, pick a destination token and network, confirm a pre-flight plan that states signature count and network switches, then sign sequentially. A Demo mode runs the full flow with sample balances and no wallet. A Fees page shows partner fee earnings (15 bps) and a Recovery page/section handles stuck intents and stranded hub assets.

## Capabilities and Constraints
- Swaps over the SODAX HTTP API (quote, allowance/approve, intents, submit-tx, status, cancel). Tokens and networks are loaded live from the API.
- Partner fee: 15 bps per swap to the configured partner address.
- Fee claiming and stranded hub-asset withdrawal use a minimal @sodax/sdk because the API has no HTTP path for them.
- Non-custodial: every action is signed by the user. No real-money transactions in testing.
- Stocks (tokenized equities such as TSLAx, NVDAx, SPY, AAPL) are swappable tokens and can be chosen as destinations.

## Brand Commitments
- Name: "Just Sweep It" (binding).
- Never write "SODAX Solver"; say "the SODAX solver network" or "intent-based, filled by solvers".
- Copy: plain, confident, first-person-friendly, light on em dashes. Numbers in tabular mono.
- hazy explicitly released the previous glass / vermilion / neo-Tokyo look and the scroll-video hero; a new identity is allowed.

## Evidence on Hand
- Live partner fee summary from the SODAX API for the configured receiver.
- Live token registry (~700 tokens, 28 chain keys).
- No user counts, testimonials, or volume claims exist; do not invent any.

## Product Principles
1. Honest math before any signature: value, fees, net, signature count.
2. One failure never stops the rest of the sweep.
3. Nothing is ever lost: every stuck state has a visible way back.
4. Every network, read live, never hard-coded.
