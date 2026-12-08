# GistMarkets — on-chain evidence

All numbers here are real devnet transactions. Nothing is mocked.
Last updated: 8 Dec 2026 ~02:30 WAT — seeding COMPLETE, full loop proven.

## Status

- **App:** built (Next.js 14 static export, `npm run build` clean, 10/10
  static pages) and design-verified — home + market detail + create
  screens checked at 1440px and 390px in Firefox (Playwright), no
  console errors; only failure is the wallet-adapter's Google Fonts
  request, which fails only through this VM's proxy (loads fine in a
  normal browser) and falls back to system fonts.
- **Repo:** https://github.com/Theweb3Dan/gistmarkets
- **Live demo:** https://theweb3dan.github.io/gistmarkets/ — seeded build
  redeployed after seeding; verified live with real pm-AMM prices (see
  below). Netlify import from GitHub still pending (no Netlify token on
  hand — needs parent/browser task).
- **Demo video:** https://github.com/Theweb3Dan/gistmarkets/releases/download/demo-v1/gistmarkets-demo.mp4
  — 1:50 motion graphics (Raenest v5 style), Kokoro am_michael voiceover,
  real devnet captures; trade/claim moments are PIL-drawn cards driven by
  the real seed numbers. Verified frame by frame; source in
  `demo-video/` (`render.py`, `timeline.json`, `audio.py`, `captions.srt`).
- **Builder wallet (devnet):** `3aptqgqP3X6T4iWKdt25RywEevPwp4PCBYKLDeiaANoy`
- **Builder test USDC:** 1,000 mUSDC claimed from the pm-AMM faucet
  (tx `5vjDfH7LifaoYgPbFKbBs4PsmCm6M8FZnrWVpvKQSxC2cMtrHf9KVGMbAAtYXVE4cQPXGtfetUh7NE38qY3EVJLn`).
  Balance after seeding: **682.729475 test USDC** (325 deposited as
  liquidity + 9.90 traded − 17.629475 claimed back).
- **Builder SOL:** 2 devnet SOL claimed at faucet.solana.com (GitHub
  sign-in, 8 Dec ~02:15 WAT) after the cloud-browser Turnstile checks
  failed and the RPC airdrop returned 410. Balance after seeding:
  **1.8887869 SOL** (7 txs; network fees 0.000035 SOL total, rest is
  account rent for markets/mints/metadata).
- **Seeded:** all 3 Matchweek 15 markets live on devnet; TEST market
  created, traded, resolved YES and claimed — full loop complete
  8 Dec ~02:30 WAT.
- **Design verification (post-seeding, 8 Dec ~02:40 WAT):** home +
  market detail + create + TEST detail re-checked at 1440px and 390px
  in Firefox (Playwright) against the seeded build — clean, no console
  errors, no dead links (Premier League source, GitHub, live pages all
  200; Solscan tx page verified live), no overflow. One real bug found
  and fixed: liquidity displayed pool value in micro-USDC as dollars
  ($99.8M) — `fetchMarketState` now divides by 1e6, showing the true
  ~$99.86 per market. The only failed request in the VM is the Google
  Fonts load (proxy MITM cert), which loads fine in a normal browser
  and falls back to system fonts.

### How seeding actually landed (notes for reproducibility)
- The stock seed script (`scripts/seed.cjs`) failed twice in this VM for
  environment reasons, not product reasons: first 0 SOL, then
  `TransactionExpiredTimeoutError` — the tx had actually landed
  (Man City create, finalized slot 530654541) but the SDK confirms via
  websocket subscription, which breaks through this VM's egress proxy
  (ws EPROTO errors). Fix: `scripts/seed-resilient.cjs` monkey-patches
  `client.sendIxs` to send the raw tx and poll `getSignatureStatuses`
  over HTTPS until confirmed/finalized, and writes progress after every
  step so a crash never loses a landed market.
- The pm-AMM program rejects TEST durations under ~600s
  (`InvalidDuration`, error 6012 — 300s failed on-chain; 600s simulates
  clean). TEST market uses 600s. `scripts/seed.cjs` was updated to 600s
  to match.

## Seeded markets (live on devnet)

| Market | Market ID | PDA | Create tx |
| --- | --- | --- | --- |
| Will Man City beat Chelsea? | 279884452775397 | [EZFaaqihLcXZEzPiewNz3aLzJ6i5jGC2bfiufmEs52Zc](https://solscan.io/account/EZFaaqihLcXZEzPiewNz3aLzJ6i5jGC2bfiufmEs52Zc?cluster=devnet) | [UEJxmuXk…](https://solscan.io/tx/UEJxmuXkG3epEjcqnZ5UAi22dMHjyAXTe7gDB7sFSY7wgQr235dma9ZaTFgHsYyXR2VYncX2maMWBmMZitkqUJM?cluster=devnet) |
| Will Arsenal beat Bournemouth? | 79466005724973 | [3XLCWEzeyd42ED3SfCmZesh5vWH3nXpGFUAsim8EQ6WM](https://solscan.io/account/3XLCWEzeyd42ED3SfCmZesh5vWH3nXpGFUAsim8EQ6WM?cluster=devnet) | [4DciXdJz…](https://solscan.io/tx/4DciXdJz4EmQ6X2jMPLWPK1pRU1ewAQ43uETLN5Rwmxt287DoJ2aiq97D5Ens7aNCvDdvrCsK8EbBnWvCuM8piit?cluster=devnet) |
| Will Man Utd beat Crystal Palace? | 264407169433858 | [2WbqekyyropjxPrS62uZGydPsGHAvchT4VKDmC6NsZGH](https://solscan.io/account/2WbqekyyropjxPrS62uZGydPsGHAvchT4VKDmC6NsZGH?cluster=devnet) | [2ur4YoYP…](https://solscan.io/tx/2ur4YoYPChHvakPARDCCh8XN39jwcshsrp6mttyHS4X8yoZHXSt8t31MLPZaCfiZ1up3TPPXVGbQU8BHv4CCnGqo?cluster=devnet) |

All three seeded at 50.00% YES (100 test USDC liquidity each), verified
by reading pm-AMM reserves on-chain after seeding. Kick-offs: Man City v
Chelsea Sat 12 Dec 18:30 WAT, Arsenal v Bournemouth Sun 13 Dec 15:00 WAT,
Man Utd v Crystal Palace Sun 13 Dec 20:00 WAT.

## TEST market (full loop — complete)

Market: **TEST - Will this demo market resolve YES?**
PDA: [D7xzsRXYXTFsLPosnMBCptYq768g4sVVWtqGPinqwHW6](https://solscan.io/account/D7xzsRXYXTFsLPosnMBCptYq768g4sVVWtqGPinqwHW6?cluster=devnet)
(market ID 161304849614807, 600s duration, 25 test USDC deposit)

| Step | Tx | Result |
| --- | --- | --- |
| Create | [5YFKp41D…](https://solscan.io/tx/5YFKp41DWbD8ZCWvBv2GoW1BXkykiqVwRyD5gshkaqV2qBT5oMeNrZv5uekMLTocSEzTWPmpCf9oL1sdXpp22Xx8?cluster=devnet) | Market live at 50.00% YES |
| Buy 10 YES | [664AdcX4…](https://solscan.io/tx/664AdcX4niZ1CQn4cWnzKfCDUnqhQE5NQytcosCXcrMcEk2DZoEsniCVjb2T9UMcXQVMRkJjTt71BMPCjPFigzYU?cluster=devnet) | 9.90 test USDC in → 17.629475 YES shares; price **50.00% → 61.11%** |
| Resolve YES | [35Gbktvk…](https://solscan.io/tx/35GbktvkXBpV8duaFEa1ZKfg6F9817eAWJFUphbH1GnnFDr5P4X74swTKQo7bPNXek2jYx72JyvQ7Pb3nZ3haCzb?cluster=devnet) | Resolved YES (winningSide 1) |
| Claim winnings | [43dXux9D…](https://solscan.io/tx/43dXux9D6xhQgTEW7tBovnsYumK3yX24vRMGWGZsEFyrXZa1XG2zQCiCezik6CJfPnUZWc9KouzK8WoeEAWPNpgL?cluster=devnet) | **+17.629475 test USDC** ($1 per YES share, exact) |

Balance trail (builder USDC ATA, verified from tx token balances):
1,000 → 900 → 800 → 700 → 675 (deposits) → 665.1 (trade) → 682.729475
(claim). The 0.10 test USDC protocol fee on the swap went to the pm-AMM
DAO account — see Traction.

## Traction (devnet, honest)

One wallet (the builder) has traded so far — this is a devnet demo seeded
hours ago, not a live user base. No numbers are projected or inflated.

| Metric | Number |
| --- | --- |
| Seeded markets live | 4 (3 football + 1 TEST, resolved) |
| Trades (swaps) | 1 |
| Unique wallets traded | 1 (builder) |
| Test-USDC swap volume | 9.90 |
| Test-USDC liquidity deposited | 325 (100 + 100 + 100 + 25) |
| Winnings claimed | 17.629475 test USDC |
| Protocol fees generated on pm-AMM | 0.10 test USDC (1% swap fee → DAO) |
| Network fees (7 txs) | 0.000035 SOL |
| YES price move on the 1 trade | 50.00% → 61.11% |

## Earlier blocker, for the record (resolved)

- `requestAirdrop` on `api.devnet.solana.com`: **410 Gone — "The RPC
  faucet is closed on this cluster."** (Public airdrop closed Dec 1, 2026.)
- pm-AMM faucet (`POST pm-amm-devnet.vercel.app/api/faucet`): returns
  1,000 mUSDC but `"sol": 0, "solSkipped": "reserve"` — its SOL reserve
  is empty.
- faucet.solana.com: Cloudflare Turnstile failed for the cloud browser
  twice and for the user in person; the site also states AI agents
  should not use it. Resolved when Daniel signed in with GitHub on the
  faucet and claimed 2 SOL (~02:15 WAT).
