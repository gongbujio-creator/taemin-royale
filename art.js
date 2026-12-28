// 캐릭터와 몬스터 그림은 img 폴더의 강태민 RPG·브롤 도트이고, 나머지는 코드로 그립니다. 코드 그림은 가로 ±50, 발끝이 y=0, 머리가 y=-100 근처인 상자에 그립니다.
const INK = '#2B1D13', TEAM = [{c: '#2f74d8', d: '#1c4c9c', l: '#8fc0ff'}, {c: '#dc3b30', d: '#9a201c', l: '#ffab98'}];
const P = (g, d, f, w = 4, s = INK) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (w) { g.strokeStyle = s; g.lineWidth = w; g.stroke(p); } };
const O = (g, x, y, rx, ry, f, w = 4, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry ?? rx, rot, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } };
const eyes = (g, x, y, gap, r, brow) => {
  for (const s of [-1, 1]) {
    O(g, x + s * gap, y, r, r, '#fff', 3); O(g, x + s * gap + r * .25, y + r * .1, r * .5, r * .55, INK, 0);
    O(g, x + s * gap + r * .05, y - r * .2, r * .2, r * .2, '#fff', 0);
    if (brow) P(g, `M${x + s * (gap + r)} ${y - r - brow}L${x + s * (gap - r)} ${y - r + brow * .4}`, 0, 5);
  }
};
const feet = (g, x, f, w = 11) => { O(g, -x, -5, w, 7, f); O(g, x, -5, w, 7, f); };
const PICS = ['u01','u04','u05','u06','u07','u08','u09','u13','u14','u15','u16','u17','u18','u19','u20','u21','u22','u23','u24','u25','u26','u27','u28','u29','u30','slime','bee','ghost','garg','kmush'];
const IMG = {};
const loadArt = onStep => Promise.all(PICS.map(k => new Promise(ok => { const m = IMG[k] = new Image(); m.onload = m.onerror = () => { onStep(); ok(); }; m.src = `img/${k}.webp`; }))).then(() => { for (const k in MINIS) IMG[k] = IMG[MINIS[k].art]; });
const ART = {
  bus(g) {
    for (const x of [-32, 30]) { O(g, x, -12, 13, 13, '#3a3340'); O(g, x, -12, 5, 5, '#dfe7ee', 0); }
    P(g, 'M-54 -16V-62Q-54 -74 -42 -74H44Q54 -74 56 -58L58 -16Z', '#ff7fa8'); P(g, 'M-54 -34H57V-26H-54Z', '#fff', 0); for (const x of [-46, -22, 2]) P(g, `M${x} -64h18v20h-18Z`, '#bfe3ff', 3.5); P(g, 'M28 -64H48L52 -42H28Z', '#bfe3ff', 3.5);
    for (const x of [-32, 30]) { O(g, x, -12, 13, 13, '#3a3340'); O(g, x, -12, 5, 5, '#dfe7ee', 0); } O(g, 54, -22, 5, 5, '#ffd23f', 3); P(g, 'M-6 -80C-24 -92 -16 -106 -6 -98C4 -106 12 -92 -6 -80Z', '#ff3f6c');
  },
  storm(g) { for (const [x, y, r, c] of [[6, -56, 34, '#ffd23f'], [-34, -22, 18, '#b48cff'], [34, -14, 15, '#7fdcff']]) star(g, x, y, r, c, 4); P(g, 'M-14 -84L-30 -100M-44 -40L-56 -54', 0, 5, '#b48cff'); eyes(g, 6, -56, 7, 4.5); },
  frog(g) {
    O(g, -32, -8, 18, 9, '#5fae48'); O(g, 32, -8, 18, 9, '#5fae48'); O(g, 0, -30, 42, 30, '#6fc455'); O(g, 0, -20, 29, 19, '#e6f7c4', 0); for (const s of [-1, 1]) { O(g, s * 22, -64, 16, 16, '#6fc455'); O(g, s * 22, -65, 10, 10, '#fff', 3); O(g, s * 22 + 2, -64, 5, 6, INK, 0); O(g, s * 30, -40, 6, 4, '#ff9db0', 0); } P(g, 'M-24 -40Q0 -22 24 -40', 0, 5);
  },
  snow(g) {
    P(g, 'M0 -104L26 -70H14L36 -42H20L44 -12H-44L-20 -42H-36L-14 -70H-26Z', '#3f9f62'); P(g, 'M-9 -12H9V2H-9Z', '#8a5a34'); P(g, 'M-14 -70Q0 -62 14 -70M-20 -42Q0 -32 20 -42', 0, 5, '#fff'); star(g, 0, -104, 13, '#ffd23f', 3); for (const [x, y, c] of [[-14, -26, '#ff4a55'], [12, -52, '#7fdcff'], [18, -24, '#ffd23f'], [-8, -56, '#ff4a55']]) O(g, x, y, 5, 5, c, 2.5);
  },
  side(g, t) {      // 종탑
    P(g, 'M-30 0L-25 -12H25L30 0Z', '#cfc4b2'); P(g, 'M-19 -10V-64H19V-10Z', '#fff3dc'); P(g, 'M-19 -22H19M-19 -36H19M-19 -50H19M-8 -10V-22M8 -22V-36M-8 -36V-50M8 -50V-64', 0, 2, '#e0c9a4'); P(g, 'M-7 -10V-26Q0 -34 7 -26V-10Z', t.c, 3);
    P(g, 'M-25 -64H25V-70H-25Z', t.d, 3); P(g, 'M-20 -70V-92H-14V-70ZM20 -70V-92H14V-70Z', '#fff3dc', 3); P(g, 'M-11 -72Q-9 -76 -8 -82Q-6 -90 0 -90Q6 -90 8 -82Q9 -76 11 -72Z', '#ffd23f', 3.5); O(g, 0, -70, 4, 3.5, '#f5a81c', 2.5); P(g, 'M-32 -91L0 -116L32 -91Z', t.c); P(g, 'M-14 -96L0 -107L6 -102L-6 -93Z', t.l, 0);
  },
  king(g, t) {      // 충렬고 본관
    P(g, 'M-58 0V-56H58V0Z', '#fff3dc'); P(g, 'M-63 -56H63V-65H-63Z', t.c); P(g, 'M-50 -48h12v13h-12ZM-34 -48h12v13h-12ZM22 -48h12v13h-12ZM38 -48h12v13h-12ZM-50 -25h12v13h-12ZM-34 -25h12v13h-12ZM22 -25h12v13h-12ZM38 -25h12v13h-12Z', '#7ec8ff', 3);
    P(g, 'M-17 0V-90H17V0Z', '#ffe7bd'); P(g, 'M-24 -89L0 -110L24 -89Z', t.c); O(g, 0, -75, 11, 11, '#fff', 3.5); P(g, 'M0 -75V-82M0 -75H5', 0, 3); P(g, 'M-10 0V-22H10V0ZM0 0V-22', t.d, 3); P(g, 'M-23 -52H23V-37H-23Z', '#fff', 3);
    P(g, 'M0 -110V-128', 0, 4); P(g, 'M0 -128L20 -122L0 -115Z', t.c, 3);
  }
};
function star(g, x, y, r, f, w = 3) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.571 + i * .6283, q = i % 2 ? r * .48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.fillStyle = f; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } }
const _cache = {}, SC = 2, KEEP = {willReadFrequently: true};       // KEEP: 그래픽 메모리가 아닌 곳에 둠. 휴대폰이 앱을 오갈 때 그래픽 메모리를 비워도 그림이 남음
// 코드로 그린 그림을 원본 도트와 어울리게 굵은 점으로 바꿉니다.
function dots(k, team, unit = 2) {
  const n = Math.round(260 / unit), c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', {willReadFrequently: true}); g.scale(n / 260, n / 260); g.lineJoin = g.lineCap = 'round'; g.translate(130, 220); g.scale(1.65, 1.65); ART[k](g, TEAM[Math.max(0, team)]);
  const d = g.getImageData(0, 0, n, n); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 120 ? 255 : 0; g.putImageData(d, 0, 0);
  return c;
}
function sprite(k, team = 0) {     // 가로세로 260 기준(실제는 SC배), 발끝은 (130, 220). 전장에서는 팀 색 테두리를 두릅니다.
  const id = k + team;
  if (_cache[id]) return _cache[id];
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = 260 * SC; const g = c.getContext('2d', KEEP); g.scale(SC, SC); return [c, g]; };
  const [c, g] = make(), m = IMG[k];
  if (m) { if (m.naturalWidth) { const h = 165, w = h * m.naturalWidth / m.naturalHeight; g.imageSmoothingEnabled = m.naturalHeight > 100; g.imageSmoothingQuality = 'high'; g.drawImage(m, 130 - w / 2, 220 - h, w, h); } }
  else { g.imageSmoothingEnabled = false; g.drawImage(dots(k, team), 0, 0, 260, 260); if (k === 'king') { g.fillStyle = INK; g.font = '20px Jua,sans-serif'; g.textAlign = 'center'; g.fillText('충렬고', 130, 220 - 66); } }
  if (DEF[k].tower || DEF[k].spell || team < 0) return _cache[id] = c;
  const [o, q] = make(), [t, p] = make();
  p.drawImage(c, 0, 0, 260, 260); p.globalCompositeOperation = 'source-in'; p.fillStyle = TEAM[team].c; p.fillRect(0, 0, 260, 260);
  for (let i = 0; i < 12; i++) q.drawImage(t, Math.cos(i * .5236) * 4, Math.sin(i * .5236) * 4, 260, 260);
  q.drawImage(c, 0, 0, 260, 260);
  return _cache[id] = o;
}
// 카드 얼굴: [가로 중심, 위쪽, 높이]를 그림 크기에 대한 비율로 적습니다.
const FACE = {u01:[.5,-.02,.34],u04:[.5,-.02,.4],u05:[.52,-.02,.34],u06:[.52,-.02,.38],u07:[.5,-.02,.37],u08:[.56,-.04,.88],u09:[.5,-.02,.4],u13:[.5,-.03,.56],u14:[.47,-.03,.56],u15:[.55,-.02,.84],u16:[.5,.02,.42],u17:[.5,-.02,.42],u18:[.5,-.02,.36],u19:[.5,-.03,.4],u20:[.48,-.03,.58],u21:[.5,-.02,.58],u22:[.5,-.02,.42],u23:[.5,-.03,.64],u24:[.5,-.02,.42],u25:[.55,-.02,.34],u26:[.5,-.03,.42],u27:[.5,-.02,.34],u28:[.47,.02,.62],u29:[.47,.04,.62],u30:[.56,-.04,.88],slime:[.5,.05,1.12],bee:[.47,-.02,1.1],ghost:[.5,-.06,1.05],garg:[.42,-.05,.95],kmush:[.5,-.06,.98]};
const _url = {};
function spriteUrl(k) {
  if (_url[k]) return _url[k];
  const w = 200, h = 250, c = document.createElement('canvas'), g = c.getContext('2d'), m = IMG[k]; c.width = w; c.height = h;
  if (m && !m.naturalWidth) return '';
  g.fillStyle = '#ffffff1c'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w / 2, h * .45); g.arc(w / 2, h * .45, 300, i * .5236, i * .5236 + .26); g.fill(); }
  if (m) { const [x, y, z] = FACE[k], H = m.naturalHeight, f = h / (z * H); g.imageSmoothingEnabled = H > 100; g.imageSmoothingQuality = 'high'; g.drawImage(m, w / 2 - x * m.naturalWidth * f, -y * H * f, m.naturalWidth * f, H * f); }
  else { g.imageSmoothingEnabled = false; g.drawImage(dots(k, 0), -30, -50, 260, 260); }
  return _url[k] = c.toDataURL('image/webp', .92);
}

function tree(g, x, y, s, kind) {
  g.save(); g.translate(x, y); g.scale(s, s);
  O(g, 5, 0, 17, 6, 'rgba(30,60,30,.25)', 0);
  P(g, 'M-3 0L-2 -16H3L4 0Z', '#6d4429', 0);
  if (kind) {
    const [a, b, c] = kind === 1 ? ['#e8779f', '#ff9dbd', '#ffd0de'] : ['#f08fb0', '#ffb6cd', '#fff0f4'];
    O(g, 0, -24, 17, 15, a, 0); O(g, -3, -27, 14, 12, b, 0); O(g, -6, -31, 7, 5, c, 0);
  } else {
    O(g, 0, -20, 17, 13, '#3f8f4f', 0); O(g, -2, -25, 14, 11, '#57ab5b', 0); O(g, -5, -30, 7, 5, '#86cf74', 0);
  }
  g.restore();
}
// 움직이지 않는 전장 배경. v는 {w,h,s,sy,ox,oy}
function drawField(g, v) {
  const X = x => v.ox + x * v.s, Y = y => v.oy + y * v.sy, s = v.s;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#6DB85C'; g.fillRect(0, 0, v.w, v.h);
  const river = () => {
    const y0 = Y(RIVER[0]), h = (RIVER[1] - RIVER[0]) * v.sy, l = g.createLinearGradient(0, y0, 0, y0 + h);
    l.addColorStop(0, '#4a9fe0'); l.addColorStop(.3, '#6fbdf2'); l.addColorStop(1, '#a9defc');
    g.fillStyle = '#4f8f45'; g.fillRect(0, y0 - s * .16, v.w, h + s * .32); g.fillStyle = l; g.fillRect(0, y0 + s * .12, v.w, h - s * .12);
  };
  g.fillStyle = '#fffdf8'; g.beginPath(); g.roundRect(X(-.35), Y(-.6), W * s + .7 * s, H * v.sy + 1.2 * v.sy, s * .7); g.fill();
  g.fillStyle = '#8FD07A'; g.beginPath(); g.roundRect(X(-.1), Y(-.35), W * s + .2 * s, H * v.sy + .7 * v.sy, s * .5); g.fill();
  g.fillStyle = '#86c871';
  for (let y = 0; y < H; y++) for (let x = y % 2; x < W; x += 2) g.fillRect(X(x), Y(y), s + .5, v.sy + .5);
  g.lineCap = 'round'; g.lineJoin = 'round';     // 길
  for (const [w, c] of [[2.45, '#fffdf8'], [2.1, '#e08a63']]) {
    g.strokeStyle = c; g.lineWidth = w * s; g.beginPath();
    for (const b of BRIDGES) { g.moveTo(X(b), Y(3.4)); g.lineTo(X(b), Y(26.6)); }
    for (const y of [3.4, 26.6]) { g.moveTo(X(BRIDGES[0]), Y(y)); g.lineTo(X(BRIDGES[1]), Y(y)); }
    g.stroke();
  }
  for (let i = 0; i < 90; i++) {                 // 풀과 꽃
    const x = rnd() * W, y = rnd() * H; if (Math.abs(y - 15) < 1.8) continue;
    if (i % 5) P(g, `M${X(x)} ${Y(y)}l${-s * .12} ${-s * .3}M${X(x)} ${Y(y)}l${s * .02} ${-s * .38}M${X(x)} ${Y(y)}l${s * .15} ${-s * .28}`, 0, s * .06, '#5fa552');
    else O(g, X(x), Y(y), s * .16, s * .1, '#fff4a8', 0);
  }
  river();
  for (const b of BRIDGES) {
    const x = X(b - 1.5), y = Y(13.55), w = 3 * s, h = 2.9 * v.sy;
    g.fillStyle = 'rgba(20,50,70,.35)'; g.fillRect(x + s * .2, y + s * .3, w, h);
    g.fillStyle = '#d8cfc0'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#c7bcab' : '#d8cfc0'; g.fillRect(x, y + i * h / 6, w, h / 6); g.fillStyle = '#a89a88'; g.fillRect(x, y + i * h / 6, w, s * .05); }
    for (const e of [0, 1]) { g.fillStyle = '#8f8273'; g.fillRect(x + e * (w - s * .3), y, s * .3, h); g.fillStyle = '#efe8da'; g.fillRect(x + e * (w - s * .3), y, s * .12, h); for (const q of [0, .5, 1]) O(g, x + e * (w - s * .3) + s * .15, y + q * h, s * .24, s * .2, '#efe8da', s * .05); }
  }
  const T = [];
  for (let y = -3; y < H + 6; y += 1.15) for (let x = -Math.ceil(v.ox / s) - 1; x < W + v.ox / s + 2; x += 1.5) {
    const px = x + rnd() * .9, py = y + rnd() * .8, q = rnd(), z = .9 + rnd() * .5;
    if (px > -1.1 && px < W + 1.1 && py > -.9 && py < H + 1.6) continue;
    if (py > 13 && py < 16.9) continue;
    T.push([px, py, z, q < .62 ? 0 : q < .84 ? 1 : 2]);
  }
  for (const [x, y, z, k] of T) tree(g, X(x), Y(y), s / 24 * z * 1.25, k);
}

// 첫 화면. 바다에 떠 있는 학교 섬을 낮은 해상도로 그려 도트처럼 보이게 합니다.
const SEASON = [['#e8779f', '#ff9dbd', '#ffd0de', '#8FD07A'], ['#3f8f4f', '#57ab5b', '#86cf74', '#7fcb62'], ['#c9552a', '#ee8a34', '#ffc35c', '#c9c06a'], ['#9fb9cc', '#d5e6f1', '#ffffff', '#e6f0f5']];
function rock(g, x, y, s) { P(g, `M${x - 20 * s} ${y + 8 * s}l${5 * s} ${-15 * s} ${13 * s} ${-6 * s} ${15 * s} ${5 * s} ${8 * s} ${14 * s}z`, '#8d9aa8', 0); P(g, `M${x - 15 * s} ${y - 7 * s}l${13 * s} ${-6 * s} ${15 * s} ${5 * s} ${-13 * s} ${5 * s}z`, '#b9c4ce', 0); P(g, `M${x - 21 * s} ${y + 8 * s}h${42 * s}`, 0, 2.5 * s, '#d8f4ff'); }
function drawSea(c, top) {         // top: 첫 화면에서 수평선의 높이. 없으면 바다만
  const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
  const q = 2.4; c.width = Math.ceil(w / q); c.height = Math.ceil(h / q); const g = c.getContext('2d'); g.scale(1 / q, 1 / q); g.lineCap = 'round';
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, m = w / 2, e = Math.min(w, 500) / 2, y0 = top || 0;
  if (top) {
    let k = g.createLinearGradient(0, 0, 0, top); k.addColorStop(0, '#2f9ff0'); k.addColorStop(.6, '#7fd0fb'); k.addColorStop(1, '#d9f5ff'); g.fillStyle = k; g.fillRect(0, 0, w, top);
    const cloud = (x, y, s) => { for (const [dy, col] of [[5, '#b9e2f7'], [0, '#ffffff']]) for (const [cx, cy, r] of [[-34, 6, 15], [-14, -4, 21], [12, -9, 25], [36, 5, 17]]) O(g, x + cx * s, y + (cy + dy) * s, r * s, r * s * .8, col, 0); };
    cloud(m - e * .78, top * .5, 1); cloud(m + e * .8, top * .4, 1.15); cloud(m - e * .3, top * .84, .6); cloud(m + e * .5, top * .8, .5); if (w > 700) { cloud(w * .1, top * .3, 1.5); cloud(w * .9, top * .62, 1.6); }
    k = g.createLinearGradient(0, top, 0, h); k.addColorStop(0, '#5fd3ee'); k.addColorStop(.35, '#25a5de'); k.addColorStop(1, '#0f6fb0'); g.fillStyle = k; g.fillRect(0, top, w, h - top);
    g.fillStyle = '#ffffff90'; g.fillRect(0, top, w, 2.4);
  }
  for (let i = 0; i < w * (h - y0) / 5200; i++) { const t = rnd(), x = rnd() * w, y = y0 + 8 + t * (h - y0), l = (8 + rnd() * 20) * (top ? .5 + t : 1); P(g, `M${x} ${y}q${l / 2} ${-4} ${l} 0`, 0, 2.4, rnd() < .5 ? '#ffffff38' : '#0a4f7c26'); }
  if (!top) for (const [x, y, s] of [[-.8, .36, 1.1], [-.92, .42, .5], [.9, .45, .9], [.84, .61, .7], [-.93, .63, .55]]) rock(g, m + x * e, y * h, s);
}
function drawIsle(c, stage) {      // 가로세로 360 기준. 수평선은 HORIZON
  c.width = c.height = 300; const g = c.getContext('2d'); g.scale(300 / 360, 300 / 360); g.lineJoin = g.lineCap = 'round';
  const [t1, t2, t3, grass] = SEASON[stage % 4], tr = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); P(g, 'M-4 0L-3 -22H4L5 0Z', '#6d4429', 2); O(g, 0, -34, 27, 21, t1, 2.5); O(g, -4, -39, 21, 15, t2, 0); O(g, -9, -45, 10, 7, t3, 0); g.restore(); };
  O(g, 180, 274, 178, 80, '#ffffff66', 0); O(g, 180, 270, 170, 76, '#8fe3f5', 0); O(g, 180, 267, 163, 71, '#c99a5b', 0); O(g, 180, 259, 163, 71, '#f6dfa6', 0); O(g, 180, 251, 146, 60, grass, 0);
  P(g, 'M180 214Q176 250 180 296', 0, 30, '#ecc98e');
  const put = (k, team, x, y, s) => g.drawImage(dots(k, team, 1.3), x - 130 * s, y - 220 * s, 260 * s, 260 * s);
  tr(78, 204, 1); tr(282, 204, 1); tr(48, 226, 1.1); tr(312, 226, 1.1); put('king', 0, 180, 226, .86); P(g, 'M147 155H213V175H147Z', '#3a7be0', 2.5);
  put('side', 0, 76, 266, .66); put('side', 1, 284, 266, .66);
  P(g, 'M92 288q18-9 34 0t-6 13q-26 4-28-13z', '#5fc0f5', 0); P(g, 'M99 291q8-4 15 0', 0, 2.5, '#d8f4ff');
  tr(34, 276, .95); tr(326, 276, .95); rock(g, 252, 306, .4);
  O(g, 236, 292, 7, 6, '#fff', 2); P(g, 'M232 291l4-3 4 3-1.500 4h-5z', '#26313d', 0);
}
const HORIZON = .47;
