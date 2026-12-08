#!/usr/bin/env python3
"""GistMarkets demo narration — Kokoro am_michael, one wav per beat (24k, resampled to 48k)."""
import os, subprocess
import numpy as np
import soundfile as sf

A = os.path.expanduser("~/workspace/gistmarkets/demo-video")
SR = 24000
VOICE = "am_michael"

BEATS = {
    "01-hook": "Nigerian football fans argue every weekend. There was no market for their argument. Polymarket blocks Nigeria. Luno only does crypto prices. So we built one.",
    "02-proof": "This is GistMarkets. Trade the gist. Three real matches are live on Solana devnet right now. Man City versus Chelsea. Arsenal versus Bournemouth. Manchester United versus Crystal Palace. Connect your wallet, claim one thousand test USDC, and pick a side. Ten test USDC on YES for Man City, and watch: the price moves from fifty percent to sixty-one point one, and the position appears. That is the pm-AMM, pricing every trade live, on-chain.",
    "03-create": "And anyone can launch a market. One question, one end time, one source of truth. A deposit bootstraps the liquidity, one transaction, and it is live, priced by the same pm-AMM. Sixty seconds. No order book. No permission needed.",
    "04-loop": "Here is the full loop, on a test market. Created. Traded: ten test USDC bought seventeen point six three YES shares. Resolved YES when it expired. Claimed: seventeen point six three test USDC back in the wallet. Create, trade, resolve, claim. All on devnet, all linked on Solscan.",
    "05-close": "Football first. Short horizon. Community launched. On Solana, with the pm-AMM as the engine. Devnet only, no real money. GistMarkets. Trade the gist.",
}

from kokoro import KPipeline
import torch
torch.set_num_threads(2)
try:
    torch.set_num_interop_threads(1)
except Exception:
    pass
pipe = KPipeline(lang_code="a")

os.makedirs(f"{A}/audio", exist_ok=True)
for name, text in BEATS.items():
    with open(f"{A}/audio/{name}.txt", "w") as f:
        f.write(text)
    parts = []
    for gs, ps, audio in pipe(text, voice=VOICE, speed=1.0):
        parts.append(np.asarray(audio, dtype=np.float32))
        parts.append(np.zeros(int(0.09 * SR), dtype=np.float32))
    if parts:
        parts.pop()
    a = np.concatenate(parts)
    out24 = f"{A}/audio/{name}-24k.wav"
    sf.write(out24, a, SR)
    out48 = f"{A}/audio/{name}-48k.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", out24, "-ar", "48000", out48], check=True)
    print(f"{name}: {len(a)/SR:.2f}s -> {out48}", flush=True)
print("NARRATION DONE")
