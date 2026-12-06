// 產生網頁版：dist/web/index.html（頁面）＋ dist/web/book.json（全部內容）。
// 用法：npm run build:web
// 內容和 PDF 用同一份 content/*.mjs，改內容後兩邊都要重新產生。

import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import { references } from '../content/references.mjs';
import { themes, topic } from '../content/catalog.mjs';
import { book, evidenceLevels, howToUse, theories, blockMap, scales } from '../content/front.mjs';
import { windowFigure } from './figures.mjs';
import { toolbox } from '../content/tools.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist/web');

// 頁尾的「最後更新」：用這次產生網頁時所在 commit 的日期（臺灣時間，固定 UTC+8）。
// content/ 或 src/ 還有沒提交的改動、或沒有 git 時，就用今天。
function lastUpdated() {
  const ymd = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10).replaceAll('-', '/');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    if (!git('status', '--porcelain', '--', 'content', 'src')) return ymd(Number(git('log', '-1', '--format=%ct')) * 1000);
  } catch { /* 沒有 git */ }
  return ymd(Date.now());
}
const updated = lastUpdated();

// 依檔名順序載入所有已完成的主題
const themeFiles = (await readdir(path.join(root, 'content'))).filter((f) => /^theme\d\d\.mjs$/.test(f)).sort();
const parts = await Promise.all(themeFiles.map((f) => import(pathToFileURL(path.join(root, 'content', f)).href)));

const used = new Set();
const cite = (keys) => keys.map((k) => {
  if (!references[k]) throw new Error(`Unknown reference key: ${k}`);
  used.add(k);
  return references[k].short;
}).join('；');

const front = {
  book: { ...book, version: book.edition.split('　')[0], updated }, evidenceLevels, howToUse, blockMap,
  theories: theories.map((t) => ({ ...t, cite: cite(t.refs) })),
  scales: Object.fromEntries(Object.entries(scales).map(([k, s]) => [k, { ...s, cite: cite(s.refs) }])),
};
// 示意圖先在這裡畫好（和 PDF 同一支程式），網頁直接放進頁面
front.scales.window.svg = { wide: windowFigure(scales.window, 'wide'), narrow: windowFigure(scales.window, 'narrow') };
// 調節工具箱：每個工具和安全計畫都附上引用和相關地圖的名稱
const withCite = (t) => ({
  ...t,
  evidence: { ...t.evidence, cite: cite(t.evidence.refs) },
  related: t.related.map((no) => ({ no, name: topic(no).name })),
});
front.toolbox = { ...toolbox, tools: toolbox.tools.map(withCite), safety: withCite(toolbox.safety) };
const themeList = parts.map(({ themeIntro, maps }) => {
  const t = themes.find((x) => x.id === themeIntro.id);
  return { id: t.id, name: t.name, color: t.color, lead: themeIntro.lead, maps: maps.map((m) => m.no) };
});
const maps = parts.flatMap(({ themeIntro, maps: ms }) => ms.map((m) => ({
  ...m,
  theme: themeIntro.id,
  evidence: { ...m.evidence, cite: cite(m.evidence.refs) },
  related: m.related.map((no) => ({ no, name: topic(no).name })),
})));
const refs = [...used].map((k) => references[k].apa)
  .sort((a, b) => a.replace(/<[^>]+>/g, '').localeCompare(b.replace(/<[^>]+>/g, ''), 'en'));

const data = JSON.stringify({ front, themes: themeList, maps, refs });
const page = await readFile(path.join(root, 'src/web/index.html'), 'utf8');

// dist/web/：發布成 claude.ai 的 Artifact。平台會自己補上 <!doctype>、<head> 和一小段基本樣式，所以頁面原樣放
await mkdir(out, { recursive: true });
await writeFile(path.join(out, 'book.json'), data);
await writeFile(path.join(out, 'index.html'), page);

// dist/site/：GitHub Pages 用的完整網頁。自己補上 Artifact 平台會加的外框和基本樣式，
// 再把頁面開頭的 <title>、<meta>、字型和 <style> 移進 <head>
const BODY_START = '\n<header class="bar">';
if (page.split(BODY_START).length !== 2) throw new Error('src/web/index.html：找不到唯一的 <header class="bar">，無法分出 <head>');
const [headPart, bodyPart] = page.split(BODY_START);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const desc = `把看不見的情緒、想法和行為模式，畫成可以對照的地圖。${themeList.length} 個主題、${maps.length} 張地圖，加上調節工具箱。${book.disclaimer}。`;
// 分享縮圖要寫完整網址
const SITE_URL = 'https://pochayu.github.io/self-awareness-maps/';
const site = path.join(root, 'dist/site');
await mkdir(site, { recursive: true });
await writeFile(path.join(site, 'book.json'), data);
// 圖示和分享縮圖：src/web/assets/ 的檔案原樣複製（用 npm run build:icons 產生）。
// 網址加上內容的雜湊，換圖之後瀏覽器和分享預覽才會抓新的。
const assetsDir = path.join(root, 'src/web/assets'), asset = {};
for (const f of await readdir(assetsDir)) {
  const buf = await readFile(path.join(assetsDir, f));
  await writeFile(path.join(site, f), buf);
  asset[f] = `${f}?v=${createHash('sha256').update(buf).digest('hex').slice(0, 8)}`;
}
await writeFile(path.join(site, 'index.html'), `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(book.title)}">
<meta property="og:locale" content="zh_TW">
<meta property="og:url" content="${SITE_URL}">
<meta property="og:title" content="${esc(`${book.title}｜${book.subtitle}`)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE_URL}${asset['og.png']}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`${book.title}：${book.subtitle}`)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${asset['favicon.ico']}" sizes="32x32">
<link rel="icon" href="${asset['icon.svg']}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${asset['apple-touch-icon.png']}">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.5 system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
${headPart.trim()}
</head>
<body>${BODY_START}${bodyPart}</body>
</html>
`);
console.log(`✓ ${themeList.length} themes, ${maps.length} maps, ${refs.length} references → dist/web/（Artifact）、dist/site/（GitHub Pages）；頁尾：${front.book.version}・最後更新 ${updated}・${book.copyright}`);
