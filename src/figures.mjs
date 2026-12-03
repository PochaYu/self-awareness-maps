// 示意圖：PDF 和網頁版共用，產生內嵌的 SVG 字串。
// SVG 裡只放形狀和文字；顏色、字型交給各自的 CSS（都寫在 .wot 底下）。

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r = (v) => Math.round(v * 10) / 10;

// 讓線平滑地通過每一個點（Catmull-Rom 換算成三次貝茲曲線）
function smoothPath(pts) {
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    d += ` C${r(p1[0] + (p2[0] - p0[0]) / 6)} ${r(p1[1] + (p2[1] - p0[1]) / 6)}`
      + ` ${r(p2[0] - (p3[0] - p1[0]) / 6)} ${r(p2[1] - (p3[1] - p1[1]) / 6)} ${r(p2[0])} ${r(p2[1])}`;
  }
  return d;
}

// 寬版給 PDF 和電腦；窄版給手機，字一樣大但畫面變窄，所以拿掉各區的小字說明
const LAYOUTS = {
  wide: { w: 720, h: 200, lw: 118, fs: 13, subs: true },
  narrow: { w: 380, h: 228, lw: 86, fs: 13, subs: false },
};

// 激發程度隨時間的變化。t：時間（0–1）；v：0 是窗的中線，±1 是窗的上下緣，負值往上（過度激發），正值往下（低激發）
const CURVE = [[0, 0.05], [0.07, -0.35], [0.13, 0.3], [0.19, -0.05], [0.25, 1.25], [0.31, 1.72], [0.37, 1.2], [0.43, 0.15],
  [0.5, -0.35], [0.56, 0.15], [0.62, -1.25], [0.68, -1.72], [0.74, -1.2], [0.8, -0.1], [0.88, 0.35], [1, 0]];
const TRIGGERS = [{ at: 3, above: true }, { at: 9, above: false }];  // 觸發點在 CURVE 的第幾個點，標籤放上面或下面
const RETURNS = [{ zone: 'hypo', t: 0.45, from: 1.8, to: 0.55 }, { zone: 'hyper', t: 0.81, from: -1.8, to: -0.55 }];

export function windowFigure(scale, layout = 'wide') {
  const { w, h, lw, fs, subs } = LAYOUTS[layout];
  const f = scale.figure;
  const zoneName = Object.fromEntries(scale.zones.map((z) => [z.key, z.name]));
  const bandH = h * 0.28, y1 = bandH, y2 = h - bandH;          // 窗的上緣、下緣
  const yc = (y1 + y2) / 2, half = (y2 - y1) / 2;
  const X = (t) => lw + (w - 10 - lw) * t, Y = (v) => yc + v * half;
  const pts = CURVE.map(([t, v]) => [X(t), Y(v)]);
  const sz = { name: r(fs * 1.15), small: r(fs * 0.92) };

  const bands = [['hyper', 0, y1], ['window', y1, y2], ['hypo', y2, h]];
  const bandRects = bands.map(([k, a, b]) => `<rect class="band ${k}" x="0" y="${r(a)}" width="${w}" height="${r(b - a)}"/>`).join('');
  const edges = [y1, y2].map((y) => `<line class="edge" x1="0" y1="${r(y)}" x2="${w}" y2="${r(y)}"/>`).join('');
  const labels = bands.map(([k, a, b]) => {
    const cy = (a + b) / 2;
    if (!subs) return `<text class="name ${k}" x="12" y="${r(cy + fs * 0.4)}" font-size="${sz.name}">${esc(zoneName[k])}</text>`;
    return `<text class="name ${k}" x="12" y="${r(cy - 2)}" font-size="${sz.name}">${esc(zoneName[k])}</text>`
      + `<text class="sub" x="12" y="${r(cy + fs * 1.15)}" font-size="${sz.small}">${esc(f.bands[k])}</text>`;
  }).join('');

  const triggers = TRIGGERS.map(({ at, above }) => {
    const [x, y] = pts[at];
    return `<circle class="dot" cx="${r(x)}" cy="${r(y)}" r="4"/>`
      + `<text class="trig" x="${r(x)}" y="${r(above ? y - 10 : y + 10 + sz.small * 0.8)}" font-size="${sz.small}" text-anchor="middle">${esc(f.trigger)}</text>`;
  }).join('');

  // 回到窗內的箭頭，畫在回程那段線的右邊；文字靠近箭頭尾端（還在窗外的那一段）
  const returns = RETURNS.map(({ zone, t, from, to }) => {
    const x = X(t), ya = Y(from), yb = Y(to), dir = Math.sign(yb - ya), head = 7;
    const ly = Y(from + (to - from) * 0.25) + fs * 0.36;
    return `<line class="back" x1="${r(x)}" y1="${r(ya)}" x2="${r(x)}" y2="${r(yb - dir * head)}"/>`
      + `<polygon class="back-head" points="${r(x)},${r(yb)} ${r(x - 4.5)},${r(yb - dir * head)} ${r(x + 4.5)},${r(yb - dir * head)}"/>`
      + `<text class="act" x="${r(x + 7)}" y="${r(ly)}" font-size="${fs}">${esc(f.back[zone])}</text>`;
  }).join('');

  const clip = `wot-clip-${layout}`;
  return `<svg class="wot ${layout}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${scale.title}示意圖：${f.caption}`)}">`
    + `<defs><clipPath id="${clip}"><rect width="${w}" height="${h}" rx="10"/></clipPath></defs>`
    + `<g clip-path="url(#${clip})">${bandRects}${edges}</g>${labels}`
    + `<text class="time" x="${w - 10}" y="${r(h - 8)}" font-size="${sz.small}" text-anchor="end">${esc(f.time)}</text>`
    + `<path class="curve" d="${smoothPath(pts)}"/>${triggers}${returns}</svg>`;
}
