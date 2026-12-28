// 화면, 입력, 소리
{
const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('taeminroyale.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('taeminroyale.' + k, JSON.stringify(v)); } catch {} }};
let deck = store.get('deck', START_DECK).filter(k => CARDS[k]), level = store.get('level', 0), rec = store.get('rec', [0, 0, 0]), muted = store.get('mute', false);
if (deck.length !== 8) deck = START_DECK.slice();
let G, mode = 'home', sel = -1, drag = null, ghost = null, fx = [], shake = 0, last = 0, acc = 0, v = {}, bg, clock = 0;

/* 소리 */
let ac;
const note = (f, t, type = 'square', vol = .05, to = f, at = 0) => {
  if (muted || !ac || mode !== 'play' && type !== 'triangle') return;
  const o = ac.createOscillator(), a = ac.createGain(), n = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), n + t);
  a.gain.setValueAtTime(vol, n); a.gain.exponentialRampToValueAtTime(.0005, n + t);
  o.connect(a).connect(ac.destination); o.start(n); o.stop(n + t);
};
const wake = () => { try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch {} };
let lastHit = 0;
const SFX = {play: () => note(180, .16, 'triangle', .22, 90), hit: () => { if (clock - lastHit > .07) { lastHit = clock; note(240, .06, 'square', .018, 120); } }, bolt: () => note(900, .4, 'sawtooth', .07, 50), fall: () => note(130, .7, 'sawtooth', .1, 35),
  win: () => [523, 659, 784, 1046].forEach((f, i) => note(f, .3, 'triangle', .16, f, i * .13)), lose: () => [392, 330, 262].forEach((f, i) => note(f, .35, 'triangle', .16, f, i * .18))};

let LB = null;                    // 들어가 있는 방(대기실)
let net = null; const ease = new Map();     // net: 온라인 대전 정보, ease: 상태를 받을 때 튀지 않게 남겨 둔 차이

/* 화면 맞추기 */
function fit() {
  const r = $('stage').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!r.width || !r.height) return;
  let s = (r.width - 4) / W, sy = Math.min(s * 1.05, (r.height - s * 1.9) / (H + .8));       // 화면을 끝까지 채우고, 모자라면 세로로만 조금 눌러 줌
  if (sy < s * .72) { s = r.height / (1.9 + .72 * (H + .8)); sy = s * .72; }
  v = {w: r.width, h: r.height, s, sy, ox: (r.width - W * s) / 2, dpr};
  v.oy = s * 1.9 + (r.height - s * 1.9 - H * sy) / 2;
  $('stage').style.setProperty('--mid', v.oy + 15 * v.sy + 'px');
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const px = 2.4, low = document.createElement('canvas'); low.width = Math.ceil(r.width / px); low.height = Math.ceil(r.height / px);      // 배경도 도트 느낌으로
  const b = low.getContext('2d'); b.scale(1 / px, 1 / px); drawField(b, v);
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const c = bg.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(low, 0, 0, low.width * px * dpr, low.height * px * dpr);
}
const X = x => v.ox + x * v.s, Y = y => v.oy + y * v.sy;

/* 그리기 */
function blit(k, team, x, y, sz, o = {}) {
  const u = sz * v.s / 165;
  g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale((o.flip || 1) * u * (o.sx || 1), u * (o.sy || 1)); g.globalAlpha = o.a ?? 1;
  g.drawImage(sprite(k, team), -130, -220, 260, 260); g.restore();
}
const disc = (x, y, r, f, st, w = 2) => { g.beginPath(); g.ellipse(x, y, r, r * .82, 0, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (st) { g.strokeStyle = st; g.lineWidth = w; g.stroke(); } };
const BIG = 1.32;                 // 유닛은 실제 몸집보다 크게 그림
function drawEnt(e) {
  const d = DEF[e.k], s = v.s, c = TEAM[e.team], q0 = ease.get(e.id), x = X(e.x + (q0?.x || 0)), y = Y(e.y + (q0?.y || 0)), air = d.fly ? s * 1.5 : 0;
  disc(x + s * .12, y + s * .06, d.r * s * (d.tower ? 1.15 : 1.1), 'rgba(50,20,40,.28)');
  if (!d.tower) disc(x, y, d.r * s * 1.1, c.c + '55', c.c, s * .1);
  let o = {flip: d.tower ? 1 : e.face, sx: 1, sy: 1, rot: 0}, px = x, py = y - air + d.r * s * (d.tower ? .45 : .4);
  if (e.wait > 0) { const q = 1 - e.wait; py -= (1 - Math.min(1, q * 3)) * s * 4; o.a = Math.min(1, q * 4); if (q > .33) o.sy = 1 - Math.sin(Math.min(1, (q - .33) * 3) * 3.14) * .18; }
  else if (d.spd && !calm) {
    if (d.fly) py += Math.sin(clock * 5 + e.id) * s * .12; else { const w = e.walk * 4.6; py -= Math.abs(Math.sin(w)) * s * .16; o.rot = Math.sin(w) * .06; }
    if (e.atk < .3) { const q = Math.sin(e.atk / .3 * 3.14); o.rot += e.face * q * .28; o.sx = 1 + q * .12; }
  } else if (d.tower && e.atk < .2) o.sy = 1 - Math.sin(e.atk / .2 * 3.14) * .05;
  if (e.hurt > 0) o.sx *= 1.07;
  if (e.lift > 0) { py -= s * 1.6 * Math.sin(Math.min(1, (1.4 - e.lift) * 4, e.lift * 6) * 1.57); o.rot = Math.sin(clock * 3 + e.id) * .25; }
  if (d.any && e.wait > .3) o.a = 0;
  if (d.ar && !(e.wait > 0)) disc(x, y, d.ar * s, null, (e.mute > 0 ? '#777777' : d.col || '#e8e8e8') + '45', s * .06);
  if (e.stun > 0) { o.rot = 0; o.sy = .92; }
  o.flip = IMG[e.k] && (e.k === 'u28' || e.k === 'u29') ? -e.face : e.face;
  const sz = d.sz * (d.tower ? .96 : BIG) * (1 + .08 * (e.ate || 0)) * (e.film > 0 ? 1.25 : 1);
  if (d.shy && G.ents.some(q => q !== e && q.team === e.team && !DEF[q.k].tower)) o.a = Math.min(o.a ?? 1, .6);
  blit(e.k, e.team, px, py, sz, o);
  if (e.wait > 0) { g.beginPath(); g.arc(x, y - d.sz * BIG * s - s * .2, s * .32, -1.57, -1.57 + (1 - e.wait) * 6.283); g.strokeStyle = '#fff'; g.lineWidth = s * .16; g.stroke(); return; }
  const top = py - sz * s;
  if (e.stun > 0) for (let i = 0; i < 3; i++) star(g, x + Math.cos(clock * 5 + i * 2.1) * s * .6, top - s * .1 + Math.sin(clock * 5 + i * 2.1) * s * .2, s * .24, '#ffd23f', 1.5);
  if (e.slow > 0) disc(x, y, d.r * s * 1.1, '#8fd3ff66', '#8fd3ff', s * .08);
  if (e.psn > 0) disc(x, y, d.r * s * .95, '#7ed95766', '#5bb53a', s * .08);
  if (e.calm > 0) disc(x, y, d.r * s * 1.35, null, '#ffffffbb', s * .07);
  if (e.sh > 0) { g.beginPath(); g.ellipse(x, py - sz * s * .45, sz * s * .42, sz * s * .55, 0, 0, 7); g.fillStyle = '#ffd23c33'; g.fill(); g.strokeStyle = '#ffd23c'; g.lineWidth = s * .09; g.stroke(); }
  if (e.haste > 0) label('»', x - e.face * d.r * s - e.face * s * .4, y - s * .5, s * .9, '#ffffff');
  if (e.buff > 0) label('▲', x - d.r * s - s * .25, top + s * .5, s * .6, '#ffb347');
  if (e.mute > 0) label('침묵', x, top - s * .1, s * .62, '#d6b8ff');
  if (e.charm > 0) SHAPE.heart(x, top - s * .2 + Math.sin(clock * 6) * s * .1, s * .9, '#ff5c93');
  if (e.mark > 0) label('!', x + d.r * s + s * .25, top + s * .4, s * .8, '#ff5a6a');
  if (d.tower || e.hp >= maxHp(e)) return;
  lifeBar(e, x, y, py - sz * s * 1.04);
}
function lifeBar(e, x, y, up) {
  const d = DEF[e.k], s = v.s, c = TEAM[e.team];
  const w = (d.tower ? 2.7 : Math.max(1.2, d.r * 2.6)) * s, h = s * (d.tower ? .46 : .24), by = d.tower ? (e.k === 'king' ? (e.team ? y + s * .75 : y + s * .7) : y + s * .75) : up - h;
  if (e.k === 'king' && !e.on) return;
  g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2 - 1.5, by - 1.5, w + 3, h + 3, h / 2); g.fill();
  g.fillStyle = c.c; g.beginPath(); g.roundRect(x - w / 2, by, Math.max(h * .6, w * Math.min(1, Math.max(0, e.hp / maxHp(e)))), h, h / 2); g.fill();
  if (d.tower && s > 13) label(Math.ceil(e.hp), x, by + h / 2, Math.max(11, s * .55), '#fff');
}
function label(t, x, y, size, col) {
  g.font = `${size}px Jua,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * .28; g.strokeStyle = INK; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y);
}
const SHAPE = {star: (x, y, s, c) => star(g, x, y, s * .5, c, s * .08), heart: (x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s / 24, s / 24); P(g, 'M0 9C-14 -1 -9 -12 0 -5C9 -12 14 -1 0 9Z', c, 2); g.restore(); }, gift: (x, y, s, c) => box(x, y, s * .75, s * .7, c, '#fff'), paper: (x, y, s, c) => box(x, y, s * .55, s * .75, c), coin: (x, y, s, c) => { disc(x, y, s * .36, c, INK, s * .08); disc(x, y, s * .18, '#f5a81c'); }, mok: (x, y, s, c) => { disc(x, y, s * .46, c, INK, s * .08); g.fillStyle = INK; g.fillRect(x - s * .28, y, s * .56, s * .09); }};
function box(x, y, w, h, c, rib) { g.save(); g.translate(x, y); g.rotate(clock * 7); g.fillStyle = INK; g.fillRect(-w / 2 - 1.5, -h / 2 - 1.5, w + 3, h + 3); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); if (rib) { g.fillStyle = rib; g.fillRect(-w * .12, -h / 2, w * .24, h); g.fillRect(-w / 2, -h * .12, w, h * .24); } g.restore(); }
function drawShot(p) {
  const s = v.s, m = Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1, q = Math.min(1, Math.hypot(p.x - p.x0, p.y - p.y0) / m), tower = DEF[p.k].tower;
  const z = (tower ? 2.4 * (1 - q) + .5 : .9) + Math.sin(q * 3.14) * m * .1, x = X(p.x), y = Y(p.y) - z * s, d = DEF[p.k], c = d.col;
  if (d.shape && SHAPE[d.shape]) return SHAPE[d.shape](x, y, s, c);
  if (d.splash || p.k === 'ghost') { disc(x, y, s * .36, c, INK, s * .08); return; }
  g.save(); g.translate(x, y); g.rotate(Math.atan2((p.ty - p.y0) * .82 + (q - .5) * m * .2, p.tx - p.x0));
  if (tower) { g.fillStyle = INK; g.fillRect(-s * .4, -s * .2, s * .8, s * .4); g.fillStyle = '#f6c945'; g.fillRect(-s * .32, -s * .12, s * .64, s * .24); }
  else { g.fillStyle = INK; g.fillRect(-s * .45, -s * .06, s * .9, s * .12); g.fillRect(-s * .52, -s * .17, s * 1.04, s * .34); g.fillStyle = c; g.fillRect(-s * .44, -s * .09, s * .88, s * .18); }
  g.restore();
}
function puff(x, y, n, cols, pow, up = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, p = pow * (.4 + Math.random() * .6); fx.push({t: 0, d: .35 + Math.random() * .35, x, y, vx: Math.cos(a) * p, vy: Math.sin(a) * p - up, r: .1 + Math.random() * .2, c: cols[i % cols.length]}); } if (fx.length > 260) fx.splice(0, fx.length - 260); }
// 글자가 서로 겹치지 않게, 가까이에 방금 뜬 글자가 있으면 새로 띄우지 않음
const crowded = (e, say) => { const L = fx.filter(f => f.pop || f.say); return L.length > 5 || L.some(f => (say ? f.say : f.t < .75 || f.say) && Math.abs(f.x - e.x) < 4 && Math.abs(f.y - e.y) < 3.5); };
function events() {
  for (const e of G.ev) {
    if (e.e === 'play') { const c = CARDS[e.k]; if (!c.spell) { puff(e.x, e.y, 12, ['#fff', '#c9efb8'], 4); fx.push({t: 0, d: .4, x: e.x, y: e.y, rad: (c.r + .8) * (c.n ? 1.6 : 1)}); } if (c.line && !crowded(e, 1)) fx.push({t: 0, d: 1.5, x: e.x, y: e.y, say: c.line, up: c.sz * BIG + (c.fly ? 1.5 : 0)}); SFX.play(); }
    if (e.e === 'hit') { const c = DEF[e.k].col; puff(e.x, e.y, e.r ? 12 : 4, c ? [c, '#fff'] : ['#fff', '#ffd23f'], e.r ? 5 : 2.4, 1); SFX.hit(); }
    if (e.e === 'beam') { fx.push({t: 0, d: .28, x: e.x, y: e.y, x2: e.x2, y2: e.y2, beam: DEF[e.k].col, w: e.w}); SFX.hit(); }
    if (e.e === 'pop' && !crowded(e)) fx.push({t: 0, d: .95, x: e.x, y: e.y, pop: e.s, c: e.c, up: 2.2 * BIG});
    if (e.e === 'heal') fx.push({t: 0, d: .6, x: e.x + Math.random() * .8 - .4, y: e.y, plus: 1});
    if (e.e === 'frog') { fx.push({t: 0, d: .7, x: e.x, y: e.y, pic: 'frog', rad: 2.4}); shake = .15; SFX.hit(); }
    if (e.e === 'spell' && CARDS[e.k].wide) { fx.push({t: 0, d: .4, y: e.y, bus: e.team ? -1 : 1}); for (let x = 1; x < W; x += 2) puff(x, e.y, 5, ['#ff7fa8', '#fff', '#ffd23f'], 4); shake = .3; SFX.bolt(); continue; }
    if (e.e === 'spell') { const big = e.k === 'bus' || e.k === 'frog'; fx.push({t: 0, d: .45, x: e.x, y: e.y, rad: e.r, pic: big ? e.k : null, ring: 1}); if (big) { shake = .3; SFX.bolt(); } else SFX.hit(); puff(e.x, e.y, 24, {bus: ['#ff7fa8', '#fff', '#ffd23f'], frog: ['#6fc455', '#fff'], storm: ['#ffd23f', '#b48cff', '#fff'], snow: ['#fff', '#bfe3ff']}[e.k], e.r * 3); }
    if (e.e === 'die') { const T = DEF[e.k].tower; puff(e.x, e.y, T ? 40 : 8, T ? ['#fff3dc', '#cfc4b2', TEAM[e.team].c, '#ffd23f'] : ['#fff', TEAM[e.team].l], T ? 8 : 3, 2); if (T) { shake = .5; SFX.fall(); if (e.k === 'side') toast(e.team ? '상대 종탑을 무너뜨렸어요!' : '내 종탑이 무너졌어요'); } }
    if (e.e === 'over') finish(e.win);
  }
  G.ev.length = 0;
}
const lane = (y, r, f, st) => { g.beginPath(); g.roundRect(X(0), Y(y - r), W * v.s, r * 2 * v.sy, v.s * .4); g.fillStyle = f; g.fill(); g.strokeStyle = st; g.lineWidth = 2.5; g.stroke(); };
function render(dt) {
  const s = v.s; clock += dt; shake = Math.max(0, shake - dt);
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  if (shake && !calm) g.translate(Math.sin(clock * 70) * shake * s * .6, Math.cos(clock * 57) * shake * s * .5);
  g.drawImage(bg, 0, 0, v.w, v.h);
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = s * .08; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i * 2.3 < v.w / s + 3; i++) { const x = ((i * 2.3 + (calm ? 0 : clock * .5)) % (v.w / s + 3)) - v.ox / s - 1.5, y = 14.5 + (i * 7 % 5) * .28; if (BRIDGES.some(b => Math.abs(x + .3 - b) < 2.2)) continue; g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + .3), Y(y - .15), X(x + .7), Y(y)); } g.stroke();
  for (const f of G.fallen) for (const [a, b, r, c] of [[-.6, .1, .6, '#cfc4b2'], [.5, -.1, .7, '#fff3dc'], [0, .35, .5, '#b9ab95'], [.2, -.3, .4, '#e0c9a4']]) { disc(X(f.x + a), Y(f.y + b), r * s, c, INK, s * .07); }
  const k = sel >= 0 && G.p[0].hand[sel], cd = CARDS[k];
  if (cd && !cd.spell && !cd.any) {          // 놓을 수 없는 구역
    g.fillStyle = 'rgba(190,30,30,.26)';
    for (const left of [true, false]) { const open = !towerAlive(G, 1, 'side', left), x = left ? -.1 : 9, y1 = open ? 9 : 16; g.fillRect(X(x), Y(-.35), 9.1 * s, (y1 + .35) * v.sy); }
  }
  for (const p of G.spells) { const c = CARDS[p.k], q = 1 - p.t / c.delay; if (c.wide) { lane(p.y, c.rad, TEAM[p.team].c + '44', TEAM[p.team].c); continue; } disc(X(p.x), Y(p.y), c.rad * s, TEAM[p.team].c + '33', TEAM[p.team].c, 2.5); disc(X(p.x), Y(p.y), c.rad * s * q, TEAM[p.team].c + '44'); }
  let at;
  if (cd && ghost) { at = snap(G, 0, k, ghost.x, ghost.y); if (cd.wide) lane(at.y, cd.rad, 'rgba(255,255,255,.25)', '#fff'); else disc(X(at.x), Y(at.y), (cd.spell ? cd.rad : cd.range > 3 ? cd.range + cd.r : cd.r + .5) * s, 'rgba(255,255,255,.22)', '#fff', 2.5); }
  for (const e of [...G.ents].sort((a, b) => (DEF[a.k].fly || 0) - (DEF[b.k].fly || 0) || a.y - b.y)) drawEnt(e);
  if (at && !cd.spell) blit(k, 0, X(at.x), Y(at.y) + cd.r * s * .3 - (cd.fly ? s * 1.5 : 0), cd.sz * BIG, {a: .65});
  for (const e of G.ents) if (DEF[e.k].tower) lifeBar(e, X(e.x), Y(e.y));       // 탑 체력은 유닛에 가리지 않게 맨 위에
  for (const p of G.shots) drawShot(p);
  for (const p of G.spells) {
    const c = CARDS[p.k], q = 1 - p.t / c.delay, x = X(p.x), y = Y(p.y), dir = p.team ? -1 : 1;
    if (p.k === 'bus') blit('bus', 0, X(p.team ? 20 - q * 14 : q * 14 - 2), y + s, 3.4, {flip: dir});
    else if (p.k === 'frog') blit('frog', 0, x, y + s - (1 - q) * s * 16, 3.2);
    else for (let i = 0; i < 14; i++) { const a = i * 2.4, r = Math.sqrt(i / 14) * c.rad, px = X(p.x + Math.cos(a) * r), py = Y(p.y + Math.sin(a) * r) - Math.max(0, p.t * 14 - i % 4 * .8) * s; p.k === 'storm' ? star(g, px, py, s * .45, i % 2 ? '#ffd23f' : '#b48cff', s * .08) : disc(px, py, s * .22, '#fff', '#8fc9f2', s * .06); }
  }
  for (const f of fx) {
    f.t += dt; const q = f.t / f.d; if (q >= 1) continue;
    if (f.say) {
      const z = Math.max(11, s * .72), y = Y(f.y) - (f.up + .6) * s; g.font = `${z}px Jua,sans-serif`; const w = g.measureText(f.say).width + z, x = Math.min(v.w - w / 2 - 4, Math.max(w / 2 + 4, X(f.x)));
      g.globalAlpha = Math.min(1, (1 - q) * 4); g.fillStyle = '#fffdf8'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(x - w / 2, y - z * .85, w, z * 1.7, z * .5); g.fill(); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.say, x, y);
    } else if (f.beam) {
      g.globalAlpha = 1 - q; g.lineCap = 'round'; for (const [w, c] of [[.7, INK], [.55, f.beam], [.22, '#fff']]) { g.beginPath(); g.moveTo(X(f.x), Y(f.y) - s); g.lineTo(X(f.x2), Y(f.y2) - s * .6); g.strokeStyle = c; g.lineWidth = w * s * f.w * (1 - q * .6); g.stroke(); }
    } else if (f.pop) { g.globalAlpha = Math.min(1, (1 - q) * 3); label(f.pop, X(f.x), Y(f.y) - (f.up + q * 1.3) * s, Math.max(11, s * .72), f.c);
    } else if (f.plus) { g.globalAlpha = 1 - q; label('+', X(f.x), Y(f.y) - (1 + q * 1.4) * s, s * .9, '#7dff8a');
    } else if (f.bus) { blit('bus', 0, X(f.bus > 0 ? 12 + q * 12 : 6 - q * 12), Y(f.y) + s, 3.4, {flip: f.bus});
    } else if (f.rad) {
      g.globalAlpha = 1 - q; disc(X(f.x), Y(f.y), f.rad * s * (.7 + q * .3), 'rgba(255,253,230,.5)', '#fff', 4); if (f.pic) blit(f.pic, 0, X(f.x), Y(f.y) + s, 3.2, {sy: 1 - Math.sin(q * 3.14) * .25, a: 1 - q});
    } else { f.x += f.vx * dt; f.y += f.vy * dt; g.globalAlpha = 1 - q * q; disc(X(f.x), Y(f.y), f.r * s * (1 - q * .5), f.c); }
    g.globalAlpha = 1;
  }
  fx = fx.filter(f => f.t < f.d);
}

/* 대전 중 표시 */
const seen = {};
const put = (id, val, fn) => { if (seen[id] !== val) { seen[id] = val; fn(val); } };
const cardHtml = k => `<em>${CARDS[k].cost}</em><i style="background-image:url(${spriteUrl(k)})"></i><span>${CARDS[k].name}</span>${CLS[CARDS[k].cls] ? `<u class="c${CARDS[k].cls}">${CLS[CARDS[k].cls].n}</u>` : ''}`;
const cardCls = k => `card r${rare(k)}`;
const clsHtml = c => { const k = CLS[c.cls]; return !k ? '' : `<p class="cls"><b class="c${c.cls}">${k.n}</b>${k.up ? `<span class="up">${k.up}에 강함</span>` : ''}${k.dn ? `<span class="dn">${k.dn}에 약함</span>` : ''}${!k.up && !k.dn ? '<span>상성 없음</span>' : ''}</p>`; };
const mini = d => `<div class="mini">${d.map(k => `<i style="background-image:url(${spriteUrl(k)})"></i>`).join('')}</div>`;
const three = n => [0, 1, 2].map(j => `<svg class="${j < n ? 'on' : ''}" style="--i:${j}" viewBox="0 0 24 24"><use href="#crown"/></svg>`).join('');
function hud() {
  const me = G.p[0], hot = G.t > DOUBLE_AT, left = Math.ceil((G.t < FULL_TIME ? FULL_TIME : OVERTIME) - G.t);
  put('time', left, l => { $('time').textContent = `${l / 60 | 0}:${String(Math.max(0, l % 60)).padStart(2, '0')}`; $('clock').classList.toggle('late', l <= 10); if (l <= 5 && l > 0) toast(String(l), 700); });
  put('phase', G.t >= FULL_TIME ? '연장전' : hot ? '스태미나 2배' : '남은 시간', t => { $('phase').textContent = t; $('clock').classList.toggle('hot', hot); if (mode === 'play' && t !== '남은 시간') toast(t === '연장전' ? '연장전! 먼저 부수면 승리' : '스태미나 2배!'); });
  for (const i of [0, 1]) put('f' + i, G.p[i].crowns, n => $('f' + i).textContent = n);
  put('hand', me.hand.join(), () => me.hand.forEach((k, i) => { const b = $('hand').children[i]; if (b.dataset.k === k && b.firstChild) return; b.dataset.k = k; b.className = cardCls(k) + ' new'; b.innerHTML = cardHtml(k); b.setAttribute('aria-label', `${CARDS[k].name}, 스태미나 ${CARDS[k].cost}`); seen.poor = seen.sel = null; setTimeout(() => b.classList.remove('new'), 340); }));
  put('next', me.queue[0], k => $('next').querySelector('i').style.backgroundImage = `url(${spriteUrl(k)})`);
  put('poor', me.hand.map(k => Math.max(0, Math.ceil((1 - me.en / CARDS[k].cost) * 20))).join(), () => me.hand.forEach((k, i) => { const b = $('hand').children[i], need = Math.max(0, 1 - me.en / CARDS[k].cost); b.classList.toggle('poor', need > 0); b.style.setProperty('--need', need * 100 + '%'); }));
  put('sel', sel, () => [...$('hand').children].forEach((b, i) => b.classList.toggle('sel', i === sel)));
  put('en', Math.floor(me.en), n => { $('ricen').textContent = n; $('ricebar').classList.toggle('full', n === 10); });
  $('ricebar').style.setProperty('--p', me.en * 10 + '%');
}
let tt;
function toast(t, ms = 1800) { if (mode !== 'play') return; $('toast').textContent = t; $('toast').classList.toggle('num', t.length === 1); $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }

/* 조작: 카드를 끌어다 놓거나, 카드를 누른 뒤 전장을 누르기 */
$('hand').innerHTML = [0, 1, 2, 3].map(i => `<button class="card" id="card${i}"></button>`).join('');
const spot = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return y < 0 || y > r.height || x < 0 || x > r.width ? null : {x: (x - v.ox) / v.s, y: (y - v.oy) / v.sy}; };
function drop(at) {
  const k = G.p[0].hand[sel];
  if (net && net.idle > 1.8) toast('상대를 기다리는 중', 900);
  else if (play(G, 0, sel, at.x, at.y)) { sel = -1; if (net) sent(k, at); }
  else if (k) toast('스태미나가 모자라요', 900);
  ghost = null;
}
let hold = 0;                    // 꾹 누르는 동안 설명을 띄움. 대전은 멈추지 않습니다.
function tip(k) {
  const c = CARDS[k]; if (mode !== 'play' || !drag || !c) return;
  drag.tip = 1; sel = drag.old; ghost = null; navigator.vibrate?.(12);
  $('tip').innerHTML = `<div class="${cardCls(k)}">${cardHtml(k)}</div><div><b>${c.name}</b><small>${c.role}</small>${clsHtml(c)}<p><strong>${c.skill}</strong> ${c.desc}</p><p class="st">${stats(c).slice(0, c.spell ? 3 : 4).map(([a, b]) => `${a} <b>${b}</b>`).join(' · ')}</p></div>`;
  $('tip').hidden = false;
}
const untip = () => { clearTimeout(hold); $('tip').hidden = true; };
[...$('hand').children].forEach((b, i) => {
  b.addEventListener('pointerdown', e => { if (mode !== 'play') return; e.preventDefault(); drag = {id: e.pointerId, was: sel === i, card: 1, x: e.clientX, y: e.clientY, old: sel}; sel = i; ghost = null; clearTimeout(hold); hold = setTimeout(() => tip(G.p[0].hand[i]), 380); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', e => { if (mode === 'play' && !e.detail) sel = sel === i ? -1 : i; });
});
cv.addEventListener('pointerdown', e => { if (mode !== 'play' || sel < 0) return; drag = {id: e.pointerId}; ghost = spot(e); });
addEventListener('pointermove', e => { if (drag?.tip) return; if (drag?.card && drag.id === e.pointerId && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10) clearTimeout(hold); if (mode === 'play' && sel >= 0 && (drag ? drag.id === e.pointerId : e.pointerType === 'mouse')) ghost = spot(e); });
addEventListener('pointerup', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag, at = spot(e); drag = null; untip();
  if (d.tip) return;
  if (mode !== 'play' || sel < 0) return;
  if (at) drop(at); else if (d.card && d.was) sel = -1;
});
addEventListener('pointercancel', () => { drag = ghost = null; untip(); });
addEventListener('keydown', e => {
  if (mode === 'play' && e.key >= '1' && e.key <= '4') sel = sel === e.key - 1 ? -1 : e.key - 1;
  if (e.key !== 'Escape') return;
  if (!$('info').hidden) $('info').hidden = true; else if (dlgOpen) leave(); else if (mode === 'play') pause(); else if (mode === 'pause') resume();
});

/* 화면 전환. data-m이 보이는 부분을 정합니다. */
let hist = store.get('hist', []), cups = store.get('cups', Math.max(0, rec[0] * 30 - rec[1] * 20)), swap = null;
function screen(m, veil) {
  $('game').dataset.m = m; for (const s of ['info', 'stop', 'result']) $(s).hidden = s !== veil;
  dlg(); untip();
  $('toast').classList.remove('on');
  for (const b of $('nav').children) b.dataset.go === m ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  $('game').classList.toggle('inroom', !!LB); $('deckback').hidden = !LB;
  if (m === 'home' || m === 'multi') $('n-home').setAttribute('aria-current', 'page');
  fit(); if (m !== 'play') drawSea($('sea'));
}
/* 첫 화면의 대표 캐릭터. 덱에 든 유닛 가운데서 고릅니다. */
const pic = k => `img/${k}.webp`, heroes = () => deck.filter(k => !CARDS[k].spell);
let hero = store.get('hero', 'u19');
const heroKey = () => heroes().includes(hero) ? hero : heroes()[0];
function cast() {
  const k = heroKey();
  $('cast').innerHTML = `<img src="${pic(k)}" alt="${CARDS[k].name}">`;
  $('face').querySelector('i').style.backgroundImage = `url(${spriteUrl(k)})`; $('face').querySelector('small').textContent = CARDS[k].name;
}
const turn = d => { const L = heroes(); hero = L[(L.indexOf(heroKey()) + d + L.length) % L.length]; store.set('hero', hero); cast(); };
$('face').onclick = () => turn(1);
let swipe = 0; $('cast').onpointerdown = e => { swipe = e.clientX; }; $('cast').onpointerup = e => { const d = e.clientX - swipe; Math.abs(d) > 40 ? turn(d > 0 ? -1 : 1) : info(heroKey()); };
const ROAD = 300;                 // 트로피 300개마다 섬의 계절이 바뀜
function lobby() {                // 첫 화면의 숫자와 그림
  $('lvl').textContent = 1 + Math.floor(rec[0] / 3); $('xp').style.setProperty('--p', rec[0] % 3 / 3 * 100 + '%'); $('xpt').textContent = `${rec[0] % 3}/3승`;
  $('wins').textContent = rec[0]; $('avg0').textContent = (deck.reduce((s, k) => s + CARDS[k].cost, 0) / 8).toFixed(1);
  $('mynick').textContent = nick || '나'; $('myrec').textContent = `${rec[0]}승 ${rec[1]}패 ${rec[2]}무`; $('cups').textContent = cups;
  $('road').style.setProperty('--p', cups % ROAD / ROAD * 100 + '%'); $('road').querySelector('small').textContent = `${cups} / ${(Math.floor(cups / ROAD) + 1) * ROAD}`;
  $('slots').innerHTML = [0, 2, 4, 6].map(i => `<span>${[i, i + 1].map(j => `<i class="r${rare(deck[j])}" style="background-image:url(${spriteUrl(deck[j])})"></i>`).join('')}</span>`).join('');
  drawIsle($('ground'), Math.floor(cups / ROAD)); cast();
}

/* 전체화면. 첫 터치 때 켜고, 스스로 나갔으면 다음 대전을 시작할 때 다시 켭니다. */
const canFull = !!document.fullscreenEnabled; let wantFull = store.get('full', true), asked = false;
const goFull = () => { if (canFull && wantFull && !document.fullscreenElement) document.documentElement.requestFullscreen({navigationUI: 'hide'}).then(() => screenLock()).catch(() => {}); };
const screenLock = () => { try { window.screen.orientation.lock('portrait').catch(() => {}); } catch {} };
$('full').hidden = !canFull;
$('full').onclick = () => { asked = true; wantFull = !document.fullscreenElement; store.set('full', wantFull); wantFull ? goFull() : document.exitFullscreen(); };
addEventListener('click', e => { if (e.target.closest('#full')) return; if (!asked || e.target.closest('#start,#quick,#make,#again,#r-go,#r-ready,#joinform .btn')) { asked = true; goFull(); } }, true);
function home() {
  leave(); mode = 'home'; sel = -1; screen('home'); lobby();
  $('lv').innerHTML = LEVELS.map((l, i) => `<button id="lv${i}" aria-pressed="${i === level}">${l.name}</button>`).join('');
}
function begin(foeName, sub) {
  wake(); fx = []; ease.clear(); sel = -1; drag = ghost = null; mode = 'play'; screen('play');
  $('foename').textContent = foeName; $('foelv').textContent = sub; $('r1n').textContent = foeName; $('r0n').textContent = nick || '나';
  setTimeout(versus, 0);
  $('talk').hidden = !net; $('says').hidden = true; for (const k in seen) delete seen[k];
}
function start() {                // 컴퓨터와 대전
  leave(); begin('컴퓨터', LEVELS[level].name);
  G = newGame(deck, randomDeck(), level);
  const old = rec.some(Boolean); toast(old ? '대전 시작!' : '카드를 내 진영에 끌어다 놓으세요', old ? 1200 : 4500);
}
function pause() {                // 온라인에서는 멈추지 않고 창만 띄움
  drag = ghost = null; untip(); if (!net) mode = 'pause';
  $('stoph').textContent = net ? '나갈까요?' : '잠시 멈춤'; $('stopnote').textContent = net ? '온라인 대전은 멈추지 않아요. 포기하면 패배로 기록돼요' : '포기하면 패배로 기록돼요';
  $('stop').hidden = false;
}
function versus() {               // 대전 시작 장면. 대전은 뒤에서 이미 흐르고 누르는 것도 막지 않음
  document.getElementById('vs')?.remove();
  const foe = [...G.p[1].hand, ...G.p[1].queue].filter(k => !CARDS[k].spell).sort((a, b) => rare(b) - rare(a))[0], el = document.createElement('div'); el.id = 'vs';
  el.innerHTML = `<div class="f"><img src="${pic(foe)}" alt=""><span></span></div><div class="u"><img src="${pic(heroKey())}" alt=""><span></span></div><b>VS</b>`;
  el.querySelector('.f span').textContent = $('foename').textContent; el.querySelector('.u span').textContent = nick || '나';
  $('game').append(el); setTimeout(() => el.remove(), 1600);
}
function resume() { mode = 'play'; last = 0; $('stop').hidden = true; }
function finish(win, note) {
  if (mode !== 'play' && mode !== 'pause') return;
  const i = win === 0 ? 0 : win === 1 ? 1 : 2, was = cups;
  cups = Math.max(0, cups + (i ? i === 1 ? -20 : 0 : net ? 30 : [20, 30, 40][level])); rec[i]++;
  hist.unshift({r: i, a: G.p[0].crowns, b: G.p[1].crowns, lv: net ? -1 : level, n: net ? net.foe.nick : '', foe: G.p[1].hand.concat(G.p[1].queue), d: cups - was}); hist = hist.slice(0, 20);
  store.set('rec', rec); store.set('cups', cups); store.set('hist', hist);
  mode = 'over'; sel = -1; drag = ghost = null; $('stop').hidden = true; i ? SFX.lose() : SFX.win();
  setTimeout(() => { if (mode === 'over') over(win, cups - was, note); }, note === undefined ? 1100 : 0);
}
function over(win, d, note) {
  const [a, b] = G.p.map(p => p.crowns);
  $('verdict').textContent = win === 0 ? '승리!' : win === 1 ? '패배' : '무승부'; $('result').classList.toggle('lost', win !== 0); $('rhero').src = pic(heroKey());
  $('conf').innerHTML = win || calm ? '' : Array.from({length: 36}, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffc83d', '#4b93ff', '#ef4d5a', '#f3f5ff', '#c07bff'][i % 5]};animation-delay:${Math.random() * .9}s"></i>`).join('');
  $('r0').innerHTML = three(a); $('r1').innerHTML = three(b); $('gain').textContent = d > 0 ? '+' + d : d;
  $('why').textContent = note ?? (a === b && win >= 0 ? '왕관 수가 같아 남은 탑 체력으로 승부가 났어요.' : win === 1 && !net ? '이상채나 일진 문휘곤을 앞세우고 뒤에서 강지호로 받쳐 보세요.' : '');
  $('again').hidden = !!LB; $('ok').textContent = LB ? '대기실로' : '확인';
  $('again').disabled = false; $('again').textContent = '한 판 더'; if (net?.gone) $('again').disabled = true;
  if (net?.foeAgain) $('why').textContent = `${net.foe.nick} 님이 한 판 더 하고 싶어 해요`;
  screen('play', 'result');
}
$('go').onclick = resume; $('quit').onclick = () => { if (net) bail(); finish(1, ''); };
$('start').onclick = start; $('ok').onclick = () => LB ? toRoom() : home();
$('again').onclick = () => { if (!net) return start(); net.meAgain = 1; net.room.send({t: 'again'}); $('again').disabled = true; $('again').textContent = '기다리는 중'; rematch(); };
$('pause').onclick = () => { if (mode === 'play') pause(); };
const mute = () => { $('mute').classList.toggle('off', muted); $('mute').setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기'); };

/* 온라인: 상대 찾기 */
let nick = cleanNick(store.get('nick', '')), dlgOpen = null, job = 0, afterNick = null;
const myId = rid(10);
function dlg(id) { dlgOpen = id || null; for (const s of ['solo', 'nick', 'seek', 'link']) $('dlg-' + s).hidden = s !== id; }
function leave() {                // 찾기나 방에서 나오기
  job++; dlg();
  if (LB) { const r = LB.room; advert(0); clearInterval(LB.timer); LB = null; net = null; r.send({t: 'bye'}); setTimeout(r.close, 200); }
  if (net) { const r = net.room; if (!net.gone) r.send({t: 'bye'}); net = null; setTimeout(r.close, 200); }
}
const bail = () => { net.room.send({t: LB ? 'quit' : 'bye'}); net.gone = 1; };      // 대전 포기. 방에서 하던 판이면 방은 남음
const me = () => ({id: myId, nick, cups, deck, hero: heroKey()});
function online(next) {           // 접속할 수 있는 곳인지, 닉네임이 있는지 먼저 확인
  if (!NET_OK) { $('link').href = $('link').textContent = PLAY_URL; return dlg('link'); }
  if (!nick) { afterNick = next; return askNick(); }
  next();
}
function askNick() { $('nick').value = nick; dlg('nick'); $('nick').focus(); }
function seeking(h, p) { $('seekh').textContent = h; $('seekp').textContent = p; dlg('seek'); }
const fail = e => { console.warn(e); $('seekh').textContent = '연결하지 못했어요'; $('seekp').textContent = '인터넷 연결을 확인하고 다시 해 주세요.'; };
async function quick() {
  const j = ++job; wake(); seeking('상대 찾는 중', '서버에 연결하고 있어요');
  const tip = setTimeout(() => { if (j === job && dlgOpen === 'seek') $('seekp').textContent = '아직 상대가 없어요. 친구에게 같이 눌러 달라고 해 보세요.'; }, 15000);
  try {
    const found = await findMatch(me(), () => { if (j === job && $('seekp').textContent.startsWith('서버')) $('seekp').textContent = '다른 사람이 들어오면 바로 시작해요'; return j === job; });
    if (found && j === job) await enter(found.code, found.host, j);
  } catch (e) { if (j === job) fail(e); } finally { clearTimeout(tip); }
}
async function enter(code, host, j) {
  let room = null;
  room = await openRoom(code, host, me(), {
    start(foe, snap, again) { const go = () => { if (j !== job) return; if (!room) return setTimeout(go, 50); host ? hostStart(room, foe, again) : guestStart(room, foe, snap); }; go(); },
    msg: m => { if (net && net.room === room) got(m); },
    full: () => { if (j === job) multi('이미 두 명이 있는 방이에요'); },
    none: () => { if (j === job && !net) multi('상대와 연결하지 못했어요. 다시 눌러 주세요'); }
  });
  if (room && j !== job) room.close();
  return room;
}

/* 온라인: 방 목록과 대기실. 방장이 시작을 누르고, 한 판이 끝나면 대기실로 돌아옵니다. */
let hall = null, halling = false; const rooms = new Map();
async function openHall() {
  if (hall) return hall.send({t: 'ask'});
  if (halling) return; halling = true;
  try { hall = await openBus('hall', heard); hall.send({t: 'ask'}); if (LB) advert(1); } catch (e) { console.warn(e); } finally { halling = false; drawRooms(); }
}
function heard(m) {
  if (m.t === 'ask' && LB) advert(1);
  if (m.t !== 'ad' || !/^\d{4}$/.test(m.code) || m.id === myId) return;
  if (m.open && (rooms.size < 30 || rooms.has(m.code))) rooms.set(m.code, {code: m.code, nick: cleanNick(m.nick) || '상대', cups: Math.max(0, Math.min(99999, m.cups | 0)), hero: isCard(m.hero) ? m.hero : 'u01', at: Date.now()}); else rooms.delete(m.code);
  drawRooms();
}
function advert(open) { if (LB?.host && hall) hall.send({t: 'ad', id: myId, code: LB.code, nick, cups, hero: heroKey(), open: open && !LB.foe ? 1 : 0}); }
function drawRooms() {
  if (mode !== 'multi') return;
  for (const [k, r] of rooms) if (Date.now() - r.at > 9000) rooms.delete(k);
  const html = [...rooms.values()].map(r => `<div class="rm"><i style="background-image:url(${spriteUrl(r.hero)})"></i><div><b>${esc(r.nick)}의 방</b><small>코드 ${r.code} · 트로피 ${r.cups}</small></div><button class="btn green" data-code="${r.code}">참가</button></div>`).join('') || `<p>${hall ? '열린 방이 없어요. 방을 만들어 보세요!' : halling ? '방 목록을 불러오는 중' : '방 목록을 불러오지 못했어요. 방 코드로 참가해 주세요.'}</p>`;
  if ($('rooms').dataset.h !== html) { $('rooms').dataset.h = html; $('rooms').innerHTML = html; }
}
setInterval(drawRooms, 1500);
function multi(msg = '') { leave(); mode = 'multi'; screen('multi'); $('joinmsg').textContent = msg; openHall(); drawRooms(); }
function sit(room, code, host, foe = null) {      // 대기실에 앉음
  LB = {room, code, host, foe, ready: false, seen: Date.now(), timer: setInterval(beat, 2000)};
  mode = 'room'; screen('room'); beat(); drawRoom();
}
function beat() {                 // 2초마다 서로 살아 있음과 준비 상태를 알림
  if (!LB) return;
  if (LB.foe) LB.room.send({t: LB.host ? 'room' : 'rd', to: LB.foe.id, nick, cups, deck, hero: heroKey(), r: LB.ready, in: mode === 'room'});
  advert(1);
  if (mode === 'play') LB.seen = Date.now();
  else if (LB.foe && Date.now() - LB.seen > 10000) lost('방장과 연결이 끊겼어요');
}
function lost(why) {              // 상대가 방에서 나감
  LB.foe = null; LB.ready = false;
  if (LB.host) { LB.room.foe = null; advert(1); return drawRoom(); }
  if (mode === 'room' || mode === 'deck') multi(why); else LB.gone = why;
}
function roomMsg(m) {
  LB.seen = Date.now();
  if (m.t === 'bye') return lost('방장이 나갔어요');
  if (m.t === (LB.host ? 'rd' : 'room')) { const f = cleanFoe(m); if (f) { LB.foe = f; drawRoom(); } }
}
function drawRoom() {
  if (!LB || mode !== 'room') return;
  const {host, foe, ready} = LB, seat = (p, cls, st, on) => p ? `<div class="seat ${cls}"><img src="${pic(p.hero)}" alt=""><b>${esc(p.nick)}</b><small>트로피 ${p.cups}</small><em class="${on ? 'on' : ''}">${st}</em></div>` : '<div class="seat e">친구를<br>기다리는 중</div>';
  const html = seat(me(), '', host ? '방장' : ready ? '준비 완료' : '준비 중', !host && ready) + seat(foe, 'f', host ? foe?.ready ? '준비 완료' : foe?.here ? '준비 중' : '자리 비움' : '방장', host && foe?.ready);
  if ($('seats').dataset.h !== html) { $('seats').dataset.h = html; $('seats').innerHTML = html; }
  $('roomcode').textContent = LB.code;
  $('r-go').hidden = !host; $('r-go').disabled = !(foe?.ready && foe.here); $('r-ready').hidden = host; $('r-ready').textContent = ready ? '준비 취소' : '준비 완료'; $('r-ready').className = `btn big ${ready ? 'red' : 'green'}`;
  $('rstat').textContent = host ? !foe ? '친구에게 방 코드를 알려 주세요' : foe.ready ? '시작을 눌러 주세요!' : '친구가 준비 완료를 누르길 기다리고 있어요' : ready ? '방장이 시작하길 기다리고 있어요' : '준비가 되면 준비 완료를 눌러 주세요';
}
function toRoom() {               // 대전이나 덱 화면에서 대기실로
  if (LB.gone) return multi(LB.gone);
  net = null; LB.ready = false; LB.seen = Date.now(); if (LB.foe) LB.foe.ready = false; mode = 'room'; screen('room'); beat(); drawRoom();
}
const roomOn = (code, host, j, got1) => { let room; const at = f => (...a) => { const go = () => { if (j !== job) return; room = got1.room; if (!room) return setTimeout(go, 50); f(room, ...a); }; go(); }; return {
  join: at((r, foe, again) => {
    if (!host) return LB || sit(r, code, false, foe);
    if (again && net?.room === r && mode === 'play' && !net.gone) { net.idle = 0; return shareStart(); }      // 대전 중에 잠깐 끊겼다가 돌아옴
    if (!LB) return;               // 자리에 앉을 때 room.foe를 그대로 씀
    LB.foe = foe; LB.seen = Date.now(); advert(0); beat(); drawRoom();
  }),
  start: at((r, foe, snap) => { if (LB) guestStart(r, foe, snap); }),
  msg: m => { if (LB && LB.room === got1.room) { roomMsg(m); if (net && net.room === got1.room) got(m); } },
  full: () => { if (j === job) multi('이미 두 명이 있는 방이에요'); },
  none: () => { if (j === job && !LB) multi('방을 찾지 못했어요. 코드를 확인해 주세요'); }
}; };
async function makeRoom() {
  const j = ++job; wake(); seeking('방 만드는 중', '');
  try {
    for (let i = 0; i < 5 && j === job; i++) {
      const code = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000), box = {}, room = await openRoom(code, true, me(), roomOn(code, true, j, box), true);
      if (!room) continue; if (j !== job) return room.close();
      box.room = room; return sit(room, code, true, room.foe);
    }
  } catch (e) { if (j === job) fail(e); }
}
async function joinRoom(code) {
  if (!/^\d{4}$/.test(code)) { $('joinmsg').textContent = '숫자 네 자리를 넣어 주세요'; return; }
  const j = ++job, box = {}; wake(); seeking('방에 들어가는 중', '');
  try { const room = await openRoom(code, false, me(), roomOn(code, false, j, box), true); if (j !== job) return room.close(); box.room = room; } catch (e) { if (j === job) fail(e); }
}

/* 온라인: 대전 */
const newNet = (room, foe, host) => ({room, foe, host, idle: 0, tick: 0, soon: 0, n: 0, ack: 0, pend: [], hid: 0});
function hostStart(room, foe, again) {
  if (again && net && !net.gone) { net.idle = 0; return shareStart(); }     // 손님이 잠깐 끊겼다가 다시 인사함
  room.game = (room.game || 0) + 1; net = newNet(room, foe, true); begin(foe.nick, `트로피 ${foe.cups}`);
  G = newGame(deck, foe.deck); toast('대전 시작!', 1200); shareStart();
}
const shareStart = () => net.room.send({t: 'start', to: net.foe.id, nick, cups, deck, s: {G: pack(G), ack: net.ack, n: net.room.game}});
const share = () => { net.tick = 0; net.soon = 0; net.room.send({t: 's', s: {G: pack(G), ack: net.ack}}); };
function guestStart(room, foe, s) {
  if (net && net.room === room && mode === 'play') { net.idle = 0; return takeState(s); }
  if (!s || !validGame(s.G) || s.n === room.game) return;      // 늦게 도착한 지난 판의 시작 신호는 무시
  room.game = s.n; net = newNet(room, foe, false); begin(foe.nick, `트로피 ${foe.cups}`);
  G = flipGame(s.G); G.nid = 1e6; toast('대전 시작!', 1200); room.send({t: 'g'});
}
function rematch() { if (net?.host && net.meAgain && net.foeAgain) { const {room, foe} = net; hostStart(room, foe); } }
function sent(k, at) {            // 내가 카드를 냄
  if (net.host) { net.soon = 1; return; }
  const p = {k, x: at.x, y: at.y, n: ++net.n, at: G.t}; net.pend.push(p);
  net.room.send({t: 'p', k, x: W - at.x, y: H - at.y, n: p.n});
}
function got(m) {
  net.idle = 0;
  if (m.t === 'p' && net.host && mode === 'play' && isCard(m.k) && Number.isFinite(m.x) && Number.isFinite(m.y) && m.n > net.ack) {
    const p = G.p[1], i = p.hand.indexOf(m.k); net.ack = m.n; net.soon = 1;
    if (i < 0) return;
    if (p.en > CARDS[m.k].cost - .6) p.en = Math.max(p.en, CARDS[m.k].cost);      // 전송 시간만큼 봐줌
    play(G, 1, i, m.x, m.y);
  }
  if (m.t === 's' && !net.host) takeState(m.s);
  if (m.t === 'e' && SAYS[m.i]) bubble(1, SAYS[m.i]);
  if (m.t === 'again') { net.foeAgain = 1; if (mode === 'over' && !net.meAgain) $('why').textContent = `${net.foe.nick} 님이 한 판 더 하고 싶어 해요`; rematch(); }
  if (m.t === 'quit' && mode === 'play') { net.gone = 1; finish(0, '상대가 포기했어요.'); }
  if (m.t === 'bye') { net.gone = 1; if (mode === 'play') finish(0, '상대가 나갔어요.'); else { $('again').disabled = true; $('again').textContent = '상대가 나감'; } }
}
function takeState(s) {           // 손님: 방장이 보낸 상태를 받아 내 화면에 맞춤
  if (mode !== 'play' || !s || !validGame(s.G)) return;
  const old = G, N = flipGame(s.G), over = N.over; N.nid = 1e6;
  net.pend = net.pend.filter(p => p.n > s.ack && old.t - p.at < 5);
  for (const p of net.pend) {     // 아직 전달되지 않은 내 카드는 다시 놓음
    const i = N.p[0].hand.indexOf(p.k), from = N.nid; if (i < 0) continue;
    N.p[0].en = Math.max(N.p[0].en, CARDS[p.k].cost); play(N, 0, i, p.x, p.y);
    for (const e of N.ents) if (e.id >= from) e.wait = Math.max(.05, 1 - (old.t - p.at));
  }
  for (let i = Math.min(24, Math.round((old.t - N.t) * 60)); i > 0 && !over; i--) { update(N, 1 / 60); N.over = null; }
  N.ev = [];
  const was = new Map(old.ents.map(e => [e.id, e])), now = new Set(N.ents.map(e => e.id)), fresh = new Set();
  for (const e of N.ents) {
    const o = was.get(e.id);
    if (o) { const q = ease.get(e.id), dx = o.x - e.x + (q?.x || 0), dy = o.y - e.y + (q?.y || 0); if (Math.hypot(dx, dy) < 4) ease.set(e.id, {x: dx, y: dy}); else ease.delete(e.id); if (o.atk < e.atk) e.atk = o.atk; }
    else if (e.team && e.wait > 0 && !fresh.has(e.k)) { fresh.add(e.k); N.ev.push({e: 'play', k: e.k, team: 1, x: e.x, y: e.y}); }
  }
  for (const o of old.ents) if (o.id < 1e6 && !now.has(o.id)) N.ev.push({e: 'die', k: o.k, team: o.team, x: o.x, y: o.y});
  N.ev.push(...old.ev); G = N;
  if (over) G.ev.push({e: 'over', win: over.win, real: 1});
}
function netFrame(dt) {           // 매 화면마다. 멈춰서 기다려야 하면 true
  net.idle += dt; net.tick += dt; net.hid = 0;
  for (const [id, q] of ease) { const f = Math.exp(-dt * 9); q.x *= f; q.y *= f; if (Math.abs(q.x) + Math.abs(q.y) < .01) ease.delete(id); }
  if (net.idle > 15) { bail(); finish(0, '상대의 연결이 끊겼어요.'); return true; }
  if (net.host) { if (net.tick > .5 || net.soon && net.tick > .08) { if (net.idle > 1.8) { net.tick = 0; shareStart(); } else share(); } }   // 답이 없으면 시작 신호부터 다시
  else if (net.tick > .7) { net.tick = 0; net.idle > 4 ? net.room.hello() : net.room.send({t: 'g'}); }
  if (net.idle > 1.8) { put('wait', Math.floor(net.idle), () => toast('상대를 기다리는 중', 1400)); return true; }
  return false;
}
const SAYS = ['안녕!', '잘했어!', '헉!', 'ㅋㅋㅋ', '간다아!', '고마워'];
const bubble = (team, t) => fx.push({t: 0, d: 2.2, x: 9, y: team ? 3 : 27, say: t, up: team ? -1.5 : 4.2});
$('says').innerHTML = SAYS.map((t, i) => `<button data-i="${i}">${t}</button>`).join('');
$('talk').onclick = () => { $('says').hidden = !$('says').hidden; $('talk').setAttribute('aria-expanded', !$('says').hidden); };
let said = 0;
$('says').onclick = e => { const i = e.target.dataset.i; if (i === undefined || !net) return; $('says').hidden = true; if (clock - said < 1.5) return; said = clock; bubble(0, SAYS[i]); net.room.send({t: 'e', i: +i}); };

$('quick').onclick = () => online(quick);
$('multib').onclick = () => online(multi); $('mback').onclick = home; $('slots').onclick = () => cards();
$('solo').onclick = () => dlg('solo'); $('me').onclick = () => { afterNick = null; askNick(); };
$('make').onclick = makeRoom; $('cancel').onclick = leave; $('r-leave').onclick = () => multi();
$('rooms').onclick = e => { const c = e.target.dataset.code; if (c) joinRoom(c); };
$('r-ready').onclick = () => { LB.ready = !LB.ready; beat(); drawRoom(); };
$('r-go').onclick = () => { if (LB?.foe?.ready && LB.foe.here) { LB.ready = false; hostStart(LB.room, LB.foe); } };
$('r-deck').onclick = () => { LB.ready = false; cards(); beat(); }; $('deckback').onclick = toRoom;
for (const b of document.querySelectorAll('.x')) b.onclick = leave;
$('nickform').onsubmit = e => { e.preventDefault(); const n = cleanNick($('nick').value); if (!n) return $('nick').focus(); nick = n; store.set('nick', nick); $('mynick').textContent = nick; dlg(); const f = afterNick; afterNick = null; f?.(); };
$('joinform').onsubmit = e => { e.preventDefault(); $('code').blur(); joinRoom($('code').value.trim()); };
$('mute').onclick = () => { muted = !muted; store.set('mute', muted); wake(); mute(); };
$('lv').onclick = e => { const i = [...$('lv').children].indexOf(e.target); if (i < 0) return; level = i; store.set('level', i); [...$('lv').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); };
$('nav').onclick = e => { const go = e.target.closest('button')?.dataset.go; if (go) ({home, deck: cards, log})[go](); };

/* 카드 탭 */
const tile = k => `<button class="${cardCls(k)}" id="d-${k}" data-k="${k}" aria-label="${CARDS[k].name}, 스태미나 ${CARDS[k].cost}">${cardHtml(k)}</button>`;
function cards() {
  if (!LB) leave(); mode = 'deck'; swap = null; screen('deck'); $('deck').classList.remove('swap');
  const rest = Object.keys(CARDS).filter(k => !deck.includes(k)).sort((a, b) => CARDS[a].cost - CARDS[b].cost);
  $('avg0').textContent = (deck.reduce((n, k) => n + CARDS[k].cost, 0) / 8).toFixed(1);
  $('mine').innerHTML = deck.map(tile).join(''); $('rest').innerHTML = rest.map(tile).join('');
  $('cnt').textContent = `${rest.length}장`; $('avg').innerHTML = `평균 스태미나 <b>${(deck.reduce((s, k) => s + CARDS[k].cost, 0) / 8).toFixed(1)}</b>`;
}
const stats = c => {
  const L = c.spell ? [['피해', c.dmg], ['범위', c.wide ? '가로 한 줄' : c.rad + '칸'], ['탑 피해', Math.round(c.dmg * SPELL_TOWER)]]
    : [['체력', c.hp], ['공격력', c.dmg], ['공격 간격', c.hit + '초'], ['사거리', c.range > 1 ? c.range + '칸' : '근접'], ['속도', !c.spd ? '고정' : c.spd >= 1.6 ? '빠름' : c.spd > 1.1 ? '보통' : '느림'], ['대상', c.bld ? '건물' : c.air ? '지상과 공중' : '지상']];
  if (c.n) L.push(['수', c.n + '마리']);
  return L;
};
function info(k) {
  const c = CARDS[k], mineCard = deck.includes(k), rows = stats(c);
  $('card').innerHTML = `<div class="head"><div class="${cardCls(k)}">${cardHtml(k)}</div><div><h2>${c.name}</h2><small>${RARE_N[rare(k)]} ${c.spell ? '마법' : c.spd ? '유닛' : '건물'} · ${c.role}</small>${clsHtml(c)}<p><strong>${c.skill}</strong> ${c.desc}</p></div></div><dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div class="row"><button id="close" class="btn blue">닫기</button>${mineCard ? '' : '<button id="use" class="btn">사용하기</button>'}</div>`;
  $('info').hidden = false; $('close').onclick = () => $('info').hidden = true;
  if (!mineCard) $('use').onclick = () => { $('info').hidden = true; swap = k; $('deck').classList.add('swap'); $('deck').scrollTop = 0; $('avg').textContent = `${c.name} 대신 뺄 카드를 누르세요`; };
}
$('info').onclick = e => { if (e.target === $('info')) $('info').hidden = true; };
$('deck').onclick = e => {
  const k = e.target.closest('.card')?.dataset.k;
  if (!swap) { if (k) info(k); return; }
  if (deck.includes(k)) { deck[deck.indexOf(k)] = swap; store.set('deck', deck); }
  cards();
};

/* 기록 탭 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function log() {
  leave(); mode = 'log'; screen('log');
  $('rec').textContent = `${rec[0]}승 ${rec[1]}패 ${rec[2]}무`;
  $('hist').innerHTML = hist.map(h => `<div class="hit ${['w', 'l', 'd'][h.r]}"><b>${['승리', '패배', '무승부'][h.r]}</b><strong>${h.a} : ${h.b}</strong><span>${h.d > 0 ? '+' : ''}${h.d} 트로피</span><small>${h.lv < 0 ? '온라인' : LEVELS[h.lv].name}</small><small>${h.lv < 0 ? esc(h.n) + ' 님의 덱' : '컴퓨터 덱'}</small><span></span>${mini(h.foe.filter(k => CARDS[k]))}</div>`).join('') || '<p style="text-align:center;padding:28px 0">대전을 하면 여기에 기록이 쌓여요.</p>';
}
let hidAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hidAt = Date.now(); if (mode === 'play' && !net) pause(); }
  else if (net && mode === 'play' && Date.now() - hidAt > 14000) { bail(); finish(1, '화면을 오래 떠나 있어서 대전이 끝났어요.'); }
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
  if (mode !== 'play' && mode !== 'pause' && mode !== 'over') return;
  if (!v.s) return fit();
  if (mode === 'play') {
    const guest = net && !net.host;
    if (net && netFrame(dt)) acc = 0;
    else for (acc += dt; acc >= 1 / 60; acc -= 1 / 60) { update(G, 1 / 60); if (guest) G.over = null; }
    if (guest) G.ev = G.ev.filter(e => e.e !== 'over' || e.real);
    if (net?.host && G.over && mode === 'play') { share(); setTimeout(() => net?.host && G.over && share(), 400); }
    events();
  }
  if (mode === 'play' || mode === 'over') hud();
  render(mode === 'pause' ? 0 : dt);
}
async function boot(d) {
  let n = 0; await Promise.all([loadArt(() => $('load').textContent = `캐릭터 불러오는 중 ${++n}/${PICS.length}`), document.fonts?.load('16px Jua', '충렬고상대').catch(() => {})]); $('load').remove();
  G = newGame(deck, deck); home();
  if (d?.G) { G = d.G; mode = 'play'; $('foelv').textContent = LEVELS[level].name; pause(); hud(); }          // 새 버전이 올라와도 하던 판을 이어서
  mute(); new ResizeObserver(fit).observe($('stage')); new ResizeObserver(() => drawSea($('sea'))).observe($('game')); requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => !net && (mode === 'play' || mode === 'pause') ? {G} : {});
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.peek = () => ({LB, G, mode, v, sel, deck, cups, net});       // 점검용
}
