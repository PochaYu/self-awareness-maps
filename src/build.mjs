// 產生 dist/book.html，再用 Playwright（Chromium）輸出成 A4 PDF。
// 用法：npm run build            → HTML + PDF
//       npm run build -- --png   → 另外輸出每一頁的 PNG（檢查版面用）

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

import { references } from '../content/references.mjs';
import { themes, topic } from '../content/catalog.mjs';
import { book, evidenceLevels, howToUse, theories, blockMap, scales } from '../content/front.mjs';
import { windowFigure } from './figures.mjs';
import { toolbox } from '../content/tools.mjs';
import * as theme01 from '../content/theme01.mjs';
import * as theme02 from '../content/theme02.mjs';
import * as theme03 from '../content/theme03.mjs';
import * as theme04 from '../content/theme04.mjs';
import * as theme05 from '../content/theme05.mjs';
import * as theme06 from '../content/theme06.mjs';
import * as theme07 from '../content/theme07.mjs';
import * as theme08 from '../content/theme08.mjs';
import * as theme09 from '../content/theme09.mjs';
import * as theme10 from '../content/theme10.mjs';
import * as theme11 from '../content/theme11.mjs';
import * as theme12 from '../content/theme12.mjs';

// 已完成的主題，依序放進手冊
const parts = [theme01, theme02, theme03, theme04, theme05, theme06, theme07, theme08, theme09, theme10, theme11, theme12];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const PDF_NAME = 'self-awareness-maps.pdf';

// ---------- helpers ----------
const mix = (hex, pct) => {
  // pct 份的顏色 + 其餘白色
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * pct + 255 * (1 - pct)));
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('');
};
const themeVars = (color) => `--c:${color};--c-soft:${mix(color, 0.11)};`;
const cite = (keys) => keys.map((k) => {
  if (!references[k]) throw new Error(`Unknown reference key: ${k}`);
  return references[k].short;
}).join('；');

const usedRefs = new Set();
const track = (keys) => { keys.forEach((k) => usedRefs.add(k)); return cite(keys); };

const icons = {
  body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="4.5" r="2.5"/><path d="M12 7.5v7M6 10l6 1.5 6-1.5M12 14.5l-4 7M12 14.5l4 7"/></svg>',
  thoughts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v10H10l-4 4v-4H4z"/></svg>',
  actions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h13M12 6l6 6-6 6"/></svg>',
};

// ---------- cycle diagram ----------
function cycleSvg(id, color) {
  const W = 166, H = 70, cx = W / 2, cy = H / 2, rx = 58, ry = 26;
  const pt = (deg) => {
    const r = (deg * Math.PI) / 180;
    return [cx + rx * Math.cos(r), cy + ry * Math.sin(r)].map((v) => v.toFixed(2)).join(' ');
  };
  const arcs = [[-60, -20], [20, 60], [120, 160], [200, 240]];
  const paths = arcs.map(([a, b], i) =>
    `<path d="M ${pt(a)} A ${rx} ${ry} 0 0 1 ${pt(b)}" fill="none" stroke="var(--c)" stroke-width="0.6" stroke-linecap="round"${i % 2 ? '' : ''} marker-end="url(#ah-${id})"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs><marker id="ah-${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" fill="${color}"/></marker></defs>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="var(--c)" stroke-opacity="0.18" stroke-width="0.4" stroke-dasharray="1 1.6"/>
    ${paths}</svg>`;
}
const nodePos = [[50, 12.9], [84.9, 50], [50, 87.1], [15.1, 50]]; // % of 166×70mm, on the ellipse

// ---------- page builders ----------
let pageNo = 0;
const pageOf = {}; // 錨點 id → 頁碼（給目錄用）
const page = (cls, vars, label, body, { footer = true, id = '' } = {}) => {
  pageNo += 1;
  if (id) pageOf[id] = pageNo;
  const foot = footer
    ? `<div class="footer"><a href="#toc">${book.title}｜${label}</a><span>${book.disclaimer}　·　${pageNo}</span></div>`
    : '';
  return `<section class="page ${cls}"${id ? ` id="${id}"` : ''} style="${vars}">${body}${foot}</section>`;
};

const relatedHtml = (nos, built) => nos.map((no) => {
  const t = topic(no);
  const todo = built.has(no) ? '' : '<span class="todo">待製作</span>';
  const tag = built.has(no) ? 'a' : 'div';
  return `<${tag} class="rel"${built.has(no) ? ` href="#map-${no}"` : ''}><span class="no">${no}</span><span>${t.name}</span>${todo}</${tag}>`;
}).join('');

function coverPage(theme) {
  // 等高線風格的抽象地圖
  const rings = [];
  for (let i = 0; i < 9; i++) {
    const r = 20 + i * 13;
    const pts = [];
    for (let a = 0; a <= 360; a += 10) {
      const rad = (a * Math.PI) / 180;
      const wob = 1 + 0.09 * Math.sin(3 * rad + i * 0.7) + 0.05 * Math.cos(5 * rad - i);
      pts.push([165 + r * wob * Math.cos(rad), 245 + r * 0.78 * wob * Math.sin(rad)]);
    }
    rings.push(`<path d="M ${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L ')} Z" fill="none" stroke="${theme.color}" stroke-opacity="${(0.5 - i * 0.045).toFixed(2)}" stroke-width="0.5"/>`);
  }
  const art = `<svg class="art" viewBox="0 0 210 297" preserveAspectRatio="xMidYMid slice">${rings.join('')}
    <circle cx="165" cy="245" r="2.4" fill="${theme.color}"/></svg>`;
  const body = `${art}<div class="inner">
    <div class="kicker">SELF-AWARENESS MAPS</div>
    <h1 role="none">${book.title}</h1>
    <div class="sub">${book.subtitle}</div>
    <div class="bar"></div>
    <p class="desc">把看不見的情緒、想法和行為模式，畫成可以對照、可以寫下來的地圖。每張地圖都標明理論來源和證據等級，給自己一個安靜整理的空間。</p>
  </div>
  <div class="edition">${book.edition}<br>${book.date}<br>${book.disclaimer}</div>`;
  return page('cover', themeVars(theme.color), '', body, { footer: false });
}

function howToPage(theme) {
  const steps = howToUse.steps.map(([t, d], i) => `<div class="s"><div class="n">${i + 1}</div><div><b>${t}</b><span>${d}</span></div></div>`).join('');
  const levels = Object.entries(evidenceLevels).map(([k, v]) => `<div class="l"><span class="badge ${k}">${v.label}</span><span>${v.desc}</span></div>`).join('');
  const body = `
    <div class="page-title"><span class="k">HOW TO USE</span><h1>怎麼使用這本手冊</h1>
      <p>一次只看一張地圖就好。慢慢讀、勾選、寫下來，比一次讀完更有幫助。</p></div>
    <div class="sec"><span class="num">→</span>使用一張地圖的六個步驟</div>
    <div class="howto">${steps}</div>
    <div class="sec"><span class="num">i</span>證據等級</div>
    <div class="card levels">${levels}</div>
    <div class="sec"><span class="num">i</span>小提醒</div>
    <ul class="dots small">${howToUse.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
    <div class="help" style="margin-top:2mm">
      <h3>什麼時候該找專業協助</h3>
      <ul class="dots small">${howToUse.whenToSeekHelp.map((n) => `<li>${n}</li>`).join('')}</ul>
      <div class="hotlines">${howToUse.hotlines.map(([n, d]) => `<div><b>${n}</b><span>${d}</span></div>`).join('')}</div>
    </div>`;
  return page('', themeVars(theme.color), '使用說明', body, { id: 'howto' });
}

function theoryPages(theme) {
  const cards = theories.map((t) => `<div class="theory">
      <h3>${t.name}</h3><div class="en">${t.en}</div>
      <div class="people">${t.people}</div>
      <p>${t.core}</p>
      <div class="used"><b>在地圖中：</b>${t.usedIn}</div>
      <div class="refs">${track(t.refs)}</div></div>`).join('');
  const p1 = page('', themeVars(theme.color), '理論基礎', `
    <div class="page-title"><span class="k">FOUNDATIONS</span><h1>理論基礎：八個心理學取向</h1>
      <p>地圖的每個區塊都來自這些取向的核心概念。這裡用一段話介紹，完整書目在手冊最後。</p></div>
    <div class="theories">${cards}</div>`, { id: 'theory' });
  const rows = blockMap.map(([b, w, src]) => `<tr><td>${b}</td><td>${w}</td><td>${src}</td></tr>`).join('');
  const p2 = page('', themeVars(theme.color), '理論基礎', `
    <div class="page-title"><span class="k">FOUNDATIONS</span><h1 aria-level="2">地圖的每一塊從哪裡來</h1>
      <p>每張地圖都是同樣的結構。下表列出每個區塊的用途和理論依據。</p></div>
    <table class="map"><thead><tr><th>區塊</th><th>內容</th><th>理論依據</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="card" style="margin-top:3mm">
      <b>為什麼要標出證據等級？</b>
      <p class="small" style="margin-top:1mm">網路上有很多心理學名詞，有些有扎實的研究，有些只是流行的說法。標出等級不是要否定任何感受，而是讓你知道：哪些內容可以放心參考，哪些比較適合當作反思的起點。即使是「實證支持」的概念，研究多半描述的是群體的平均情況，不一定完全符合你個人的經驗——你的感受永遠是最重要的資料。</p>
    </div>
    <div class="card" style="margin-top:1mm">
      <b>這本手冊不做的事</b>
      <ul class="dots small" style="margin-top:1mm">
        <li>不做診斷，也不替你貼標籤。地圖描述的是常見的模式，不是疾病。</li>
        <li>不取代治療。地圖可以帶去和心理師或醫師討論，但不能代替他們。</li>
        <li>不保證效果。練習是否適合你，需要你自己試、自己觀察。</li>
      </ul>
    </div>`);
  return p1 + p2;
}

function intensityPage(theme) {
  const s = scales.intensity;
  const grad = (i) => {
    // 平靜的藍綠 → 琥珀 → 深紅
    const stops = ['#4f8f7a', '#c99a2e', '#b4452f'];
    const t = i / 10;
    const [a, b, f] = t < 0.5 ? [stops[0], stops[1], t / 0.5] : [stops[1], stops[2], (t - 0.5) / 0.5];
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map((sh) => Math.round(((pa >> sh) & 255) * (1 - f) + ((pb >> sh) & 255) * f));
    return `rgb(${c.join(',')})`;
  };
  const nums = Array.from({ length: 11 }, (_, i) => `<div style="background:${grad(i)}">${i}</div>`).join('');
  const bandColor = [0.5, 2.5, 4.5, 6.5, 8.5, 10];
  const bands = s.bands.map((b, i) => `<div class="band"><div class="lab" style="background:${grad(bandColor[i])}"><b>${b.range}</b><span>${b.name}</span></div>
    <div class="txt"><b>${b.desc}</b><span>${b.body}</span></div></div>`).join('');
  const logRows = Array.from({ length: 7 }, () => '<tr><td></td><td></td><td></td><td></td><td></td></tr>').join('');
  const body = `
    <div class="page-title"><span class="k">${s.no}・VISUAL SCALE</span><h1>${s.title}</h1><p>${s.lead}</p></div>
    <div class="numline">${nums}</div>
    <div class="numline-labels"><span>0　完全平靜</span><span>10　我經歷過最強烈的</span></div>
    <div class="bands">${bands}</div>
    <div class="tip"><b>提醒：</b>${s.tip}</div>
    <div class="sec plain">記錄表</div>
    <table class="log"><thead><tr><th style="width:17%">日期</th><th style="width:33%">情境</th><th style="width:12%">當下分數</th><th style="width:13%">10 分鐘後</th><th>我做了什麼</th></tr></thead><tbody>${logRows}</tbody></table>
    <p class="refs">${s.note}　依據：${track(s.refs)}</p>`;
  return page('', themeVars(theme.color), s.title, body, { id: 'scale-a' });
}

function windowPage(theme) {
  const s = scales.window;
  const zones = s.zones.map((z) => `<div class="zone ${z.key}">
      <div class="name"><b>${z.name}</b><span>${z.tag}</span></div>
      <div><h5>可能的樣子</h5><ul>${z.signs.map((x) => `<li>${x}</li>`).join('')}</ul></div>
      <div><h5>${z.key === 'window' ? '在這裡' : '可以試試'}</h5><ul>${z.helps.map((x) => `<li>${x}</li>`).join('')}</ul></div>
    </div>`).join('');
  const body = `
    <div class="page-title"><span class="k">${s.no}・VISUAL SCALE</span><h1>${s.title}</h1><p>${s.lead}</p></div>
    <figure class="wot-fig">${windowFigure(s)}<figcaption>${s.figure.caption}</figcaption></figure>
    <div class="zones">${zones}</div>
    <div class="where"><b>我現在在哪裡？</b>
      <span><i class="box"></i>上方・過度激發</span><span><i class="box"></i>窗內</span><span><i class="box"></i>下方・低激發</span>
      <span>日期 ________</span></div>
    <div class="card"><b>讓窗變寬的日常</b>
      <p class="small muted" style="margin-top:0.8mm">足夠的睡眠、規律的活動、有可以說話的人，以及在窗內時練習本手冊的技巧，都有助於讓自己更常待在窗內。</p></div>
    <div class="sec plain">記錄表</div>
    <table class="log"><thead><tr><th style="width:17%">日期</th><th style="width:14%">我在哪一區</th><th style="width:31%">當時發生了什麼</th><th>我做了什麼讓自己回到窗內</th></tr></thead>
      <tbody>${Array.from({ length: 5 }, () => '<tr><td></td><td></td><td></td><td></td></tr>').join('')}</tbody></table>
    <p class="refs" style="margin-top:auto">${s.note}　依據：${track(s.refs)}</p>`;
  return page('', themeVars(theme.color), s.title, body, { id: 'scale-b' });
}

function vocabPage(bookTheme) {
  const s = scales.vocab;
  const fams = s.families.map((f) => {
    const n = f.words.length - 1;
    return `<div class="fam" style="--f:${f.color}"><div class="fam-name">${f.name}<small>弱 → 強</small></div>
      <div class="words">${f.words.map((w, i) => `<span class="w${i < n / 3 ? 1 : i < (2 * n) / 3 ? 2 : 3}" style="--k:${Math.round((i / n) * 100)}%">${w}</span>`).join('')}</div></div>`;
  }).join('');
  const body = `
    <div class="page-title"><span class="k">${s.no}・VISUAL SCALE</span><h1>${s.title}</h1><p>${s.lead}</p></div>
    <div class="vocab-steps">${s.steps.map((t, i) => `<div><b>${i + 1}</b>${t}</div>`).join('')}</div>
    <div class="fams">${fams}</div>
    <p class="vocab-hint">每組的詞由弱到強排列，顏色越深、字越粗，代表越強烈。${s.more.text}<a href="${s.more.url}">${s.more.label}</a></p>
    <div class="where"><b>此刻的我：</b><span>身體感覺 ____________</span><span>大類 ________</span><span>細詞 ________</span><span>強度 ____</span></div>
    <p class="refs" style="margin-top:auto">${s.note}　依據：${track(s.refs)}</p>`;
  return page('', themeVars(bookTheme.color), s.title, body, { id: 'scale-c' });
}

function themeTitlePage(theme, { themeIntro, maps }, firstMapPage) {
  const rows = maps.map((m, i) => `<a class="row" href="#map-${m.no}"><span class="no">${m.no}</span><span class="t">${m.title}</span>
      <span class="tag">${m.tagline}</span><span><span class="badge ${m.evidence.level}">${evidenceLevels[m.evidence.level].label}</span></span>
      <span class="pg">p.${firstMapPage + i * 2}</span></a>`).join('');
  const body = `
    <div class="theme-hero"><div class="k">THEME ${theme.id}</div><h1>${theme.name}</h1><p>${themeIntro.lead}</p></div>
    <div class="sec plain">本主題的 ${maps.length} 張地圖</div>
    <div class="toc">${rows}</div>`;
  return page('', themeVars(theme.color), `主題 ${theme.id}`, body, { id: `theme-${theme.id}` });
}

function mapPages(m, theme, built) {
  const signCol = (key, label) => `<div class="col"><h4>${icons[key]}${label}</h4><ul>${m.signs[key].map((s) => `<li><i class="box"></i><span>${s}</span></li>`).join('')}</ul></div>`;
  const nodes = m.cycle.steps.map((s, i) => `<div class="node" style="left:${nodePos[i][0]}%;top:${nodePos[i][1]}%"><span class="n">${i + 1}</span>${s}</div>`).join('');
  const p1 = `
    <header class="map-head">
      <div class="meta"><span>主題 ${theme.id}｜${theme.name}</span><span>地圖 ${m.no}</span></div>
      <h1 aria-level="2">${m.title}</h1><div class="en">${m.en}</div>
      <div class="tagline">${m.tagline}</div>
    </header>
    <div class="sec"><span class="num">1</span>理解</div>
    <div class="understand"><div class="card">${m.understand.text}</div>
      <div class="chips">${m.understand.points.map((p) => `<span class="chip">${p}</span>`).join('')}</div></div>
    <div class="sec"><span class="num">2</span>辨識：它在哪裡出現（勾出符合的）</div>
    <div class="signs">${signCol('body', '身體')}${signCol('thoughts', '想法')}${signCol('actions', '行為')}</div>
    <div class="cycle-card">
      <div class="sec"><span class="num">3</span>觀察循環</div>
      <div class="trigger"><div class="k">觸發點（例）</div><div class="v">${m.cycle.trigger}</div></div>
      <div class="cycle">${cycleSvg(m.no, theme.color)}${nodes}</div>
      <div class="mine my-trigger">我的觸發點：<span class="ln"></span>我卡在第 <span class="ln short"></span> 步</div>
      <div class="why"><b>為什麼會一直重複？</b>${m.cycle.why}</div>
    </div>
    <div class="example"><div class="k">情境範例（虛構）</div><p>${m.example}</p></div>`;
  const p2 = `
    <div class="run-head"><span class="k">地圖 ${m.no}・第 2 頁</span><h2>${m.title}</h2></div>
    <div class="sec"><span class="num">4</span>探索：給自己的提問</div>
    <div class="questions">${m.questions.map((q, i) => `<div class="q"><span class="n">Q${i + 1}</span><span>${q}</span></div>`).join('')}</div>
    <div class="sec"><span class="num">5</span>深化：需要與信念</div>
    <div>
      <div class="needs-row">背後的需要 ${m.needs.map((n) => `<span class="chip">${n}</span>`).join('')}</div>
      <div class="beliefs"><div class="b core"><div class="k">常見的核心信念</div><p>「${m.belief.core}」</p></div>
        <div class="arrow">→</div>
        <div class="b alt"><div class="k">可以試試的替代信念</div><p>「${m.belief.alt}」</p></div></div>
      <div class="mine">我自己的版本：<span class="ln"></span></div>
    </div>
    <div class="sec"><span class="num">6</span>下一步：選一個試一週</div>
    <div class="steps">${m.nextSteps.map((s) => `<div class="step"><i class="box"></i><span>${s}</span></div>`).join('')}</div>
    <div class="bottom">
      <div class="evidence"><div class="top">依據與證據等級 <span class="badge ${m.evidence.level}">${evidenceLevels[m.evidence.level].label}</span></div>
        <p>${m.evidence.note}</p><div class="refs">${track(m.evidence.refs)}</div></div>
      <div class="related"><span class="k">延伸閱讀的地圖</span>${relatedHtml(m.related, built)}</div>
    </div>
    <div class="notes"><div class="head">我的筆記
      <span>日期 <i class="ln"></i></span><span>強度（0–10）<i class="ln" style="width:12mm"></i></span></div>
      <div class="lines"></div></div>
    <div class="closing">「${m.closing}」</div>`;
  return page('map', themeVars(theme.color), m.title, p1, { id: `map-${m.no}` }) + page('map', themeVars(theme.color), m.title, p2);
}

// ---------- 調節工具箱：總覽一頁、每個工具一頁、個人安全計畫一頁 ----------
// 全部用「回到窗內」的綠色；區域只用文字標示
const tbVars = themeVars(toolbox.color);
const zoneText = (t) => {
  const z = toolbox.zones.find((x) => x.key === t.zone);
  return { name: t.zoneLabel || z.name, scale: t.scaleLabel || z.scale };
};
// 內文提到的「工具 06」「地圖 070」也可以點
const xref = (s) => s
  .replace(/工具 (\d\d)(「[^」]+」)?/g, (m, no) => `<a class="xref" href="#tool-${no}">${m}</a>`)
  .replace(/地圖 (\d{3})/g, (m, no) => `<a class="xref" href="#map-${no}">${m}</a>`)
  .replace(/量尺 ([ABC])/g, (m, k) => `<a class="xref" href="#scale-${k.toLowerCase()}">${m}</a>`);
const badge = (lv) => `<span class="badge ${lv}">${evidenceLevels[lv].label}</span>`;
const toolBottom = (t) => `<div class="bottom">
      <div class="evidence"><div class="top">依據與證據等級 ${badge(t.evidence.level)}</div>
        <p>${t.evidence.note}</p><div class="refs">${track(t.evidence.refs)}</div></div>
      <div class="related"><span class="k">相關的地圖</span>${relatedHtml(t.related, built)}</div>
    </div>`;

function toolboxPage(firstToolPage) {
  const tb = toolbox;
  const row = (t, id, pg) => `<a class="tb-row" href="#${id}"><span class="no">${t.no}</span><span class="t">${t.title}</span>
      <span class="tag">${t.brief}</span><span class="time">${t.time}</span><span>${badge(t.evidence.level)}</span><span class="pg">p.${pg}</span></a>`;
  const toolRow = (t) => row(t, `tool-${t.no}`, firstToolPage + tb.tools.indexOf(t));
  const zones = tb.zones.map((z) => `<div class="tb-zone"><div class="zh"><b>${z.name}</b><span>${z.scale}・${z.goal}</span><em>${z.signs}</em></div>
      ${tb.tools.filter((t) => t.zone === z.key || t.also === z.key).map(toolRow).join('')}</div>`).join('');
  const body = `
    <div class="page-title"><span class="k">TOOLBOX</span><h1>${tb.title}</h1><p>${tb.lead}</p></div>
    <div class="tb-steps">${tb.howTo.map(([t, d], i) => `<div><b>${i + 1}</b><span><strong>${t}</strong>${xref(d)}</span></div>`).join('')}</div>
    <div class="tb-zones">${zones}
      <div class="tb-zone"><div class="zh"><b>事先準備</b><span>狀態好的時候先寫好</span></div>
        ${row({ ...tb.safety, no: '＋' }, 'safety-plan', firstToolPage + tb.tools.length)}</div></div>
    <div class="where"><b>對我最有用的工具：</b><span>1 ______________</span><span>2 ______________</span><span>3 ______________</span></div>
    <p class="refs">${tb.note}</p>`;
  return page('', tbVars, tb.title, body, { id: 'tools' });
}

function toolPage(t) {
  const z = zoneText(t);
  const cells = (n) => Array.from({ length: n }, (_, i) => `<i>${i + 1}</i>`).join('');
  const blocks = [
    t.strip && `<div class="strip-wrap"><div class="k">${t.strip.title}</div><div class="strip" style="--n:${t.strip.items.length}">${t.strip.items.map((x) =>
      `<div class="it"><div class="hd">${x.big ? `<span class="big">${x.big}</span>` : ''}<span>${x.head}</span></div><div class="tx">${x.text}</div></div>`).join('')}</div></div>`,
    t.split && `<div class="split">${t.split.map((c) => `<div class="col"><h4>${c.title}</h4><ul>${c.items.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>`,
    t.rhythm && `<div class="rhythm" style="grid-template-columns:${t.rhythm.phases.map((p) => `${p.n}fr`).join(' ')}">${t.rhythm.phases.map((p, i) =>
      `<div class="p${i + 1}" style="--n:${p.n}"><span class="lab">${p.label}</span><div class="cells">${cells(p.n)}</div></div>`).join('')}</div>
      <p class="rhythm-cap">${t.rhythm.caption}</p>`,
    `<ol class="tool-steps">${t.steps.map((x, i) => `<li><span class="n">${i + 1}</span><span>${xref(x)}</span></li>`).join('')}</ol>`,
    t.say && `<div class="say"><b>${t.say.title}</b>${t.say.text}</div>`,
    t.senses && `<table class="senses"><thead><tr><th colspan="2">${t.senses.title}</th><th>我的</th></tr></thead><tbody>${t.senses.items.map((x) =>
      `<tr><td>${x.sense}</td><td class="eg">${x.eg}</td><td></td></tr>`).join('')}</tbody></table>`,
    t.variant && `<div class="variant"><b>${t.variant.title}</b>${t.variant.text}</div>`,
  ].filter(Boolean).join('');
  const body = `
    <header class="map-head tool-head">
      <div class="meta"><span>調節工具 ${t.no}｜${z.name}（${z.scale}）</span><span>大約 ${t.time}・${t.where}</span></div>
      <h1 aria-level="2">${t.title}</h1><div class="en">${t.en}</div>
      <div class="tagline">${t.tagline}</div>
    </header>
    <div class="tool-when"><span class="k">什麼時候用</span>${t.when.map((w) => `<span class="chip">${w}</span>`).join('')}</div>
    <div class="sec"><span class="num">1</span>怎麼做</div>
    ${blocks}
    <div class="sec"><span class="num">2</span>為什麼有用</div>
    <div class="tool-why"><div class="why">${xref(t.why)}</div><div class="caution"><b>注意</b>${xref(t.caution)}</div></div>
    <div class="sec"><span class="num">3</span>試用紀錄</div>
    <p class="try-note">${xref('做之前和做之後，用量尺 A（0–10）各打一次分數。降 1–2 分就算有幫助；試了幾次都沒感覺，就換一個工具。')}</p>
    <table class="log"><thead><tr><th style="width:17%">日期</th><th style="width:13%">做之前</th><th style="width:13%">做之後</th><th>我注意到</th></tr></thead>
      <tbody>${'<tr><td></td><td></td><td></td><td></td></tr>'.repeat(3)}</tbody></table>
    ${toolBottom(t)}
    <div class="closing">「${t.closing}」</div>`;
  return page('tool', tbVars, t.title, body, { id: `tool-${t.no}` });
}

function safetyPage() {
  const s = toolbox.safety;
  const hot = howToUse.hotlines.map(([n, d]) => `<span><b>${n}</b>${d}</span>`).join('');
  const steps = s.steps.map((x, i) => `<div class="sp">
      <div class="sp-h"><span class="n">${i + 1}</span><b>${x.title}</b></div>
      <p>${x.prompt}${x.eg ? `<span class="eg">例如：${x.eg}</span>` : ''}</p>
      ${x.hotlines ? `<div class="sp-hot">${hot}</div><div class="ln"><span>我的心理師或醫師</span></div><div class="ln"><span>最近的急診</span></div>`
    : '<div class="ln"></div><div class="ln"></div>'}</div>`).join('');
  const body = `
    <header class="map-head tool-head">
      <div class="meta"><span>調節工具箱｜事先準備</span><span>${s.time}・${s.where}</span></div>
      <h1 aria-level="2">${s.title}</h1><div class="en">${s.en}</div>
      <div class="tagline">${s.tagline}</div>
    </header>
    <p class="sp-intro">${s.intro}</p>
    <div class="sp-urgent">${s.urgent}</div>
    <div class="sp-grid">${steps}</div>
    <div class="sp-reason"><div class="sp-h"><span class="n">♡</span><b>${s.reason.title}</b><span class="p">${s.reason.prompt}</span></div><div class="ln"></div><div class="ln"></div></div>
    <p class="try-note">${s.keep}</p>
    ${toolBottom(s)}
    <div class="closing">「${s.closing}」</div>`;
  return page('tool', tbVars, s.title, body, { id: 'safety-plan' });
}

function referencesPages(theme) {
  const list = [...usedRefs].map((k) => references[k].apa)
    .sort((a, b) => a.replace(/<[^>]+>/g, '').localeCompare(b.replace(/<[^>]+>/g, ''), 'en'));
  const PER_PAGE = 22;
  const chunks = [];
  for (let i = 0; i < list.length; i += PER_PAGE) chunks.push(list.slice(i, i + PER_PAGE));
  const head = (cont) => `<div class="page-title"><span class="k">REFERENCES</span><h1${cont ? ' role="none"' : ''}>參考文獻${cont ? '（續）' : ''}</h1>
      ${cont ? '' : '<p>以下為本手冊引用的文獻（APA 第 7 版格式），皆已核對作者、年份與出處。</p>'}</div>`;
  return chunks.map((part, i) =>
    page('', themeVars(theme.color), '參考文獻', `${head(i > 0)}<div class="reflist">${part.map((r) => `<p>${r}</p>`).join('')}</div>`,
      { id: i === 0 ? 'refs' : '' })).join('');
}

// 目錄：前面的章節、12 個主題和每張地圖都可以點，跳到那一頁
const TOC_PAGES = 2;
function tocPages(bookTheme, themeParts) {
  const link = (id, label, cls = '') => `<a class="tl ${cls}" href="#${id}"><span class="lb">${label}</span><i></i><span class="pg">${pageOf[id]}</span></a>`;
  const front = `<div class="toc-front">
      ${link('howto', '怎麼使用這本手冊')}${link('theory', '理論基礎')}
      ${link('scale-a', `${scales.intensity.no}　${scales.intensity.title}`)}${link('scale-b', `${scales.window.no}　${scales.window.title}`)}
      ${link('scale-c', `${scales.vocab.no}　${scales.vocab.title}`)}${link('tools', toolbox.title)}
      ${link('safety-plan', toolbox.safety.title)}${link('refs', '參考文獻')}</div>`;
  const block = ({ theme, part }) => `<div class="toc-theme" style="${themeVars(theme.color)}">
      <a class="th" href="#theme-${theme.id}"><span class="id">${theme.id}</span><span class="lb">${theme.name}</span><i></i><span class="pg">${pageOf[`theme-${theme.id}`]}</span></a>
      <div class="tm" style="grid-template-rows: repeat(${Math.ceil(part.maps.length / 2)}, auto)">${part.maps.map((m) => link(`map-${m.no}`, `<b>${m.no}</b>${m.title}`)).join('')}</div></div>`;
  const half = Math.ceil(themeParts.length / 2);
  const head = (cont) => `<div class="page-title"><span class="k">CONTENTS</span><h1${cont ? ' role="none"' : ''}>目錄${cont ? '（續）' : ''}</h1>
      ${cont ? '' : '<p>在電子檔中，點一下標題或頁碼，就會跳到那一頁；每頁頁尾左邊的書名可以帶你回到這裡。</p>'}</div>`;
  return page('toc-page', themeVars(bookTheme.color), '目錄', `${head(false)}${front}
      <div class="toc-themes">${themeParts.slice(0, half).map(block).join('')}</div>`, { id: 'toc' })
    + page('toc-page', themeVars(bookTheme.color), '目錄', `${head(true)}
      <div class="toc-themes">${themeParts.slice(half).map(block).join('')}</div>`);
}

// ---------- assemble ----------
const bookTheme = { color: book.color };
const built = new Set(parts.flatMap((p) => p.maps.map((m) => m.no)));
const themeParts = parts.map((part) => ({ part, theme: themes.find((t) => t.id === part.themeIntro.id) }));

const cover = coverPage(bookTheme);
const tocAfter = pageNo; // 目錄放在封面之後；先保留頁碼，等其他頁面排好再回填
pageNo += TOC_PAGES;
let rest = [howToPage(bookTheme), theoryPages(bookTheme),
  intensityPage(bookTheme), windowPage(bookTheme), vocabPage(bookTheme)].join('');
rest += toolboxPage(pageNo + 2) + toolbox.tools.map(toolPage).join('') + safetyPage();
for (const { part, theme } of themeParts) {
  rest += themeTitlePage(theme, part, pageNo + 2);
  rest += part.maps.map((m) => mapPages(m, theme, built)).join('');
}
rest += referencesPages(bookTheme);
const lastPage = pageNo;
pageNo = tocAfter;
const toc = tocPages(bookTheme, themeParts);
if (pageNo !== tocAfter + TOC_PAGES) throw new Error(`TOC_PAGES should be ${pageNo - tocAfter}`);
pageNo = lastPage;
let sections = cover + toc + rest;

const css = await readFile(path.join(root, 'src/styles.css'), 'utf8');
const fontCss = [
  'noto-sans-tc/400.css', 'noto-sans-tc/500.css', 'noto-sans-tc/700.css',
  'noto-serif-tc/600.css', 'noto-serif-tc/700.css',
].map((f) => `<link rel="stylesheet" href="../node_modules/@fontsource/${f}">`).join('\n');

// PDF 書籤只收章節、主題和地圖：其他小標題不進書籤
sections = sections.replace(/<h([2-6])(?=[\s>])/g, '<h$1 role="none"');

const html = `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8">
<title>${book.title}｜${book.subtitle}（${book.edition}）</title>
${fontCss}
<style>${css}</style></head><body>${sections}</body></html>`;

await mkdir(dist, { recursive: true });
const htmlPath = path.join(dist, 'book.html');
await writeFile(htmlPath, html);

const browser = await chromium.launch();
const pg = await browser.newPage();
await pg.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
await pg.evaluate(() => document.fonts.ready);

// 檢查是否有內容超出頁面
const overflow = await pg.evaluate(() => [...document.querySelectorAll('.page')].flatMap((p, i) => {
  const box = p.getBoundingClientRect();
  const bottomLimit = box.bottom - 13 * 3.7795; // 底部頁尾區
  return [...p.querySelectorAll('.page > *:not(.footer):not(.art)')]
    .filter((el) => el.getBoundingClientRect().bottom > bottomLimit + 0.5)
    .map((el) => `page ${i + 1}: ${el.className || el.tagName} overflows by ${(el.getBoundingClientRect().bottom - bottomLimit).toFixed(1)}px`);
}));
if (overflow.length) console.warn('⚠ overflow\n' + overflow.join('\n'));

await pg.pdf({ path: path.join(dist, PDF_NAME), format: 'A4', printBackground: true, preferCSSPageSize: true, outline: true, tagged: true });

if (process.argv.includes('--png')) {
  await mkdir(path.join(dist, 'png'), { recursive: true });
  const pages = await pg.$$('.page');
  for (let i = 0; i < pages.length; i++) {
    await pages[i].screenshot({ path: path.join(dist, 'png', `p${String(i + 1).padStart(2, '0')}.png`) });
  }
}
await browser.close();
console.log(`✓ ${pageNo} pages → dist/${PDF_NAME}`);
