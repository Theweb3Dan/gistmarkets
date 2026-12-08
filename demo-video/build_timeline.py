#!/usr/bin/env python3
"""Build timeline.json + captions.srt from narration durations (Kokoro am_michael)."""
import json, subprocess

BEATS = [
    ("01-hook", 12.50, 14.5, [
        "Nigerian football fans argue every weekend.",
        "There was no market for their argument.",
        "Polymarket blocks Nigeria. Luno only does crypto prices.",
        "So we built one.",
    ]),
    ("02-proof", 30.85, 36.0, [
        "This is GistMarkets. Trade the gist.",
        "Three real matches are live on Solana devnet right now.",
        "Man City versus Chelsea. Arsenal versus Bournemouth. Manchester United versus Crystal Palace.",
        "Connect your wallet, claim one thousand test USDC, and pick a side.",
        "Ten test USDC on YES for Man City, and watch: the price moves from fifty percent to sixty-one point one, and the position appears.",
        "That is the pm-AMM, pricing every trade live, on-chain.",
    ]),
    ("03-create", 17.27, 20.0, [
        "And anyone can launch a market.",
        "One question, one end time, one source of truth.",
        "A deposit bootstraps the liquidity, one transaction, and it is live, priced by the same pm-AMM.",
        "Sixty seconds. No order book. No permission needed.",
    ]),
    ("04-loop", 21.32, 25.0, [
        "Here is the full loop, on a test market.",
        "Created. Traded: ten test USDC bought seventeen point six three YES shares.",
        "Resolved YES when it expired.",
        "Claimed: seventeen point six three test USDC back in the wallet.",
        "Create, trade, resolve, claim. All on devnet, all linked on Solscan.",
    ]),
    ("05-close", 11.68, 14.0, [
        "Football first. Short horizon. Community launched.",
        "On Solana, with the pm-AMM as the engine.",
        "Devnet only, no real money.",
        "GistMarkets. Trade the gist.",
    ]),
]

def ffprobe_dur(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
    return float(out)

beats = []
seg_start = 0.0
srt = []
srt_idx = 1
for name, narr_dur_claimed, seg_dur, caps in BEATS:
    dur = ffprobe_dur(f"audio/{name}-48k.wav")
    # caption timings: split narr window (0.5 -> 0.5+dur) by char length
    total_chars = sum(len(c) for c in caps)
    t = 0.5
    cap_list = []
    for c in caps:
        cd = dur * len(c) / total_chars
        cap_list.append({"start": round(t, 3), "end": round(t + cd, 3), "text": c})
        abs_start = seg_start + t
        abs_end = seg_start + t + cd
        srt.append((srt_idx, abs_start, abs_end, c)); srt_idx += 1
        t += cd
    beats.append({"name": name, "seg_start": round(seg_start, 3), "seg_dur": seg_dur,
                  "narr_dur": round(dur, 3), "narr_start": 0.5, "captions": cap_list})
    seg_start += seg_dur

total = round(seg_start, 3)
json.dump({"total": total, "beats": beats}, open("timeline.json", "w"), indent=1)

def srt_ts(s):
    ms = int(round(s * 1000))
    h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); sec, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{sec:02d},{ms:03d}"

with open("captions.srt", "w") as f:
    for i, a, b, text in srt:
        f.write(f"{i}\n{srt_ts(a)} --> {srt_ts(b)}\n{text}\n\n")
print(f"total {total}s ({total/60:.2f} min), {len(beats)} beats, {len(srt)} captions")
for b in beats:
    print(b["name"], "seg", b["seg_dur"], "narr", b["narr_dur"])
