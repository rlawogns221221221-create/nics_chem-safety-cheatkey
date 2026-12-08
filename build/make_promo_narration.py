# -*- coding: utf-8 -*-
"""홍보영상(2분) 나레이션 만들기 — 사람 목소리에 가까운 음성

    python build/make_promo_narration.py            # 대본 → .narr/홍보/*.wav · 길이.json · 기록.json
    python build/make_promo_narration.py 견본       # 말투 견본만 → .narr/홍보견본/*.wav
    python build/make_promo_narration.py 둘다       # 둘 다

── 왜 이 모델인가 (2026-12-01 사용자 — "나레이션이 지금은 너무 기계음의 느낌이 있어서, 사람 목소리
   같은 나레이션이면 좋을 것 같아") ──
· 예전 시연영상은 MeloTTS(작은 공개 모델)로 읽어 기계음처럼 들렸습니다. 이번에는 **Qwen3-TTS
  1.7B CustomVoice**(Apache-2.0 · 2026-01 공개)의 **한국어 여성 화자 「Sohee」** 를 씁니다.
  · 모델에 들어 있는 화자라 **누군가의 목소리를 본뜨지 않습니다**(참고 음성 없이 씀).
  · 말투를 글로 지시할 수 있습니다(`말투`) — 1.7B 판만 됩니다.
  · Apache-2.0 이라 기관 홍보물에 넣어도 권리 문제가 없습니다. 유료·비공식 서비스는 쓰지 않습니다.
· 모델은 허깅페이스에서 받습니다. 개발 자리는 그리로 못 나가므로(CLAUDE.md 6절) **액션 러너에서만**
  돕니다 — "홍보영상 굽기" 의 첫 단계(읽기 권한만)가 부릅니다.

── 귀로 못 듣는 자리라 기계로 확인하는 것 ──
· **말이 대본과 같은지** — 받아쓰기 모델(faster-whisper)로 다시 받아 적어 글자 오류율(CER)을 잽니다.
  말을 빼먹거나 되풀이하는 일이 이런 모델에서 가끔 생깁니다. 줄마다 `시도` 번 만들어 가장 맞는 것을
  고르고, 그래도 크게 어긋나면 기록에 '고칠 것' 으로 남깁니다(숫자 읽기 차이 때문에 조금은 어긋남).
· **빠르기** — 한글 음절 ÷ 초. 너무 느리거나(늘어짐) 너무 빠르면 기록에 남깁니다.
· **여성 음성인지** — 목소리 기본 주파수 가운데값(165Hz 아래면 남성 음역).
· 줄 앞뒤의 빈 소리는 잘라 냅니다 — 영상이 그 길이로 장면을 잡으므로 빈 소리가 남으면 말 사이가 늘어집니다.
· 줄마다 소리 크기를 맞춥니다(RMS) — 줄마다 크기가 다르면 사람 목소리처럼 안 들립니다.
"""
import json
import os
import pathlib
import re
import sys
import time
import wave

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent


def _인자(이름, 기본):
    """--대본 · --방 · --저장방 — 2분 영상이 기본값이고, 10초 소개 영상(2026-12-08)도 같은 스크립트로 만듭니다."""
    if 이름 in sys.argv:
        i = sys.argv.index(이름)
        return sys.argv[i + 1]
    return 기본


대본 = json.loads((ROOT / _인자("--대본", "build/홍보영상_대본.json")).read_text(encoding="utf-8"))
목소리 = 대본["_목소리"]
OUT = ROOT / _인자("--방", ".narr/홍보")
저장방 = ROOT / _인자("--저장방", "source/녹화/홍보_나레이션")   # 앞 굽기에서 커밋해 둔 나레이션(flac) — 바뀌지 않은 줄은 다시 씀
견본방 = ROOT / ".narr" / "홍보견본"
시도 = int(os.environ.get("NARR_TRIES", "2"))


def 쓰기(path, x, sr):
    x = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def 다듬기(x, sr):
    """앞뒤 빈 소리를 잘라 내고(앞 40ms · 뒤 120ms 만 남김) 크기를 맞춤."""
    x = np.asarray(x, dtype=np.float32).reshape(-1)
    n = int(sr * 0.02)
    e = np.array([np.sqrt((x[i:i + n] ** 2).mean()) for i in range(0, max(1, len(x) - n), n)])
    문턱 = max(1e-4, e.max() * 0.03)
    켜짐 = np.where(e > 문턱)[0]
    if len(켜짐):
        a = max(0, 켜짐[0] * n - int(sr * 0.04))
        b = min(len(x), (켜짐[-1] + 1) * n + int(sr * 0.12))
        x = x[a:b]
    말 = x[np.abs(x) > 문턱]
    rms = np.sqrt((말 ** 2).mean()) if len(말) else 1e-3
    x = x * (0.1 / max(rms, 1e-4))                       # 말 부분 RMS ≈ -20 dBFS
    봉우리 = np.abs(x).max()
    if 봉우리 > 0.95:
        x = x * (0.95 / 봉우리)
    # 끝 20ms 를 서서히 줄여 '딱' 소리가 나지 않게
    k = min(len(x), int(sr * 0.02))
    x[-k:] *= np.linspace(1, 0, k)
    x[:k] *= np.linspace(0, 1, k)
    return x


def 기본주파수(x, sr):
    n = int(sr * 0.03)
    f0 = []
    lo, hi = int(sr / 400), int(sr / 70)
    봉 = np.abs(x).max() or 1
    for i in range(0, len(x) - n, n):
        f = x[i:i + n] * np.hanning(n) / 봉
        if np.sqrt((f ** 2).mean()) < 0.05:
            continue
        ac = np.correlate(f, f, mode="full")[n - 1:]
        if ac[0] <= 0:
            continue
        k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] / ac[0] > 0.45:
            f0.append(sr / k)
    return (float(np.median(f0)), float(np.percentile(f0, 90) - np.percentile(f0, 10))) if f0 else (0.0, 0.0)


# ── 받아쓰기로 대조 ──
_숫자 = {"0": "영", "1": "일", "2": "이", "3": "삼", "4": "사", "5": "오", "6": "육", "7": "칠", "8": "팔", "9": "구"}


def 맞춤글(s):
    s = re.sub(r"\d", lambda m: _숫자[m.group()], s)
    return re.sub(r"[^가-힣a-zA-Z]", "", s)


def 편집거리(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[len(b)]


def 받아쓰기준비():
    try:
        from faster_whisper import WhisperModel
    except Exception as e:  # 받아쓰기가 없어도 음성은 만듭니다 — 기록에 남김
        print(f"  (받아쓰기 모델을 못 불러옴 — 대조 없이 갑니다: {e})")
        return None
    return WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")


def 받아쓰기(w, x, sr):
    """받아쓰기 — 파일 대신 소리 배열(16kHz)을 넘깁니다. 파일로 넘기면 faster-whisper 가 PyAV 로 읽는데,
    러너에 깔린 PyAV 판과 맞지 않아 멈췄습니다(2026-12-01 첫 실행 · open() 의 metadata_errors).
    돌려주는 것 — (받아 적은 글, 낱말마다 [시작·끝] 초). 낱말 시각은 10초 영상이 낱말에 맞춰 화면을 넘길 때 씁니다."""
    if w is None:
        return None, []
    n = int(len(x) * 16000 / sr)
    x16 = np.interp(np.arange(n) * sr / 16000, np.arange(len(x)), x).astype(np.float32)
    segs, _ = w.transcribe(x16, language="ko", beam_size=5, vad_filter=False, word_timestamps=True)
    segs = list(segs)
    낱말 = [{"w": d.word.strip(), "s": round(d.start, 3), "e": round(d.end, 3)} for g in segs for d in (g.words or [])]
    return "".join(g.text for g in segs).strip(), 낱말


def 모델준비():
    import torch
    from huggingface_hub import snapshot_download
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    rev = os.environ.get("QWEN_REV")                    # 받은 판을 못 박을 때
    경로 = snapshot_download(목소리["모델"], revision=rev) if rev else snapshot_download(목소리["모델"])
    print(f"  모델 {목소리['모델']} · 판 {pathlib.Path(경로).name}")
    for attn in ("sdpa", "eager", None):
        try:
            kw = {"device_map": "cpu", "dtype": torch.float32}
            if attn:
                kw["attn_implementation"] = attn
            m = Qwen3TTSModel.from_pretrained(경로, **kw)
            print(f"  불러옴(attn={attn}) · 화자 {getattr(m, 'get_supported_speakers', lambda: '?')()}")
            return m
        except Exception as e:  # 다음 방식으로
            print(f"  attn={attn} 로 못 불러옴: {e}")
    sys.exit("Qwen3-TTS 모델을 불러오지 못했습니다")


def 읽히기(m, 글, 말투, seed):
    import torch
    torch.manual_seed(seed)
    np.random.seed(seed)
    kw = {"text": 글, "language": 목소리["언어"], "speaker": 목소리["화자"]}
    if 말투:
        kw["instruct"] = 말투
    wavs, sr = m.generate_custom_voice(**kw)
    x = wavs[0]
    if hasattr(x, "detach"):
        x = x.detach().float().cpu().numpy()
    return np.asarray(x, dtype=np.float32).reshape(-1), int(sr)


def 옛나레이션():
    """앞 굽기의 나레이션 — 글·말투·모델·화자가 같은 줄은 다시 만들지 않고 그대로 씁니다. CPU 로 한 줄에 25~90초라
    한두 줄만 고친 날 열네 줄을 다 다시 만들면 20분이 넘습니다(2026-12-01 · 끝의 연결 두 줄만 바꾼 날).
    예전 기록에는 말투가 없어 그때는 같은 것으로 봅니다(그 굽기까지 말투를 바꾼 적이 없음)."""
    if os.environ.get("NARR_REUSE", "1") != "1":
        return {}
    try:
        기 = json.loads((저장방 / "기록.json").read_text(encoding="utf-8"))
    except Exception:
        return {}
    if 기.get("모델") != 목소리["모델"] or 기.get("화자") != 목소리["화자"]:
        return {}
    return {r["k"]: r for r in 기.get("줄", []) if (저장방 / f"{r['k']}.flac").exists()}


def 만들기(m, w, 방, 줄들, 이름=lambda l, 말: l["k"], 옛=None):
    방.mkdir(parents=True, exist_ok=True)
    기록, 길이 = [], {}
    옛 = 옛 or {}
    for l, 말투 in 줄들:
        글 = l["글"]
        음절 = len(re.findall(r"[가-힣]", 글))
        r = 옛.get(이름(l, 말투))
        if r and r.get("글") == 글 and r.get("말투", 말투) == 말투:
            import soundfile as sf
            x, sr = sf.read(str(저장방 / f"{r['k']}.flac"), dtype="float32", always_2d=False)
            if x.ndim > 1:
                x = x.mean(axis=1)
            쓰기(방 / f"{이름(l, 말투)}.wav", x, sr)
            길이[이름(l, 말투)] = round(len(x) / sr, 3)
            기록.append({**r, "말투": 말투, "초": 길이[이름(l, 말투)], "다시씀": True})
            print(f"  {이름(l, 말투):<12} 그대로 씀(앞 굽기 · {길이[이름(l, 말투)]:5.2f}초)")
            continue
        후보 = []
        for s in range(시도):
            t0 = time.time()
            x, sr = 읽히기(m, 글, 말투, 1000 + s)
            든 = time.time() - t0
            x = 다듬기(x, sr)
            p = 방 / f"{이름(l, 말투)}_시도{s}.wav"
            쓰기(p, x, sr)
            적음, 낱말 = 받아쓰기(w, x, sr)
            cer = 편집거리(맞춤글(글), 맞춤글(적음)) / max(1, len(맞춤글(글))) if 적음 is not None else None
            초 = len(x) / sr
            후보.append({"p": p, "x": x, "sr": sr, "cer": cer, "초": 초, "든": 든, "적음": 적음, "낱말": 낱말})
            print(f"  {이름(l, 말투):<12} 시도{s} · {초:5.2f}초 · {음절 / 초:4.1f}음절/초 · CER "
                  f"{'-' if cer is None else f'{cer:.3f}'} · 만드는 데 {든:5.1f}초 · {적음 or ''}")
            if cer is not None and cer <= 0.04:
                break                                    # 거의 그대로면 더 만들지 않음
        # 고르기 — 받아쓰기가 가장 맞는 것. 같으면 빠르기가 6.5음절/초에 가까운 것
        고른 = min(후보, key=lambda c: ((c["cer"] if c["cer"] is not None else 0), abs(음절 / c["초"] - 6.5)))
        최종 = 방 / f"{이름(l, 말투)}.wav"
        쓰기(최종, 고른["x"], 고른["sr"])
        for c in 후보:
            c["p"].unlink(missing_ok=True)
        f0, 폭 = 기본주파수(고른["x"], 고른["sr"])
        빠르기 = 음절 / 고른["초"]
        문제 = []
        if 고른["cer"] is not None and 고른["cer"] > 0.15:
            문제.append(f"받아쓰기가 대본과 많이 다름(CER {고른['cer']:.2f})")
        if not 4.5 <= 빠르기 <= 9.0:
            문제.append(f"빠르기 {빠르기:.1f}음절/초")
        길이[이름(l, 말투)] = round(고른["초"], 3)
        기록.append({"k": 이름(l, 말투), "글": 글, "초": round(고른["초"], 3), "음절": 음절,
                     "빠르기": round(빠르기, 2), "cer": None if 고른["cer"] is None else round(고른["cer"], 3),
                     "받아쓰기": 고른["적음"], "낱말": 고른["낱말"], "높이Hz": round(f0, 1), "높낮이폭Hz": round(폭, 1), "말투": 말투,
                     "만드는데초": round(sum(c["든"] for c in 후보), 1), "문제": 문제})
    return 길이, 기록


def main():
    모드 = sys.argv[1] if len(sys.argv) > 1 else "만들기"
    if 모드 not in ("만들기", "견본", "둘다"):
        sys.exit("쓰는 법: make_promo_narration.py [만들기|견본|둘다]")
    try:
        import qwen_tts  # noqa: F401
    except Exception as e:  # 개발 자리 등
        sys.exit(f"qwen-tts 를 불러오지 못했습니다(러너에서만 돕니다): {e}")
    import importlib.metadata as md
    for 꾸러미 in ("qwen-tts", "torch", "transformers", "faster-whisper"):
        try:
            print(f"  {꾸러미} {md.version(꾸러미)}")
        except Exception:
            print(f"  {꾸러미} (없음)")
    시작 = time.time()
    m = 모델준비()
    w = 받아쓰기준비()
    print(f"  준비 {time.time() - 시작:.0f}초")

    if 모드 in ("견본", "둘다"):
        견 = 대본["_견본"]
        줄표 = {l["k"]: l for l in 대본["줄"]}
        줄들 = [(줄표[k], 말) for 이름, 말 in 견["말투"].items() if not 이름.startswith("_") for k in 견["줄"]]
        이름표 = {말: 이름 for 이름, 말 in 견["말투"].items() if not 이름.startswith("_")}
        _, 기록 = 만들기(m, w, 견본방, 줄들, 이름=lambda l, 말: f"{이름표[말]}_{l['k']}")
        (견본방 / "기록.json").write_text(json.dumps(기록, ensure_ascii=False, indent=1), encoding="utf-8")

    if 모드 in ("만들기", "둘다"):
        줄들 = [(l, l.get("말투", 목소리["말투"])) for l in 대본["줄"]]
        길이, 기록 = 만들기(m, w, OUT, 줄들, 옛=옛나레이션())
        (OUT / "길이.json").write_text(json.dumps(길이, ensure_ascii=False, indent=1), encoding="utf-8")
        (OUT / "기록.json").write_text(json.dumps({
            "모델": 목소리["모델"], "화자": 목소리["화자"], "줄": 기록}, ensure_ascii=False, indent=1), encoding="utf-8")
        합 = sum(길이.values())
        높이 = float(np.median([r["높이Hz"] for r in 기록 if r["높이Hz"]]))
        print(f"\n  나레이션 {len(길이)}줄 · 합계 {합:.1f}초 · 목소리 높이 가운데값 {높이:.0f}Hz · 걸린 시간 {time.time() - 시작:.0f}초")
        문제 = [f"{r['k']}: {', '.join(r['문제'])}" for r in 기록 if r["문제"]]
        if 문제:
            print("  ⚠ 확인할 것\n    " + "\n    ".join(문제))
        if 높이 < 165:
            sys.exit("⚠ 목소리 높이가 남성 음역입니다 — 여성 화자로 바꿔야 합니다")


if __name__ == "__main__":
    main()
