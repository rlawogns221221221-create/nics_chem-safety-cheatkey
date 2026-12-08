# -*- coding: utf-8 -*-
"""홍보영상(2분) 소리 — 배경음악을 합성하고 나레이션을 얹어 한 파일로 섞습니다

    python3 build/make_promo_music.py 나갈.wav 판.json

판.json (영상 스크립트 build/make_promo_video.mjs 가 만들어 넘김):
    {"길이": 112.4, "사고": 0.5, "접속": 11.2, "장면": [17.3, 35.1, 50.2, 68.9], "연결": 86.0, "맺음": 99.5,
     "작은북": [...], "나레이션": [{"파일": ".../여는1.wav", "시작": 0.9}, ...]}

── 왜 이렇게 만드나 (2026-12-01 사용자 — 지자체 공무원 홍보영상 · "지루하거나 늘어지는 듯한 느낌이 드는
   부분은 없어야 해") ──
· 결선 영상들의 음악은 나레이션 없이 화면만 받쳐 주는 긴박한 음악이었습니다. 이번에는 **말이 주인공**이라
  배경은 받쳐 주기만 합니다 — 말하는 동안 저절로 낮아지고(약 -9dB) 말이 쉬면 돌아옵니다.
· 처음(가상 사고 장면)은 결선 영상처럼 어둡게 — 낮은 울림 · 심장 박동 · E 와 F 가 부딪는 화음.
  서비스가 열리는 순간(접속) C 장조로 풀려 **밝고 차분하게** 흘러갑니다(96 BPM · C → G → Am → F).
  "편하게 할 수 있겠구나" 를 소리로도 받칩니다.
· 반복음은 낮은 8분음 하나만 둡니다 — 높은 하이햇·16분음은 "촐랑거린다" 는 말을 들은 적이 있습니다(결선 30초).
· 강조음은 결선 영상과 같은 **부드러운 북**입니다(2026-11-22 사용자 — 폭발음·총소리 같지 않게).
  실제 사이렌·경보음은 쓰지 않습니다.
· 시각은 모두 영상 스크립트가 넘깁니다 — 두 곳에 적어 두면 한쪽만 바뀐 날 어긋납니다.
"""
import json
import pathlib
import sys
import wave

import numpy as np

SR = 48000
OUT = pathlib.Path(sys.argv[1])
판 = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
rng = np.random.default_rng(20261201)

길이 = float(판["길이"])
N = int(SR * (길이 + 2.0))
L = np.zeros(N)
R = np.zeros(N)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def 넣기(t0, sig, gain=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i >= N or i < 0:
        return
    sig = sig[: N - i] * gain
    L[i: i + len(sig)] += sig * np.sqrt((1 - pan) / 2) * 1.414
    R[i: i + len(sig)] += sig * np.sqrt((1 + pan) / 2) * 1.414


def 시간(d):
    return np.arange(int(max(0.0, d) * SR)) / SR


def 톱니(f, d, 배음=10, 기울기=1.2):
    t = 시간(d)
    s = np.zeros_like(t)
    for k in range(1, 배음 + 1):
        if f * k > SR / 2.2:
            break
        s += np.sin(2 * np.pi * f * k * t) / k ** 기울기
    return s


def 낮춤(x, n):
    return np.convolve(x, np.ones(n) / n, mode="same")


def 킥(d=0.34, f0=100, f1=42):
    t = 시간(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    ph = 2 * np.pi * np.cumsum(f) / SR
    오름 = 0.5 - 0.5 * np.cos(np.pi * np.minimum(1, t / 0.006))
    return np.sin(ph) * np.exp(-t / 0.12) * 오름


def 부드러운북(d=2.0):
    """결선 영상과 같은 부드러운 북 — 0.04초에 걸쳐 둥글게 차오르고, 소음은 500Hz 아래 숨소리만"""
    t = 시간(d)
    f = 42 + 26 * np.exp(-t / 0.18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    오름 = 0.5 - 0.5 * np.cos(np.pi * np.minimum(1, t / 0.04))
    몸 = (np.sin(ph) + 0.22 * np.sin(2 * ph)) * 오름 * np.exp(-t / 0.75)
    숨 = 낮춤(낮춤(rng.standard_normal(len(t)), 98), 98) * 오름 * np.exp(-t / 0.3) * 7.0
    return 몸 * 1.15 + 숨


def 패드(음들, d, 붙임=0.4, 배음=6, 떨빠르기=1.6, 떨깊이=0.05, 놓임=0.4):
    t = 시간(d)
    s = np.zeros_like(t)
    for m in 음들:
        for 어긋 in (-0.08, 0.0, 0.09):
            s += 톱니(hz(m + 어긋), d, 배음=배음, 기울기=1.9)
    env = np.minimum(1, t / 붙임) * np.minimum(1, np.maximum(0, d - t) / 놓임)
    return s * env * (1 + 떨깊이 * np.sin(2 * np.pi * 떨빠르기 * t)) / (len(음들) * 3)


def 건반(m, d=1.1):
    """따뜻한 건반 한 음 — 사인 + 약한 배음, 천천히 잦아듦(피아노·전자 건반 사이)"""
    t = 시간(d)
    f = hz(m)
    s = (np.sin(2 * np.pi * f * t) + 0.32 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.25)
         + 0.10 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.12))
    오름 = 0.5 - 0.5 * np.cos(np.pi * np.minimum(1, t / 0.005))
    return s * 오름 * np.exp(-t / 0.42) * np.minimum(1, np.maximum(0, d - t) / 0.05)


def 종(m, d=1.4):
    t = 시간(d)
    f = hz(m)
    s = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.5)
         + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.2)
         + 0.1 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.08))
    return s * (0.5 - 0.5 * np.cos(np.pi * np.minimum(1, t / 0.006)))


def 바람(d):
    """다음 장면으로 넘어갈 때 차오르는 바람 소리(어두운 소음 → 조금 밝게)"""
    t = 시간(d)
    x = t / d
    소음 = 낮춤(rng.standard_normal(len(t)), 40) * 3.0 * (1 - x) + 낮춤(rng.standard_normal(len(t)), 14) * 1.0 * x
    return 소음 * x ** 2.2


사고 = float(판.get("사고", 0.5))
접속 = float(판["접속"])
장면 = [float(x) for x in 판.get("장면", [])]
연결 = 판.get("연결", 길이 - 15)                       # None 이면 연결 장면 없음(10초 소개 영상)
연결 = None if 연결 is None else float(연결)
처음어둡게 = bool(판.get("처음어둡게", True))            # 10초 소개 영상은 사고 장면이 없어 처음부터 밝게
차오름 = float(판.get("차오름", 0))                       # 건반이 차오르는 초(0 이면 두 마디)
낮춤비 = float(판.get("낮춤", 0.65))                      # 말하는 동안 음악을 얼마나 줄일지
맺음 = float(판.get("맺음", 길이 - 6))
작은북 = [float(x) for x in 판.get("작은북", [])]

# ── 처음 — 가상 사고(어둡게 · 박자 없이 심장 박동) ─────────────────────────────
d0 = 접속 + 0.6 if 처음어둡게 else 0
if 처음어둡게:
    넣기(0, 톱니(hz(28), d0, 배음=5, 기울기=1.8) * np.minimum(1, 시간(d0) / 0.8)
         * np.minimum(1, (d0 - 시간(d0)) / 0.6), 0.20)
    넣기(사고, 부드러운북(2.4), 0.85)
    넣기(사고, 패드([40, 47, 52, 53], 접속 - 사고 + 0.5, 붙임=0.8, 떨빠르기=1.1), 0.18)
    t0 = 사고 + 0.9
    while t0 < 접속 - 0.8:
        넣기(t0, 킥(0.4, 86, 40), 0.42)
        넣기(t0 + 0.26, 킥(0.34, 78, 40), 0.24)
        t0 += 1.05
    넣기(접속 - 0.9, 바람(0.9), 0.10)

# ── 서비스가 열린 뒤 — C 장조로 풀림(96 BPM · 두 마디마다 C → G/B → Am → F) ─────────────
BPM = 96
박 = 60 / BPM
마디 = 4 * 박
화음 = [[60, 64, 67, 72], [59, 62, 67, 71], [57, 60, 64, 69], [57, 60, 65, 69]]   # C · G/B · Am · F
뿌리 = [48, 47, 45, 41]
펼침 = [[60, 67, 72, 76, 67, 72], [59, 67, 71, 74, 67, 71], [57, 64, 69, 72, 64, 69], [53, 65, 69, 72, 65, 69]]
끝음악 = 맺음 + 0.05                                # 마지막 화음이 울리기 시작하는 때


def 칸(t):
    return int(max(0.0, t - 접속) // (2 * 마디)) % 4


넣기(접속, 종(72, 1.8), 0.22, pan=-0.1)
넣기(접속, 부드러운북(1.6), 0.45)
경계 = [접속 + 2 * 마디 * i for i in range(0, 200) if 접속 + 2 * 마디 * i < 끝음악] + [끝음악]
for a, b in zip(경계, 경계[1:]):
    k = 칸(a + 0.01)
    d = b - a
    넣기(a, 패드(화음[k], d + 0.4, 붙임=0.5, 놓임=0.6), 0.20)
    넣기(a, 톱니(hz(뿌리[k] - 12), d, 배음=4, 기울기=2.0)
        * np.minimum(1, 시간(d) / 0.08) * np.minimum(1, (d - 시간(d)) / 0.1), 0.16)
# 건반 펼침 — 8분음, 처음 두 마디는 차오름. 연결 장면부터 한 옥타브 위를 얹어 조금 들뜨게
# (10초 영상은 처음부터 — 두 마디를 기다리면 영상 절반이 지나갑니다)
t = 접속 + (마디 if 처음어둡게 else 0)
i = 0
while t < 끝음악 - 0.05:
    k = 칸(t)
    m = 펼침[k][i % 6]
    g = 0.15 * min(1.0, (t - 접속 + 0.01) / (차오름 or 2 * 마디))
    넣기(t, 건반(m, 0.9), g, pan=-0.25 if i % 2 else 0.25)
    if 연결 is not None and t >= 연결:
        넣기(t, 건반(m + 12, 0.6), g * 0.45, pan=0.35 if i % 2 else -0.35)
    t += 박 / 2
    i += 1
# 북 — 마디 첫 박에 낮은 킥, 셋째 박에 더 약하게(나레이션을 가리지 않게 낮게)
t = 접속 + (2 * 마디 if 처음어둡게 else 0)
while t < 끝음악 - 0.1:
    넣기(t, 킥(), 0.30)
    넣기(t + 2 * 박, 킥(0.3, 90, 44), 0.18)
    t += 마디

# ── 장면 넘김 — 바람이 차오르고 부드러운 북 + 종 ─────────────────────────────
for t0 in 장면 + ([연결] if 연결 is not None else []):
    넣기(t0 - 0.7, 바람(0.7), 0.09)
    넣기(t0, 부드러운북(1.6), 0.55)
    넣기(t0, 종(79, 1.2), 0.12, pan=0.2)
for t0 in 작은북:
    if any(abs(t0 - x) < 0.8 for x in 장면 + [맺음, 접속] + ([연결] if 연결 is not None else [])):
        continue
    넣기(t0, 부드러운북(0.9), 0.22)

# ── 마무리 — C 장조로 크게 풀리고 끝까지 울림 ───────────────────────────────
남 = 길이 - 맺음
넣기(맺음, 부드러운북(2.4), 0.8)
넣기(맺음, 종(72, 2.4), 0.20, pan=-0.15)
넣기(맺음, 종(79, 2.4), 0.12, pan=0.15)
넣기(맺음, 패드([48, 55, 60, 64, 67], 남 + 0.5, 붙임=0.3, 놓임=1.5, 떨빠르기=1.2), 0.30)
넣기(맺음, 톱니(hz(36), 남, 배음=4, 기울기=2.0) * np.exp(-시간(남) / 2.5), 0.18)

끝 = int(길이 * SR)
L, R = L[:끝], R[:끝]
peak = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-9)
L, R = L / peak * 0.5, R / peak * 0.5                 # 음악은 봉우리 -6dB 로

# ── 나레이션을 얹고, 말하는 동안 음악을 낮춤 ────────────────────────────────────
목 = np.zeros(끝)
말함 = np.zeros(끝)


def 읽기(p):
    with wave.open(str(p), "rb") as w:
        if w.getframerate() != SR or w.getnchannels() != 1:
            sys.exit(f"나레이션은 48kHz 한 채널이어야 합니다: {p}")
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32767


for n in 판.get("나레이션", []):
    x = 읽기(n["파일"])
    i = int(round(float(n["시작"]) * SR))
    if i >= 끝:
        continue
    x = x[: 끝 - i]
    목[i: i + len(x)] += x
    말함[max(0, i - int(0.12 * SR)): i + len(x) + int(0.25 * SR)] = 1
# 낮춤 곡선 — 말 앞 0.12초 동안 내려가고, 말이 끝난 뒤 0.25초 기다렸다 0.5초에 걸쳐 돌아옴
창 = int(0.18 * SR)
부드럽게 = np.convolve(말함, np.ones(창) / 창, mode="same")
낮춤량 = 1 - 낮춤비 * np.clip(부드럽게, 0, 1)           # 말하는 동안 약 -9dB(낮춤 0.65)
L, R = L * 낮춤량, R * 낮춤량
# 음악 크기: 말이 없을 때 목소리보다 조금 작게 — 목소리 봉우리 ≈ 0.95, 음악 봉우리 0.5 × 0.72
L, R = L * 0.72 + 목 * 0.92, R * 0.72 + 목 * 0.92
# 끝 0.4초만 줄임(그림은 어둡게 하지 않음)
n = int(0.4 * SR)
줄 = np.ones(끝)
줄[-n:] = np.linspace(1, 0, n) ** 1.5
L, R = L * 줄, R * 줄
peak = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-9)
if peak > 0.98:
    L, R = L / peak * 0.98, R / peak * 0.98
st = np.empty(끝 * 2, np.int16)
st[0::2] = (L * 32767).astype(np.int16)
st[1::2] = (R * 32767).astype(np.int16)
with wave.open(str(OUT), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(st.tobytes())
print("만듦", OUT, f"{끝 / SR:.2f}초 · 나레이션 {len(판.get('나레이션', []))}줄")
