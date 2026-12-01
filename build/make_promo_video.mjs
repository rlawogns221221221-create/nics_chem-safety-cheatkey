/* 홍보영상(2분 · 지자체 공무원용) — 녹화 · 조립
   ───────────────────────────────────────────────────────────────
       node build/make_promo_video.mjs 녹화 [--사이트 .narr/배포판]     # 휴대전화 화면만 녹화
       node build/make_promo_video.mjs 엮기                            # → docs/홍보영상_2분.mp4 · _첫장.png
       node build/make_promo_video.mjs 둘다 [--사이트 .narr/배포판]
       node build/make_promo_video.mjs 엮기 --미리 0,12,40             # 그 순간만 사진으로(무대를 고칠 때)

   ── 무엇을 만드나 (2026-12-01 사용자) ──────────────────────────────────
   "앞으로 지자체 공무원을 만날 때마다 홍보를 위해서 영상을 만드는 거야. 제일 최근에 만든 영상처럼 실제 사고가
   발생했을 때 위 앱을 사용해서 대응하는 모습을 보여 줄 거야. 영상 길이는 2분 정도 … 지루하거나 늘어지는 듯한
   느낌이 드는 부분은 없어야 해 … 나레이션도 … 사람 목소리 같은 … 각 도구별로 연결이 되잖아 … 그런 부분이
   있다고 설명만 해 주고, 각 도구들은 처음부터 사용법이 보여지면 좋겠어. 그래야 각 기능을 개별적으로 사용할 수
   있구나 라는 인상을 줄 수 있을 것 같아."
   · **도구마다 첫 화면 카드부터** 엽니다 — 01 안전거리 → (첫 화면) → 02 대피장소 → (첫 화면) → 03 문자 →
     (첫 화면) → 04 방제. 그다음 **「이어서 쓰기」** — 녹화 중 01·02 끝에서 실제로 누른 이어 가기 두 번(01 → 02 사고지점·
     물질 · 02 → 03 대피장소)을 04 뒤로 옮겨 붙여 짧게 보입니다. 처음에는 끝에 카드 그림 + 화살표만 두었는데 사용자가
     "무엇을 말하는지 모르겠어 … 짧게라도 구동화면을" 이라고 해 바꿨습니다(2026-12-01).
   · **나레이션이 시간을 정합니다** — 줄마다 음성 길이(build/make_promo_narration.py 가 잰 것)만큼 장면을 잡고,
     그 안에서 녹화를 빠르게 돌립니다(실제보다 느리게는 돌리지 않음). 시계는 두지 않습니다(결선 영상과 다름) —
     나레이션과 함께 「○배 빠르게」 가 바뀌면 산만합니다. 대신 맨 아래 안내 줄에 「화면 일부는 빠르게 돌렸습니다」.
   · 결선 영상 3판의 차림(검정 바탕 · 주황 이름표 · 금색 끝 자막 · 왼쪽 위 사고 카드 · 돋보기)을 그대로 쓰고,
     오른쪽에 **도구 넷의 진행 표시**를 둡니다(지금 어디쯤인지 보이면 지루함이 덜합니다).

   ── 지키는 것 ─────────────────────────────────────────────────
   · 휴대전화 안은 **실제 서비스**(배포된 판)입니다. 무대는 테두리 · 사고 카드 · 자막 · 돋보기 · 그림만 맡습니다.
   · 업체명·전화번호는 흐립니다. **안전원 상황실 번호만은 흐리지 않습니다**(업체·담당자 번호가 아님).
   · 문자는 만들고 **복사**합니다 — 이 서비스는 문자를 직접 보내지 않습니다.
   · 가상 사고: 14:20 · 전라남도 여수시 주삼동 · ○○화학(실제 회사 이름을 쓰지 않음) · 암모니아 누출.
     사고지점은 결선 영상과 같은 좌표, 내 위치는 북동쪽 150m → 「초기이격거리 안」(붉은색).
   · 02 에서 고르는 대피장소는 **초기이격거리(300m) 밖**의 쌍봉초등학교입니다 — 가장 가까운 여천초등학교는 사고지점에서
     약 280m 라 01 에서 본 구역 안입니다. 그곳을 골라 보이면 "구역 안으로 대피시키나" 로 읽힐 수 있습니다.
     03 문자에도 같은 이름을 적습니다(두 장면이 어긋나지 않게).

   ── 배경지도 ───────────────────────────────────────────────────
   개발 자리는 타일 서버로 못 나가 지도에 경계선만 나옵니다(CLAUDE.md 6절). 내는 판은 액션 러너에서 녹화합니다 —
   .github/workflows/홍보영상_굽기.yml(push 로 저절로). `엮기` 는 녹화본·나레이션만 있으면 어디서나 돌아갑니다.
   ─────────────────────────────────────────────────────────── */
import { chromium, devices } from 'playwright';
import http from 'http';
import path from 'path';
import { copyFileSync, createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync,
         readFileSync, readdirSync } from 'fs';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const RPATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const 모드 = process.argv[2] || '엮기';
const 인자값 = (이름) => { const i = process.argv.indexOf(이름); return i > 0 ? process.argv[i + 1] : null; };
const 사이트폴더 = 인자값('--사이트') ? path.resolve(인자값('--사이트')) : RPATH;
const 미리 = 인자값('--미리') ? 인자값('--미리').split(',').map(Number) : null;
const 원본방 = path.join(RPATH, 'source/녹화');
const 원본영상 = path.join(원본방, '홍보_원본.mp4');
const 원본표 = path.join(원본방, '홍보_원본.json');
const 나레이션방 = path.join(원본방, '홍보_나레이션');          // 저장소에 두는 나레이션(flac) — 엮기만 다시 돌릴 때
const 갓만든나레이션 = path.join(RPATH, '.narr/홍보');           // 러너의 나레이션 단계가 넘긴 것(wav)
const 대본 = JSON.parse(readFileSync(path.join(RPATH, 'build/홍보영상_대본.json'), 'utf8'));
const 낼 = path.join(RPATH, 'docs/홍보영상_2분.mp4');
const 첫장 = path.join(RPATH, 'docs/홍보영상_2분_첫장.png');
const ff = process.env.FFMPEG || 'ffmpeg';
const FPS = 30;
/* 나레이션 빠르기 — 첫 굽기(2026-12-01)의 말이 한글 4.4~5.2음절/초로 조금 느려(사람 나레이션은 5~6) 영상이
   늘어질 수 있어 1.08배로 당깁니다(높낮이는 그대로 두고 길이만 줄이는 atempo). 다시 만들지 않고 여기서 고칩니다. */
const 말빠르기 = 1.08;
const 화면 = { width: 390, height: 800 };

const 가상사고 = { 시각: '14:20', 곳: '전라남도 여수시 주삼동', 사업장: '○○화학', 물질: '암모니아' };
const 사고 = { lat: 34.789275, lon: 127.652015 };
const 대피고를곳 = '쌍봉초등학교';
const 내자리거리 = 150;
const 내자리 = (() => {
  const d = 내자리거리 / 6371000, 위 = 사고.lat * Math.PI / 180, b = Math.PI / 4;
  return { latitude: 사고.lat + d * Math.cos(b) * 180 / Math.PI,
           longitude: 사고.lon + d * Math.sin(b) * 180 / Math.PI / Math.cos(위), accuracy: 20 };
})();
const 거리m = (a, b) => {
  const k = Math.PI / 180, x = (b.lon - a.lon) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k;
  return Math.sqrt(x * x + y * y) * 6371000;
};

if (!['녹화', '엮기', '둘다'].includes(모드)) { console.error('쓰는 법: 녹화 | 엮기 | 둘다 [--사이트 폴더]'); process.exit(2); }
if (모드 === '녹화' || 모드 === '둘다') await 녹화();
if (모드 === '엮기' || 모드 === '둘다') await 엮기();

/* ══════════════════════════════════════════════════════════════
   녹화 — 휴대전화 화면만 받습니다. 장면마다 받은 시각(표시)을 적어 두면 엮기가 나레이션에 맞춰 자릅니다.
   사람이 하는 빠르기로 누르고, 읽는 틈을 넉넉히 둡니다 — 영상은 나레이션 길이에 맞춰 빠르게 돌리므로
   녹화가 나레이션보다 짧으면 안 됩니다(느리게 돌리면 화면이 늘어집니다).
   ══════════════════════════════════════════════════════════════ */
async function 녹화() {
  if (!existsSync(path.join(사이트폴더, 'index.html'))) throw new Error('--사이트 폴더에 index.html 이 없습니다');
  if (!/초동대응 현장 지원 서비스/.test(readFileSync(path.join(사이트폴더, 'index.html'), 'utf8')))
    throw new Error('--사이트 폴더가 최종본이 아닙니다(서비스 이름이 「화학사고 초동대응 현장 지원 서비스」가 아님)');
  if (!/rk-emg-tel/.test(readFileSync(path.join(사이트폴더, 'res/app.js'), 'utf8')))
    throw new Error('--사이트 폴더의 방제 화면에 「안전원 상황실」 줄이 없습니다(배포판 8e9468e 를 꺼내세요)');
  const 작업방 = path.join(RPATH, '.narr/홍보녹화');
  rmSync(작업방, { recursive: true, force: true });
  mkdirSync(작업방, { recursive: true });
  mkdirSync(원본방, { recursive: true });

  const 종류 = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
    '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
  /* 틀 — 휴대전화 화면(390×800)을 2배로 키워 받습니다(결선 영상과 같은 까닭 · 화면 중계는 화소 배율을 무시함) */
  const 틀HTML = '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:780px;height:1600px;'
    + 'overflow:hidden;background:#fff}iframe{border:0;width:390px;height:800px;transform:scale(2);'
    + 'transform-origin:0 0;display:block}</style><iframe name="app" src="/index.html"></iframe>';
  const 서버 = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/__틀.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(틀HTML); }
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(사이트폴더, path.normalize(u));
    if (!f.startsWith(사이트폴더) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 종류[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(f).pipe(r);
  });
  await new Promise((ok) => 서버.listen(0, '127.0.0.1', ok));
  const BASE = `http://127.0.0.1:${서버.address().port}`;

  const browser = await chromium.launch({ args: ['--lang=ko-KR'] });
  const ctx = await browser.newContext({
    viewport: { width: 화면.width * 2, height: 화면.height * 2 }, deviceScaleFactor: 1, hasTouch: true,
    userAgent: devices['iPhone 13'].userAgent, locale: 'ko-KR', timezoneId: 'Asia/Seoul',
    permissions: ['geolocation'], geolocation: 내자리, serviceWorkers: 'block',
  });
  /* 가리기 — 결선 영상 3판과 같은 규칙(업체명·전화번호 흐림 · 안전원 상황실 번호만 예외 · 이 자리에서만 뜨는 띠 숨김) */
  await ctx.addInitScript(() => {
    if (window.top === window) return;
    const 방제 = /\/res\//.test(location.pathname);
    const 붙이기 = () => {
      if (!document.head) return setTimeout(붙이기, 20);
      const s = document.createElement('style');
      s.textContent = '#mWarn,.mbar-warn,.alert.w,.shmap-warn,.mpk-busy{display:none!important}'
        + 'a[href^="tel:"],.rs-num,.rkd-tel,.rkd-tel2{filter:blur(7px)!important}'
        + '.rk-emg a.rk-emg-tel{filter:none!important}'
        + '.__가림{filter:blur(6px)!important;font-style:normal}'
        + (방제 ? '.ms-it .l1 b,.rkd header b,.mnear-it b,#mAddr b,.mob-it{filter:blur(6px)!important}'
                + 'svg text.mkl{display:none!important}' : '');
      document.head.appendChild(s);
    };
    붙이기();
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href^="tel:"]');
      if (a) e.preventDefault();
    }, true);
    const 번호꼴 = /0\d{1,2}-\d{3,4}-\d{4}|1[5-9]\d{2}-\d{4}/g;
    const 번호가림 = (뿌리) => {
      if (!뿌리 || !document.body) return;
      const 걸음 = document.createTreeWalker(뿌리, NodeFilter.SHOW_TEXT);
      const 고칠것 = [];
      for (let n = 걸음.nextNode(); n; n = 걸음.nextNode()) {
        const 위 = n.parentNode;
        if (!위 || 위.namespaceURI !== 'http://www.w3.org/1999/xhtml') continue;
        if (/^(SCRIPT|STYLE|TEXTAREA|OPTION)$/.test(위.nodeName) || 위.classList.contains('__번호')) continue;
        if (위.closest('.rk-emg-tel')) continue;
        번호꼴.lastIndex = 0;
        if (번호꼴.test(n.textContent)) 고칠것.push(n);
      }
      고칠것.forEach((n) => {
        if (!n.parentNode) return;
        const 조각 = document.createDocumentFragment();
        let 끝 = 0;
        n.textContent.replace(번호꼴, (m, at) => {
          if (at > 끝) 조각.appendChild(document.createTextNode(n.textContent.slice(끝, at)));
          const i = document.createElement('i');
          i.className = '__번호'; i.textContent = m;
          i.style.cssText = 'filter:blur(7px);font-style:normal';
          조각.appendChild(i);
          끝 = at + m.length;
          return m;
        });
        if (끝 < n.textContent.length) 조각.appendChild(document.createTextNode(n.textContent.slice(끝)));
        n.parentNode.replaceChild(조각, n);
      });
    };
    const 목록가림 = () => document.querySelectorAll('#addrPop .mpk-row').forEach((r) => {
      const en = r.querySelector('.en'), nm = r.querySelector('.nm');
      if (nm && en && !/^(시·군·구|읍·면·동|시·도)$/.test(en.textContent.trim())) nm.classList.add('__가림');
    });
    const 감싸기 = () => document.querySelectorAll('.ms-near').forEach((el) => {
      [...el.childNodes].forEach((n) => {
        if (n.nodeType !== 3 || !n.textContent.trim()) return;
        const i = document.createElement('i');
        i.className = '__가림'; i.textContent = n.textContent;
        el.replaceChild(i, n);
      });
    });
    new MutationObserver((목록) => {
      목록.forEach((m) => {
        if (m.type === 'characterData') 번호가림(m.target.parentNode);
        else m.addedNodes.forEach((n) => 번호가림(n.nodeType === 3 ? n.parentNode : n));
      });
      목록가림();
      if (방제) 감싸기();
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });

  const p = await ctx.newPage();
  const 문제 = [];
  p.on('pageerror', (e) => 문제.push('화면 오류: ' + e.message));

  const cdp = await ctx.newCDPSession(p);
  const 시각들 = [];
  cdp.on('Page.screencastFrame', (f) => {
    const i = 시각들.length;
    writeFileSync(path.join(작업방, `f${String(i).padStart(6, '0')}.jpg`), Buffer.from(f.data, 'base64'));
    시각들.push(f.metadata && f.metadata.timestamp ? f.metadata.timestamp : Date.now() / 1000);
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const 표 = [], 누름 = [];
  const 표시 = (k, 덧 = {}) => { 표.push({ k, t: Date.now() / 1000, ...덧 }); };
  const 틀 = 2;
  const 앱 = () => p.frame({ name: 'app' });
  const 잠깐 = (ms) => p.waitForTimeout(ms);
  const 자리 = async (sel, 최대높이) => {
    const l = typeof sel === 'string' ? 앱().locator(sel).first() : sel;
    const b = await l.boundingBox().catch(() => null);
    if (!b) return null;
    const z = { x: b.x / 틀, y: b.y / 틀, w: b.width / 틀, h: b.height / 틀 };
    if (최대높이) z.h = Math.min(z.h, 최대높이);
    if (z.y < 0) { z.h += z.y; z.y = 0; }
    z.h = Math.min(z.h, 화면.height - z.y);
    return z.h > 8 ? z : null;
  };
  /* 돋보기 자리를 **줄 경계에서** 자름(글줄 가운데서 잘리지 않게) */
  const 줄까지 = async (loc, 조각) => {
    const z = await 자리(loc);
    if (!z) return null;
    const 끝 = await loc.evaluate((el, 조각) => {
      let b = 0;
      el.querySelectorAll(조각).forEach((c) => { b = Math.max(b, c.getBoundingClientRect().bottom); });
      return b;
    }, 조각).catch(() => 0);
    if (끝 > 0) z.h = Math.max(20, Math.min(z.h, 끝 - z.y + 1));
    return z;
  };
  const 넘어감 = async (꼴) => {
    await 앱().waitForURL(꼴, { timeout: 20000 });
    await 앱().waitForLoadState('load');
  };
  const 찾기 = (대상) => (typeof 대상 === 'string' ? 앱().locator(대상).first() : 대상);
  const 보이게 = async (loc) => {
    const 안 = await loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.top >= 60 && r.bottom <= innerHeight - 60;
    }).catch(() => true);
    if (!안) {
      await loc.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await 잠깐(700);
    }
  };
  const 톡 = async (x, y, { 앞 = 450, 뒤 = 850, 표: 이름 } = {}) => {
    await 잠깐(앞);
    if (이름) 표시(이름);
    누름.push({ t: Date.now() / 1000, x, y });
    await p.touchscreen.tap(x * 틀, y * 틀);
    await 잠깐(뒤);
  };
  const 누르기 = async (대상, { 앞 = 450, 뒤 = 850, 표: 이름 } = {}) => {
    const loc = 찾기(대상);
    try { await loc.waitFor({ state: 'visible', timeout: 9000 }); }
    catch (e) { 문제.push('못 찾음: ' + 대상); return false; }
    await 보이게(loc);
    const b = await loc.boundingBox();
    if (!b) { 문제.push('자리 없음: ' + 대상); return false; }
    await 톡((b.x + b.width / 2) / 틀, (b.y + b.height / 2) / 틀, { 앞, 뒤, 표: 이름 });
    return true;
  };
  const 치기 = async (칸, 값, 속도 = 200) => {
    if (!(await 누르기(칸, { 뒤: 300 }))) return false;
    await 찾기(칸).pressSequentially(값, { delay: 속도 });
    await 잠깐(500);
    return true;
  };
  const 맨위로 = async (ms = 700) => {
    await 앱().evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
    await 잠깐(ms);
  };
  let 타일 = 0;
  const 타일기다리기 = async (최대 = 4000) => {
    const 끝 = Date.now() + 최대;
    while (Date.now() < 끝) {
      타일 = await 앱().evaluate(() => document.querySelectorAll('svg image[data-t]').length);
      if (타일 > 0) break;
      await 잠깐(300);
    }
    await 잠깐(타일 > 0 ? 700 : 150);
  };
  /* 주삼동의 가운데 — 찾기 목록에서 '주삼동(읍·면·동)' 을 고르면 지도가 여는 자리(그 동 자료의 가운데) */
  const 동가운데 = (자료) => 앱().evaluate((자료) => {
    const 맞음 = (a) => {
      a = String(a || '');
      const m1 = /(?:^|\s)([가-힣0-9]+(?:읍|면|동))(?:\s|$)/.exec(a), m2 = /\(([가-힣0-9]+(?:동|리|가))\)/.exec(a);
      return (m1 && m1[1] === '주삼동') || (m2 && m2[1] === '주삼동');
    };
    let sx = 0, sy = 0, n = 0;
    if (자료 === '방제') {
      const P = window.RES2_PLACE, 줄 = Array.isArray(P) ? P : Object.values(P);
      줄.forEach((r) => { if (r.sg === '여수시' && r.la != null && 맞음(r.a)) { sx += r.lo; sy += r.la; n++; } });
    } else {
      (window.SHELTERS['전라남도']['여수시'] || []).forEach((r) => {
        if (r[5] != null && r[6] != null && 맞음(r[2])) { sx += r[6]; sy += r[5]; n++; }
      });
    }
    return n ? { lat: sy / n, lon: sx / n } : null;
  }, 자료);
  /* 지도에서 사고지점을 누름 — 지도 가운데(C)에서 사고지점까지를 축척 막대로 셈 */
  const 사고찍기 = async (지도, C) => {
    if (!C) { 문제.push('주삼동 가운데를 셀 수 없음'); return; }
    await 앱().evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'smooth' }), 지도);
    await 잠깐(800);
    const g = await 앱().evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      const bar = document.querySelector('#scaleBar').getBoundingClientRect().width;
      const m = /([\d.]+)\s*(k?m)/.exec(document.querySelector('#scaleTxt').textContent || '');
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, mpp: m && bar ? (+m[1] * (m[2] === 'km' ? 1000 : 1)) / bar : null };
    }, 지도);
    if (!g.mpp) { 문제.push('축척을 못 읽음: ' + 지도); return; }
    const dx = (사고.lon - C.lon) * 111320 * Math.cos(C.lat * Math.PI / 180) / g.mpp;
    const dy = -(사고.lat - C.lat) * 110574 / g.mpp;
    await 톡(g.cx + dx, g.cy + dy, { 앞: 500, 뒤: 1100 });
  };
  const 찍힌자리 = async () => {
    const v = await 앱().evaluate(() => [document.querySelector('#acLat'), document.querySelector('#acLon')]
      .map((e) => (e ? parseFloat(e.value) : NaN)));
    return isFinite(v[0]) && isFinite(v[1]) ? { lat: v[0], lon: v[1] } : null;
  };
  const 목록으로 = async (이름) => {
    if (await 앱().locator('.list-hint.on').count()) await 누르기('.list-hint.on', { 뒤: 1100, 표: 이름 });
    else { 표시(이름); await 보이게(찾기('#shList')); await 잠깐(500); }
  };
  /* 첫 화면으로 — 도구마다 **첫 화면 카드부터** 보입니다(사용자 — "각 도구들은 처음부터 사용법이 보여지면"). */
  const 첫화면으로 = async (이름) => {
    표시(이름);
    await 앱().goto(`${BASE}/index.html`);
    await 앱().waitForLoadState('load');
    /* 이어 가기를 눌러 본 뒤라 문자생성기가 넘겨받은 값을 세션에 들고 있습니다 — 비워야 다음 도구가 **빈 화면부터**
       열립니다(안 비우면 03 이 대피장소·지역이 채워진 채로 열려 "처음부터" 가 거짓이 됩니다). */
    await 앱().evaluate(() => { try { sessionStorage.clear(); } catch (e) { /* 없음 */ } });
    await 앱().evaluate(() => Promise.race([
      Promise.all([...document.images].map((im) => (im.complete ? Promise.resolve() : im.decode().catch(() => {})))),
      new Promise((ok) => setTimeout(ok, 3000)),
    ]));
    await 잠깐(1300);
  };

  /* ── 녹화 시작 ── */
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 화면.width * 틀, maxHeight: 화면.height * 틀 });
  const 시작 = Date.now();

  /* ① 접속 — 첫 화면(카드 넷이 01 안전거리 → 02 대피장소 → 03 문자 → 04 방제) */
  await p.goto(`${BASE}/__틀.html`, { waitUntil: 'load' });
  await 앱().evaluate(() => document.fonts.ready);
  const 카드차례 = await 앱().evaluate(() => [...document.querySelectorAll('li.pn a')].map((a) => a.getAttribute('href').split('/')[0]).join(','));
  if (카드차례 !== 'safe,map,sms,res') 문제.push('첫 화면 카드 차례가 최종본과 다름: ' + 카드차례);
  await 앱().evaluate(() => Promise.race([
    Promise.all([...document.images].map((im) => (im.complete ? Promise.resolve() : im.decode().catch(() => {})))),
    new Promise((ok) => setTimeout(ok, 5000)),
  ]));
  await 잠깐(1300);
  표시('접속');
  await 잠깐(7500);                       // 나레이션 「접속」(약 6초) 동안 첫 화면

  /* ② 01 현장 안전거리 확인 — 첫 화면 카드부터 */
  await 누르기('li.pn a[href*="safe/"]', { 뒤: 200, 표: '안전누름' });
  await 넘어감(/\/safe\//);
  표시('안전');
  await 잠깐(1200);
  await 치기('#sfMat', '암모니아', 230);
  await 누르기(앱().locator('.mpk:not(#addrPop) .mpk-row', { hasText: '암모니아' }).first(), { 뒤: 1000 });
  await 치기('#sfAddr', '주삼동');
  await 누르기(앱().locator('#addrPop .mpk-row', { hasText: '읍·면·동' }).first(), { 뒤: 1000 });
  await 타일기다리기();
  await 사고찍기('#map', await 동가운데('대피장소'));
  표시('안전찍음');
  await 잠깐(1400);
  await 맨위로();
  표시('안전규모');
  await 누르기('#segSize button[data-v="l"]', { 뒤: 1200 });                    // 대규모
  await 누르기('#windBtn', { 뒤: 1300 });
  await 누르기('#windPop .wr-b[data-deg="225"]', { 뒤: 1100 });                  // 남서풍
  표시('안전구역');
  await 보이게(찾기('#map'));
  await 잠깐(3800);                                                             // 구역이 그려진 지도
  await 맨위로();
  표시('안전내위치');
  await 누르기('#btnWatch', { 뒤: 1600 });
  const 판정 = 앱().locator('#sfStat .sf-pt.me').first();
  if (!(await 앱().locator('#sfStat .sf-pt.me.iso').count()))
    문제.push('01 안전거리 — 내 위치가 「초기이격거리 안」(붉은색)으로 나오지 않음');
  const 판정글 = (await 판정.innerText().catch(() => '')).replace(/\s+/g, ' ');
  const 떨어짐 = /사고지점에서 ([\d,]+)m 북동쪽/.exec(판정글);
  if (!떨어짐 || Math.abs(+떨어짐[1].replace(/,/g, '') - 내자리거리) > 40) 문제.push('01 안전거리 — 사고지점이 어긋남: ' + 판정글);
  표시('안전판정', { 자리: await 자리(판정), 글: 판정글 });
  await 잠깐(5500);
  표시('안전끝');

  /* 이어 가기 ① — 영상 끝의 「이어서 쓰기」 장면에 씁니다(2026-12-01 사용자 — 끝의 그림만으로는 "무엇을 말하는지
     모르겠어 … 짧게라도 구동화면을 보여 주는 게"). 01 결과 아래 「02 주민 대피장소 찾기 — 이 사고지점·물질로 열기」
     를 실제로 누르고, 02 가 사고지점·물질을 받은 채 열리는 것까지 받습니다. 앞 장면(도구마다 첫 화면부터)은 그대로이고,
     이 대목은 영상에서 04 뒤로 옮겨 붙입니다. */
  await 앱().evaluate(() => document.querySelector('#sfNext').scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await 잠깐(900);
  if (!(await 앱().locator('#sfNext:not([hidden]) #goMap').count())) 문제.push('01 안전거리 — 이어 가기 단추가 안 보임');
  표시('안전이어', { 자리: await 자리('#sfNext') });
  await 잠깐(3600);
  await 누르기('#goMap', { 뒤: 200, 표: '이어누름1' });
  /* 'load'(지도 타일·사진까지)를 기다리지 않습니다 — 넘겨받았다는 안내는 문서가 읽히자마자 떠서 5초 뒤 사라지므로,
     load 를 기다리면 돋보기를 띄울 때 이미 1초밖에 안 남았습니다(2026-12-01 굽기에서 빈 지도를 비춤). */
  await 앱().waitForURL(/\/map\//, { timeout: 20000, waitUntil: 'domcontentloaded' });
  표시('이어대피');
  await 앱().locator('#mToast:not([hidden])').waitFor({ timeout: 5000 }).catch(() => {});
  await 잠깐(150);
  const 받음 = (await 앱().locator('#mToast:not([hidden])').innerText().catch(() => '')).replace(/\s+/g, ' ');
  if (!/현장 안전거리 확인에서 정한 사고지점/.test(받음)) 문제.push('이어 가기 ① — 02 에 넘겨받았다는 안내가 안 보임: ' + 받음);
  if ((await 앱().locator('#mMat').inputValue().catch(() => '')) !== '암모니아') 문제.push('이어 가기 ① — 물질이 넘어오지 않음');
  const 받은자리 = await 찍힌자리();
  if (!받은자리 || 거리m(받은자리, 사고) > 60) 문제.push('이어 가기 ① — 사고지점이 어긋남: ' + JSON.stringify(받은자리));
  /* 안내는 지도 칸 아래쪽에 떠 「목록 보기」 단추 위로 오게 조금 내립니다(결선 영상과 같음) */
  const 내림 = await 앱().evaluate(() => {
    const t = document.querySelector('#mToast').getBoundingClientRect();
    return Math.max(0, t.bottom - (innerHeight - 84));
  });
  if (내림 > 0) { await 앱().evaluate((d) => scrollBy({ top: d, behavior: 'smooth' }), 내림); await 잠깐(550); }
  표시('이어대피받음', { 자리: await 자리('#mToast') });
  /* 이 안내는 5초 뒤 저절로 사라집니다(map/app.js 의 toast) — 사라진 때를 적어 두어 돋보기가 빈 지도를 비추지 않게 */
  for (let i = 0; i < 80 && await 앱().locator('#mToast:not([hidden])').count(); i++) await 잠깐(100);
  표시('이어대피안내끝');
  await 타일기다리기(1500);
  await 잠깐(2600);
  표시('이어대피끝');

  /* ③ 02 주민 대피장소 찾기 — 첫 화면으로 돌아가 카드부터(넘겨받지 않고 사고지점을 다시 찾음) */
  await 첫화면으로('처음1');
  await 누르기('li.pn a[href*="map/"]', { 뒤: 200, 표: '대피누름' });
  await 넘어감(/\/map\//);
  표시('대피');
  await 잠깐(1000);
  await 치기('#mAddrQ', '여수시 주삼동', 190);
  await 누르기(앱().locator('#addrPop .mpk-row', { hasText: '읍·면·동' }).first(), { 뒤: 1100 });
  await 타일기다리기();
  await 사고찍기('.mmap', await 동가운데('대피장소'));
  표시('대피찍음');
  const 찍대 = await 찍힌자리();
  if (!찍대 || 거리m(찍대, 사고) > 60) 문제.push('02 대피장소 — 사고지점이 어긋남: ' + JSON.stringify(찍대));
  await 타일기다리기(2500);
  await 잠깐(1500);
  await 목록으로('대피목록으로');
  await 잠깐(1800);
  /* 같은 학교가 이재민 임시주거시설로도 실려 있어 이름만으로 찾으면 그 줄(보라)이 먼저 걸립니다 — 화학사고 대피장소
     딱지(.ms-kd.chem)가 있는 줄만. 임시주거시설을 고르면 "실제 대피는 그쪽" 처럼 읽힙니다(CLAUDE.md 7절). */
  const 고를줄 = 앱().locator('#shList .ms-it', { hasText: 대피고를곳 })
    .filter({ has: 앱().locator('.ms-kd.chem') }).first();
  if (!(await 고를줄.count())) 문제.push(`02 대피장소 — 목록에 화학사고 대피장소 ${대피고를곳} 이 없음`);
  await 누르기((await 고를줄.count()) ? 고를줄 : 앱().locator('#shList .ms-it').nth(1), { 뒤: 1300 });
  const 고른줄 = 앱().locator('#shList .ms-it.on').first();
  if (!(await 고른줄.locator('.ms-kd.chem').count())) 문제.push('02 대피장소 — 고른 줄이 화학사고 대피장소가 아님');
  표시('대피고름', { 자리: await 줄까지(고른줄, '.l1, .l6, .l2') });
  await 잠깐(3800);
  표시('대피지도');
  await 보이게(찾기('.mmap'));
  await 잠깐(3200);
  표시('대피끝');

  /* 이어 가기 ② — 고른 대피장소로 「이 내용으로 문자 만들기」를 눌러 03 이 그 값을 받은 채 열리는 것까지(영상 끝으로 옮김) */
  await 보이게(찾기('#btnToSms'));
  await 잠깐(500);
  if (!(await 앱().locator('#btnToSms:not([hidden])').count())) 문제.push('02 대피장소 — 「이 내용으로 문자 만들기」 단추가 안 보임');
  표시('대피이어', { 자리: await 자리('#btnToSms') });
  await 잠깐(2600);
  await 누르기('#btnToSms', { 뒤: 200, 표: '이어누름2' });
  await 넘어감(/\/sms\//);
  표시('이어문자');
  await 잠깐(900);
  const 띠 = (await 앱().locator('#seedBar:not([hidden])').innerText().catch(() => '')).replace(/\s+/g, ' ');
  if (!/주민 대피장소 찾기에서 넘어왔습니다/.test(띠) || !띠.includes(대피고를곳)) 문제.push('이어 가기 ② — 03 에 대피장소가 넘어오지 않음: ' + 띠);
  /* 돋보기는 「넘어왔습니다」 와 넘어온 값까지만 — 이 개발 자리와 러너는 인터넷 주소 확인(브이월드)이 안 돼 띠 끝에
     「어림잡았습니다 …」 줄이 붙습니다. 화면은 서비스 그대로 두고(가리지 않음), 크게 보이는 곳만 넘어온 값으로 좁힙니다. */
  표시('이어문자받음', { 자리: await 줄까지(앱().locator('#seedBar').first(), '.sb-t > b, .sb-t > i'), 글: 띠 });
  await 잠깐(5000);
  표시('이어문자끝');

  /* ④ 03 주민대피 문자생성기 — 첫 화면 카드부터, 칸을 하나씩 채움 */
  await 첫화면으로('처음2');
  await 누르기('li.pn a[href*="sms/"]', { 뒤: 200, 표: '문자누름' });
  await 넘어감(/\/sms\//);
  표시('문자');
  await 잠깐(1000);
  await 누르기('#stages button[data-s=evac]', { 뒤: 1100, 표: '문자알림' });
  const 다음 = () => 누르기('#stepNav .sn-next', { 앞: 400, 뒤: 800 });
  await 누르기('#types button[data-t="누출"]', { 뒤: 900 });
  await 다음();
  await 치기('#if_기관', '여수시');
  await 누르기('#if_시각', { 뒤: 300 });
  await 찾기('#if_시각').fill(가상사고.시각);
  await 잠깐(700);
  await 다음();
  await 치기('#if_시군', '여수시');
  await 치기('#if_읍면동', '주삼동');
  await 치기('#if_사업장', 가상사고.사업장, 220);
  await 다음();
  await 치기('#if_대상지역', '주삼동 일원');
  await 다음();
  await 치기('#if_물질', 가상사고.물질, 220);
  await 잠깐(400);
  const 물질줄 = 앱().locator('.mpk-row', { hasText: 가상사고.물질 }).first();
  await 누르기((await 물질줄.count()) ? 물질줄 : 앱().locator('.mpk-row').first(), { 뒤: 900 });
  await 다음();
  await 치기('#if_대피소', 대피고를곳);
  await 다음();
  await 맨위로(600);
  const 문안 = 앱().locator('#out .out:not(.bad) .msg').first();
  if (!(await 문안.count())) 문제.push('03 문자 — 문안이 만들어지지 않음(빈칸이 남음)');
  const 문안글 = (await 문안.innerText().catch(() => '')).replace(/\s+/g, ' ');
  if (문안글 && !문안글.includes(대피고를곳)) 문제.push('03 문자 — 문안에 대피장소가 없음: ' + 문안글);
  표시('문자문안', { 자리: await 자리(문안), 글: 문안글 });
  await 잠깐(5200);
  await 누르기('#out .out:not(.bad) footer button.p', { 뒤: 400, 표: '문자복사' });
  await 잠깐(3000);
  표시('문자끝');

  /* ⑤ 04 방제 물품·장비 찾기 — 첫 화면 카드부터: 업체 섭외 → 수집·운반 → 사고지점 → 목록 → 세부 창 */
  await 첫화면으로('처음3');
  await 누르기('li.pn a[href*="res/"]', { 뒤: 200, 표: '방제누름' });
  await 넘어감(/\/res\//);
  표시('방제');
  await 잠깐(1300);
  await 누르기('.rz-br >> nth=0', { 뒤: 1400, 표: '방제갈래' });                 // 업체 섭외
  await 누르기(앱().locator('.rz-need', { hasText: '수집·운반' }).first(), { 뒤: 1200 });
  await 누르기('#rzNext', { 뒤: 1100 });
  await 치기('#startQ', '주삼동');
  await 누르기(앱().locator('#addrPop .mpk-row', { hasText: '읍·면·동' }).first(), { 뒤: 1000 });
  await 타일기다리기();
  await 사고찍기('.mmap', await 동가운데('방제'));
  표시('방제찍음');
  const 찍방 = await 찍힌자리();
  if (!찍방 || 거리m(찍방, 사고) > 60) 문제.push('04 방제 — 사고지점이 어긋남: ' + JSON.stringify(찍방));
  await 타일기다리기(2500);
  await 잠깐(2000);
  await 목록으로('방제목록으로');
  await 잠깐(800);
  const 첫줄 = 앱().locator('#shList .ms-it').first();
  if (!(await 첫줄.locator('.tag.first').count())) 문제.push('04 방제 — 미리 협의된 업체가 맨 위가 아님');
  if (!(await 첫줄.locator('.rk-emg').count())) 문제.push('04 방제 — 맨 위 줄에 「비상연락망 ▶ 안전원 상황실」 줄이 없음');
  const 줄조각 = '.l0, .l1, .ms-bar, .l6, .l2, .l7, .l8, .l5';
  표시('방제목록', { 자리: await 줄까지(첫줄, 줄조각) });
  await 잠깐(5200);
  await 누르기(첫줄.locator('.l2').first(), { 뒤: 1300 });                       // 줄을 누르면 세부 창
  표시('방제세부', { 자리: await 자리('#rkDet .rkd', 330) });
  await 잠깐(4200);
  표시('끝');
  await 잠깐(1500);

  await cdp.send('Page.stopScreencast');
  const 끝 = Date.now();
  await ctx.close();
  await browser.close();
  서버.close();

  if (시각들.length < 30) { console.error('⚠ 받은 장면이 너무 적습니다: ' + 시각들.length); process.exit(1); }
  const t0 = 시각들[0];
  const 마지막 = t0 + (끝 - 시작) / 1000;
  let 목록 = 'ffconcat version 1.0\n';
  for (let i = 0; i < 시각들.length; i++) {
    const 다음시각 = i + 1 < 시각들.length ? 시각들[i + 1] : Math.max(마지막, 시각들[i] + 0.5);
    목록 += `file 'f${String(i).padStart(6, '0')}.jpg'\nduration ${Math.max(0.001, 다음시각 - 시각들[i]).toFixed(4)}\n`;
  }
  목록 += `file 'f${String(시각들.length - 1).padStart(6, '0')}.jpg'\n`;
  writeFileSync(path.join(작업방, '목록.ffconcat'), 목록);
  execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0',
    '-i', path.join(작업방, '목록.ffconcat'), '-vf', `fps=${FPS},format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', 원본영상]);
  const 상대 = (t) => +(t - t0).toFixed(3);
  const 기록 = {
    설명: '홍보영상(2분) 휴대전화 화면 녹화본의 장면 시각(초 · 영상의 0초 기준). make_promo_video.mjs 가 씁니다.',
    녹화한날: new Date().toISOString(), 화면, 배경지도타일: 타일, 사이트코드: path.relative(RPATH, 사이트폴더) || '.',
    가상사고, 사고, 내위치: { lat: 내자리.latitude, lon: 내자리.longitude }, 대피고를곳,
    표: 표.map((m) => ({ ...m, t: 상대(m.t) })),
    누름: 누름.map((m) => ({ ...m, t: 상대(m.t) })),
    문제,
  };
  writeFileSync(원본표, JSON.stringify(기록, null, 1));
  console.log(`녹화 ${((끝 - 시작) / 1000).toFixed(1)}초 · 장면 ${시각들.length}장 · 배경지도 타일 ${타일}장`);
  for (const m of 기록.표) console.log(`  ${String(m.t.toFixed(2)).padStart(7)}  ${m.k}${m.글 ? ' — ' + m.글 : ''}`);
  if (문제.length) { console.error('⚠ 고칠 것\n  ' + 문제.join('\n  ')); process.exit(1); }
}


/* ══════════════════════════════════════════════════════════════
   엮기 — 나레이션이 시간을 정합니다. 줄마다 [그 줄의 음성 길이 + 숨] 만큼 장면을 잡고, 그 안에서 녹화를 빠르게.
   ══════════════════════════════════════════════════════════════ */
async function 엮기() {
  if (!existsSync(원본영상) || !existsSync(원본표)) throw new Error('녹화본이 없습니다 — 먼저 `녹화` 를 돌리세요');
  const 기록 = JSON.parse(readFileSync(원본표, 'utf8'));
  if (기록.문제 && 기록.문제.length) console.warn('⚠ 녹화 기록에 고칠 것이 남아 있습니다: ' + 기록.문제.join(' / '));
  const 때 = (k) => {
    const m = 기록.표.find((x) => x.k === k);
    if (!m) throw new Error('녹화 기록에 없는 표시: ' + k);
    return m;
  };
  const r = (k, 더 = 0) => 때(k).t + 더;

  const 작업 = path.join(RPATH, '.narr/홍보엮기');
  if (!미리) rmSync(작업, { recursive: true, force: true });
  mkdirSync(path.join(작업, '폰'), { recursive: true });
  mkdirSync(path.join(작업, '장면'), { recursive: true });
  mkdirSync(path.join(작업, '목소리'), { recursive: true });

  /* 0) 나레이션 — 러너가 막 만든 것(.narr/홍보/*.wav)이 있으면 저장소 자리(flac)로 옮겨 두고, 그것을 씁니다 */
  if (existsSync(path.join(갓만든나레이션, '길이.json'))) {
    rmSync(나레이션방, { recursive: true, force: true });
    mkdirSync(나레이션방, { recursive: true });
    for (const f of readdirSync(갓만든나레이션)) {
      if (f.endsWith('.wav')) execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.join(갓만든나레이션, f),
        '-c:a', 'flac', path.join(나레이션방, f.replace(/\.wav$/, '.flac'))]);
      else if (f.endsWith('.json') || f.endsWith('.txt')) copyFileSync(path.join(갓만든나레이션, f), path.join(나레이션방, f));
    }
  }
  const 목소리있음 = existsSync(path.join(나레이션방, '길이.json'));
  const 줄키 = 대본.줄.map((l) => l.k);
  const 말길이 = {};
  if (목소리있음) {
    const 길이표 = JSON.parse(readFileSync(path.join(나레이션방, '길이.json'), 'utf8'));
    for (const k of 줄키) {
      const 파일 = path.join(나레이션방, k + '.flac');
      if (!existsSync(파일) || !길이표[k]) {
        /* 러너(CI)에서는 멈춥니다 — 나레이션 한 줄이 빠진 영상이 나가면 안 됩니다. 개발 자리의 미리 보기만 어림합니다
           (대본을 고친 뒤 새 줄의 음성이 아직 없을 때). */
        if (process.env.CI) throw new Error('나레이션 파일이 없습니다: ' + k);
        const l = 대본.줄.find((x) => x.k === k);
        말길이[k] = (l.글.match(/[가-힣]/g) || []).length / 4.8 / 말빠르기;
        console.warn(`⚠ 나레이션 ${k} 가 아직 없습니다 — ${말길이[k].toFixed(1)}초로 어림합니다(미리 보기 전용 · 소리 없음)`);
        continue;
      }
      execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-i', 파일, '-af', `atempo=${말빠르기}`,
        '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', path.join(작업, '목소리', k + '.wav')]);
      말길이[k] = 길이표[k] / 말빠르기;
    }
  } else {
    // 나레이션이 아직 없을 때(개발 자리의 미리 보기) — 한글 음절 ÷ 6.3 으로 어림합니다
    console.warn('⚠ 나레이션이 없습니다 — 음절 수로 어림한 길이로 짜고, 소리는 음악만 넣습니다(미리 보기 전용)');
    for (const l of 대본.줄) 말길이[l.k] = (l.글.match(/[가-힣]/g) || []).length / 6.3;
  }

  /* 1) 짜임 — 박자(beat) 하나 = 나레이션 한 줄(또는 말 없는 짧은 넘김).
       길이 = max(최소, 앞 + 말 + 뒤). 녹화 조각은 [녹화 시작, 녹화 끝, 무게] 로 그 길이를 나눕니다.
       · 인트로(가상 사고)와 연결 · 맺음은 무대만 그립니다(휴대전화 녹화 없음).
       · 자막: [자막, 이름표, 덧글, 모양] — 이 박자에서 바뀌는 것만 적습니다. */
  const 이01 = '01 현장 안전거리 확인', 이02 = '02 주민 대피장소 찾기', 이03 = '03 주민대피 문자생성기', 이04 = '04 방제 물품·장비 찾기';
  const 박자들 = [
    { k: '여는1', 말: '여는1', 앞: 0.9, 뒤: 0.35, 무대: '인트로' },
    { k: '여는2', 말: '여는2', 앞: 0, 뒤: 0.7, 무대: '인트로' },
    { k: '접속', 말: '접속', 앞: 0.5, 뒤: 0.4, 단계: 0, 자막: ['설치·회원가입 없이\nQR 하나로 접속', '', ''],
      조각: [[r('접속'), r('안전누름', -0.6), 1]] },
    { k: '안전1', 말: '안전1', 앞: 0.25, 뒤: 0.3, 최소: 7.0, 단계: 1, 자막: ['내가 선 자리는\n안전한가?', 이01, '물질 · 사고지점'],
      조각: [[r('안전누름', -0.6), r('안전', 0.3), 3], [r('안전', 0.3), r('안전규모'), 1]] },
    { k: '안전2', 말: '안전2', 앞: 0.1, 뒤: 0.4, 단계: 1, 자막: ['규모와 바람을 고르면\n구역이 지도에', 이01, '유출 규모 · 바람 방향'],
      조각: [[r('안전규모'), r('안전구역', -0.2), 1], [r('안전구역', -0.2), r('안전내위치'), 1.6]] },
    { k: '안전3', 말: '안전3', 앞: 0.1, 뒤: 1.2, 단계: 1, 자막: ['내 위치가\n구역 안인지 바로', 이01, ''],
      조각: [[r('안전내위치'), r('안전판정', -0.2), 1], [r('안전판정', -0.2), r('안전끝'), 2.5]] },
    { k: '넘김1', 최소: 1.1, 단계: 1, 처음으로: true, 조각: [[r('처음1'), r('대피누름', -0.6), 1]] },
    { k: '대피1', 말: '대피1', 앞: 0.25, 뒤: 0.3, 최소: 6.5, 단계: 2, 자막: ['어디로\n대피시킬까?', 이02, '사고지점 찾고 · 지도에서 한 번'],
      조각: [[r('대피누름', -0.6), r('대피', 0.3), 3], [r('대피', 0.3), r('대피찍음', 0.3), 1]] },
    { k: '대피2', 말: '대피2', 앞: 0.1, 뒤: 1.0, 단계: 2, 자막: ['가까운 대피장소를\n거리 순으로', 이02, ''],
      조각: [[r('대피찍음', 0.3), r('대피고름', -0.2), 1], [r('대피고름', -0.2), r('대피끝'), 2]] },
    { k: '넘김2', 최소: 1.1, 단계: 2, 처음으로: true, 조각: [[r('처음2'), r('문자누름', -0.6), 1]] },
    { k: '문자1', 말: '문자1', 앞: 0.25, 뒤: 0.3, 최소: 9.5, 단계: 3, 자막: ['무엇을\n알릴까?', 이03, '알림 종류 → 칸을 하나씩'],
      조각: [[r('문자누름', -0.6), r('문자', 0.3), 3], [r('문자', 0.3), r('문자문안', -0.3), 1]] },
    { k: '문자2', 말: '문자2', 앞: 0.1, 뒤: 0.8, 단계: 3, 자막: ['재난문자 표준문안\n그대로 완성', 이03, '복사해 발송 시스템으로'],
      조각: [[r('문자문안', -0.3), r('문자복사', -0.2), 1.6], [r('문자복사', -0.2), r('문자끝'), 1]] },
    { k: '넘김3', 최소: 1.1, 단계: 3, 처음으로: true, 조각: [[r('문자끝'), r('방제누름', -0.6), 1]] },
    { k: '방제1', 말: '방제1', 앞: 0.25, 뒤: 0.3, 최소: 9.5, 단계: 4, 자막: ['무엇으로\n막을까?', 이04, '업체 섭외 → 수집·운반'],
      조각: [[r('방제누름', -0.6), r('방제', 0.3), 3], [r('방제', 0.3), r('방제목록', -0.3), 1]] },
    { k: '방제2', 말: '방제2', 앞: 0.1, 뒤: 1.2, 단계: 4, 자막: ['미리 협의된 업체가 맨 위에', 이04, '', '한줄'],
      조각: [[r('방제목록', -0.3), r('방제세부', -0.4), 1.5], [r('방제세부', -0.4), r('끝'), 1]] },
    /* 이어서 쓰기 — 녹화 중 01·02 끝에서 실제로 누른 이어 가기 두 번을 여기로 옮겨 붙입니다(앞 장면은 도구마다 처음부터).
       2026-12-01 사용자 — 끝의 그림(카드 넷 + 화살표)이 "무엇을 말하는지 모르겠어" → 짧게라도 실제 화면으로. */
    { k: '연결1', 말: '연결1', 앞: 0.5, 뒤: 0.3, 무대: '연결',
      자막: ['이어서 쓰면\n다시 입력하지 않아도', '이어서 쓰기', '01 안전거리 → 02 대피장소'],
      조각: [[r('안전이어', -0.4), r('이어누름1', 0.1), 1.3], [r('이어누름1', 0.1), r('이어대피받음', -0.2), 1],
             [r('이어대피받음', -0.2), r('이어대피끝'), 2]] },
    { k: '연결2', 말: '연결2', 앞: 0.1, 뒤: 0.9, 무대: '연결',
      자막: ['고른 대피장소가\n문자에 그대로', '이어서 쓰기', '02 대피장소 → 03 문자'],
      조각: [[r('대피이어', -0.4), r('이어누름2', 0.1), 1.3], [r('이어누름2', 0.1), r('이어문자받음', -0.2), 1],
             [r('이어문자받음', -0.2), r('이어문자끝'), 2]] },
    { k: '맺음', 말: '맺음', 앞: 0.4, 뒤: 2.2, 무대: '맺음', 자막: ['현장 안전부터 방제까지,\n휴대전화 하나로', '', '', '끝'] },
  ];

  const 나누기 = (조각, D) => {
    const 몫 = 조각.map(() => null);
    for (;;) {
      const 남은 = 조각.map((g, i) => i).filter((i) => 몫[i] == null);
      if (!남은.length) break;
      const 쓸 = D - 몫.reduce((x, y) => x + (y || 0), 0);
      const 합 = 남은.reduce((x, i) => x + 조각[i][2] * (조각[i][1] - 조각[i][0]), 0);
      const 넘침 = 남은.filter((i) => 쓸 * 조각[i][2] * (조각[i][1] - 조각[i][0]) / 합 > 조각[i][1] - 조각[i][0]);
      if (!넘침.length || 넘침.length === 남은.length) {
        남은.forEach((i) => { 몫[i] = 쓸 * 조각[i][2] * (조각[i][1] - 조각[i][0]) / 합; });
        break;
      }
      넘침.forEach((i) => { 몫[i] = 조각[i][1] - 조각[i][0]; });
    }
    return 몫;
  };

  const 구간 = [];                // 녹화 → 영상 (휴대전화 화면이 흐르는 곳)
  const 놓인말 = [];              // [{k, 시작, 길이}]
  let 누적 = 0;
  for (const 박 of 박자들) {
    박.s = 누적;
    const 말 = 박.말 ? 말길이[박.말] : 0;
    박.d = Math.max(박.최소 || 0, (박.앞 || 0) + 말 + (박.뒤 || 0));
    if (박.말) 놓인말.push({ k: 박.말, 시작: 박.s + (박.앞 || 0), 길이: 말 });
    if (박.조각) {
      const 몫 = 나누기(박.조각, 박.d);
      let 여기 = 박.s;
      박.조각.forEach(([a, b], i) => {
        if (b <= a) throw new Error(`구간 순서가 이상합니다(${박.k}): ${a} → ${b}`);
        구간.push({ a, b, d: 몫[i], s: 여기, 배: (b - a) / 몫[i], 박: 박.k });
        여기 += 몫[i];
      });
    }
    누적 += 박.d;
  }
  const 길이 = Math.round(누적 * FPS) / FPS;
  for (const g of 구간) if (g.배 < 0.98) console.warn(`⚠ ${g.박} — 녹화가 짧아 실제보다 느리게 돕니다(×${g.배.toFixed(2)}) — 녹화의 기다림을 늘리세요`);
  const 박 = (k) => 박자들.find((x) => x.k === k);
  const 폰시작 = 박('접속').s, 폰끝 = 박('연결2').s + 박('연결2').d;
  const 영상시각 = (rt) => {
    for (const g of 구간) if (rt >= g.a && rt < g.b) return g.s + (rt - g.a) / g.배;
    return null;
  };
  console.log('박자', 박자들.map((b) => `${b.k} ${b.s.toFixed(1)}+${b.d.toFixed(1)}`).join(' · '));
  console.log('빠르기', 구간.map((g) => `${g.박}×${g.배.toFixed(1)}`).join(' · '));
  console.log(`영상 ${길이.toFixed(2)}초 · 나레이션 ${놓인말.reduce((x, n) => x + n.길이, 0).toFixed(1)}초`);

  /* 2) 휴대전화 화면 — 구간마다 빠르기를 맞춰 이어 붙임. 맺음 장면의 휴대전화는 첫 화면 한 장 */
  /* 미리 보기는 휴대전화 사진을 다시 뽑지 않고 씁니다 — 다만 녹화본이나 짜임이 바뀌었으면 다시 뽑습니다
     (예전 사진 위에 새 돋보기 자리를 얹어, 고친 것이 안 보이는 일이 있었습니다) */
  const 폰열쇠 = JSON.stringify([statSync(원본영상).mtimeMs, 구간.map((g) => [g.a, g.b, +g.배.toFixed(4)])]);
  const 열쇠파일 = path.join(작업, '폰열쇠.json');
  const 옛열쇠 = existsSync(열쇠파일) ? readFileSync(열쇠파일, 'utf8') : '';
  if (!미리 || 옛열쇠 !== 폰열쇠 || !readdirSync(path.join(작업, '폰')).length) {
    rmSync(path.join(작업, '폰'), { recursive: true, force: true });
    mkdirSync(path.join(작업, '폰'), { recursive: true });
    const 거르개 = 구간.map((g, i) =>
      `[0:v]trim=start=${g.a.toFixed(3)}:end=${g.b.toFixed(3)},setpts=(PTS-STARTPTS)/${g.배.toFixed(5)},fps=${FPS}[v${i}]`).join(';')
      + ';' + 구간.map((g, i) => `[v${i}]`).join('') + `concat=n=${구간.length}:v=1:a=0[out]`;
    execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-i', 원본영상, '-filter_complex', 거르개,
      '-map', '[out]', '-q:v', '3', path.join(작업, '폰', '%05d.jpg')]);
    execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(r('접속', 0.5)), '-i', 원본영상,
      '-frames:v', '1', '-q:v', '2', path.join(작업, '첫화면.jpg')]);
    writeFileSync(열쇠파일, 폰열쇠);
  }
  const 폰장수 = readdirSync(path.join(작업, '폰')).length;

  /* 3) 돋보기 — [표시, 녹화에서 몇 초 뒤부터, 영상에서 길게는 몇 초, 크게]. 다음 누름 전에 끝냅니다(누르면 그 자리가 바뀜). */
  const 다음누름 = (rt) => { const m = 기록.누름.find((x) => x.t > rt + 0.02); return m ? m.t : Infinity; };
  const 돋목록 = [['안전판정', 0.1, 4.2, true], ['대피고름', 0.05, 3.6], ['문자문안', 0.05, 4.2],
    ['방제목록', 0.1, 4.5, true], ['방제세부', 0.3, 3.4],
    ['안전이어', 0.2, 3.2], ['이어대피받음', 0.1, 4.2, false, '이어대피안내끝'], ['대피이어', 0.2, 2.4],
    ['이어문자받음', 0.1, 4.2, true]];
  // 다섯째 값 — 그 표시 전에 끝냄(저절로 사라지는 안내처럼 화면에서 먼저 없어지는 것)
  const 돋보기 = 돋목록.map(([k, 덧, 최대, 크게, 끝표]) => {
    const 시작 = 영상시각(r(k, 덧));
    const z = 때(k).자리;
    if (시작 == null || !z) { console.warn('돋보기 빠짐: ' + k); return null; }
    let 끝 = 영상시각(다음누름(r(k, 덧)));
    /* 다음 누름이 영상에서 **앞**에 놓일 수 있습니다 — 「이어서 쓰기」 대목은 녹화 중간에서 떼어 04 뒤로 옮겨 붙였기
       때문입니다(그 뒤의 누름은 첫 화면 카드라 영상에서는 앞 장면). 그때는 박자 끝까지만 봅니다. */
    if (끝 == null || !isFinite(끝) || 끝 <= 시작) 끝 = Infinity;
    // 박자가 끝나면(첫 화면으로 넘어가면) 그 전에 끝냄
    const 박끝 = (() => {
      const g = 구간.find((x) => r(k, 덧) >= x.a && r(k, 덧) < x.b);
      if (!g) return Infinity;
      const b = 박(g.박);
      return b.s + b.d;
    })();
    끝 = Math.min(끝, 박끝 - 0.1);
    if (끝표 && 기록.표.some((x) => x.k === 끝표)) {
      const 끝때 = 영상시각(r(끝표));
      if (끝때 != null && 끝때 > 시작) 끝 = Math.min(끝, 끝때 - 0.15);
    }
    return { s: 시작, d: Math.max(0.6, Math.min(최대, 끝 - 0.05 - 시작)), z: { ...z, 크게: !!크게 } };
  }).filter(Boolean);
  console.log('돋보기', 돋보기.map((z) => `${z.s.toFixed(1)}초부터 ${z.d.toFixed(1)}초`).join(' · '));
  const 누름자국 = 기록.누름.map((m) => ({ t: 영상시각(m.t), x: m.x, y: m.y })).filter((m) => m.t != null);

  /* 4) 소리 — 음악을 합성하고 나레이션을 얹어 한 파일로(말하는 동안 음악이 낮아짐) */
  const 소리 = path.join(작업, '소리.wav');
  const 장면시작 = ['안전1', '대피1', '문자1', '방제1'].map((k) => 박(k).s);
  if (!미리) {
    const 판 = {
      길이, 사고: 0.25, 접속: 박('접속').s, 장면: 장면시작, 연결: 박('연결1').s, 맺음: 박('맺음').s,
      작은북: ['안전2', '안전3', '대피2', '문자2', '방제2', '연결2'].map((k) => 박(k).s),
      나레이션: 목소리있음 ? 놓인말.filter((n) => existsSync(path.join(작업, '목소리', n.k + '.wav')))
        .map((n) => ({ 파일: path.join(작업, '목소리', n.k + '.wav'), 시작: n.시작 })) : [],
    };
    writeFileSync(path.join(작업, '소리판.json'), JSON.stringify(판, null, 1));
    execFileSync(process.env.PYTHON || 'python3', [path.join(RPATH, 'build/make_promo_music.py'), 소리,
      path.join(작업, '소리판.json')], { stdio: 'inherit' });
  }

  /* 5) 장면마다 무대에 넘길 상태 */
  const 쉬움 = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  const 자막들 = [];
  for (const b of 박자들) if (b.자막) 자막들.push({ t: b.s, 자막: b.자막 });
  const 연결박 = 박('연결1'), 맺음박 = 박('맺음');
  const 상태 = (t) => {
    let 자 = null;
    for (const s of 자막들) if (t >= s.t) 자 = s;
    const 지금 = 박자들.find((b) => t >= b.s && t < b.s + b.d) || 박자들[박자들.length - 1];
    let 돋 = null;
    for (const z of 돋보기) {
      if (t >= z.s && t < z.s + z.d) 돋 = { ...z.z, a: Math.min(쉬움((t - z.s) / 0.3), 쉬움((z.s + z.d - t) / 0.3)) };
    }
    const 폰i = Math.min(폰장수, Math.max(1, Math.floor((Math.min(t, 폰끝 - 0.001) - 폰시작) * FPS) + 1));
    const 폰 = t < 폰시작 ? '' : t < 폰끝 ? 'file://' + path.join(작업, '폰', String(폰i).padStart(5, '0') + '.jpg')
      : 'file://' + path.join(작업, '첫화면.jpg');
    return {
      t, 무대: 지금.무대 || '폰', 인트로끝: 박('접속').s,
      자막: 자 ? 자.자막[0] : '', 이름표: 자 ? 자.자막[1] : '', 덧글: 자 ? 자.자막[2] : '',
      한줄: !!(자 && 자.자막[3] === '한줄'), 자막끝: !!(자 && 자.자막[3] === '끝'),
      자막보임: 자 ? 쉬움((t - 자.t) / 0.35) : 0,
      끝: 쉬움((t - 맺음박.s) / 0.6),
      폰, 돋,
      단계: 지금.단계 == null ? -1 : 지금.단계,
      진행보임: t >= 박('접속').s - 0.3 && t < 연결박.s - 0.2 ? 1 : 0,
      누름: 누름자국.filter((m) => t >= m.t && t < m.t + 0.45).map((m) => ({ x: m.x, y: m.y, a: (t - m.t) / 0.45 })),
      처음으로: !!지금.처음으로,
      QR: t >= 박('접속').s - 0.3 && t < 박('안전1').s + 0.2 ? 1 : 0,
    };
  };

  /* 6) 무대 */
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(RPATH, 'build/영상_홍보무대.html'));
  const 그림 = (f) => 'file://' + path.join(RPATH, 'assets/img/site', f);
  await page.evaluate((o) => window.준비(o), {
    qr: 'file://' + path.join(RPATH, 'docs/QR/QR_접속.svg'), 폭: 기록.화면.width, 높이: 기록.화면.height,
    사고: 기록.가상사고 || 가상사고, 줄임: 박('접속').s - 0.7, 배경: 그림('hero-1.jpg'),
  });

  if (미리) {
    for (const t of 미리) {
      await page.evaluate((s) => window.장면(s), 상태(t));
      const f = path.join(작업, `미리_${t}.png`);
      await page.screenshot({ path: f });
      console.log('찍음', f);
    }
    await browser.close();
    return;
  }
  const 장수 = Math.round(길이 * FPS);
  const 첫장때 = Math.round((박('접속').s + 2.0) * FPS);         // 첫장(미리 보기 그림) — 접속 장면(QR · 첫 화면)
  for (let k = 0; k < 장수; k++) {
    await page.evaluate((s) => window.장면(s), 상태(k / FPS));
    await page.screenshot({ path: path.join(작업, '장면', 'f' + String(k).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 94 });
    if (k === 첫장때) await page.screenshot({ path: 첫장 });
    if (k % 600 === 0) console.log(`찍는 중 ${k}/${장수}`);
  }
  await browser.close();

  /* 7) 사진 + 소리 → mp4. 크기는 말소리 기준으로 맞춤(-16 LUFS — 회의실 노트북 스피커에서도 또렷하게) */
  execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(FPS),
    '-i', path.join(작업, '장면', 'f%05d.jpg'), '-i', 소리,
    '-filter_complex', '[1:a]loudnorm=I=-16:TP=-1.5:LRA=11[a]',
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', process.env.FFPRESET || 'slow', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(길이), '-movflags', '+faststart', 낼]);
  console.log(`만듦 ${낼} — ${길이.toFixed(2)}초 · 첫장 ${첫장}`);
}
