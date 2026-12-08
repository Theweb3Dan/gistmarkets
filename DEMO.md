# GistMarkets — demo video (MOTION GRAPHICS version)

Under 3 minutes. Motion graphics in the Raenest v5 language — **not** a plain
screen recording. Reference build: `~/workspace/raenest-animation-v5/`
(render.py, timeline.json, audio.py, captions.srt, raenest-track-c-v5.mp4).

## Motion language (v5, adapted to GistMarkets)

- Deep charcoal / near-black background (`#0B0E11`), violet primary
  (`#9945FF`), emerald YES (`#10B981`), rose/red NO (`#F43F5E`), gold
  (`#D4AF37`) only sparingly.
- Market cards float directly on the background — **no phone frame**.
- Pill headlines fly in tilted, with a damped wobble settling to level.
- YES/NO probability bars fill with animated diagonal stripes.
- Check circles sweep (circle draws, then the tick) on trade and claim.
- Giant faint background word: **"GIST"**.
- Sparkles on key moments (price move, claim). Continuous card movement,
  **no cuts** — cards slide/fly, the camera never jumps.
- Voiceover: **Kokoro am_michael** (Daniel's approved voice).
- SFX (pop / whoosh / tick / ding / chime) + music, ducked under narration.
- Captions on every shot. Title card uses the GistMarkets identity (violet
  speech-bubble mark, "Trade the gist.").

## The hard rule

The proof shots MUST still be **real screen captures of the real seeded
markets with real prices and real Solscan tx links on screen** — motion
graphics around the real proof, never fabricated prices, trades, volume or
users. The trade/claim beats animate the app UI as floating cards driven by
the REAL numbers from `scripts/seed-results.json` (price before → after,
shares out, tx signatures), with the Solscan link visible. No AI video
generation (region-blocked), no stock footage.

## Shot list (structure kept from the screen-recording plan)

### 0:00–0:10 — The wedge (story first)
- Title card: GistMarkets mark + "Trade the gist."
- Voiceover/caption: "Nigerian football fans argue every weekend. There was
  no market for their argument — Polymarket blocks Nigeria, Luno only does
  crypto prices. So we built one."
- Pill headlines fly in tilted: "NO MARKET." → "FOR THE ARGUMENT."

### 0:10–1:00 — The 60-second proof
1. Home loads as a floating card: "This weekend" rail, 3 real fixtures,
   kick-off countdowns. Giant faint "GIST" behind.
2. Connect Phantom (devnet) → claim 1,000 test USDC from the faucet.
   Balance counts up on the card.
3. Open **Man City v Chelsea** (real capture, live pm-AMM price).
4. Buy YES with 10 test USDC → confirm → YES bar fills with stripes,
   price moves (real before → after), position appears, check circle
   sweeps. Solscan link for the trade on screen.
5. Pill: "THE PRICE MOVED. THAT'S THE POINT."

### 1:00–1:45 — Create a market
- Create page as a floating card: question, duration, opening price,
  deposit → one transaction → check sweeps → new market live, link shown.
- Pill: "ANYONE CAN LAUNCH ONE. 60 SECONDS."

### 1:45–2:40 — The full loop, on camera
- TEST market card: already traded → wait for expiry → resolve YES (builder
  wallet) → claim winnings → test USDC back in wallet, balance counts up.
  All tx links on screen. This is the part no mock-data entry can show.
- Pill: "CREATE → TRADE → RESOLVE → CLAIM. ON-CHAIN."

### 2:40–2:55 — Close
- "Football-first. Short-horizon. Community-launched. On Solana, with the
  pm-AMM as the engine. Devnet only — no real money."
- Live link + repo link on screen. End card: mark + "Trade the gist."

## Build notes

- Record at 1920×1080; capture the live site at 1440px wide for desktop
  shots; add one 390px mobile shot of the home + bottom-sheet trade panel
  as a floating card.
- Capture AFTER seeding lands, from the live GitHub Pages build:
  `scripts/shots/shots.cjs` (Playwright + system Firefox) for the base
  stills; the trade/claim moments are motion cards built from the real
  seed numbers, not re-enacted clicks.
- Keep the mouse slow in any captured interaction, let each price change
  settle on screen. If a step fails during capture, record the retry — do
  not cut to a fake success.
- Render pipeline: adapt `raenest-animation-v5/render.py` primitives
  (Pill, fly_card, striped bar, draw_check, sparkle, faint word) with the
  GistMarkets palette; per-beat segments; Kokoro narration per beat;
  `audio.py`-style mix (voice + music + SFX); concat + mux with ffmpeg.
- Output: `gistmarkets-demo.mp4` (1920×1080, <3 min) as a GitHub release
  asset on Theweb3Dan/gistmarkets, linked from the README and the
  submission pack.
