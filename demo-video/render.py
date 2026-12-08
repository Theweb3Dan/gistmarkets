#!/usr/bin/env python3
"""GistMarkets demo video — motion graphics in the Raenest v5 language.
PIL/NumPy, 1920x1080, 30fps, per-beat segments. Dark GistMarkets palette.
Real screen captures of the live seeded site float as cards; trade/claim
moments are PIL-drawn cards driven by REAL seed numbers (never fabricated).
Voiceover: Kokoro am_michael (see make_narration.py)."""
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

BASE = '/home/hatch/workspace/gistmarkets/demo-video'
RAENEST = '/home/hatch/workspace/raenest-animation-v5'
W, H, FPS = 1920, 1080, 30
TL = json.load(open(f'{BASE}/timeline.json'))

# ---------------------------------------------------------------- palette (GistMarkets brand)
BG      = (11, 14, 17)     # charcoal / near-black
SURFACE = (18, 22, 28)
SURFACE2 = (23, 29, 37)
BORDER  = (46, 57, 71)
TEXT    = (237, 241, 245)
MUTED   = (138, 148, 163)
MUTED2  = (107, 118, 132)
VIOLET  = (153, 69, 255)
VIOLET_D = (88, 36, 170)
VIOLET_SOFT = (153, 69, 255, 36)
YES     = (16, 185, 129)
YES_TXT = (52, 211, 153)
NO      = (244, 63, 94)
NO_TXT  = (251, 113, 133)
GOLD    = (212, 175, 55)
WHITE   = (255, 255, 255)
FAINT   = (25, 31, 42)     # giant faint word
CARD_BG = (18, 22, 28)

def F(name, size):
    return ImageFont.truetype(f'{RAENEST}/work/{name}', size)
def fX(size): return F('Poppins-ExtraBold.ttf', size)
def fB(size): return F('Poppins-Bold.ttf', size)
def fS(size): return F('Poppins-SemiBold.ttf', size)
def fM(size): return F('Poppins-Medium.ttf', size)

def fit(img, w=None, h=None):
    r = (w / img.width) if w else (h / img.height)
    return img.resize((max(1, int(img.width * r)), max(1, int(img.height * r))), Image.LANCZOS)

# ---------------------------------------------------------------- easing
def clamp01(x): return 0.0 if x < 0 else (1.0 if x > 1 else x)
def eoc(p):  p = clamp01(p); return 1 - (1 - p) ** 3
def eob(p, s=1.9):
    p = clamp01(p); return 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2
def eio(p):  p = clamp01(p); return p * p * (3 - 2 * p)
def seg(t, a, b): return clamp01((t - a) / max(1e-6, b - a))
def lerp(a, b, p): return a + (b - a) * p

def wobble_rot(tilt, p):
    p = clamp01(p)
    return tilt * (1 - eob(p)) + math.sin(p * math.pi * 2.4) * tilt * 0.16 * (1 - p)

# ---------------------------------------------------------------- helpers
def paste_rot(base, layer, cx, cy, angle=0.0, scale=1.0):
    if scale != 1.0:
        layer = layer.resize((max(1, int(layer.width * scale)), max(1, int(layer.height * scale))), Image.BICUBIC)
    if angle:
        layer = layer.rotate(angle, resample=Image.BICUBIC, expand=True)
    base.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)))

def with_alpha(layer, p):
    if p >= 0.999: return layer
    a = np.array(layer).astype(np.float32)
    a[..., 3] *= clamp01(p)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def shadow_sprite(w, h, radius, alpha=90, blur=18):
    s = Image.new('RGBA', (w + 80, h + 80), (0, 0, 0, 0))
    d = ImageDraw.Draw(s)
    d.rounded_rectangle([40, 40, 40 + w, 40 + h], radius, fill=(0, 0, 0, alpha))
    return s.filter(ImageFilter.GaussianBlur(blur))

def card_layer(w, h, radius=28, fill=CARD_BG):
    lay = Image.new('RGBA', (w + 80, h + 94), (0, 0, 0, 0))
    lay.alpha_composite(shadow_sprite(w, h, radius), (0, 10))
    d = ImageDraw.Draw(lay)
    d.rounded_rectangle([40, 40, 40 + w, 40 + h], radius, fill=fill + (255,), outline=BORDER + (255,), width=2)
    return lay

def shot_card(path, w, radius=28):
    """Real screen capture composited as a floating card with border + shadow."""
    img = Image.open(path).convert('RGBA')
    img = fit(img, w=w)
    h = img.height
    lay = Image.new('RGBA', (w + 80, h + 94), (0, 0, 0, 0))
    lay.alpha_composite(shadow_sprite(w, h, radius), (0, 10))
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, h], radius, fill=255)
    lay.paste(img, (40, 40), mask)
    d = ImageDraw.Draw(lay)
    d.rounded_rectangle([40, 40, 40 + w, 40 + h], radius, outline=BORDER + (255,), width=2)
    return lay

def grad_img(w, h, c1=VIOLET, c2=VIOLET_D):
    a = np.linspace(0, 1, max(2, w), dtype=np.float32)[None, :, None]
    c = (np.array(c1, np.float32)[None, None, :] * (1 - a) + np.array(c2, np.float32)[None, None, :] * a)
    arr = np.repeat(c, h, axis=0).astype(np.uint8)
    return Image.fromarray(arr, 'RGB').convert('RGBA')

def grad_text(txt, font, c1=VIOLET, c2=(196, 141, 255)):
    tmp = Image.new('RGBA', (10, 10), (0, 0, 0, 0))
    d = ImageDraw.Draw(tmp)
    bb = d.textbbox((0, 0), txt, font=font)
    w, h = bb[2] + 8, bb[3] + 8
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).text((3, 3), txt, font=font, fill=255)
    g = grad_img(w, h, c1, c2)
    g.putalpha(m)
    return g

def text_w(d, txt, font):
    bb = d.textbbox((0, 0), txt, font=font)
    return bb[2] - bb[0]

def draw_check(d, cx, cy, r, p, color=VIOLET, width=9, circle=True):
    """Check that draws itself: circle sweep then tick, by progress p in [0,1]."""
    if p <= 0: return
    if circle:
        cp = clamp01(p / 0.55)
        if cp > 0:
            d.arc([cx - r, cy - r, cx + r, cy + r], start=-90, end=-90 + 360 * cp, fill=color + (255,), width=width)
    tp = clamp01((p - 0.45) / 0.55) if circle else clamp01(p)
    if tp <= 0: return
    pts = [(cx - 0.52 * r, cy + 0.04 * r), (cx - 0.14 * r, cy + 0.44 * r), (cx + 0.58 * r, cy - 0.42 * r)]
    total = [math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2])]
    want = tp * (total[0] + total[1])
    out = [pts[0]]
    for i in range(2):
        if want >= total[i]:
            out.append(pts[i + 1]); want -= total[i]
        else:
            f = want / total[i]
            out.append((lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)))
            break
    if len(out) > 1:
        d.line(out, fill=color + (255,), width=width, joint='curve')
        for (px, py) in (out[0], out[-1]):
            d.ellipse([px - width / 2, py - width / 2, px + width / 2, py + width / 2], fill=color + (255,))

def sparkle(d, cx, cy, size, p, color=GOLD):
    if p <= 0 or p >= 1: return
    s = size * eob(clamp01(p / 0.45))
    a = int(255 * (1 - clamp01((p - 0.55) / 0.45)))
    if s <= 0 or a <= 0: return
    k = 0.20
    pts = [(cx, cy - s), (cx + s * k, cy - s * k), (cx + s, cy), (cx + s * k, cy + s * k),
           (cx, cy + s), (cx - s * k, cy + s * k), (cx - s, cy), (cx - s * k, cy - s * k)]
    d.polygon(pts, fill=color + (a,))

def draw_stripes(img, x, y, w, h, p, t, fill=YES):
    """YES/NO probability bar: emerald fill over rose track, animated diagonal stripes."""
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([x, y, x + w, y + h], h / 2, fill=NO + (255,))
    fw = int(w * clamp01(p))
    if fw <= 2: return
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, max(fw, int(h)), h], h / 2, fill=255)
    tile = Image.new('RGBA', (w, h), fill + (255,))
    td = ImageDraw.Draw(tile)
    off = int((t * 52) % 58)
    for sx in range(-h + off - 58, w, 58):
        td.polygon([(sx, h), (sx + 20, h), (sx + 20 + h, 0), (sx + h, 0)], fill=(255, 255, 255, 74))
    tile.putalpha(mask)
    img.alpha_composite(tile, (int(x), int(y)))

class Pill:
    """Headline pill: dark surface card carrying centred text segments."""
    def __init__(self, segments, font, pad_x=44, pad_y=26, fill=SURFACE):
        self.font = font
        tmp = ImageDraw.Draw(Image.new('RGBA', (10, 10)))
        self.parts = []
        tw = 0
        for txt, fl in segments:
            w = text_w(tmp, txt, font)
            self.parts.append((txt, fl, w))
            tw += w
        bb = tmp.textbbox((0, 0), 'Ag', font=font)
        th = bb[3] - bb[1]
        self.w = int(tw + pad_x * 2)
        self.h = int(th + pad_y * 2 + 8)
        self.pad_x = pad_x
        self.fill = fill
        self.th = th
        self.bb_top = bb[1]
    def render(self):
        lay = card_layer(self.w, self.h, radius=self.h // 2, fill=self.fill)
        d = ImageDraw.Draw(lay)
        x = 40 + self.pad_x
        y = 40 + (self.h - self.th) / 2 - self.bb_top
        for txt, fl, w in self.parts:
            if fl == 'GRAD':
                lay.alpha_composite(grad_text(txt, self.font), (int(x) - 3, int(y) - 3))
            else:
                d.text((x, y), txt, font=self.font, fill=fl + (255,))
            x += w
        return lay

def fly_in(t, t0, dur=0.55):
    p = seg(t, t0, t0 + dur)
    return eob(p), p

def fly_pill(img, pill, cx, cy, t, t0, tilt, from_dx=-560, dur=0.6, t_out=None):
    p, _ = fly_in(t, t0, dur)
    if p <= 0: return
    lay = pill.render()
    if t_out is not None:
        lay = with_alpha(lay, 1 - seg(t, t_out, t_out + 0.5))
    x = cx + (1 - eoc(seg(t, t0, t0 + dur))) * from_dx
    paste_rot(img, lay, x, cy, wobble_rot(tilt, seg(t, t0, t0 + dur)))

def fly_card(img, lay, cx, cy, t, t0, tilt=0.0, from_dy=0, from_dx=0, dur=0.6, rest_rot=0.0):
    p = seg(t, t0, t0 + dur)
    if p <= 0: return
    x = cx + (1 - eoc(p)) * from_dx
    y = cy + (1 - eoc(p)) * from_dy
    rot = wobble_rot(tilt, p) + rest_rot
    paste_rot(img, lay, x, y, rot)

# speech-bubble mark (drawn; matches the violet favicon)
_MARK = {}
def mark(w=150, fill=VIOLET, dots=WHITE):
    key = (w, fill, dots)
    if key in _MARK:
        return _MARK[key]
    h = int(w * 0.78)
    lay = Image.new('RGBA', (w + 10, h + int(w * 0.22) + 10), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    bw, bh = w, int(w * 0.62)
    d.rounded_rectangle([5, 5, 5 + bw, 5 + bh], int(bw * 0.24), fill=fill + (255,))
    d.polygon([(5 + int(bw * 0.16), 5 + bh - 4), (5 + int(bw * 0.30), 5 + bh - 4),
               (5 + int(bw * 0.14), 5 + bh + int(w * 0.20))], fill=fill + (255,))
    for i, cx in enumerate((0.28, 0.5, 0.72)):
        x = 5 + bw * cx
        cy = 5 + bh * 0.5
        r = bw * 0.06
        d.ellipse([x - r, cy - r, x + r, cy + r], fill=dots + (255,))
    _MARK[key] = lay
    return lay

def _blob(color, r, alpha):
    s = Image.new('RGBA', (r * 2, r * 2), (0, 0, 0, 0))
    m = int(r * 0.42)
    ImageDraw.Draw(s).ellipse([m, m, r * 2 - m, r * 2 - m], fill=color + (alpha,))
    return s.filter(ImageFilter.GaussianBlur(r // 3))
BLOBS = [(_blob(VIOLET, 300, 20), 1700, 200, 26, 0.9),
         (_blob(VIOLET, 240, 16), 200, 900, 34, 0.7),
         (_blob(YES, 150, 10), 950, 100, 22, 1.3),
         (_blob(VIOLET, 180, 12), 420, 280, 28, 0.5)]

def draw_bg(img, t, faint_word=None):
    d = ImageDraw.Draw(img)
    for spr, bx, by, amp, sp in BLOBS:
        x = bx + math.sin(t * 0.11 * sp + bx) * amp
        y = by + math.cos(t * 0.09 * sp + by) * amp * 0.7
        img.alpha_composite(spr, (int(x - spr.width / 2), int(y - spr.height / 2)))
    if faint_word:
        f = fX(330)
        w = text_w(d, faint_word, f)
        d.text(((W - w) / 2, 330), faint_word, font=f, fill=FAINT + (255,))

def draw_bug(img):
    img.alpha_composite(mark(64), (46, 30))
    d = ImageDraw.Draw(img)
    d.text((128, 44), 'Gist', font=fB(34), fill=TEXT + (255,))
    d.text((128 + text_w(d, 'Gist', fB(34)), 44), '.Markets', font=fB(34), fill=MUTED + (255,))

def draw_caption(img, beat, t_local):
    cap = None
    for c in beat['captions']:
        if c['start'] <= t_local <= c['end']:
            cap = c['text']; break
    if not cap: return
    # auto-shrink so the longest line always fits the frame
    f = None
    for size in (32, 28, 24, 20):
        f = fS(size)
        d = ImageDraw.Draw(img)
        if text_w(d, cap, f) + 56 <= 1780:
            break
    d = ImageDraw.Draw(img)
    w = text_w(d, cap, f)
    pw, ph = w + 56, 62
    x0, y0 = (W - pw) / 2, 992
    lay = Image.new('RGBA', (int(pw) + 8, ph + 8), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lay)
    ld.rounded_rectangle([4, 4, 4 + pw, 4 + ph], ph / 2, fill=SURFACE2 + (235,), outline=BORDER + (255,), width=2)
    bb = ld.textbbox((0, 0), cap, font=f)
    ld.text((4 + (pw - w) / 2 - bb[0], 4 + (ph - (bb[3] - bb[1])) / 2 - bb[1]), cap, font=f, fill=TEXT + (255,))
    img.alpha_composite(lay, (int(x0), int(y0)))

def new_frame():
    return Image.new('RGBA', (W, H), BG + (255,))

_CACHE = {}
def shot(name, w):
    key = (name, w)
    if key not in _CACHE:
        _CACHE[key] = shot_card(f'{BASE}/captures/{name}.png', w)
    return _CACHE[key]

def slide_card(img, lay, cx, cy, t, t_in, t_out, from_dx=700, from_dy=0, tilt=-4, dur=0.6):
    """Card flies in at t_in, rests, slides out (with fade) at t_out. Returns False if off-screen."""
    if t < t_in or (t_out is not None and t > t_out + 0.55):
        return False
    p_in = seg(t, t_in, t_in + dur)
    x, y = cx, cy
    rot = 0.0
    alpha = 1.0
    if p_in < 1:
        x = cx + (1 - eoc(p_in)) * from_dx
        y = cy + (1 - eoc(p_in)) * from_dy
        rot = wobble_rot(tilt, p_in)
    if t_out is not None and t >= t_out:
        p_out = seg(t, t_out, t_out + 0.55)
        x = cx - eoc(p_out) * 1400
        alpha = 1 - p_out
        rot = -6 * p_out
    lay2 = with_alpha(lay, alpha) if alpha < 0.999 else lay
    paste_rot(img, lay2, x, y, rot)
    return True

# ================================================================ BEAT 1 — HOOK
def beat1(img, t, beat):
    # mark + title
    mp = eob(seg(t, 0.3, 0.9))
    if mp > 0:
        paste_rot(img, mark(150), 960, 250, 0, scale=max(0.01, mp))
    tp = eoc(seg(t, 0.9, 1.5))
    if tp > 0:
        d = ImageDraw.Draw(img)
        f = fX(120)
        total = text_w(d, 'Trade the ', f) + text_w(d, 'gist.', f)
        x = 960 - total / 2
        img2 = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d2 = ImageDraw.Draw(img2)
        d2.text((x, 330 + (1 - tp) * 40), 'Trade the ', font=f, fill=TEXT + (255,))
        img2.alpha_composite(grad_text('gist.', f), (int(x + text_w(d, 'Trade the ', f) - 3), int(330 + (1 - tp) * 40 - 3)))
        img.alpha_composite(with_alpha(img2, tp))
    ep = eoc(seg(t, 0.6, 1.1))
    if ep > 0:
        d = ImageDraw.Draw(img)
        s = 'GISTMARKETS  ·  SOLANA DEVNET  ·  MATCHWEEK 15'
        w = text_w(d, s, fS(26))
        d.text(((W - w) / 2, 290), s, font=fS(26), fill=MUTED + (255,))
    fly_pill(img, Pill([('NO MARKET FOR IT.', TEXT)], fX(56)), 620, 660, t, 4.0, 8, t_out=6.5)
    fly_pill(img, Pill([('POLYMARKET BLOCKS NIGERIA.', TEXT)], fX(50)), 1300, 660, t, 6.5, -7, t_out=10.5)
    fly_pill(img, Pill([('SO WE BUILT ONE.', 'GRAD')], fX(58)), 960, 800, t, 10.5, 6)
    d = ImageDraw.Draw(img)
    sparkle(d, 1330, 380, 30, seg(t, 11.0, 11.85), GOLD)

# ================================================================ BEAT 2 — PROOF (36s)
def _trade_card():
    """PIL-drawn trade panel (real numbers from seed-results.json). Cached."""
    if 'trade' in _CACHE:
        return _CACHE['trade']
    w, h = 760, 660
    lay = card_layer(w, h, 30)
    d = ImageDraw.Draw(lay)
    d.text((76, 62), 'Will Man City beat Chelsea?', font=fB(33), fill=TEXT + (255,))
    d.text((76, 108), 'Premier League · Matchweek 15', font=fS(24), fill=MUTED + (255,))
    d.text((76, 168), 'YES', font=fS(22), fill=MUTED + (255,))
    d.text((76, 196), '50.0%', font=fX(64), fill=YES_TXT + (255,))
    d.text((470, 168), 'NO', font=fS(22), fill=MUTED + (255,))
    d.text((470, 196), '50.0%', font=fX(44), fill=NO_TXT + (255,))
    # buy button (press bounce applied at draw time via overlay copy — keep static here)
    d.rounded_rectangle([76, 300, 684, 392], 46, fill=VIOLET + (255,))
    tw = text_w(d, 'BUY YES — 10 test USDC', fB(30))
    d.text((76 + (608 - tw) / 2, 326), 'BUY YES — 10 test USDC', font=fB(30), fill=WHITE + (255,))
    d.text((76, 420), 'YOUR POSITION', font=fS(22), fill=MUTED + (255,))
    d.text((76, 452), '—', font=fB(30), fill=TEXT + (255,))
    d.text((76, 520), 'Solscan', font=fS(22), fill=MUTED + (255,))
    d.text((76, 548), 'solscan.io/tx/664AdcX4…', font=fS(24), fill=VIOLET + (255,))
    _CACHE['trade'] = lay
    return lay

def beat2(img, t, beat):
    home = shot('home', 1060)
    det = shot('detail-mancity', 1000)
    slide_card(img, home, 1200, 500, t, 0.4, 8.0, from_dx=700, tilt=-4)
    slide_card(img, det, 1200, 500, t, 9.0, 16.0, from_dx=700, tilt=4)
    # trade card: enters at 17, holds
    if t >= 17:
        lay = _trade_card()
        p = seg(t, 17.0, 17.6)
        x = 960 + (1 - eoc(p)) * 0
        y = 500 + (1 - eoc(p)) * 320
        paste_rot(img, lay, x, y, wobble_rot(3, p))
        # price animates 50.0 -> 61.1 between t=20 and t=24 (drawn over the static card)
        if t >= 19:
            d = ImageDraw.Draw(img)
            # cover the static YES/NO numbers + position line, then redraw animated values
            pp = eoc(seg(t, 20.0, 24.0))
            yes = 50.0 + 11.1 * pp
            no = 100.0 - yes
            # card rest position: layer top-left = centre minus half the LAYER size (840x754)
            cx0, cy0 = 960 - 420, 500 - 377
            d.rectangle([cx0 + 76, cy0 + 190, cx0 + 684, cy0 + 270], fill=SURFACE + (255,))
            d.text((cx0 + 76, cy0 + 196), f'{yes:.1f}%', font=fX(64), fill=YES_TXT + (255,))
            d.text((cx0 + 470, cy0 + 196), f'{no:.1f}%', font=fX(44), fill=NO_TXT + (255,))
            # striped YES/NO bar
            draw_stripes(img, cx0 + 76, cy0 + 278, 608, 16, yes / 100.0, t, fill=YES)
            # shares / position rows (cover the static dash first)
            if t >= 24:
                d.rectangle([cx0 + 76, cy0 + 445, cx0 + 684, cy0 + 495], fill=SURFACE + (255,))
                sp = seg(t, 24.0, 24.5)
                if sp > 0:
                    d.text((cx0 + 76, cy0 + 452), '17.63 YES shares', font=fB(30),
                           fill=TEXT + (int(255 * sp),))
                    draw_check(d, cx0 + 640, cy0 + 470, 24, seg(t, 24.5, 25.3), color=YES, width=8)
            # position row
            if t >= 28:
                pp2 = seg(t, 28.0, 28.5)
                if pp2 > 0:
                    d.rectangle([cx0 + 76, cy0 + 445, cx0 + 684, cy0 + 495], fill=SURFACE + (255,))
                    d.text((cx0 + 76, cy0 + 452), 'YES 17.63 shares · $1 per share if YES wins',
                           font=fB(26), fill=TEXT + (int(255 * pp2),))
    fly_pill(img, Pill([('TRADE THE GIST.', TEXT)], fX(52)), 420, 300, t, 0.8, 8, t_out=10.0)
    fly_pill(img, Pill([('THREE REAL MATCHES.', TEXT)], fX(48)), 430, 470, t, 4.5, -7, t_out=13.0)
    fly_pill(img, Pill([('MAN CITY v CHELSEA.', TEXT)], fX(48)), 430, 300, t, 10.0, 6, t_out=24.5)
    fly_pill(img, Pill([('CONNECT. CLAIM. PICK A SIDE.', TEXT)], fX(40)), 430, 470, t, 13.0, -8)
    fly_pill(img, Pill([('THE PRICE MOVED.', 'GRAD')], fX(52)), 430, 300, t, 24.5, 7)
    fly_pill(img, Pill([('EVERY TRADE ON-CHAIN.', TEXT)], fX(48)), 430, 640, t, 31.0, -6)
    d = ImageDraw.Draw(img)
    sparkle(d, 1380, 260, 30, seg(t, 25.5, 26.35), GOLD)
    sparkle(d, 560, 700, 26, seg(t, 30.0, 30.85), VIOLET)

# ================================================================ BEAT 3 — CREATE (20s)
def beat3(img, t, beat):
    lay = shot('create', 1100)
    fly_card(img, lay, 960, 470, t, 0.35, tilt=3, from_dy=340)
    fly_pill(img, Pill([('ANYONE CAN LAUNCH ONE.', TEXT)], fX(54)), 480, 300, t, 1.0, -8, t_out=15.5)
    fly_pill(img, Pill([('1 QUESTION. 1 END TIME. 1 SOURCE.', TEXT)], fX(40)), 480, 470, t, 5.0, 7)
    fly_pill(img, Pill([('60 SECONDS.', 'GRAD')], fX(64)), 480, 640, t, 13.5, -6)
    fly_pill(img, Pill([('NO PERMISSION NEEDED.', TEXT)], fX(44)), 1420, 300, t, 15.5, 8)
    if t >= 11:
        d = ImageDraw.Draw(img)
        draw_check(d, 1450, 830, 30, seg(t, 11.0, 11.6), color=YES, width=9)
        if t > 11.6:
            d.text((1500, 812), 'LIVE ON DEVNET', font=fB(30), fill=YES_TXT + (255,))
    d = ImageDraw.Draw(img)
    sparkle(d, 1450, 830, 28, seg(t, 11.6, 12.45), GOLD)

# ================================================================ BEAT 4 — FULL LOOP (25s)
_LOOP_ROWS = [
    ('CREATED', 'tx 5YFKp41D…', 3.5),
    ('TRADED', '10 USDC > 17.63 YES', 7.5),
    ('RESOLVED YES', 'tx 35Gbktvk…', 11.5),
    ('CLAIMED', '+17.63 USDC · tx 43dXux9D…', 15.5),
]
def beat4(img, t, beat):
    lay = shot('detail-test', 980)
    fly_card(img, lay, 600, 500, t, 0.35, tilt=-4, from_dx=-620)
    # step rows on the right
    for i, (label, sub, t0) in enumerate(_LOOP_ROWS):
        p = seg(t, t0, t0 + 0.5)
        if p <= 0: continue
        ry = 300 + i * 130
        row = Image.new('RGBA', (720, 110), (0, 0, 0, 0))
        rd = ImageDraw.Draw(row)
        rd.rounded_rectangle([0, 0, 720, 110], 20, fill=SURFACE + (255,), outline=BORDER + (255,), width=2)
        rd.text((96, 16), label, font=fB(32), fill=TEXT + (255,))
        rd.text((96, 58), sub, font=fS(24), fill=MUTED + (255,))
        img.alpha_composite(with_alpha(row, p), (int(1140 + (1 - eoc(p)) * 420), int(ry)))
        d = ImageDraw.Draw(img)
        draw_check(d, 1140 + 48, ry + 55, 26, seg(t, t0 + 0.15, t0 + 0.6), color=YES, width=8)
    # balance count-up (kept clear of the bottom pill at cy 930)
    if t >= 16:
        bp = eoc(seg(t, 16.0, 20.0))
        bal = 665.10 + (682.73 - 665.10) * bp
        d = ImageDraw.Draw(img)
        d.text((1140, 790), 'BALANCE', font=fS(22), fill=MUTED + (255,))
        d.text((1140, 816), f'${bal:,.2f}', font=fX(48), fill=YES_TXT + (255,))
        if bp > 0.6:
            d.text((1420, 830), '+17.63 test USDC', font=fB(28), fill=TEXT + (255,))
    fly_pill(img, Pill([('CREATE > TRADE > RESOLVE > CLAIM.', TEXT)], fX(40)), 960, 930, t, 18.5, 5)
    d = ImageDraw.Draw(img)
    sparkle(d, 1188, 815, 30, seg(t, 16.0, 16.85), GOLD)

# ================================================================ BEAT 5 — CLOSE (14s)
def beat5(img, t, beat):
    d = ImageDraw.Draw(img)
    cw = int(W * eoc(seg(t, 0.0, 0.7)))
    if cw > 0:
        g = grad_img(cw, H)
        img.alpha_composite(g, (0, 0))
    if t < 0.7: return
    # white mark (violet dots so they read on the violet panel)
    mp = eob(seg(t, 0.8, 1.35))
    if mp > 0:
        mk = mark(130, fill=WHITE, dots=VIOLET_D)
        img.alpha_composite(with_alpha(mk, clamp01(mp)), (int(960 - mk.width / 2), int(180)))
    def cline(txt_parts, y, t0, font, size):
        p = seg(t, t0, t0 + 0.5)
        if p <= 0: return
        tmp = ImageDraw.Draw(Image.new('RGBA', (10, 10)))
        tw = sum(text_w(tmp, s, font) for s, _ in txt_parts)
        lh = int(size * 1.45)
        line = Image.new('RGBA', (int(tw) + 8, lh), (0, 0, 0, 0))
        ld = ImageDraw.Draw(line)
        x = 4
        for s, fl in txt_parts:
            ld.text((x, 8), s, font=font, fill=fl + (255,))
            x += text_w(tmp, s, font)
        img.alpha_composite(with_alpha(line, eoc(p)), (int(960 - tw / 2), int(y + (1 - eoc(p)) * 26)))
    cline([('Trade the ', WHITE), ('gist.', GOLD)], 380, 1.5, fX(110), 110)
    cline([('Football first. Short horizon. Community launched.', WHITE)], 560, 2.8, fS(40), 40)
    cline([('theweb3dan.github.io/gistmarkets', WHITE)], 660, 4.5, fB(36), 36)
    cline([('github.com/Theweb3Dan/gistmarkets', WHITE)], 740, 6.0, fS(32), 32)
    cline([('Devnet only  ·  No real money  ·  18+', GOLD)], 880, 7.5, fS(30), 30)
    d = ImageDraw.Draw(img)
    sparkle(d, 1450, 430, 30, seg(t, 8.0, 8.85), GOLD)
    sparkle(d, 480, 420, 26, seg(t, 8.4, 9.25), GOLD)

# ================================================================ events + dispatch
EVENTS = {
    0: [[0.3, 'pop'], [0.9, 'whoosh'], [4.0, 'pop'], [6.5, 'pop'], [10.5, 'pop'], [11.0, 'ding']],
    1: [[0.4, 'whoosh'], [0.8, 'pop'], [4.5, 'pop'], [9.0, 'whoosh'], [10.0, 'pop'], [13.0, 'pop'],
        [17.0, 'whoosh'], [19.0, 'click'], [20.0, 'tick'], [24.0, 'tick'], [24.5, 'pop'],
        [25.5, 'ding'], [28.0, 'tick'], [31.0, 'pop']],
    2: [[0.35, 'whoosh'], [1.0, 'pop'], [5.0, 'pop'], [11.0, 'ding'], [13.5, 'pop'], [15.5, 'pop']],
    3: [[0.35, 'whoosh'], [3.5, 'pop'], [3.65, 'ding'], [7.5, 'pop'], [7.65, 'ding'],
        [11.5, 'pop'], [11.65, 'ding'], [15.5, 'pop'], [16.0, 'chime'], [18.5, 'pop']],
    4: [[0.0, 'whoosh'], [1.5, 'pop'], [2.8, 'pop'], [4.5, 'pop'], [6.0, 'pop'], [7.5, 'pop'], [8.0, 'ding']],
}
BEATFN = [beat1, beat2, beat3, beat4, beat5]
FAINT_WORDS = {0: 'GIST', 1: 'GIST', 2: 'GIST', 3: 'GIST', 4: None}

def draw_frame(idx, t_local, t_abs):
    beat = TL['beats'][idx]
    img = new_frame()
    if idx != 4:
        draw_bg(img, t_abs, FAINT_WORDS.get(idx))
    BEATFN[idx](img, t_local, beat)
    if idx != 4:
        draw_bug(img)
    draw_caption(img, beat, t_local)
    return img

def render_beat(idx):
    beat = TL['beats'][idx]
    name = beat['name']
    out = f'{BASE}/seg/{name}.mp4'
    ev = f'{BASE}/seg/{name}.events.json'
    if os.path.exists(out) and os.path.exists(ev):
        print(f'skip {name} (exists)')
        return
    n = int(round(beat['seg_dur'] * FPS))
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba',
           '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264',
           '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', out]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        tl_ = i / FPS
        frame = draw_frame(idx, tl_, beat['seg_start'] + tl_)
        proc.stdin.write(frame.tobytes())
        if i % 90 == 0:
            print(f'{name} frame {i}/{n}', flush=True)
    proc.stdin.close(); proc.wait()
    json.dump(EVENTS[idx], open(ev, 'w'))
    print(f'done {name}: {n} frames')

if __name__ == '__main__':
    os.makedirs(f'{BASE}/seg', exist_ok=True)
    idxs = [int(a) for a in sys.argv[1:]] or list(range(5))
    for i in idxs:
        render_beat(i)
