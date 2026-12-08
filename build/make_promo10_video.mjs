/* 10초 서비스 소개 영상 — 조립
   ───────────────────────────────────────────────────────────────
       node build/make_promo10_video.mjs                 # → docs/홍보영상_10초.mp4 · _첫장.png
       node build/make_promo10_video.mjs --미리 0,4,9     # 그 순간만 사진으로(무대를 고칠 때)

   ── 무엇을 만드나 (2026-12-08 사용자) ──────────────────────────────────
   "우리의 서비스를 설명해 주는 10초짜리 영상도 가능할까? 나레이션 있고, 무엇을 할 수 있는 각 도구가 있다 라는 설명만
   … 알아서 10초짜리 영상 구상해서 만들어 줘."
   · 짜임 — 서비스 이름(0~3초) → 도구 넷(각 1초 남짓 · 실제 결과 화면 + 번호 · 정식 이름 · 한 줄) → 「휴대전화 하나로」 +
     접속 QR(끝 2초). 나레이션 「화학사고 초동대응 현장 지원 서비스. / 안전거리, 대피장소, 재난문자, 방제물품까지, 휴대전화
     하나로.」 — 10초 안에 도구 넷을 다 부르려면 이름을 짧게 불러야 해서, 정식 이름과 하는 일은 화면에 적습니다.
   · **도구 화면은 나레이션의 낱말에 맞춰 넘깁니다** — 받아쓰기(faster-whisper)가 잰 낱말 시각(`기록.json` 의 낱말)을
     씁니다. 그것이 없으면(개발 자리 미리 보기) 음절 비율로 어림합니다.
   · 휴대전화 안은 2분 홍보영상 때 러너에서 녹화한 실제 서비스 화면(`source/녹화/홍보_원본.mp4` · 배경지도 포함)에서
     장면마다 한 장씩 뽑습니다 — 다시 녹화하지 않습니다. 업체명·전화번호는 그 녹화에서 이미 흐려져 있습니다.
   · 나레이션은 액션 「홍보영상 10초 굽기」의 읽기 전용 단계가 만들어 `source/녹화/홍보10_나레이션` 에 넣습니다.
   ─────────────────────────────────────────────────────────── */
import { chromium } from 'playwright';
import path from 'path';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync } from 'fs';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const RPATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const 인자값 = (이름) => { const i = process.argv.indexOf(이름); return i > 0 ? process.argv[i + 1] : null; };
const 미리 = 인자값('--미리') ? 인자값('--미리').split(',').map(Number) : null;
const 녹화본 = path.join(RPATH, 'source/녹화/홍보_원본.mp4');
const 녹화표 = path.join(RPATH, 'source/녹화/홍보_원본.json');
const 나레이션방 = path.join(RPATH, 'source/녹화/홍보10_나레이션');
const 갓만든나레이션 = path.join(RPATH, '.narr/홍보10');
const 대본 = JSON.parse(readFileSync(path.join(RPATH, 'build/홍보영상10초_대본.json'), 'utf8'));
const 낼 = path.join(RPATH, 'docs/홍보영상_10초.mp4');
const 첫장 = path.join(RPATH, 'docs/홍보영상_10초_첫장.png');
const ff = process.env.FFMPEG || 'ffmpeg';
const FPS = 30;
const 목표길이 = 10.0;
/* 2분 영상과 같은 빠르기(1.08배) — 같은 목소리가 영상마다 빠르기가 다르면 어색합니다 */
const 말빠르기 = 1.08;

/* 도구 넷 — 이름은 진입 화면 카드와 같게, 한 줄은 2분 영상의 자막에서(화면에 실제로 나오는 것만) */
const 도구 = [
  { 이름: '현장 안전거리 확인', 한줄: '내 위치가 구역 안인지 바로', 낱말: '안전', 사진: ['안전판정', 1.0] },
  { 이름: '주민 대피장소 찾기', 한줄: '가까운 대피장소를 거리 순으로', 낱말: '대피', 사진: ['대피지도', 1.6] },
  { 이름: '주민대피 문자생성기', 한줄: '재난문자 표준문안 그대로', 낱말: '재난', 사진: ['문자문안', 0.8] },
  /* 받아쓰기는 소리가 같은 「방재」로 적기도 합니다(2026-12-08 첫 굽기) — 그래서 둘 다 찾습니다 */
  { 이름: '방제 물품·장비 찾기', 한줄: '미리 협의된 업체가 맨 위에', 낱말: '방제', 같은소리: ['방재'], 사진: ['방제목록', 0.8] },
];

const 작업 = path.join(RPATH, '.narr/홍보10엮기');
if (!미리) rmSync(작업, { recursive: true, force: true });
mkdirSync(path.join(작업, '장면'), { recursive: true });
mkdirSync(path.join(작업, '목소리'), { recursive: true });

/* 1) 휴대전화 사진 — 2분 영상 녹화본에서 장면마다 한 장 */
if (!existsSync(녹화본) || !existsSync(녹화표)) throw new Error('2분 홍보영상 녹화본이 없습니다(source/녹화/홍보_원본.*)');
const 기록 = JSON.parse(readFileSync(녹화표, 'utf8'));
if (!(기록.배경지도타일 > 0)) console.warn('⚠ 녹화본에 배경지도가 없습니다(개발 자리 녹화) — 러너 녹화본을 쓰세요');
const r = (k, 더 = 0) => {
  const m = 기록.표.find((x) => x.k === k);
  if (!m) throw new Error('녹화 기록에 없는 표시: ' + k);
  return m.t + 더;
};
const 사진 = (이름, t) => {
  const f = path.join(작업, 이름 + '.jpg');
  if (!existsSync(f)) execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', t.toFixed(3), '-i', 녹화본,
    '-frames:v', '1', '-q:v', '2', f]);
  return 'file://' + f;
};
const 첫화면사진 = 사진('첫화면', r('접속', 1.0));
const 도구사진 = 도구.map((d, i) => 사진('도구' + (i + 1), r(d.사진[0], d.사진[1])));

/* 2) 나레이션 — 러너가 막 만든 것이 있으면 저장소 자리(flac)로 옮기고 그것을 씀 */
if (existsSync(path.join(갓만든나레이션, '길이.json'))) {
  rmSync(나레이션방, { recursive: true, force: true });
  mkdirSync(나레이션방, { recursive: true });
  for (const f of readdirSync(갓만든나레이션)) {
    if (f.endsWith('.wav')) execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.join(갓만든나레이션, f),
      '-c:a', 'flac', path.join(나레이션방, f.replace(/\.wav$/, '.flac'))]);
    else if (/\.(json|txt)$/.test(f)) copyFileSync(path.join(갓만든나레이션, f), path.join(나레이션방, f));
  }
}
const 음절 = (s) => (s.match(/[가-힣]/g) || []).length;
const 말길이 = {}, 낱말표 = {};
const 목소리있음 = existsSync(path.join(나레이션방, '길이.json'));
if (목소리있음) {
  const 길이표 = JSON.parse(readFileSync(path.join(나레이션방, '길이.json'), 'utf8'));
  let 줄기록 = [];
  try { 줄기록 = JSON.parse(readFileSync(path.join(나레이션방, '기록.json'), 'utf8')).줄 || []; } catch (e) { /* 없음 */ }
  for (const l of 대본.줄) {
    const 파일 = path.join(나레이션방, l.k + '.flac');
    if (!existsSync(파일) || !길이표[l.k]) throw new Error('나레이션 파일이 없습니다: ' + l.k);
    execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-i', 파일, '-af', `atempo=${말빠르기}`,
      '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', path.join(작업, '목소리', l.k + '.wav')]);
    말길이[l.k] = 길이표[l.k] / 말빠르기;
    const 줄 = 줄기록.find((x) => x.k === l.k);
    if (줄 && 줄.낱말 && 줄.낱말.length) 낱말표[l.k] = 줄.낱말.map((w) => ({ ...w, s: w.s / 말빠르기, e: w.e / 말빠르기 }));
  }
} else {
  if (process.env.CI) throw new Error('나레이션이 없습니다');
  console.warn('⚠ 나레이션이 없습니다 — 음절 수로 어림한 길이로 짜고, 소리는 음악만 넣습니다(미리 보기 전용)');
  for (const l of 대본.줄) 말길이[l.k] = 음절(l.글) / 4.8 / 말빠르기;
}

/* 3) 짜임 — 이름 줄 → 숨 → 본문 줄. 도구 화면은 본문의 낱말(안전·대피·재난·방제)이 시작하기 0.12초 전에 넘깁니다. */
const 앞 = 0.35, 숨 = 0.3;
const 이름시작 = 앞, 본문시작 = 앞 + 말길이['이름'] + 숨;
const 본문글 = 대본.줄.find((l) => l.k === '본문').글;
const 낱말때 = (머리, 같은소리 = []) => {
  const ws = 낱말표['본문'];
  if (ws) {
    const w = ws.find((x) => [머리, ...같은소리].some((m) => x.w.replace(/[^가-힣]/g, '').startsWith(m)));
    if (w) return 본문시작 + w.s;
    console.warn(`⚠ 받아쓰기 낱말에서 「${머리}」를 못 찾음 — 음절 비율로 어림합니다`);
  }
  const i = 본문글.indexOf(머리);
  return 본문시작 + 말길이['본문'] * 음절(본문글.slice(0, Math.max(0, i))) / 음절(본문글);
};
const 넘김 = 도구.map((d) => 낱말때(d.낱말, d.같은소리) - 0.12);
const 끝시작 = 낱말때('휴대') - 0.12;
const 말끝 = 본문시작 + 말길이['본문'];
const 길이 = Math.round(Math.max(목표길이, 말끝 + 0.9) * FPS) / FPS;
if (길이 > 목표길이 + 0.5) console.warn(`⚠ 나레이션이 길어 영상이 ${길이.toFixed(2)}초가 됩니다(목표 ${목표길이}초)`);
console.log(`이름 ${이름시작.toFixed(2)}+${말길이['이름'].toFixed(2)} · 본문 ${본문시작.toFixed(2)}+${말길이['본문'].toFixed(2)} · `
  + `도구 넘김 ${넘김.map((x) => x.toFixed(2)).join(' / ')} · 끝 ${끝시작.toFixed(2)} · 영상 ${길이.toFixed(2)}초`);
for (let i = 0; i < 넘김.length; i++) {
  const 다음 = i + 1 < 넘김.length ? 넘김[i + 1] : 끝시작;
  if (다음 - 넘김[i] < 0.6) console.warn(`⚠ 도구 ${i + 1} 이 ${(다음 - 넘김[i]).toFixed(2)}초뿐입니다`);
}

const 상태 = (t) => {
  let 구간 = '제목', 도구i = -1, 시작 = 0, 끝 = 넘김[0];
  for (let i = 0; i < 넘김.length; i++) if (t >= 넘김[i]) { 구간 = '도구'; 도구i = i; 시작 = 넘김[i]; 끝 = i + 1 < 넘김.length ? 넘김[i + 1] : 끝시작; }
  if (t >= 끝시작) { 구간 = '끝'; 시작 = 끝시작; 끝 = 길이; }
  const 폰 = 구간 === '도구' ? 도구사진[도구i] : 첫화면사진;
  const 폰앞 = 구간 === '도구' ? (도구i ? 도구사진[도구i - 1] : 첫화면사진) : 구간 === '끝' ? 도구사진[3] : 첫화면사진;
  return { t, 구간, 도구i, 경과: t - 시작, 길이: 끝 - 시작, 첫장: 구간 === '제목', 폰, 폰앞 };
};

/* 4) 소리 — 처음부터 밝게(사고 장면 없음) · 도구 넘김마다 부드러운 북 · 끝 화면에서 C 장조로 풀림 */
const 소리 = path.join(작업, '소리.wav');
if (!미리) {
  const 판 = {
    길이, 접속: 0, 처음어둡게: false, 차오름: 0.6, 장면: 넘김.map((x) => +(x + 0.12).toFixed(3)), 연결: null,
    맺음: +(끝시작 + 0.12).toFixed(3), 작은북: [], 낮춤: 0.5,
    나레이션: 목소리있음 ? [{ 파일: path.join(작업, '목소리', '이름.wav'), 시작: 이름시작 },
      { 파일: path.join(작업, '목소리', '본문.wav'), 시작: 본문시작 }] : [],
  };
  writeFileSync(path.join(작업, '소리판.json'), JSON.stringify(판, null, 1));
  execFileSync(process.env.PYTHON || 'python3', [path.join(RPATH, 'build/make_promo_music.py'), 소리,
    path.join(작업, '소리판.json')], { stdio: 'inherit' });
}

/* 5) 무대 */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto('file://' + path.join(RPATH, 'build/영상_홍보10무대.html'));
await page.evaluate((o) => window.준비(o), {
  도구: 도구.map((d) => ({ 이름: d.이름, 한줄: d.한줄 })), qr: 'file://' + path.join(RPATH, 'docs/QR/QR_접속.svg'),
  사진: [첫화면사진, ...도구사진],
});
if (미리) {
  for (const t of 미리) {
    await page.evaluate((s) => window.장면(s), 상태(t));
    const f = path.join(작업, `미리_${t}.png`);
    await page.screenshot({ path: f });
    console.log('찍음', f);
  }
  await browser.close();
  process.exit(0);
}
const 장수 = Math.round(길이 * FPS);
for (let k = 0; k < 장수; k++) {
  await page.evaluate((s) => window.장면(s), 상태(k / FPS));
  await page.screenshot({ path: path.join(작업, '장면', 'f' + String(k).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 95 });
  if (k === 0) await page.screenshot({ path: 첫장 });
}
await browser.close();

/* 6) 사진 + 소리 → mp4 (말소리 기준 -16 LUFS) */
execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(FPS),
  '-i', path.join(작업, '장면', 'f%05d.jpg'), '-i', 소리,
  '-filter_complex', '[1:a]loudnorm=I=-16:TP=-1.5:LRA=11[a]',
  '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', process.env.FFPRESET || 'slow', '-crf', '18',
  '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(길이), '-movflags', '+faststart', 낼]);
console.log(`만듦 ${낼} — ${길이.toFixed(2)}초 · 첫장 ${첫장}`);
