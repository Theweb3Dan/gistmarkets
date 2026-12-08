# GistMarkets — on-chain evidence

All numbers here are real devnet transactions. Nothing is mocked.
Last updated: 8 Dec 2026 ~02:05 WAT.

## Status

- **App:** built (Next.js 14 static export, `npm run build` clean, 10/10
  static pages) and design-verified — home + market detail + create
  screens checked at 1440px and 390px in Firefox (Playwright), no
  console errors; only failure is the wallet-adapter's Google Fonts
  request, which fails only through this VM's proxy (loads fine in a
  normal browser) and falls back to system fonts.
- **Repo:** https://github.com/Theweb3Dan/gistmarkets (main, commit
  `06180f5`)
- **Live demo:** https://theweb3dan.github.io/gistmarkets/ — verified
  200 on home + detail page; Netlify import from GitHub still pending
  (no Netlify token on hand — needs parent/browser task).
- **Builder wallet (devnet):** `3aptqgqP3X6T4iWKdt25RywEevPwp4PCBYKLDeiaANoy`
- **Builder test USDC:** 1,000 mUSDC claimed from the pm-AMM faucet
  (tx `5vjDfH7LifaoYgPbFKbBs4PsmCm6M8FZnrWVpvKQSxC2cMtrHf9KVGMbAAtYXVE4cQPXGtfetUh7NE38qY3EVJLn`).
- **BLOCKER — devnet SOL: 0.** The builder wallet cannot pay transaction
  fees, so no market can be created yet.

### Why 0 SOL (exact errors, all tried 8 Dec 2026)
- `requestAirdrop` on `api.devnet.solana.com`: **410 Gone — "The RPC
  faucet is closed on this cluster."** (Public airdrop closed Dec 1, 2026.)
- pm-AMM faucet (`POST pm-amm-devnet.vercel.app/api/faucet`): returns
  1,000 mUSDC but `"sol": 0, "solSkipped": "reserve"` — its SOL reserve
  is empty. Retried with a fresh wallet + `role: "player"`: same, 0 SOL.
- Ankr devnet RPC airdrop: error. Alchemy demo RPC: 429 rate-limited.
  Triton devnet RPC: fetch failed.
- Jumpbit faucet: proxies the public RPC airdrop — same 410, dead end.
- `cargo install devnet-pow` (proof-of-work faucet): **FAILED 8 Dec
  ~01:55 WAT** — crates.io downloads timed out through the proxy
  ("transfer too slow", `iana-time-zone-haiku` download failed). Not
  retried; the browser faucet above is the faster route.

### Unblock (2 minutes, needs a browser)
Open https://faucet.solana.com, paste the builder wallet above, pick
devnet, claim **1 SOL** (no login needed, 2 requests per 8h). Then run
`node scripts/seed.cjs` — it creates the 3 seeded markets, trades the
TEST market, resolves it YES and claims. No login, no GitHub, no payment.

## Seeded markets (to be filled by scripts/seed.cjs)

| Market | Market ID | PDA | Create tx |
| --- | --- | --- | --- |
| Will Man City beat Chelsea? | — | — | — |
| Will Arsenal beat Bournemouth? | — | — | — |
| Will Man Utd beat Crystal Palace? | — | — | — |

## TEST market (full loop)

| Step | Tx |
| --- | --- |
| Create | — |
| Buy 10 YES | — |
| Resolve YES | — |
| Claim winnings | — |

## Traction (devnet, honest)

| Metric | Number |
| --- | --- |
| Trades | 0 (blocked on SOL — see above) |
| Unique wallets | 0 |
| Test-USDC volume | $0.00 |
| Fees generated on pm-AMM | $0.00 |

These numbers are updated with real, Solscan-linked figures the moment
seeding lands. They are not projected or inflated.
