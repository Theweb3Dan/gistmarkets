# GistMarkets — Trade the gist.

![GistMarkets mark](public/favicon.svg)

**Prediction markets for the football, music and stories Nigerians actually
argue about — starting with Premier League Matchweek 15.**

Built for the Solana **Perps & Prediction Markets** hackathon (Dec 2026).
Live demo: https://theweb3dan.github.io/gistmarkets/
Demo video: https://github.com/Theweb3Dan/gistmarkets/releases/download/demo-v1/gistmarkets-demo.mp4 (1:50, motion graphics, Kokoro am_michael voiceover — real devnet captures, full create → trade → resolve → claim loop)

---

## The problem

Every weekend, Nigerian football fans argue about the same thing: who wins
on Saturday. There is no market for their argument.

- **Polymarket geo-restricts Nigeria.** Its books are US politics and global
  crypto — no NPFL, no Super Eagles, no Headies, no way to fund from naira.
- **Luno launched prediction markets in Nigeria, but only on crypto prices**
  — will BTC or SOL close above a level in 24 hours. It says it will stay
  focused on crypto prices, not real-world events.
- **BlockForecast** is the Nigeria-first generalist on Base. A generic
  "Nigeria Polymarket" would just copy it on another chain.

So the fan who knows his team still has nowhere to put that knowledge —
except a bookmaker who sets the odds, takes the margin, and can limit him.

## The wedge: football-first, short-horizon, community-launched

GistMarkets does one thing and does it well. Markets live and die in a
weekend: created around real fixtures, traded while the gist is hot,
resolved from the official result. Anyone can propose a market in 60
seconds. No crypto-price markets (another entry in this hackathon already
does that). No perps engine. No long politics.

Seeded for Matchweek 15, Dec 12–14:

| Market | Kick-off (WAT) |
| --- | --- |
| Will Man City beat Chelsea? | Sat 12 Dec, 6:30pm |
| Will Arsenal beat Bournemouth? | Sun 13 Dec, 3:00pm |
| Will Man Utd beat Crystal Palace? | Sun 13 Dec, 8:00pm |

Plus one short TEST market, created, traded, resolved and claimed on devnet
to prove the full loop. Every market links to Solscan — verify in one click.

## Why Solana

A $5 YES/NO trade on a Saturday match cannot pay Ethereum fees — the fee
would be the bet. Solana makes small-stake weekend markets viable: trades
confirm in under a second for a fraction of a cent, so the price can move
with the crowd while a match is live. And the wallets the judges
themselves ship — Phantom and Solflare — are the wallets our users already
have. GistMarkets belongs on Solana because its whole product is fast,
cheap, small trades at match time.

## Why the pm-AMM (not an order book)

The on-chain engine is the **PREDICT pm-AMM** — the Paradigm pm-AMM
(Moallemi & Robinson, 2024) — not our own program. We chose it deliberately:

- **Time-decaying liquidity fits short markets.** Liquidity decays as
  kick-off approaches, which is exactly how a weekend market should behave:
  deep when the gist starts, resolving cleanly at full time.
- **No order book needed for thin local markets.** An order book for
  "Will Arsenal beat Bournemouth?" would sit empty. The pm-AMM always
  quotes a price, even with three traders.
- **Permissionless crowd-bootstrapped markets fit community gist.**
  Commitment Vaults let a crowd propose and fund a market together — the
  mechanism our "propose a market" flow is built toward.
- **Continuous LP yield** rewards the people who seed liquidity for their
  own team's match.

An LMSR needs a subsidised loss bound, a constant-product AMM misprices
binary outcomes, and parimutuel pools pay out only at the end with no
live price. The pm-AMM is the right engine for this wedge. Program ID and
mint are below; the SDK is `@pm-amm/sdk` (MIT).

## What works today

- Home: YES/NO prices read live from devnet pm-AMM reserves, kick-off
  countdowns, liquidity, resolution source on every card.
- Market page: buy YES/NO with test USDC, sell, live price impact, your
  position, claim after resolution — all wired to real pm-AMM transactions.
- Create a market: question, duration, opening price, bootstrap deposit —
  creates on devnet in one transaction.
- TEST market: ran the full loop on devnet 8 Dec 2026 — created, bought
  10 YES (price 50.00% → 61.11%), resolved YES, claimed 17.629475 test
  USDC. Every step linked in EVIDENCE.md.

Roadmap only (not shipped): Commitment Vault crowd-launch, Afrobeats and
Nollywood categories, creator markets, mainnet when ready. Vaults are the
next step — they are not claimed as shipped.

## Traction — devnet, honest numbers

No fake volume, no fake users. Everything below is a real devnet trade,
linked to Solscan. Devnet test USDC has no real value.

| Metric | Number |
| --- | --- |
| Seeded markets live | 4 (3 football + 1 TEST, resolved) |
| Trades (devnet) | 1 swap |
| Unique wallets traded | 1 (builder — devnet demo, seeded hours ago) |
| Test-USDC swap volume | 9.90 |
| Test-USDC liquidity deposited | 325 |
| Winnings claimed | 17.629475 test USDC |
| Fees generated on pm-AMM | 0.10 test USDC (1% swap fee → DAO) |

Status, 8 Dec 2026 ~02:30 WAT: seeded and proven end to end — 3
Matchweek 15 markets live on devnet at 50.00% YES, TEST market created,
traded (50.00% → 61.11%), resolved YES and claimed. Full evidence,
PDAs and Solscan links in EVIDENCE.md. We will not invent traction.

## Architecture

```
Next.js (static export) ──► @pm-amm/sdk ──► pm-AMM program (devnet)
   Phantom / Solflare wallets        mock USDC, no custom program
```

- Program ID (devnet): `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`
- Mock USDC mint (devnet): `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`
- RPC: public devnet (`https://api.devnet.solana.com`); override with
  `NEXT_PUBLIC_SOLANA_RPC`.
- The app reads prices from pm-AMM reserves (`priceFromReserves`) — no
  off-chain price mock for trading.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to out/
```

Seed the markets (needs devnet SOL in the builder wallet):

```bash
node scripts/seed-resilient.cjs  # creates markets, trades + resolves the TEST market
# scripts/seed.cjs is the same flow; the resilient version polls HTTPS for
# confirmations instead of websockets (needed behind a proxy that breaks wss).
```

## Standalone potential

After the hackathon: Afrobeats and Nollywood categories (same engine, new
questions), creator markets for YouTubers and streamers whose audiences
already argue in the comments, and a mobile-first matchday flow. The
pm-AMM core does not change. Mainnet only when the product earns it —
devnet first, real users second, real money last.

## Disclosures

Devnet only. All funds are test USDC with no real value. 18+ only.
Prediction markets sit in a regulatory grey zone in Nigeria and
GistMarkets is not a licensed betting product. Never trade with money you
cannot afford to lose.

## License

MIT — see LICENSE. The pm-AMM is MIT-licensed open source by
sparkfun-labs; GistMarkets discloses it as the on-chain engine and builds
on it, it does not claim it.
