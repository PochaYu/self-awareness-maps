// 產生網頁版：dist/web/index.html（頁面）＋ dist/web/book.json（全部內容）。
// 用法：npm run build:web
// 內容和 PDF 用同一份 content/*.mjs，改內容後兩邊都要重新產生。

import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import { references } from '../content/references.mjs';
import { themes, topic } from '../content/catalog.mjs';
import { book, evidenceLevels, howToUse, theories, blockMap, scales } from '../content/front.mjs';
import { windowFigure } from './figures.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist/web');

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
  book, evidenceLevels, howToUse, blockMap,
  theories: theories.map((t) => ({ ...t, cite: cite(t.refs) })),
  scales: Object.fromEntries(Object.entries(scales).map(([k, s]) => [k, { ...s, cite: cite(s.refs) }])),
};
// 示意圖先在這裡畫好（和 PDF 同一支程式），網頁直接放進頁面
front.scales.window.svg = { wide: windowFigure(scales.window, 'wide'), narrow: windowFigure(scales.window, 'narrow') };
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

await mkdir(out, { recursive: true });
await writeFile(path.join(out, 'book.json'), JSON.stringify({ front, themes: themeList, maps, refs }));
await writeFile(path.join(out, 'index.html'), await readFile(path.join(root, 'src/web/index.html'), 'utf8'));
console.log(`✓ ${themeList.length} themes, ${maps.length} maps, ${refs.length} references → dist/web/`);
