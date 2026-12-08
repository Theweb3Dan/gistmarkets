import json, math, os, wave
import numpy as np

BASE = '/home/hatch/workspace/gistmarkets/demo-video'
SR = 48000
TL = json.load(open(f'{BASE}/timeline.json'))
TOTAL = TL['total']
N = int(TOTAL * SR) + SR  # +1s tail room
rng = np.random.RandomState(7)

def read_wav(path):
    w = wave.open(path)
    n = w.getnframes(); ch = w.getnchannels()
    raw = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 2:
        raw = raw.reshape(-1, 2).mean(axis=1)
    return raw

# ---------------------------------------------------------------- voice
voice = np.zeros(N, dtype=np.float32)
narr_intervals = []
peak = 0.0
raws = {}
for b in TL['beats']:
    r = read_wav(f'{BASE}/audio/{b["name"]}-48k.wav')
    raws[b['name']] = r
    peak = max(peak, float(np.abs(r).max()))
vscale = 0.88 / max(peak, 1e-6)
for b in TL['beats']:
    r = raws[b['name']] * vscale
    start = int((b['seg_start'] + b['narr_start']) * SR)
    voice[start:start + len(r)] += r
    narr_intervals.append((b['seg_start'] + b['narr_start'],
                           b['seg_start'] + b['narr_start'] + b['narr_dur']))
print('voice peak after scale', float(np.abs(voice).max()))

# ---------------------------------------------------------------- music
BPM = 112.0
BEAT = 60.0 / BPM
BAR = BEAT * 4
CHORDS = [  # (root, [tones])
    (87.31,  [174.61, 220.00, 261.63]),   # F
    (130.81, [164.81, 196.00, 261.63]),   # C
    (146.83, [174.61, 220.00, 293.66]),   # Dm
    (116.54, [146.83, 174.61, 233.08]),   # Bb
]
music = np.zeros(N, dtype=np.float32)
t_axis = np.arange(N) / SR

def add(dst, sig, start_s, gain=1.0):
    s = int(start_s * SR)
    e = min(N, s + len(sig))
    if e > s:
        dst[s:e] += sig[:e - s] * gain

def pluck(freq, dur=0.32, gain=0.16):
    n = int(dur * SR); tt = np.arange(n) / SR
    env = np.exp(-tt / 0.085) * (1 - np.exp(-tt / 0.004))
    return (np.sin(2 * np.pi * freq * tt) + 0.32 * np.sin(2 * np.pi * freq * 3 * tt)) * env * gain

def kick(gain=0.5):
    n = int(0.16 * SR); tt = np.arange(n) / SR
    f = 110 * np.exp(-tt / 0.05) + 42
    ph = np.cumsum(2 * np.pi * f / SR)
    return np.sin(ph) * np.exp(-tt / 0.055) * gain

def hat(gain=0.045):
    n = int(0.045 * SR)
    nz = rng.randn(n).astype(np.float32)
    nz = np.diff(nz, prepend=0)  # crude highpass
    return nz * np.exp(-np.arange(n) / SR / 0.012) * gain

def bass(root, gain=0.20):
    n = int(0.42 * SR); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * root * tt) * np.exp(-tt / 0.16) * (1 - np.exp(-tt / 0.006)) * gain

nbars = int(TOTAL / BAR) + 2
for bar in range(nbars):
    root, tones = CHORDS[bar % 4]
    bs = bar * BAR
    # pad: one bar + overlap tail
    pn = int((BAR + 0.35) * SR); pt = np.arange(pn) / SR
    env = np.minimum(1, np.minimum(pt / 0.45, np.maximum(0.0, (BAR + 0.35 - pt) / 0.35)))
    pad = np.zeros(pn, dtype=np.float32)
    pad += np.sin(2 * np.pi * root * pt) * 0.30
    for f in tones:
        pad += np.sin(2 * np.pi * f * pt) * 0.16
        pad += np.sin(2 * np.pi * f * 2 * pt) * 0.045
    add(music, pad * env, bs, 0.9)
    # groove
    for bt in range(4):
        t0 = bs + bt * BEAT
        add(music, bass(root), t0)
        if bt in (0, 2):
            add(music, kick(), t0)
    # arpeggio: eighth notes
    pat = [0, 1, 2, 1, 0, 2, 1, 2]
    for e in range(8):
        f = tones[pat[e] % 3] * (2 if e in (4, 7) else 1)
        add(music, pluck(f), bs + e * BEAT / 2)
        add(music, hat(), bs + e * BEAT / 2 + BEAT / 4)

# ducking envelope: quieter under narration, lifted in gaps + end card
env = np.full(N, 0.82, dtype=np.float32)
for (a, b) in narr_intervals:
    s = int(max(0, a - 0.12) * SR); e = int(min(TOTAL, b + 0.12) * SR)
    env[s:e] = 0.36
ec = TL['beats'][-1]
s = int(ec['seg_start'] * SR); env[s:] = 0.9
k = int(0.22 * SR)
env = np.convolve(env, np.ones(k) / k, mode='same')
music *= env
mpk = float(np.abs(music).max())
music *= (0.52 / mpk)
print('music peak', float(np.abs(music).max()), 'rms', float(np.sqrt((music ** 2).mean())))

# ---------------------------------------------------------------- sfx
def s_pop():
    n = int(0.10 * SR); tt = np.arange(n) / SR
    f = 170 + 330 * np.exp(-tt / 0.028)
    ph = np.cumsum(2 * np.pi * f / SR)
    return np.sin(ph) * np.exp(-tt / 0.030) * 0.85

def s_whoosh():
    dur = 0.42; n = int(dur * SR)
    nz = rng.randn(n).astype(np.float32)
    out = np.zeros(n, dtype=np.float32)
    chunk = 2048; hop = 1024
    win = np.hanning(chunk).astype(np.float32)
    centers = np.linspace(500, 2600, 24) ** 1.0
    centers = np.concatenate([centers, np.linspace(2600, 800, 18)])
    for i in range(len(centers)):
        s = i * hop
        if s + chunk > n: break
        seg = nz[s:s + chunk] * win
        F = np.fft.rfft(seg)
        freqs = np.fft.rfftfreq(chunk, 1 / SR)
        fc = centers[i]
        g = np.exp(-0.5 * ((freqs - fc) / (fc * 0.55 + 60)) ** 2)
        out[s:s + chunk] += np.fft.irfft(F * g, chunk) * win
    envw = np.sin(np.pi * np.arange(n) / n) ** 1.5
    out *= envw
    return out / (np.abs(out).max() + 1e-9) * 0.8

def s_tick():
    n = int(0.03 * SR)
    nz = np.diff(rng.randn(n + 1).astype(np.float32))
    return nz * np.exp(-np.arange(n) / SR / 0.006) * 0.7

def s_ding():
    n = int(0.7 * SR); tt = np.arange(n) / SR
    out = np.zeros(n, dtype=np.float32)
    for f, g, tau in [(1318.5, 0.55, 0.16), (1568.0, 0.30, 0.11), (2637.0, 0.16, 0.06)]:
        out += np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) * g
    return out

def s_chime():
    n = int(1.15 * SR); tt = np.arange(n) / SR
    out = np.zeros(n, dtype=np.float32)
    for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
        d0 = i * 0.07
        m = tt >= d0
        out[m] += np.sin(2 * np.pi * f * (tt[m] - d0)) * np.exp(-(tt[m] - d0) / 0.22) * 0.34
    return out

def s_click():
    n = int(0.05 * SR); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * 1350 * tt) * np.exp(-tt / 0.011) * 0.6

def s_thud():
    n = int(0.2 * SR); tt = np.arange(n) / SR
    f = 55 + 80 * np.exp(-tt / 0.05)
    ph = np.cumsum(2 * np.pi * f / SR)
    return np.sin(ph) * np.exp(-tt / 0.06) * 0.8

SFX = {'pop': s_pop(), 'whoosh': s_whoosh(), 'tick': s_tick(), 'ding': s_ding(),
       'chime': s_chime(), 'click': s_click(), 'thud': s_thud()}
sfx = np.zeros(N, dtype=np.float32)
count = 0
for b in TL['beats']:
    evs = json.load(open(f'{BASE}/seg/{b["name"]}.events.json'))
    for lt, name in evs:
        add(sfx, SFX[name], b['seg_start'] + lt)
        count += 1
sfx *= 0.24
# soft-knee limiter: keep SFX peaks ~-12 dB vs narration peak (0.88) even where events overlap
_thr, _ceil = 0.20, 0.245
_a = np.abs(sfx)
_over = _a > _thr
sfx[_over] = np.sign(sfx[_over]) * (_thr + (_ceil - _thr) * np.tanh((_a[_over] - _thr) / (_ceil - _thr)))
print('sfx events placed:', count, 'sfx peak', float(np.abs(sfx).max()))

# ---------------------------------------------------------------- mix
mix = np.zeros((N, 2), dtype=np.float32)
mix[:, 0] += voice + music + sfx
mix[:, 1] += voice + music * 0.96 + sfx
mix = mix[:int(TOTAL * SR)]
pk = float(np.abs(mix).max())
print('mix peak pre-norm', pk)
if pk > 0.97:
    mix *= 0.97 / pk
w = wave.open(f'{BASE}/work/final_mix.wav', 'wb')
w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
vr = float(np.sqrt((voice[:int(TOTAL * SR)] ** 2).mean()))
mr = float(np.sqrt((music[:int(TOTAL * SR)] ** 2).mean()))
sr_ = float(np.sqrt((sfx[:int(TOTAL * SR)] ** 2).mean()))
print(f'track RMS: voice {vr:.4f}  music {mr:.4f}  sfx {sr_:.4f}')
print('wrote work/final_mix.wav')
