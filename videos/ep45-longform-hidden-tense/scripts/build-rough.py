#!/usr/bin/env python3
"""EP45 롱폼 첫 1분 초벌 영상 만들기 (그림 이어 붙이기 + 임시 음성).

시간·소리·컷은 rough/timeline.json 하나가 원본이다. 이 파일은 그것을 읽어서 그리기만 한다.
  python videos/ep45-longform-hidden-tense/scripts/build-rough.py
    -> rough/ep45-rough-v1.mp4, rough/contact-v1.jpg
  python ... --frames 10,13 [--out 폴더]   필요한 시각(초)의 프레임만 PNG로 뽑는다(빠른 확인용)
  python ... --contact                      컷 모음 그림만 만든다(영상 안 만듦)
파이썬 3.10 + Pillow + numpy + scipy + ffmpeg 만 쓴다.
"""
import argparse
import warnings
warnings.filterwarnings("ignore")
import json
import math
import random
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile
from scipy.signal import resample_poly

EP = Path(__file__).resolve().parents[1]
ROOT = Path(__file__).resolve().parents[3]
ROUGH = EP / 'rough'
TL = json.loads((ROUGH / 'timeline.json').read_text(encoding='utf-8'))
W, H = TL['size']
FPS = TL['fps']
DUR = TL['durationSec']
NFRAMES = int(round(DUR * FPS))
EV = {e['id']: e for e in TL['audio']}
CUTS = TL['cuts']
WIND = TL['wind']
SENT = TL['sentence']

# 고유 브랜드 1안 색
STONE = (0xEC, 0xEC, 0xE8)
CREAM = (0xF4, 0xF3, 0xEE)
INK = (0x1B, 0x1C, 0x1E)
GRAY = (0x54, 0x56, 0x59)
ORANGE = (0xE6, 0x53, 0x22)
MUSTARD = (0xD6, 0xA0, 0x31)

FONT_DIR = ROOT / 'public' / 'fonts' / 'google'
GOTHIC = 'GothicA1-Black.ttf'
PLEX = 'IBMPlexSansKR-Bold.ttf'
ARCH = 'ArchivoBlack-Regular.ttf'
_fonts = {}


def F(name, size):
    key = (name, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(str(FONT_DIR / name), size)
    return _fonts[key]


def prog(t, a, b):
    return min(1.0, max(0.0, (t - a) / (b - a)))


def ease_io(x):
    return x * x * (3 - 2 * x)


def ease_out(x):
    return 1 - (1 - x) ** 3


def ease_in(x):
    return x ** 3


def rot(vx, vy, deg):
    """화면(y 아래)에서 반시계 방향으로 deg도 돌린 벡터."""
    a = math.radians(deg)
    return vx * math.cos(a) + vy * math.sin(a), -vx * math.sin(a) + vy * math.cos(a)


def put(img, sprite, cx, cy, angle=0.0):
    s = sprite.rotate(angle, expand=True, resample=Image.BICUBIC) if angle else sprite
    img.paste(s, (int(round(cx - s.width / 2)), int(round(cy - s.height / 2))), s)


def text_c(img, s, cx, cy, font, fill):
    d = ImageDraw.Draw(img)
    l, t, r, b = font.getbbox(s)
    d.text((cx - (l + r) / 2, cy - (t + b) / 2), s, font=font, fill=fill)


def text_sprite(s, font, fill, pad=6):
    l, t, r, b = font.getbbox(s)
    im = Image.new('RGBA', (int(r - l) + pad * 2, int(b - t) + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - l, pad - t), s, font=font, fill=fill + (255,))
    return im


# ---------------------------------------------------------------- 테이프
def tape_sprite(w, h, color, tooth=10):
    S = 2
    im = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    n = max(2, int(h / tooth))
    ys = [h * k / n for k in range(n + 1)]
    pts = [(tooth, 0), (w - tooth, 0)]
    for k, y in enumerate(ys):
        pts.append((w if k % 2 == 1 else w - tooth, y))
    pts.append((w - tooth, h))
    pts.append((tooth, h))
    for k in range(n, -1, -1):
        pts.append((0 if k % 2 == 1 else tooth, ys[k]))
    d.polygon([(x * S, y * S) for x, y in pts], fill=color + (255,))
    return im.resize((w, h), Image.LANCZOS)


def speaker_sprites(size=150):
    """브랜드 점 스피커(7겹 고리). level=켜진 고리 수(0이면 모두 꺼짐)."""
    rings = [(0, 1, 5.5), (22, 6, 5.2), (44, 12, 5.0), (66, 18, 4.8), (88, 24, 4.6), (110, 30, 4.4), (130, 36, 4.0)]
    base = 276
    S = 3
    out = []
    for level in range(8):
        im = Image.new('RGBA', (size * S, size * S), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        k = size * S / base
        c = size * S / 2
        for idx, (r, count, dot) in enumerate(rings):
            if idx < level:
                col = ORANGE + (245,)
            else:
                col = INK + (int(255 * (0.40 + (7 - idx) * 0.07)),)
            for i in range(count):
                a = math.pi * 2 * i / count - math.pi / 2
                x = c + r * k * math.cos(a)
                y = c + r * k * math.sin(a)
                rr = dot * k * 1.3
                d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=col)
        out.append(im.resize((size, size), Image.LANCZOS))
    return out


# ---------------------------------------------------------------- 소리
def build_audio():
    """timeline.audio를 at·in·out 그대로 섞는다. (mix44, 스피커용 영어 소리 44.1k)"""
    SR = 44100
    n = int(DUR * SR)
    mix = np.zeros(n)
    spk = np.zeros(n)
    cache = {}
    for e in TL['audio']:
        if e['file'] not in cache:
            sr, d = wavfile.read(str(ROUGH / 'audio' / e['file']))
            if d.ndim > 1:
                d = d.mean(axis=1)
            x = d.astype(np.float64) / 32768.0
            cache[e['file']] = resample_poly(x, SR, sr) if sr != SR else x
        x = cache[e['file']]
        seg = x[int(round(e['in'] * SR)):int(round(e['out'] * SR))].copy()
        if e['id'] in ('cut1', 'cut2'):  # 앞 3ms만 살짝 키우며 시작
            m = int(SR * 0.003)
            seg[:m] *= np.linspace(0, 1, m)
        a = int(round(e['at'] * SR))
        b = min(n, a + len(seg))
        mix[a:b] += seg[:b - a]
        if e['id'] in ('spy1', 'spy2', 'spy3', 'cut1', 'cut2'):
            spk[a:b] += seg[:b - a]
    peak = float(np.abs(mix).max())
    limit = 10 ** (-1 / 20)
    if peak > limit:
        mix *= limit / peak
    return mix, spk


def speaker_levels(spk):
    SR = 44100
    spf = SR / FPS
    rms = []
    for i in range(NFRAMES):
        seg = spk[int(i * spf):int((i + 1) * spf)]
        rms.append(float(np.sqrt((seg ** 2).mean())) if len(seg) else 0.0)
    ref = max(rms)
    lv = []
    for r in rms:
        v = r / ref if ref > 0 else 0
        lv.append(0 if v <= 0.10 else min(7, math.ceil(v * 7)))
    return lv


def wave_env(cols=860):
    """en_spy.wav 중 spy3에서 쓴 구간의 실제 물결(열마다 위·아래 값, -1~1)."""
    e = EV['spy3']
    sr, d = wavfile.read(str(ROUGH / 'audio' / e['file']))
    x = d.astype(np.float64) / 32768.0
    seg = x[int(e['in'] * sr):int(e['out'] * sr)]
    peak = np.abs(seg).max()
    edges = np.linspace(0, len(seg), cols + 1).astype(int)
    hi = np.array([seg[a:b].max() if b > a else 0 for a, b in zip(edges[:-1], edges[1:])]) / peak
    lo = np.array([seg[a:b].min() if b > a else 0 for a, b in zip(edges[:-1], edges[1:])]) / peak
    return hi, lo


# ---------------------------------------------------------------- 그림
ART = ROOT / 'videos' / 'ep44-longform-tense-ptk' / 'assets' / 'images'
PIC_W, PIC_H = 949, 530


def load_art(name):
    im = Image.open(ART / name)
    im.draft('RGB', (1376, 768))
    im = im.convert('RGB')
    if im.size != (1376, 768):
        im = im.resize((1376, 768), Image.LANCZOS)
    return im


def erase_red(im):
    """5504x3072 원본 기준 x 1900~3480, y 1380~1880(1376x768 기준 1/4)의 빨간 표시를 위·아래 배경색 이음으로 덮는다."""
    a = np.asarray(im).astype(np.float64)
    x0, x1, y0, y1 = 475, 870, 345, 470
    top = np.median(a[y0 - 12:y0 - 3, x0:x1], axis=0)
    bot = np.median(a[y1 + 3:y1 + 12, x0:x1], axis=0)
    for y in range(y0, y1):
        f = (y - y0) / (y1 - y0)
        a[y, x0:x1] = top * (1 - f) + bot * f
    return Image.fromarray(a.round().astype(np.uint8))


def make_panel(art):
    p = Image.new('RGB', (W, PIC_H), (255, 255, 255))
    p.paste(art.resize((PIC_W, PIC_H), Image.LANCZOS), ((W - PIC_W) // 2, 0))
    return p


class Art:
    def __init__(self):
        still = load_art('illus-tissue-spy-still-v2.jpg')
        flut = load_art('illus-tissue-pie-flutter-v2.jpg')
        self.red = make_panel(still)
        self.clean = make_panel(erase_red(still))
        self.flut = make_panel(flut)
        self._shake = {}

    def flutter(self, ang):
        if ang not in self._shake:
            box = (500 + (W - PIC_W) // 2, 0, W - (W - PIC_W) // 2, PIC_H)
            crop = self.flut.crop(box)
            piv = (655 - 500, 168)
            r = crop.rotate(ang, center=piv, resample=Image.BICUBIC, fillcolor=(255, 255, 255))
            p = self.flut.copy()
            p.paste(r, box[:2])
            self._shake[ang] = p
        return self._shake[ang]


# ---------------------------------------------------------------- 컷
def cut_of(t):
    for c in CUTS:
        if c['from'] <= t < c['to']:
            return c['n']
    return CUTS[-1]['n']


class Builder:
    def __init__(self, spk_levels):
        self.lv = spk_levels
        self.spk = speaker_sprites()
        self.art = Art()
        self.hi, self.lo = wave_env()
        # SPY 글자: 테이프(폭 약 620)에 완전히 덮이도록 폭 540 안으로
        size = 250
        wd = F(ARCH, size).getlength('SPY')
        self.spy_size = int(size * min(1.0, 540 / wd))
        self.big_size = 330
        self.tape1 = tape_sprite(660, 236, INK)
        self.tape1_back = tape_sprite(660, 236, GRAY)
        # 컷 6 테이프 여섯 개
        words = SENT['words']
        total, gap = 1180, 14
        unit = (total - gap * (len(words) - 1)) / sum(len(w) for w in words)
        self.t6 = []
        x = (W - total) / 2
        tilts = [-1.5, 1.2, -0.8, 1.6, -1.2, 0.9]
        for i, w in enumerate(words):
            ww = int(round(len(w) * unit))
            self.t6.append(dict(word=w, x=x, w=ww, h=150, tilt=tilts[i]))
            x += ww + gap
        for s in self.t6:
            s['sprite'] = tape_sprite(s['w'], s['h'], INK)
        self.pie = [EV['pie1']['at'], EV['pie2']['at']]
        self.spyb = [EV['spy4']['at'], EV['spy5']['at']]

    def speaker(self, img, i):
        put(img, self.spk[self.lv[i]], W / 2, 82)

    # ---- 컷 1~2
    def tape_peel(self, img, t):
        cx, cy, tilt = 640, 310, 2.5
        p = prog(t, 9.7, 10.55)
        theta = 178 * ease_io(p)
        dx = 0.0
        if t > 10.55:
            dx = 1500 * ease_in(prog(t, 10.55, 11.0))
            if dx >= 1500:
                return
        sprite = self.tape1_back if theta > 90 else self.tape1
        px, py = rot(330, 0, tilt)
        pivx, pivy = cx + px, cy + py
        vx, vy = rot(cx - pivx, cy - pivy, -theta)
        put(img, sprite, pivx + vx + dx, pivy + vy, tilt - theta)

    def cut1(self, t, i):
        img = Image.new('RGB', (W, H), CREAM)
        self.speaker(img, i)
        self.tape_peel(img, t)
        if t >= 5.5:
            k = int((t - 5.5) * FPS)
            size = [128, 114, 104][min(k, 2)]
            text_c(img, '스빠이 ?', 640, 575, F(GOTHIC, size), ORANGE)
        return img

    def cut2(self, t, i):
        img = Image.new('RGB', (W, H), CREAM)
        self.speaker(img, i)
        text_c(img, 'SPY', 640, 310, F(ARCH, self.spy_size), INK)
        if t >= 11.4:
            self.waves(img, t)
        self.tape_peel(img, t)
        return img

    def waves(self, img, t):
        p = ease_io(prog(t, 11.8, 14.5))
        y_top = 500 + (590 - 500) * p
        y_bot = 690 + (590 - 690) * p
        x0, A = 330, 34
        n = len(self.hi)
        sep = ease_in(1 - p)

        def poly(y, grow):
            up = [(x0 + k, y - self.hi[k] * A - grow) for k in range(n)]
            dn = [(x0 + k, y - self.lo[k] * A + grow) for k in range(n)]
            return up + dn[::-1]
        d = ImageDraw.Draw(img)
        d.polygon(poly(y_top, 4), fill=INK)
        d.polygon(poly(y_bot, 0), fill=ORANGE)
        # 이름표: 겹칠수록 위·아래로 벌어져 서로 안 가린다
        off = 30 * (1 - sep)
        d.text((40, y_top - off), '가렸을 때', font=F(GOTHIC, 38), fill=INK, anchor='lm')
        d.text((40, y_bot + off), '보일 때', font=F(GOTHIC, 38), fill=ORANGE, anchor='lm')

    # ---- 컷 3
    def cut3(self, t):
        img = Image.new('RGB', (W, H), CREAM)
        s = ease_out(prog(t, 16.9, 17.6))
        lx = 320 - 520 * (1 - s)
        rx = 960 + 520 * (1 - s)
        text_c(img, '눈', lx, 150, F(GOTHIC, 130), INK)
        text_c(img, '스파이', lx, 350, F(GOTHIC, 170), INK)
        text_c(img, '귀', rx, 150, F(GOTHIC, 130), ORANGE)
        text_c(img, '스빠이', rx, 350, F(GOTHIC, 170), ORANGE)
        q = prog(t, 17.9, 18.3)
        if q > 0:
            size = int(250 * (0.6 + 0.4 * ease_out(q)))
            text_c(img, '?', 640, 250, F(GOTHIC, size), MUSTARD)
        return img

    # ---- 컷 4
    def pic_for(self, t):
        for a in self.pie:
            if a <= t < a + 0.6:
                k = int((t - a) * FPS)
                if k >= 6 or k % 3 == 2:
                    break
                return self.art.flutter([3.0, -3.0][k % 2])
        for a in self.spyb:
            if a <= t < a + 0.5:
                return self.art.red
        return self.art.clean

    def cut4(self, t):
        img = Image.new('RGB', (W, H), STONE)
        img.paste(self.pic_for(t), (0, 0))
        d = ImageDraw.Draw(img)
        d.rectangle([0, PIC_H, W, H], fill=STONE)
        d.line([0, PIC_H, W, PIC_H], fill=GRAY, width=3)
        d.text((36, (PIC_H + H) / 2 + 1), '입 앞 바람', font=F(GOTHIC, 40), fill=INK, anchor='lm')
        bx, tw = 410, 600
        scale = 0.10
        rows = [
            ('PIE', 592, ORANGE, WIND['pie'], self.pie[0], self.pie[0] + 0.6),
            ('SPY', 662, GRAY, WIND['spy'], self.spyb[0], self.spyb[0] + 0.4),
        ]
        for name, y, col, val, a, b in rows:
            d.text((262, y), name, font=F(ARCH, 40), fill=INK, anchor='lm')
            d.rounded_rectangle([bx, y - 21, bx + tw, y + 21], radius=6, fill=(0xDA, 0xDA, 0xD4))
            for k in range(1, 5):  # 같은 눈금
                gx = bx + tw * k * 0.02 / scale
                d.line([gx, y - 21, gx, y + 21], fill=STONE, width=2)
            p = prog(t, a, b)
            cur = val * ease_out(p)
            if cur > 0:
                d.rounded_rectangle([bx, y - 21, bx + tw * cur / scale, y + 21], radius=6, fill=col)
            if p >= 1:
                d.text((bx + tw * val / scale + 18, y), '%.2f초' % val, font=F(GOTHIC, 42), fill=col if col != GRAY else INK, anchor='lm')
        return img

    def cut4_slide(self, t):
        return self.cut4(t)

    # ---- 컷 5
    def cut5(self, t, i):
        img = Image.new('RGB', (W, H), CREAM)
        self.speaker(img, i)
        font = F(ARCH, self.big_size)
        cx, cy = 640, 320
        full = font.getlength('SPY')
        pylen = font.getlength('PY')
        l, tp, r, bt = font.getbbox('SPY')
        x0 = cx - full / 2
        y0 = cy - (tp + bt) / 2
        d = ImageDraw.Draw(img)
        d.text((x0 + (full - pylen), y0), 'PY', font=font, fill=INK)
        # S 한 글자: 귀퉁이부터 들려 왼쪽 아래로 떨어진다
        s_sp = text_sprite('S', font, INK, pad=4)
        sl, st, sr, sb = font.getbbox('S')
        scx = x0 + (sl + sr) / 2
        scy = y0 + (st + sb) / 2
        if t < 33.9:
            put(img, s_sp, scx, scy)
        elif t < 35.0:
            lift = ease_io(prog(t, 33.9, 34.4))
            theta = 38 * lift
            dt = max(0.0, t - 34.4)
            theta += 120 * dt
            pivx, pivy = x0 + sl, y0 + sb  # 왼쪽 아래 귀퉁이를 축으로 오른쪽이 들린다
            vx, vy = rot(scx - pivx, scy - pivy, theta)
            px = pivx + vx - 380 * dt
            py = pivy + vy + 0.5 * 3600 * dt * dt
            put(img, s_sp, px, py, theta)
        # 37.2 '파이' + 줄 → 38.6 '빠이'
        if t >= 37.2:
            text_c(img, '파이', 380, 560, F(GOTHIC, 130), GRAY)
            q = prog(t, 37.9, 38.3)
            if q > 0:
                ww = F(GOTHIC, 130).getlength('파이')
                ImageDraw.Draw(img).line([380 - ww / 2 - 14, 560, 380 - ww / 2 - 14 + (ww + 28) * q, 560], fill=ORANGE, width=10)
        if t >= 38.6:
            dtw = t - 38.6
            amp = 9 * max(0.0, 1 - dtw / 2.4) + 2
            ang = amp * math.sin(dtw * 2 * math.pi * 1.8)
            sp = text_sprite('빠이', F(GOTHIC, 160), ORANGE)
            put(img, sp, 900, 560, ang)
        return img

    # ---- 컷 6
    def cut6(self, t):
        img = Image.new('RGB', (W, H), CREAM)
        bumps = [0.0] * len(self.t6)
        for key in ('sent1', 'sent2'):
            a = EV[key]['at']
            for k, b in enumerate(SENT['bump']):
                dt = t - (a + b)
                if 0 <= dt < 0.35:
                    bumps[k] = min(bumps[k], -22 * (1 - dt / 0.35) ** 2)
        cy = 300
        for k, s in enumerate(self.t6):
            spr = s['sprite']
            if k == 1 and t >= 55.3:
                spr = self.corner(s, prog(t, 55.3, 58.5))
            put(img, spr, s['x'] + s['w'] / 2, cy + bumps[k], s['tilt'])
        if t >= 51.6:
            k = int((t - 51.6) * FPS)
            dy = [30, 14, 5][k] if k < 3 else 0
            text_c(img, '다 아는 단어 6개', 640, 560 + dy, F(GOTHIC, 78), INK)
        return img

    def corner(self, s, p):
        """두 번째 테이프 왼쪽 위 귀퉁이가 들려 밑 글자 p의 끝만 조금 보인다."""
        w, h = s['w'], s['h']
        spr = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        spr.alpha_composite(s['sprite'])
        L = 118 * ease_io(p)
        if L < 2:
            return spr
        # 밑 글자(사라지는 삼각형 안에서만 보임)
        word = Image.new('RGBA', (w, h), CREAM + (255,))
        ImageDraw.Draw(word).text((6, h / 2), s['word'], font=F(PLEX, 66), fill=INK + (255,), anchor='lm')
        mask = Image.new('L', (w * 3, h * 3), 0)
        ImageDraw.Draw(mask).polygon([(0, 0), (L * 3, 0), (0, L * 3)], fill=255)
        mask = mask.resize((w, h), Image.LANCZOS)
        spr.paste(word, (0, 0), mask)
        # 들린 귀퉁이(접힌 쪽)
        flap = Image.new('RGBA', (w * 3, h * 3), (0, 0, 0, 0))
        fd = ImageDraw.Draw(flap)
        fd.polygon([(0, L * 3), (L * 3, 0), (L * 3, L * 3)], fill=GRAY + (255,), outline=INK + (255,))
        flap = flap.resize((w, h), Image.LANCZOS)
        spr.alpha_composite(flap)
        return spr

    # ---- 한 프레임
    def frame(self, i):
        t = i / FPS
        n = cut_of(t)
        if n == 1:
            return self.cut1(t, i)
        if n == 2:
            return self.cut2(t, i)
        if n == 3 or (n == 4 and False):
            img = self.cut3(t)
            if t >= 19.6:
                off = int(H * (1 - ease_io(prog(t, 19.6, 21.2))))
                img.paste(self.cut4(t), (0, off))
            return img
        if n == 4:
            return self.cut4(t)
        if n == 5:
            return self.cut5(t, i)
        return self.cut6(t)


CONTACT_TIMES = [2, 6.5, 10, 13, 15.5, 18, 20.5, 22, 24, 26, 30, 33, 34.6, 36, 40, 44, 46, 50, 54, 57.5]


def make_contact(bld, path):
    tw, th, lab = 384, 216, 34
    cols = 5
    rows = (len(CONTACT_TIMES) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * (th + lab)), (30, 30, 32))
    d = ImageDraw.Draw(sheet)
    for k, tt in enumerate(CONTACT_TIMES):
        i = min(NFRAMES - 1, int(round(tt * FPS)))
        fr = bld.frame(i).resize((tw, th), Image.LANCZOS)
        x, y = (k % cols) * tw, (k // cols) * (th + lab)
        sheet.paste(fr, (x, y + lab))
        d.text((x + 8, y + lab / 2), '%gs  cut%d' % (tt, cut_of(i / FPS)), font=F(PLEX, 22), fill=(240, 240, 240), anchor='lm')
    sheet.save(path, quality=90)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', help='뽑을 시각(초), 쉼표로 구분. 예: 10,13')
    ap.add_argument('--out', help='--frames PNG를 저장할 폴더(기본: 임시 폴더)')
    ap.add_argument('--contact', action='store_true', help='컷 모음 그림만 만든다')
    args = ap.parse_args()
    t0 = time.time()
    mix, spk = build_audio()
    bld = Builder(speaker_levels(spk))

    if args.frames:
        out = Path(args.out) if args.out else Path(tempfile.gettempdir())
        out.mkdir(parents=True, exist_ok=True)
        for s in args.frames.split(','):
            tt = float(s)
            i = min(NFRAMES - 1, int(round(tt * FPS)))
            p = out / ('frame-%05.2f.png' % tt)
            bld.frame(i).save(p)
            print(p)
        return
    if args.contact:
        make_contact(bld, ROUGH / 'contact-v1.jpg')
        print('contact', ROUGH / 'contact-v1.jpg')
        return

    wav = Path(tempfile.gettempdir()) / 'ep45-rough-mix.wav'
    wavfile.write(str(wav), 44100, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
    mp4 = ROUGH / 'ep45-rough-v1.mp4'
    errlog = Path(tempfile.gettempdir()) / 'ep45-rough-ffmpeg.log'
    cmd = ['ffmpeg', '-y', '-loglevel', 'error',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
           '-i', str(wav),
           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p', '-r', str(FPS),
           '-c:a', 'aac', '-b:a', '96k', '-t', str(DUR), str(mp4)]
    with open(errlog, 'wb') as ef:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=ef)
        for i in range(NFRAMES):
            proc.stdin.write(bld.frame(i).tobytes())
        proc.stdin.close()
        rc = proc.wait()
    if rc != 0:
        print('ffmpeg 실패:', errlog.read_text(errors='replace'), file=sys.stderr)
        sys.exit(1)
    make_contact(bld, ROUGH / 'contact-v1.jpg')
    print('mp4', mp4)
    print('contact', ROUGH / 'contact-v1.jpg')
    print('걸린 시간 %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
