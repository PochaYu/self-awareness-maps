// 產生網站的圖示和分享縮圖，放在 src/web/assets/（產生後要一起 commit）。全部用 PDF 封面的等高線：
//   icon.svg              瀏覽器分頁的小圖示：白色圓角方塊裡三圈等高線（同一個形狀依比例縮小，不放中心點）
//   favicon.ico           同一個圖示的 16／32／48 px 版，給不支援 SVG 圖示的瀏覽器（例如 Safari）
//   apple-touch-icon.png  iPhone「加入主畫面」的圖示，180×180；同一個圖案，線條細一點
//   og.png                分享連結時的縮圖，1200×630，構圖照 PDF 封面
// 用法：npm run build:icons（需要 Playwright 和字型；GitHub Pages 部署時只複製這些檔案，不重新產生）

import { writeFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';
import { book } from '../content/front.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'src/web/assets');
const BRAND = '#4a55a2', FG = '#1f2129', MUTED = '#545766';

// 分享縮圖的等高線：和 PDF 封面同一個畫法（略帶起伏的橢圓）
function rings({ cx, cy, radii, width, ops }) {
  return radii.map((r, i) => {
    const pts = [];
    for (let a = 0; a <= 360; a += 6) {
      const rad = (a * Math.PI) / 180, wob = 1 + 0.09 * Math.sin(3 * rad + i * 0.7) + 0.05 * Math.cos(5 * rad - i);
      pts.push(`${(cx + r * wob * Math.cos(rad)).toFixed(2)} ${(cy + r * 0.78 * wob * Math.sin(rad)).toFixed(2)}`);
    }
    return `<path d="M ${pts.join(' L ')} Z" fill="none" stroke="${BRAND}" stroke-opacity="${ops[i]}" stroke-width="${width}" stroke-linejoin="round"/>`;
  }).join('');
}
// 越往外越淡
const fade = (n, from, step) => Array.from({ length: n }, (_, i) => (from - i * step).toFixed(2));
const dot = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${BRAND}"/>`;

// 圖示：三圈等高線，同一個形狀依比例縮小、幾乎同心（只往下偏一點點），像地圖上的一座小山。
// 不放中心點：中心有點的話，縮小後看起來像眼睛。
function hill(r, cy, seed = 0.6) {
  const pts = [];
  for (let a = 0; a <= 360; a += 5) {
    const t = (a * Math.PI) / 180, w = 1 + 0.07 * (Math.sin(2 * t + seed) + 0.7 * Math.cos(3 * t - seed * 1.3));
    pts.push(`${(16 + r * w * Math.cos(t)).toFixed(2)} ${(cy + r * 0.82 * w * Math.sin(t)).toFixed(2)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}
const hillIcon = (width, rx) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${rx}" fill="#fff"/>`
  + [[12, 16.4], [8, 16.9], [4, 17.4]].map(([r, cy]) => `<path d="${hill(r, cy)}" fill="none" stroke="${BRAND}" stroke-width="${width}" stroke-linejoin="round"/>`).join('')
  + '</svg>';
const tabIcon = hillIcon(2, 7);
// iPhone 會自己裁成圓角，所以不用圓角方塊
const touchIcon = hillIcon(1.5, 0).replace('<svg ', '<svg width="180" height="180" ');

const fonts = ['noto-sans-tc/400.css', 'noto-sans-tc/700.css', 'noto-serif-tc/600.css', 'noto-serif-tc/700.css']
  .map((f) => `<link rel="stylesheet" href="${pathToFileURL(path.join(root, 'node_modules/@fontsource', f)).href}">`).join('');

const ogCard = `
<style>
  .card { position: relative; width: 1200px; height: 630px; background: #fff; overflow: hidden; font-family: 'Noto Sans TC', sans-serif; color: ${FG}; }
  .card svg.art { position: absolute; inset: 0; }
  .inner { position: absolute; left: 96px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; }
  .kicker { font-size: 20px; font-weight: 700; letter-spacing: .3em; color: ${BRAND}; }
  h1 { margin: 14px 0 0; font: 700 132px/1.1 'Noto Serif TC', serif; letter-spacing: .04em; }
  .sub { margin-top: 6px; font: 600 40px/1.3 'Noto Serif TC', serif; letter-spacing: .1em; color: ${MUTED}; }
  .bar { width: 104px; height: 7px; border-radius: 4px; background: ${BRAND}; margin: 36px 0 30px; }
  .desc { margin: 0; font-size: 26px; line-height: 1.7; }
</style>
<div class="card">
  <svg class="art" viewBox="0 0 1200 630">${rings({ cx: 935, cy: 372, radii: Array.from({ length: 9 }, (_, i) => 48 + i * 38), width: 2, ops: fade(9, 0.5, 0.045) })}${dot(935, 372, 9)}</svg>
  <div class="inner">
    <div class="kicker">SELF-AWARENESS MAPS</div>
    <h1>${book.title}</h1>
    <div class="sub">${book.subtitle}</div>
    <div class="bar"></div>
    <p class="desc">把看不見的情緒、想法和行為模式，<br>畫成可以對照的地圖。</p>
  </div>
</div>`;

// ICO 檔：開頭的目錄，接著直接放 PNG（現在的瀏覽器和 Windows 都讀得懂）
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, buf }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size, e); head.writeUInt8(size, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += buf.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.buf)]);
}

await mkdir(out, { recursive: true });
const tmp = path.join(root, 'dist', '.icons.html');
const browser = await chromium.launch();
async function shot(body, w, h, transparent) {
  await writeFile(tmp, `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">${fonts}
<style>html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: transparent; } svg { display: block; }</style></head><body>${body}</body></html>`);
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const buf = await page.screenshot({ type: 'png', omitBackground: transparent });
  await page.close();
  return buf;
}

await writeFile(path.join(out, 'icon.svg'), tabIcon);
const sized = (s) => tabIcon.replace('<svg ', `<svg width="${s}" height="${s}" `);
const favicons = [];
for (const size of [16, 32, 48]) favicons.push({ size, buf: await shot(sized(size), size, size, true) });
await writeFile(path.join(out, 'favicon.ico'), ico(favicons));
await writeFile(path.join(out, 'apple-touch-icon.png'), await shot(touchIcon, 180, 180, false));
await writeFile(path.join(out, 'og.png'), await shot(ogCard, 1200, 630, false));
await browser.close();
await rm(tmp, { force: true });
console.log('✓ src/web/assets/：icon.svg、favicon.ico（16／32／48）、apple-touch-icon.png、og.png');
