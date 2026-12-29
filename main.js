// 화면, 입력, 소리
'use strict';      // 여기 함수가 sim.js의 같은 이름 함수를 덮어쓰지 못하게
{
const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('taeminroyale.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('taeminroyale.' + k, JSON.stringify(v)); } catch {} }};
let deck = store.get('deck', START_DECK).filter(k => CARDS[k]), level = store.get('level', 0), rec = store.get('rec', [0, 0, 0]), quiet = store.get('quiet', store.get('mute', false) ? 2 : 0);
if (deck.length !== 8) deck = START_DECK.slice();
/* 덱 세 벌. 1번은 전부터 쓰던 덱이고 2번과 3번은 처음에 추천 덱으로 채워 둡니다. */
let decks = store.get('decks', null), slot = store.get('slot', 0);
if (!Array.isArray(decks) || decks.length !== 3 || !decks.every(cleanDeck)) { decks = [deck, ['slime', 'bee', 'u27', 'ghost', 'u28', 'u18', 'storm', 'u09'], ['u23', 'u29', 'u25', 'u22', 'u26', 'u16', 'snow', 'u30']]; slot = 0; }
deck = decks[slot] || decks[slot = 0];
const saveDeck = () => { store.set('decks', decks); store.set('slot', slot); store.set('deck', deck); };
const avgCost = () => deck.reduce((n, k) => n + CARDS[k].cost, 0) / 8;
let G, mode = 'home', sel = -1, drag = null, ghost = null, fx = [], shake = 0, last = 0, acc = 0, v = {}, bg, clock = 0;

const wake = () => SND.init(), buzz = p => { if (quiet < 2) navigator.vibrate?.(p); };
const panOf = x => (x / W - .5) * 1.2;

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
  const b = low.getContext('2d', KEEP); b.scale(1 / px, 1 / px); drawField(b, v); bg = low; bg.px = px;
}
const X = x => v.ox + x * v.s, Y = y => v.oy + y * v.sy;

/* 그리기 */
function blit(k, team, x, y, sz, o = {}) {
  const u = sz * v.s / 165;
  g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale((o.flip || 1) * u * (o.sx || 1), u * (o.sy || 1)); g.globalAlpha = o.a ?? 1;
  g.drawImage(fitted(k, team, o.img ? 1 : 0, u), -130, -220, 260, 260); g.restore();
}
const _fit = new Map();           // 그릴 크기에 맞춰 줄여 둔 그림. 매번 큰 그림을 줄이지 않아 빠르고 또렷함
function fitted(k, team, wh, u) {      // 휴대폰이 그래픽 메모리를 비우면 빈 그림이 되므로 몇 초마다 원본에서 다시 만듦
  const n = Math.min(520, Math.ceil(260 * u * v.dpr / 48) * 48), id = `${k}|${team}|${wh}|${n}`, now = performance.now(), old = _fit.get(id); if (old && now < old.till) return old.c;
  if (_fit.size > 500) _fit.clear();
  const c = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(wh ? white(k, team) : sprite(k, team), 0, 0, n, n);
  _fit.set(id, {c, till: now + 2500 + Math.random() * 2500}); if (old) old.c.width = 0; return c;
}
function repaint() { _fit.clear(); fit(); if (mode !== 'play' && mode !== 'pause' && mode !== 'over') { sea(); if (mode === 'home') drawIsle($('ground'), Math.floor(cups / ROAD)); } }       // 저장해 둔 그림을 전부 새로
const disc = (x, y, r, f, st, w = 2) => { g.beginPath(); g.ellipse(x, y, r, r * .82, 0, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (st) { g.strokeStyle = st; g.lineWidth = w; g.stroke(); } };
const BIG = 1.32;                 // 유닛은 실제 몸집보다 크게 그림
/* 손맛. 전투 계산과 따로, 체력과 공격 시각이 바뀐 것을 보고 밀림, 번쩍임, 찌그러짐을 만듭니다. 온라인에서도 같은 느낌이 납니다.
   hold: 큰 한 방이 꽂힐 때 화면 전체가 잠깐 멈추는 시간. 멈춘 만큼(debt)은 바로 뒤에 조금 빨리 돌려 갚습니다. */
const V = new Map(); let ids = new Map(), hold = 0, debt = 0, lastStop = -9, warn = 0;
const stop = t => { if (calm || clock - lastStop < .3) return; lastStop = clock; hold = Math.max(hold, t); };
const jolt = p => { shake = Math.max(shake, p); };
const heavy = d => d.dmg >= 180 && !d.pv;
function watch(dt) {
  ids = new Map(G.ents.map(e => [e.id, e]));
  for (const e of G.ents) {
    const d = DEF[e.k]; let q = V.get(e.id);
    if (!q) V.set(e.id, q = {hp: e.hp, lag: e.hp, lw: 0, x: 0, y: 0, vx: 0, vy: 0, sq: 0, sv: 0, fl: 0, at: e.atk, down: !(e.wait > .67), smoke: 0});
    if (!q.down && e.wait <= .67) { q.down = true; if (!d.any) touchdown(e, d); else if (d.any) q.down = 2; }
    if (q.down === 2 && e.wait <= 0) { q.down = true; touchdown(e, d); }
    const lost = q.hp - e.hp; q.hp = e.hp;
    if (lost > 8) struck(e, d, q, lost); else if (lost < 0) q.lag = Math.max(q.lag, e.hp);
    if (e.atk < q.at) swing(e, d); q.at = e.atk;
    q.fl = Math.max(0, q.fl - dt); q.lw -= dt; if (q.lw <= 0) q.lag += (e.hp - q.lag) * Math.min(1, dt * 7);
    for (let i = 0; i < 2; i++) { const h = Math.min(.05, dt) / 2; q.vx -= (q.x * 420 + q.vx * 24) * h; q.vy -= (q.y * 420 + q.vy * 24) * h; q.x += q.vx * h; q.y += q.vy * h; q.sv -= (q.sq * 700 + q.sv * 17) * h; q.sq += q.sv * h; }
    if (d.tower && e.hp < d.hp / 2 && (q.smoke -= dt) < 0) {      // 반쯤 부서진 탑은 연기, 더 부서지면 불
      const hot = e.hp < d.hp / 4; q.smoke = hot ? .07 : .16; const x = e.x + Math.random() * 1.6 - .8;
      fx.push({t: 0, d: .9, x, y: e.y - 1.6, vx: .3, vy: -1.6, r: .25 + Math.random() * .25, c: hot && Math.random() < .6 ? ['#ff9d2e', '#ffd23f', '#ff5a3c'][Math.random() * 3 | 0] : '#5b5560', grow: hot ? -.6 : .9});
    }
  }
  if (V.size > G.ents.length) for (const id of V.keys()) if (!ids.has(id)) V.delete(id);
}
function touchdown(e, d) {
  const w = Math.min(1, (d.sz - 1.2) / 2 + (d.hp > 1300 ? .25 : 0)), q = V.get(e.id); q.sv = 6 + w * 5;
  fx.push({t: 0, d: .32, x: e.x, y: e.y, ring2: d.r + .5 + w * 1.2, c: '#fff'}); dust(e.x, e.y, 4 + w * 9 | 0, 2 + w * 3); if (w > .5) jolt(.05 + w * .1);
  SND.play('land', {w, pan: panOf(e.x)}); if (!e.team) buzz(8 + w * 14 | 0);
}
function swing(e, d) {            // 막 공격한 순간
  const t = ids.get(e.tg), pan = panOf(e.x), a = t ? Math.atan2(t.y - e.y, t.x - e.x) : e.face > 0 ? 0 : 3.14;
  if (d.tower) return SND.play(e.k === 'king' ? 'dong' : 'ding', {pan});
  if (d.pierce) return;
  if (!d.pv) return SND.play('swing', {w: heavy(d) ? 1 : .2, pan});
  SND.play({heart: 'heart', coin: 'coin', mok: 'mok', paper: 'paper', zap: 'zap', star: 'heart', gift: 'paper'}[d.shape] || (e.k === 'u15' || e.k === 'u25' || e.k === 'u01' ? 'laser' : 'shot'), {pan});
  fx.push({t: 0, d: .1, x: e.x + Math.cos(a) * (d.r + .3), y: e.y + Math.sin(a) * (d.r + .3) - (d.fly ? 1.5 : 0) - d.sz * .45, flash: .55, a, c: d.col || '#fff'});
}
function struck(e, d, q, dmg) {   // 막 맞은 순간
  let by = null, bd = 9; for (const o of G.ents) if (o.team !== e.team && o.tg === e.id && o.atk < .09) { const m = dist(o, e); if (m < bd) { bd = m; by = o; } }
  const w = Math.min(1, dmg / 260), big = by && heavy(DEF[by.k]), dx = by ? (e.x - by.x) / (bd || 1) : -e.face, dy = by ? (e.y - by.y) / (bd || 1) : 0, pan = panOf(e.x);
  q.fl = .07 + w * .07; q.lw = .35;
  if (d.tower) {
    q.vx += dx * 3 * w; q.sv += 2 + w * 5; chips(e.x + dx * -.8, e.y - .8, 3 + w * 7 | 0, ['#fff3dc', '#cfc4b2', '#e0c9a4']); SND.play('brick', {pan, w});
    if (!e.team) { warn = Math.max(warn, .25 + w * .25); if (big) buzz(18); }
  } else {
    const light = .5 / Math.max(.35, d.r); q.vx += dx * w * 15 * light; q.vy += dy * w * 15 * light; q.sv += 4 + w * 9;
    if (!big) SND.play(dmg < 70 ? 'poke' : 'hit', {pan, w});
  }
  if (!by || DEF[by.k].tower) return;
  if (big) { const a = Math.atan2(dy, dx); fx.push({t: 0, d: .24, x: e.x, y: e.y - (d.fly ? 1.5 : 0) - d.sz * .4, slash: 1.5, a, c: DEF[by.k].col || TEAM[by.team].l}); sparks(e.x, e.y - d.sz * .4, a, 9, TEAM[by.team].l); SND.play('crush', {pan, w: .8}); stop(.05 + w * .035); jolt(.1 + w * .08); if (!by.team) buzz(12); }
  else if (!DEF[by.k].pv && !DEF[by.k].splash) fx.push({t: 0, d: .15, x: e.x - dx * .2, y: e.y - (d.fly ? 1.5 : 0) - d.sz * .35, slash: .6, a: Math.atan2(dy, dx) + Math.random() - .5, c: '#fff'});
}
const dust = (x, y, n, p) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .4; fx.push({t: 0, d: .3 + Math.random() * .3, x: x + Math.cos(a) * .3, y: y + Math.sin(a) * .2, vx: Math.cos(a) * p, vy: Math.sin(a) * p * .55 - .4, r: .18 + Math.random() * .2, c: ['#fff', '#efe3c8', '#d9c9a4'][i % 3], grow: .4, drag: 5}); } };
const chips = (x, y, n, cols) => { for (let i = 0; i < n; i++) fx.push({t: 0, d: .5 + Math.random() * .4, x, y, vx: Math.random() * 7 - 3.5, vy: -2 - Math.random() * 5, g: 16, chip: .14 + Math.random() * .2, c: cols[i % cols.length], rot: Math.random() * 6}); };
const sparks = (x, y, a, n, c) => { for (let i = 0; i < n; i++) { const b = a + (Math.random() - .5) * 1.5, p = 7 + Math.random() * 9; fx.push({t: 0, d: .16 + Math.random() * .16, x, y, vx: Math.cos(b) * p, vy: Math.sin(b) * p, line: .05, c: i % 2 ? '#fff' : c, drag: 5}); } };
const _white = {};
function white(k, team) {         // 번쩍일 때 쓰는 하얀 실루엣
  const id = k + team; if (_white[id]) return _white[id]; const m = sprite(k, team), c = document.createElement('canvas'); c.width = c.height = 260; const q = c.getContext('2d', KEEP);
  q.drawImage(m, 0, 0, 260, 260); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, 260, 260); return _white[id] = c;
}
let lit;                         // 지금 끌고 있는 카드가 때릴 수 있는 적
function drawEnt(e) {
  const d = DEF[e.k], s = v.s, c = TEAM[e.team], q0 = ease.get(e.id), Q = V.get(e.id) || {x: 0, y: 0, sq: 0, fl: 0, lag: e.hp}, x = X(e.x + (q0?.x || 0)), y = Y(e.y + (q0?.y || 0)), air = d.fly ? s * 1.5 : 0;
  let o = {flip: 1, sx: 1, sy: 1, rot: 0}, px = x + Q.x * s, py = y + Q.y * s - air + d.r * s * (d.tower ? .45 : .4), fall = 0;
  if (e.wait > 0) { fall = Math.max(0, 1 - (1 - e.wait) * 3); py -= fall * (2 - fall) * s * 9; o.sy = 1 + fall * .25; o.sx = 1 - fall * .15; o.a = Math.min(1, (1 - e.wait) * 9); }
  disc(x + s * .12, y + s * .06, d.r * s * (d.tower ? 1.15 : 1.1) * (1 - fall * .6), `rgba(50,20,40,${.28 * (1 - fall * .5)})`);
  if (!d.tower) disc(x, y, d.r * s * 1.1, c.c + '55', c.c, s * .1);
  if (d.tower) { if (e.atk < .2) o.sy = 1 - Math.sin(e.atk / .2 * 3.14) * .05; }
  else if (!(e.wait > 0) && !calm) {
    const t = ids.get(e.tg), near = t && gap(e, t) <= d.range + .1, m = t ? dist(e, t) || 1 : 1, dx = t ? (t.x - e.x) / m : e.face, dy = t ? (t.y - e.y) / m : 0, big = heavy(d), wu = Math.min(big ? .34 : .2, d.hit * .25);
    if (d.fly) py += Math.sin(clock * 5 + e.id) * s * .12;
    if (d.spd && !near) { const w = e.walk * 4.6; py -= Math.abs(Math.sin(w)) * s * .18; o.rot = Math.sin(w) * .06 + e.face * (d.spd > 1.7 ? .1 : .03); o.sy *= .97 + Math.abs(Math.sin(w)) * .07; }
    else { const b = Math.sin(clock * 3.2 + e.id * 1.7) * .02; o.sy *= 1 + b; o.sx *= 1 - b; }
    if (near && e.cd > 0 && e.cd < wu && e.atk > .3 && !(e.stun > 0)) {             // 치기 전에 몸을 뒤로 뺌
      const q = 1 - e.cd / wu, z = big ? 1 : .6; o.rot -= e.face * q * .22 * z; o.sy *= 1 - q * .1 * z; o.sx *= 1 + q * .07 * z; px -= dx * q * s * .22 * z; py -= dy * q * s * .15 * z;
      if (d.pierce) { const r = q * s * .5; disc(px + dx * s * .7, py - d.sz * s * .75, r, d.col + '99', '#fff', s * .06); }
    }
    if (e.atk < .34) {            // 내지르고 돌아옴
      const p = e.atk / .34, L = p < .18 ? p / .18 : (1 - (p - .18) / .82) ** 2, z = d.pv || d.pierce ? -.24 : big ? .85 : .5;
      px += dx * L * s * z; py += dy * L * s * z * .8; o.rot += e.face * L * (z < 0 ? -.14 : big ? .42 : .3); o.sx *= 1 + L * (z < 0 ? -.06 : .16); o.sy *= 1 - L * (z < 0 ? -.04 : .1);
    }
  }
  o.sx *= 1 + Q.sq * .55; o.sy *= 1 - Q.sq * .55;
  if (hold > 0 && Q.fl > 0) px += Math.sin(hold * 400 + e.id) * s * .12;
  if (e.lift > 0) { py -= s * 1.6 * Math.sin(Math.min(1, (1.4 - e.lift) * 4, e.lift * 6) * 1.57); o.rot = Math.sin(clock * 3 + e.id) * .25; }
  if (d.any && e.wait > .3) o.a = 0;
  if (d.ar && !(e.wait > 0)) disc(x, y, d.ar * s, null, (e.mute > 0 ? '#777777' : d.col || '#e8e8e8') + '45', s * .06);
  if (e.stun > 0) { o.rot = Math.sin(clock * 14) * .04; o.sy *= .92; }
  o.flip = d.tower ? 1 : IMG[e.k] && (e.k === 'u28' || e.k === 'u29') ? -e.face : e.face;
  const sz = d.sz * (d.tower ? .96 : BIG) * (1 + .08 * (e.ate || 0)) * (e.film > 0 ? 1.25 : 1);
  if (d.shy && G.ents.some(q => q !== e && q.team === e.team && !DEF[q.k].tower)) o.a = Math.min(o.a ?? 1, .6);
  blit(e.k, e.team, px, py, sz, o);
  if (Q.fl > 0) blit(e.k, e.team, px, py, sz, {...o, a: Math.min(1, Q.fl * 14) * (d.tower ? .45 : .9) * (o.a ?? 1), img: 1});
  if (lit?.has(e.id)) blit(e.k, e.team, px, py, sz, {...o, a: (d.tower ? .4 : .62) + (calm ? 0 : Math.sin(clock * 9) * .12), img: 1});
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
  if (d.stack && e.hits > 1 && !(e.mute > 0)) label(`+${Math.min(10, e.hits - 1) * Math.round(d.stack * 100)}%`, x, top - s * .5, s * .6, '#ffb347');
  if (d.tower || e.hp >= maxHp(e)) return;
  lifeBar(e, x, y, py - sz * s * 1.04);
}
function alarm(e) {              // 여기 놓으면 나를 노릴 적: 머리 위 붉은 느낌표
  const d = DEF[e.k], s = v.s, z = Math.max(20, s * 1.5) * (1 + (calm ? 0 : Math.abs(Math.sin(clock * 6)) * .15)), x = X(e.x), y = Math.max(z * .7, Y(e.y) - (d.fly ? s * 1.5 : 0) - d.sz * (d.tower ? .96 : BIG) * s * 1.05 - z * .5);
  disc(x, y, z * .58, '#fff', INK, 2); g.font = `${z}px Jua,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8202e'; g.fillText('!', x, y + z * .04);
}
function lifeBar(e, x, y, up) {
  const d = DEF[e.k], s = v.s, c = TEAM[e.team];
  const w = (d.tower ? 2.7 : Math.max(1.2, d.r * 2.6)) * s, h = s * (d.tower ? .46 : .24), by = d.tower ? (e.k === 'king' ? (e.team ? y + s * .75 : y + s * .7) : y + s * .75) : up - h;
  if (e.k === 'king' && !e.on) return;
  g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2 - 1.5, by - 1.5, w + 3, h + 3, h / 2); g.fill();
  const lag = V.get(e.id)?.lag ?? e.hp; if (lag > e.hp + 1) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - w / 2, by, Math.max(h * .6, w * Math.min(1, lag / maxHp(e))), h, h / 2); g.fill(); }      // 방금 깎인 만큼은 하얗게 남았다 줄어듦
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
function puff(x, y, n, cols, pow, up = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, p = pow * (.4 + Math.random() * .6); fx.push({t: 0, d: .35 + Math.random() * .35, x, y, vx: Math.cos(a) * p, vy: Math.sin(a) * p - up, r: .1 + Math.random() * .2, c: cols[i % cols.length], drag: 2}); } }
// 글자가 서로 겹치지 않게, 가까이에 방금 뜬 글자가 있으면 새로 띄우지 않음
const crowded = (e, say) => { const L = fx.filter(f => f.pop || f.say); return L.length > 5 || L.some(f => (say ? f.say : f.t < .75 || f.say) && Math.abs(f.x - e.x) < 4 && Math.abs(f.y - e.y) < 3.5); };
function events() {
  for (const e of G.ev) {
    const pan = panOf(e.x ?? 9);
    if (e.e === 'play') { const c = CARDS[e.k]; if (c.line && !crowded(e, 1)) { fx.push({t: -.35, d: 1.5, x: e.x, y: e.y, say: c.line, up: c.sz * BIG + (c.fly ? 1.5 : 0)}); SND.voice(c.line, Object.keys(CARDS).indexOf(e.k) + 1, pan); } if (!e.team) { SND.play('card', {pan}); buzz(6); } }
    if (e.e === 'hit') {
      const d = DEF[e.k], c = d.col; if (e.r) { fx.push({t: 0, d: .3, x: e.x, y: e.y, ring2: e.r + .3, c: c || '#fff', fill: 1}); puff(e.x, e.y, 9, c ? [c, '#fff'] : ['#fff', '#ffd23f'], 6, 1); dust(e.x, e.y, 5, 3); SND.play('boom', {pan, w: .5}); if (!d.pv) jolt(.1); }
      else if (d.pv) { sparks(e.x, e.y - .7, Math.random() * 6.28, 4, c || '#ffd23f'); fx.push({t: 0, d: .12, x: e.x, y: e.y - .7, flash: .42, a: Math.random() * 6, c: c || '#ffd23f'}); }
    }
    if (e.e === 'beam') { const big = DEF[e.k].pierce; fx.push({t: 0, d: big ? .42 : .24, x: e.x, y: e.y, x2: e.x2, y2: e.y2, beam: DEF[e.k].col || '#ff5a6a', w: e.w * (big ? 1.35 : 1)}); if (big) { SND.play('beam', {pan, w: .8}); jolt(.14); stop(.04); for (let i = 0; i < 10; i++) { const q = Math.random(); sparks(e.x + (e.x2 - e.x) * q, e.y + (e.y2 - e.y) * q - .8, Math.random() * 6.28, 1, DEF[e.k].col); } } else SND.play('swing', {w: .6, pan}); }
    if (e.e === 'pop' && !crowded(e)) { fx.push({t: 0, d: .95, x: e.x, y: e.y, pop: e.s, c: e.c, up: 2.2 * BIG}); SND.play('good', {pan}); }
    if (e.e === 'spore') { puff(e.x, e.y - .4, 16, ['#c58cff', '#e9d1ff', '#8fd36b'], 5, 1); fx.push({t: 0, d: .4, x: e.x, y: e.y, ring2: 1.3, c: '#c58cff', fill: 1}); SND.play('land', {pan, w: .5}); }
    if (e.e === 'heal') { fx.push({t: 0, d: .6, x: e.x + Math.random() * .8 - .4, y: e.y, plus: 1}); SND.play('heal', {pan}); }
    if (e.e === 'frog') { fx.push({t: 0, d: .7, x: e.x, y: e.y, pic: 'frog', rad: 2.4}); dust(e.x, e.y, 14, 6); jolt(.2); SND.play('frog', {pan, w: .8}); }
    if (e.e === 'spell' && CARDS[e.k].wide) { fx.push({t: 0, d: .4, y: e.y, bus: e.team ? -1 : 1}); for (let x = 1; x < W; x += 2) { puff(x, e.y, 5, ['#ff7fa8', '#fff', '#ffd23f'], 6); dust(x, e.y + .5, 3, 3); } jolt(.4); stop(.07); SND.play('bus', {w: 1}); buzz(35); continue; }
    if (e.e === 'spell' && e.n && e.k === 'frog') { SND.play('frog', {pan, w: .4}); continue; }
    if (e.e === 'spell' && e.n) { fx.push({t: 0, d: .3, x: e.x, y: e.y, ring2: e.r + .2, c: '#fff'}); if (e.k === 'storm') jolt(.1); SND.play(e.k, {pan, w: .35}); puff(e.x, e.y, 12, {storm: ['#ffd23f', '#b48cff', '#fff'], snow: ['#fff', '#bfe3ff']}[e.k], e.r * 4); continue; }      // 나눠 내리는 마법의 두 번째부터는 가볍게
    if (e.e === 'spell') { const big = e.k === 'frog'; fx.push({t: 0, d: .45, x: e.x, y: e.y, rad: e.r, pic: big ? e.k : null, ring: 1}, {t: 0, d: .35, x: e.x, y: e.y, ring2: e.r + .6, c: '#fff'}); if (e.k !== 'snow') { jolt(big ? .34 : .24); stop(.06); buzz(25); } SND.play(e.k, {pan, w: .8}); dust(e.x, e.y, 16, e.r * 3); puff(e.x, e.y, 24, {frog: ['#6fc455', '#fff'], storm: ['#ffd23f', '#b48cff', '#fff'], snow: ['#fff', '#bfe3ff']}[e.k], e.r * 4); }
    if (e.e === 'die') DEF[e.k].tower ? collapse(e) : e.gone ? flyOff(e) : corpse(e);
    if (e.e === 'over') finish(e.win);
  }
  G.ev.length = 0;
  if (fx.length > 420) { const keep = fx.filter(f => !(f.r || f.chip || f.line)); fx = keep.concat(fx.filter(f => f.r || f.chip || f.line).slice(-Math.max(0, 420 - keep.length))); }
}
function flyOff(e) {              // 할 일을 마치고 떠남(붕붕벌): 쓰러지지 않고 하늘로 날아감
  fx.push({t: 0, d: 1, x: e.x, y: e.y - 1.5, leave: e.k, team: e.team, face: -(e.gone || 1), vx: -(e.gone || 1) * 1.8, vy: -5}); if (!crowded(e)) fx.push({t: 0, d: .8, x: e.x, y: e.y - 1, pop: '콕!', c: '#ffd35c', up: 1.6 * BIG}); SND.play('poke', {pan: panOf(e.x)});
}
function corpse(e) {              // 쓰러질 때: 맞은 쪽으로 튕겨 날아가며 사라짐
  const d = DEF[e.k]; let dx = (Math.random() - .5) * .6, dy = e.team ? -1 : 1, bd = 4, hv = false;
  for (const o of G.ents) if (o.team !== e.team && o.atk < .12) { const m = dist(o, e); if (m < bd && m > .01) { bd = m; dx = (e.x - o.x) / m; dy = (e.y - o.y) / m; hv = heavy(DEF[o.k]); } }
  if (hv) { const a = Math.atan2(dy, dx), y = e.y - (d.fly ? 1.5 : 0) - d.sz * .4; fx.push({t: 0, d: .26, x: e.x, y, slash: 1.7, a, c: TEAM[1 - e.team].l}); sparks(e.x, y, a, 14, TEAM[1 - e.team].l); SND.play('crush', {pan: panOf(e.x), w: .9}); stop(.085); jolt(.2); if (e.team) buzz(20); }      // 마지막 한 방
  const p = hv ? 6 : 4; fx.push({t: 0, d: hv ? .6 : .48, x: e.x, y: e.y - (d.fly ? 1.5 : 0), vx: dx * p, vy: dy * p * .7, corpse: e.k, team: e.team, face: dx > 0 ? -1 : 1, up: hv ? 2.6 : 1.5, drag: 2.5});
  dust(e.x, e.y, 6, 2.6); puff(e.x, e.y - .6, 5, ['#fff', TEAM[e.team].l], 3, 2); SND.play('die', {pan: panOf(e.x), w: Math.min(1, d.sz / 3)});
}
function collapse(e) {            // 탑이 무너짐: 멈칫, 가라앉음, 먼지, 왕관
  const king = e.k === 'king'; hold = 0; lastStop = -9; stop(king ? .2 : .14); jolt(king ? .9 : .6); warn = e.team ? 0 : .8;
  fx.push({t: 0, d: king ? 1.3 : .95, x: e.x, y: e.y, ruin: e.k, team: e.team}, {t: 0, d: .5, x: e.x, y: e.y, ring2: king ? 7 : 5, c: '#fff'});
  chips(e.x, e.y - 1.5, king ? 40 : 26, ['#fff3dc', '#cfc4b2', TEAM[e.team].c, '#e0c9a4']); for (let i = 0; i < (king ? 5 : 3); i++) later(.12 + i * .2, () => { dust(e.x + Math.random() * 2 - 1, e.y, 12, 5); chips(e.x, e.y - .8, 7, ['#fff3dc', '#cfc4b2', TEAM[e.team].c]); jolt(.22); });
  SND.play('fall', {pan: panOf(e.x), w: 1}); buzz(e.team ? [40, 30, 60] : [120, 50, 120]);
  fx.push({t: -.35, d: .95, x: e.x, y: e.y - 1.5, crown: 1 - e.team}); later(1.25, () => { SND.play('crown', {i: G.p[1 - e.team].crowns - 1}); const b = $('f' + (1 - e.team)).parentNode; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  if (!king) toast(e.team ? '종탑을 무너뜨렸다!' : '내 종탑이 무너졌어요', 1700, 1);
}
const todo = []; const later = (t, f) => todo.push({t: clock + t, f});
const lane = (y, r, f, st) => { g.beginPath(); g.roundRect(X(0), Y(y - r), W * v.s, r * 2 * v.sy, v.s * .4); g.fillStyle = f; g.fill(); g.strokeStyle = st; g.lineWidth = 2.5; g.stroke(); };
function render(dt) {
  const s = v.s; clock += dt; shake = Math.max(0, shake - dt); warn = Math.max(0, warn - dt); if (dt) watch(dt);
  for (let i = todo.length; i--;) if (todo[i].t <= clock) todo.splice(i, 1)[0].f();
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  if (shake && !calm) { const p = Math.min(.55, shake) * s; g.translate(Math.sin(clock * 83) * p, Math.cos(clock * 67) * p * .9); }
  g.imageSmoothingEnabled = false; g.drawImage(bg, 0, 0, bg.width * bg.px, bg.height * bg.px); g.imageSmoothingEnabled = true;
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = s * .08; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i * 2.3 < v.w / s + 3; i++) { const x = ((i * 2.3 + (calm ? 0 : clock * .5)) % (v.w / s + 3)) - v.ox / s - 1.5, y = 14.5 + (i * 7 % 5) * .28; if (BRIDGES.some(b => Math.abs(x + .3 - b) < 2.2)) continue; g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + .3), Y(y - .15), X(x + .7), Y(y)); } g.stroke();
  for (const f of G.fallen) for (const [a, b, r, c] of [[-.6, .1, .6, '#cfc4b2'], [.5, -.1, .7, '#fff3dc'], [0, .35, .5, '#b9ab95'], [.2, -.3, .4, '#e0c9a4']]) { disc(X(f.x + a), Y(f.y + b), r * s, c, INK, s * .07); }
  const k = sel >= 0 && G.p[0].hand[sel], cd = CARDS[k];
  if (cd && !cd.spell && !cd.any) {          // 놓을 수 없는 구역
    g.fillStyle = 'rgba(190,30,30,.26)';
    for (const left of [true, false]) { const open = !towerAlive(G, 1, 'side', left), x = left ? -.1 : 9, y1 = open ? 9 : 16; g.fillRect(X(x), Y(-.35), 9.1 * s, (y1 + .35) * v.sy); }
  }
  for (const p of G.spells) { const c = CARDS[p.k], q = 1 - p.t / (p.n ? c.gap : c.delay); if (c.wide) { lane(p.y, c.rad, TEAM[p.team].c + '44', TEAM[p.team].c); continue; } disc(X(p.x), Y(p.y), c.rad * s, TEAM[p.team].c + '33', TEAM[p.team].c, 2.5); disc(X(p.x), Y(p.y), c.rad * s * q, TEAM[p.team].c + '44'); }
  let at, see;
  if (cd && ghost) { at = snap(G, 0, k, ghost.x, ghost.y); if (cd.wide) lane(at.y, cd.rad, 'rgba(255,255,255,.25)', '#fff'); else disc(X(at.x), Y(at.y), (cd.spell ? cd.rad : cd.range > 3 ? cd.range + cd.r : cd.r + .5) * s, 'rgba(255,255,255,.22)', '#fff', 2.5); }
  if (at) see = preview(G, 0, k, at.x, at.y); lit = see?.hit;
  for (const e of [...G.ents].sort((a, b) => (DEF[a.k].fly || 0) - (DEF[b.k].fly || 0) || a.y - b.y)) drawEnt(e);
  if (at && !cd.spell) blit(k, 0, X(at.x), Y(at.y) + cd.r * s * .3 - (cd.fly ? s * 1.5 : 0), cd.sz * BIG, {a: .65});
  for (const e of G.ents) if (DEF[e.k].tower) lifeBar(e, X(e.x), Y(e.y));       // 탑 체력은 유닛에 가리지 않게 맨 위에
  if (see) for (const e of G.ents) if (see.mad.has(e.id)) alarm(e);
  for (const p of G.shots) drawShot(p);
  for (const p of G.spells) {
    const c = CARDS[p.k], q = 1 - p.t / (p.n ? c.gap : c.delay), x = X(p.x), y = Y(p.y), dir = p.team ? -1 : 1;
    if (p.k === 'bus') blit('bus', 0, X(p.team ? 20 - q * 14 : q * 14 - 2), y + s, 3.4, {flip: dir});
    else if (p.k === 'frog') blit('frog', 0, x, y + s - (p.n ? 0 : 1 - q) * s * 16, 3.2);
    else for (let i = 0; i < 14; i++) { const a = i * 2.4 + (p.n || 0) * 1.1, r = Math.sqrt(i / 14) * c.rad, px = X(p.x + Math.cos(a) * r), py = Y(p.y + Math.sin(a) * r) - Math.max(0, p.t * 14 - i % 4 * .8) * s; p.k === 'storm' ? star(g, px, py, s * .45, i % 2 ? '#ffd23f' : '#b48cff', s * .08) : disc(px, py, s * .22, '#fff', '#8fc9f2', s * .06); }
  }
  for (const f of fx) {
    f.t += dt; const q = f.t / f.d; if (q >= 1 || q < 0) continue;
    if (f.vx !== undefined) { const k = Math.exp(-dt * (f.drag || 0)); f.vx *= k; f.vy = f.vy * k + (f.g || 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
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
    } else if (f.leave) { blit(f.leave, f.team, X(f.x) + Math.sin(q * 16) * s * .2, Y(f.y), DEF[f.leave].sz * BIG * (1 - q * .4), {flip: f.face, rot: 0, sx: 1, sy: 1, a: Math.min(1, (1 - q) * 1.6)});
    } else if (f.corpse) {
      const o = {flip: f.face, rot: -f.face * q * 2.2, sx: 1 - q * .25, sy: 1 - q * .25, a: Math.min(1, (1 - q) * 2.4)}, y = Y(f.y) - Math.sin(Math.min(1, q * 1.15) * 3.14) * f.up * s, d = DEF[f.corpse];
      blit(f.corpse, f.team, X(f.x), y, d.sz * BIG, o); if (q < .4) blit(f.corpse, f.team, X(f.x), y, d.sz * BIG, {...o, a: 1 - q * 2.5, img: 1});
    } else if (f.ruin) {
      const d = DEF[f.ruin], y = Y(f.y) + d.r * s * .45; g.save(); g.beginPath(); g.rect(X(f.x) - s * 5, y - s * 9, s * 10, s * 9); g.clip(); const o = {rot: Math.sin(clock * 45) * .03 + q * .1, a: 1};
      blit(f.ruin, f.team, X(f.x) + Math.sin(clock * 60) * s * .12, y + q * q * d.sz * s * 1.15, d.sz * .96, o); if (q < .16) blit(f.ruin, f.team, X(f.x), y, d.sz * .96, {a: 1 - q * 6, img: 1}); g.restore();
    } else if (f.crown !== undefined) {
      const e = q < .35 ? 0 : ((q - .35) / .65) ** 2, x0 = X(f.x), y0 = Y(f.y) - Math.min(1, q / .3) * s * 2, x = x0 + (v.w - 18 - x0) * e, y = y0 + (Y(15) + (f.crown ? -26 : 26) - y0) * e, z = s * (2.2 - e * .8) * Math.min(1, q * 6) / 24;
      g.save(); g.translate(x, y); g.rotate(Math.sin(q * 9) * .2 * (1 - e)); g.scale(z, z); P(g, 'M-9 7L-10.500 -5L-4.500 -.5L0 -8L4.500 -.5L10.500 -5L9 7Z', f.crown ? '#ff5563' : '#4fa8ff', 2); g.restore();
    } else if (f.slash) {        // 초승달 모양 궤적
      const r = f.slash * s * (.8 + q * .35), w = f.slash * s * .5 * (1 - q); g.save(); g.translate(X(f.x), Y(f.y)); g.rotate(f.a); g.lineCap = 'round'; g.globalAlpha = 1 - q * q;
      for (const [k, c] of [[1.5, INK], [1, f.c], [.45, '#fff']]) { g.beginPath(); g.arc(-r * .5, 0, r, -1.15 + q * .5, -1.15 + Math.min(1, .35 + q * 3) * 2.3); g.strokeStyle = c; g.lineWidth = Math.max(1, w * k * .55); g.stroke(); } g.restore();
    } else if (f.flash) { star(g, X(f.x), Y(f.y), f.flash * s * (1.25 - q * .7), '#fff', 0); g.globalAlpha = .55 * (1 - q); disc(X(f.x), Y(f.y), f.flash * s * 1.4, f.c);
    } else if (f.ring2) { const e = 1 - (1 - q) ** 3; g.globalAlpha = 1 - q; disc(X(f.x), Y(f.y), f.ring2 * s * e, f.fill ? f.c + '40' : null, f.c, Math.max(1, s * .3 * (1 - q)));
    } else if (f.chip) { g.save(); g.translate(X(f.x), Y(f.y)); g.rotate(f.rot + f.t * 11); g.globalAlpha = Math.min(1, (1 - q) * 3); const z = f.chip * s; g.fillStyle = INK; g.fillRect(-z - 1, -z * .7 - 1, z * 2 + 2, z * 1.4 + 2); g.fillStyle = f.c; g.fillRect(-z, -z * .7, z * 2, z * 1.4); g.restore();
    } else if (f.line) { g.globalAlpha = 1 - q; g.strokeStyle = f.c; g.lineCap = 'round'; g.lineWidth = Math.max(1.5, s * .13 * (1 - q)); g.beginPath(); g.moveTo(X(f.x), Y(f.y)); g.lineTo(X(f.x - f.vx * .045), Y(f.y - f.vy * .045)); g.stroke();
    } else { g.globalAlpha = 1 - q * q; disc(X(f.x), Y(f.y), Math.max(.5, f.r * s * (1 + q * (f.grow ?? -.5))), f.c); }
    g.globalAlpha = 1;
  }
  fx = fx.filter(f => f.t < f.d);
  if (!calm) { g.fillStyle = '#ffc4d8'; for (let i = 0; i < 9; i++) { const t = clock * (.05 + i % 3 * .012) + i * .37, x = (t * .6 + i * .211) % 1.1, y = t % 1.1; g.save(); g.translate(x * v.w + Math.sin(clock * 1.3 + i) * s * .7, y * v.h - s); g.rotate(clock * 1.5 + i); g.globalAlpha = .75; g.fillRect(-s * .13, -s * .08, s * .26, s * .16); g.restore(); } }      // 흩날리는 벚꽃
  if (warn > 0) { const r = g.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * .42, v.w / 2, v.h / 2, Math.max(v.w, v.h) * .62); r.addColorStop(0, '#ff203000'); r.addColorStop(1, `rgba(255,32,48,${Math.min(.5, warn)})`); g.fillStyle = r; g.fillRect(-20, -20, v.w + 40, v.h + 40); }
}

/* 대전 중 표시 */
const seen = {};
const put = (id, val, fn) => { if (seen[id] !== val) { seen[id] = val; fn(val); } };
const cardHtml = k => `<em>${CARDS[k].cost}</em><i style="background-image:url(${spriteUrl(k)})"></i><span>${CARDS[k].name}</span>${CLS[CARDS[k].cls] ? `<u class="c${CARDS[k].cls}">${CLS[CARDS[k].cls].n}</u>` : ''}`;
const cardCls = k => `card r${rare(k)}`;
const clsHtml = c => { const k = CLS[c.cls]; return !k ? '' : `<p class="cls"><b class="c${c.cls}">${k.n}</b>${k.up ? `<span class="up">${k.up}에 강함</span>` : ''}${k.dn ? `<span class="dn">${k.dn}에 약함</span>` : ''}${!k.up && !k.dn ? '<span>상성 없음</span>' : ''}</p>${k.how ? `<p class="how">${k.how}</p>` : ''}`; };
const mini = d => `<div class="mini">${d.map(k => `<i style="background-image:url(${spriteUrl(k)})"></i>`).join('')}</div>`;
const three = n => [0, 1, 2].map(j => `<svg class="${j < n ? 'on' : ''}" style="--i:${j}" viewBox="0 0 24 24"><use href="#crown"/></svg>`).join('');
function hud() {
  const me = G.p[0], hot = G.t > DOUBLE_AT, left = Math.ceil((G.t < FULL_TIME ? FULL_TIME : OVERTIME) - G.t);
  put('time', left, l => { $('time').textContent = `${l / 60 | 0}:${String(Math.max(0, l % 60)).padStart(2, '0')}`; $('clock').classList.toggle('late', l <= 10); if (l <= 5 && l > 0) { toast(String(l), 700); SND.play('tick'); } });
  put('phase', G.t >= FULL_TIME ? '연장전' : hot ? '스태미나 2배' : '남은 시간', t => { $('phase').textContent = t; $('clock').classList.toggle('hot', hot); if (mode === 'play' && t !== '남은 시간') { toast(t === '연장전' ? '연장전!' : '스태미나 2배!', 1700, 1); SND.play('hype'); } });
  if (G.p[1].crowns > me.crowns) behind = true;
  for (const i of [0, 1]) put('f' + i, G.p[i].crowns, n => $('f' + i).textContent = n);
  put('hand', me.hand.join(), () => me.hand.forEach((k, i) => { const b = $('hand').children[i]; if (b.dataset.k === k && b.firstChild) return; b.dataset.k = k; b.className = cardCls(k) + ' new'; b.innerHTML = cardHtml(k); b.setAttribute('aria-label', `${CARDS[k].name}, 스태미나 ${CARDS[k].cost}`); seen.poor = seen.sel = null; setTimeout(() => b.classList.remove('new'), 340); }));
  put('next', me.queue[0], k => $('next').querySelector('i').style.backgroundImage = `url(${spriteUrl(k)})`);
  put('poor', me.hand.map(k => Math.max(0, Math.ceil((1 - me.en / CARDS[k].cost) * 20))).join(), () => me.hand.forEach((k, i) => { const b = $('hand').children[i], need = Math.max(0, 1 - me.en / CARDS[k].cost); b.classList.toggle('poor', need > 0); b.style.setProperty('--need', need * 100 + '%'); }));
  put('sel', sel, () => [...$('hand').children].forEach((b, i) => b.classList.toggle('sel', i === sel)));
  put('en', Math.floor(me.en), n => { $('ricen').textContent = n; $('ricebar').classList.toggle('full', n === 10); });
  $('ricebar').style.setProperty('--p', me.en * 10 + '%');
}
let tt;
function toast(t, ms = 1800, big = 0) { if (mode !== 'play') return; $('toast').textContent = t; $('toast').classList.toggle('big', !!big); $('toast').classList.remove('on'); void $('toast').offsetWidth; $('toast').classList.toggle('num', t.length === 1); $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }

/* 조작: 카드를 끌어다 놓거나, 카드를 누른 뒤 전장을 누르기 */
$('hand').innerHTML = [0, 1, 2, 3].map(i => `<button class="card" id="card${i}"></button>`).join('');
const spot = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return y < 0 || y > r.height || x < 0 || x > r.width ? null : {x: (x - v.ox) / v.s, y: (y - v.oy) / v.sy}; };
function drop(at) {
  const k = G.p[0].hand[sel];
  if (net && net.idle > 1.8) toast('상대를 기다리는 중', 900);
  else if (play(G, 0, sel, at.x, at.y)) { sel = -1; stat.use[k] = (stat.use[k] || 0) + 1; if (net) sent(k, at); }
  else if (k) toast('스태미나가 모자라요', 900);
  ghost = null;
}
let press = 0;                   // 꾹 누르는 동안 설명을 띄움. 대전은 멈추지 않습니다.
function tip(k) {
  const c = CARDS[k]; if (mode !== 'play' || !drag || !c) return;
  drag.tip = 1; sel = drag.old; ghost = null; navigator.vibrate?.(12);
  $('tip').innerHTML = `<div class="${cardCls(k)}">${cardHtml(k)}</div><div><b>${c.name}</b><small>${c.role}</small>${clsHtml(c)}<p><strong>${c.skill}</strong> ${c.desc}</p><p class="st">${stats(c).slice(0, c.spell ? 3 : 4).map(([a, b]) => `${a} <b>${b}</b>`).join(' · ')}</p></div>`;
  $('tip').hidden = false;
}
const untip = () => { clearTimeout(press); $('tip').hidden = true; };
[...$('hand').children].forEach((b, i) => {
  b.addEventListener('pointerdown', e => { if (mode !== 'play') return; e.preventDefault(); drag = {id: e.pointerId, was: sel === i, card: 1, x: e.clientX, y: e.clientY, old: sel}; sel = i; ghost = null; clearTimeout(press); press = setTimeout(() => tip(G.p[0].hand[i]), 380); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', e => { if (mode === 'play' && !e.detail) sel = sel === i ? -1 : i; });
});
cv.addEventListener('pointerdown', e => { if (mode !== 'play' || sel < 0) return; drag = {id: e.pointerId}; ghost = spot(e); });
addEventListener('pointermove', e => { if (drag?.tip) return; if (drag?.card && drag.id === e.pointerId && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10) clearTimeout(press); if (mode === 'play' && sel >= 0 && (drag ? drag.id === e.pointerId : e.pointerType === 'mouse')) ghost = spot(e); });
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
  if (carry) putDown(); else if (!$('info').hidden) $('info').hidden = true; else if (dlgOpen) leave(); else if (mode === 'play') pause(); else if (mode === 'pause') resume();
});

/* 화면 전환. data-m이 보이는 부분을 정합니다. */
let hist = store.get('hist', []), cups = store.get('cups', Math.max(0, rec[0] * 30 - rec[1] * 20)), swap = null;
function sea() { const a = $('land').getBoundingClientRect(), b = $('game').getBoundingClientRect(); drawSea($('sea'), $('game').dataset.m === 'home' ? a.top - b.top + a.height * HORIZON : 0); }
function screen(m, veil) {
  $('game').dataset.m = m; for (const s of ['info', 'stop', 'result']) $(s).hidden = s !== veil;
  dlg(); untip();
  $('toast').classList.remove('on');
  for (const b of $('nav').children) b.dataset.go === m ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  $('game').classList.toggle('inroom', !!LB); $('deckback').hidden = !LB;
  if (m === 'home' || m === 'multi') $('n-home').setAttribute('aria-current', 'page');
  fit(); if (m !== 'play') sea();
}
/* 첫 화면의 대표 캐릭터. 덱에 든 유닛 가운데서 고릅니다. */
const pic = k => `img/${k}.webp`, heroes = () => deck.filter(k => !CARDS[k].spell);
let hero = store.get('hero', 'u19');
const heroKey = () => heroes().includes(hero) ? hero : heroes()[0];
function showHero() {
  const k = heroKey();
  $('cast').innerHTML = `<img src="${pic(k)}" alt="${CARDS[k].name}">`;
}
const turn = d => { const L = heroes(); hero = L[(L.indexOf(heroKey()) + d + L.length) % L.length]; store.set('hero', hero); showHero(); };
let swipe = 0; $('cast').onpointerdown = e => { swipe = e.clientX; }; $('cast').onclick = e => turn(e.detail && e.clientX - swipe > 30 ? -1 : 1);       // 누르거나 옆으로 밀면 다음 캐릭터
const ROAD = 300;                 // 트로피 300개마다 섬의 계절이 바뀜
function lobby() {                // 첫 화면의 숫자와 그림
  $('lvl').textContent = 1 + Math.floor(rec[0] / 3); $('ava').style.setProperty('--p', rec[0] % 3 / 3 * 100 + '%'); drawAva();
  $('mynick').textContent = nick || '나'; const next = (Math.floor(cups / ROAD) + 1) * ROAD;
  $('road').style.setProperty('--p', cups % ROAD / ROAD * 100 + '%'); $('road').querySelector('small').textContent = `${cups} / ${next}`;
  drawIsle($('ground'), Math.floor(cups / ROAD)); showHero();
}

/* 프로필 아이콘. 조건과 목록은 icons.js */
let stat = {...newStat(rec, cups, hist), ...store.get('stat', {})}, icon = store.get('icon', 'u07'), behind = false;
const iconHtml = k => `<i class="ic r${rare(k)}" style="background-image:url(${spriteUrl(k)})"></i>`;
const mineIcons = () => ICONS.filter(i => hasIcon(i, stat)).map(i => i.k);
let known = store.get('icons', null) || ICONS.filter(i => !i.goal).map(i => i.k), pickI = null;      // 이미 본 아이콘. 나머지는 빨간 점
const fresh = () => mineIcons().filter(k => !known.includes(k));
function drawAva() { $('ava').querySelector('i').outerHTML = iconHtml(icon); $('ava').querySelector('u').hidden = !fresh().length; }
function drawIcons() {
  const f = fresh(), i = ICONS.find(i => i.k === pickI), has = hasIcon(i, stat);
  $('icons').innerHTML = ICONS.map(i => { const ok = hasIcon(i, stat); return `<button data-k="${i.k}" class="${ok ? '' : 'no'} ${i.k === pickI ? 'pick' : ''} ${f.includes(i.k) ? 'new' : ''}" aria-pressed="${i.k === icon}" aria-label="${i.name}, ${i.how}">${iconHtml(i.k)}<span>${ok ? i.k === icon ? '사용 중' : i.name : `${Math.min(i.now(stat), i.goal)}/${i.goal}`}</span></button>`; }).join('');
  $('ihow').innerHTML = `<strong>${i.name}</strong><br>${i.how}${has ? '' : ` (${Math.min(i.now(stat), i.goal)}/${i.goal})`}`;
}
$('ava').onclick = () => { pickI = icon; drawIcons(); dlg('icon'); $('icons').scrollTop = 0; known = mineIcons(); store.set('icons', known); drawAva(); };
$('icons').onclick = e => {        // 얻은 아이콘은 바로 바뀌고, 아직이면 조건만 보여 줌
  const k = e.target.closest('button')?.dataset.k; if (!k) return; pickI = k;
  if (hasIcon(ICONS.find(i => i.k === k), stat)) { icon = k; store.set('icon', k); drawAva(); }
  const y = $('icons').scrollTop; drawIcons(); $('icons').scrollTop = y;
};

/* 전체화면. 첫 터치 때 켜고, 스스로 나갔으면 다음 대전을 시작할 때 다시 켭니다. */
const canFull = !!document.fullscreenEnabled; let wantFull = store.get('full', true), asked = false;
const goFull = () => { if (canFull && wantFull && !document.fullscreenElement) document.documentElement.requestFullscreen({navigationUI: 'hide'}).then(() => screenLock()).catch(() => {}); };
const screenLock = () => { try { window.screen.orientation.lock('portrait').catch(() => {}); } catch {} };
$('full').hidden = !canFull;
$('full').onclick = () => { asked = true; wantFull = !document.fullscreenElement; store.set('full', wantFull); wantFull ? goFull() : document.exitFullscreen(); };
addEventListener('click', e => { if (e.target.closest('#full')) return; if (!asked || e.target.closest('#start,#quick,#make,#again,#r-go,#r-ready,#joinform .btn')) { asked = true; goFull(); } }, true);
MIND.onlost = () => toast('학습 AI를 불러오지 못해서 기본 컴퓨터가 대신 둬요', 3500);
function setLevel(i) {            // 난이도 고르기. 학습 AI는 고르는 순간 두뇌를 미리 불러 둠
  level = LEVELS[i] ? i : 0; store.set('level', level); [...$('lv').children].forEach((b, j) => b.setAttribute('aria-pressed', j === level));
  $('lvnote').textContent = LEVELS[level].note; if (LEVELS[level].look) MIND.wake();
}
function home() {
  leave(); mode = 'home'; sel = -1; screen('home'); lobby();
  $('lv').innerHTML = LEVELS.map((l, i) => `<button id="lv${i}" aria-pressed="${i === level}">${l.name}</button>`).join(''); setLevel(level);
}
function begin(foeName, sub) {
  wake(); _fit.clear(); fx = []; V.clear(); todo.length = 0; hold = debt = warn = shake = 0; ease.clear(); behind = false; SND.play('chime'); sel = -1; drag = ghost = null; mode = 'play'; screen('play');
  $('foename').textContent = foeName; $('foelv').textContent = sub; $('r1n').textContent = foeName; $('r0n').textContent = nick || '나';
  setTimeout(versus, 0);
  $('talk').hidden = !net; $('says').hidden = true; for (const k in seen) delete seen[k];
}
function start() {                // 컴퓨터와 대전
  leave(); begin('컴퓨터', LEVELS[level].name); if (LEVELS[level].look) MIND.wake();
  G = newGame(deck, LEVELS[level].look ? AI_DECKS[Math.random() * AI_DECKS.length | 0] : randomDeck(), level);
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
  cups = Math.max(0, cups + (i ? i === 1 ? -20 : 0 : net ? 30 : [20, 30, 40, 50][level])); rec[i]++;
  hist.unshift({r: i, a: G.p[0].crowns, b: G.p[1].crowns, lv: net ? -1 : level, n: net ? net.foe.nick : '', foe: G.p[1].hand.concat(G.p[1].queue), d: cups - was}); hist = hist.slice(0, 20);
  store.set('rec', rec); store.set('cups', cups); store.set('hist', hist);
  const had = mineIcons(); countGame(stat, i, G, {cups, online: !!net, level, quit: note !== undefined, behind, avg: avgCost()}); store.set('stat', stat);
  const got = mineIcons().filter(k => !had.includes(k)); $('got').hidden = !got.length;
  if (got.length) $('got').innerHTML = `${iconHtml(got[0])}<span>새 아이콘 ${ICONS.find(i => i.k === got[0]).name}${got.length > 1 ? ` 외 ${got.length - 1}개` : ''}</span>`;
  mode = 'over'; sel = -1; drag = ghost = null; $('stop').hidden = true; setTimeout(() => { if (mode === 'over') over(win, cups - was, note); }, note === undefined ? 1700 : 0);
}
function over(win, d, note) {
  const [a, b] = G.p.map(p => p.crowns);
  $('verdict').textContent = win === 0 ? '승리!' : win === 1 ? '패배' : '무승부'; $('result').classList.toggle('lost', win !== 0); $('rhero').src = pic(heroKey());
  $('conf').innerHTML = win || calm ? '' : Array.from({length: 36}, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffc83d', '#4b93ff', '#ef4d5a', '#f3f5ff', '#c07bff'][i % 5]};animation-delay:${Math.random() * .9}s"></i>`).join('');
  win === 0 ? SND.play('win') : SND.play('lose'); for (let i = 0; i < a; i++) setTimeout(() => mode === 'over' && SND.play('crown', {i}), 330 + i * 160);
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
const mute = () => { SND.mode(quiet); $('mute').dataset.q = quiet; $('mute').setAttribute('aria-label', ['소리: 전부 켜짐', '소리: 효과음만', '소리: 꺼짐'][quiet]); };

/* 온라인: 상대 찾기 */
let nick = cleanNick(store.get('nick', '')), dlgOpen = null, job = 0, afterNick = null;
const myId = rid(10);
function dlg(id) { dlgOpen = id || null; for (const s of ['solo', 'nick', 'icon', 'seek', 'link', 'notice']) $('dlg-' + s).hidden = s !== id; }
function leave() {                // 찾기나 방에서 나오기
  job++; dlg();
  if (LB) { const r = LB.room; advert(0); clearInterval(LB.timer); LB = null; net = null; r.send({t: 'bye'}); setTimeout(r.close, 200); }
  if (net) { const r = net.room; if (!net.gone) r.send({t: 'bye'}); net = null; setTimeout(r.close, 200); }
}
const bail = () => { net.room.send({t: LB ? 'quit' : 'bye'}); net.gone = 1; };      // 대전 포기. 방에서 하던 판이면 방은 남음
const me = () => ({id: myId, nick, cups, deck, hero: heroKey(), icon});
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
  if (m.open && (rooms.size < 30 || rooms.has(m.code))) rooms.set(m.code, {code: m.code, nick: cleanNick(m.nick) || '상대', cups: Math.max(0, Math.min(99999, m.cups | 0)), icon: isIcon(m.icon) ? m.icon : 'u07', at: Date.now()}); else rooms.delete(m.code);
  drawRooms();
}
function advert(open) { if (LB?.host && hall) hall.send({t: 'ad', id: myId, code: LB.code, nick, cups, hero: heroKey(), icon, open: open && !LB.foe ? 1 : 0}); }
function drawRooms() {
  if (mode !== 'multi') return;
  for (const [k, r] of rooms) if (Date.now() - r.at > 9000) rooms.delete(k);
  const html = [...rooms.values()].map(r => `<div class="rm">${iconHtml(r.icon)}<div><b>${esc(r.nick)}의 방</b><small>코드 ${r.code} · 트로피 ${r.cups}</small></div><button class="btn green" data-code="${r.code}">참가</button></div>`).join('') || `<p>${hall ? '열린 방이 없어요. 방을 만들어 보세요!' : halling ? '방 목록을 불러오는 중' : '방 목록을 불러오지 못했어요. 방 코드로 참가해 주세요.'}</p>`;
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
  if (LB.foe) LB.room.send({t: LB.host ? 'room' : 'rd', to: LB.foe.id, nick, cups, deck, hero: heroKey(), icon, r: LB.ready, in: mode === 'room'});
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
  const {host, foe, ready} = LB, seat = (p, cls, st, on) => p ? `<div class="seat ${cls}"><img src="${pic(p.hero)}" alt="">${iconHtml(p.icon)}<b>${esc(p.nick)}</b><small>트로피 ${p.cups}</small><em class="${on ? 'on' : ''}">${st}</em></div>` : '<div class="seat e">친구를<br>기다리는 중</div>';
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
  for (const o of old.ents) if (o.id < 1e6 && !now.has(o.id)) { const t = DEF[o.k].once && old.ents.find(q => q.id === o.tg); N.ev.push({e: 'die', k: o.k, team: o.team, x: o.x, y: o.y, gone: t && o.cd < .2 && gap(o, t) <= DEF[o.k].range + .3 ? o.face || 1 : 0}); }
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
$('multib').onclick = () => online(multi); $('mback').onclick = home;
/* 공지: 새 버전이면 로비에 빨간 점, 해 본 사람에게는 한 번 저절로 열림 */
const played = hist.length || Object.keys(stat.use || {}).length;
$('ver').textContent = 'v' + VER; $('news').querySelector('u').hidden = store.get('ver', '') === VER;
$('notes').innerHTML = CHANGELOG.map((c, i) => `<details${i ? '' : ' open'}><summary><b>v${c.v}</b> ${c.t}<small>${c.d.replaceAll('-', '.')}</small></summary><ul>${c.n.map(s => `<li>${s}</li>`).join('')}</ul></details>`).join('');
const news = () => { dlg('notice'); $('notes').scrollTop = 0; store.set('ver', VER); $('news').querySelector('u').hidden = true; };
$('news').onclick = news;
const greet = () => { if (played && store.get('ver', '') !== VER && mode === 'home' && !dlgOpen && !document.querySelector('html > div')) news(); };
$('solo').onclick = () => dlg('solo'); $('me').onclick = () => { afterNick = null; askNick(); };
$('make').onclick = makeRoom; $('cancel').onclick = leave; $('r-leave').onclick = () => multi();
$('rooms').onclick = e => { const c = e.target.dataset.code; if (c) joinRoom(c); };
$('r-ready').onclick = () => { LB.ready = !LB.ready; beat(); drawRoom(); };
$('r-go').onclick = () => { if (LB?.foe?.ready && LB.foe.here) { LB.ready = false; hostStart(LB.room, LB.foe); } };
$('r-deck').onclick = () => { LB.ready = false; cards(); beat(); }; $('deckback').onclick = toRoom;
for (const b of document.querySelectorAll('.x')) b.onclick = leave;
$('nickform').onsubmit = e => { e.preventDefault(); const n = cleanNick($('nick').value); if (!n) return $('nick').focus(); nick = n; store.set('nick', nick); $('mynick').textContent = nick; dlg(); const f = afterNick; afterNick = null; f?.(); };
/* 계정: 게임 주소에서만 있음(모음 사이트의 account.js) */
const ACC = window.TaeminAccount;
if (ACC) { const L = document.querySelectorAll('.acc'), draw = () => { for (const b of L) { b.hidden = false; b.textContent = ACC.token() || ACC.auth ? '계정 ' + ACC.label() : '로그인하고 기록 저장'; } }; for (const b of L) b.onclick = () => { dlg(); ACC.open(); }; ACC.on(draw); draw(); }
$('joinform').onsubmit = e => { e.preventDefault(); $('code').blur(); joinRoom($('code').value.trim()); };
$('mute').onclick = () => { quiet = (quiet + 1) % 3; store.set('quiet', quiet); wake(); mute(); const n = $('qmsg'); n.textContent = ['음악과 효과음', '효과음만', '소리 끔'][quiet]; n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); };
addEventListener('click', e => { wake(); if (mode !== 'play' && e.target.closest('button')) SND.play('tap'); }, true);
$('lv').onclick = e => { const i = [...$('lv').children].indexOf(e.target); if (i >= 0) setLevel(i); };
$('nav').onclick = e => { const go = e.target.closest('button')?.dataset.go; if (go) ({home, deck: cards, log})[go](); };

/* 카드 탭 */
const tile = k => `<button class="${cardCls(k)}" id="d-${k}" data-k="${k}" aria-label="${CARDS[k].name}, 스태미나 ${CARDS[k].cost}">${cardHtml(k)}</button>`;
/* 보유 카드 정렬. 아종은 오리지널의 이름으로 줄을 서서 바로 오른쪽에 옵니다. 새 아종 카드를 넣으면 여기에도 적으세요. */
const ORIGIN = {u18: 'u01', u16: 'u04', u05: 'u06', u17: 'u06', u19: 'u07', u15: 'u08', u30: 'u08', u26: 'u09', u21: 'u13', u20: 'u14', u27: 'u14', u23: 'u22', u25: 'u24', u29: 'u28'};
const root = k => ORIGIN[k] || k, roleNo = k => CARDS[k].spell ? 9 : 'HSARBG'.indexOf(CARDS[k].cls);
const byName = (a, b) => CARDS[root(a)].name.localeCompare(CARDS[root(b)].name, 'ko') || !!ORIGIN[a] - !!ORIGIN[b] || CARDS[a].name.localeCompare(CARDS[b].name, 'ko');
const byCost = (a, b) => CARDS[a].cost - CARDS[b].cost || byName(a, b);
const SORTS = {cost: byCost, name: byName, role: (a, b) => roleNo(a) - roleNo(b) || byCost(a, b)};
let order = store.get('sort', 'cost'); if (!Object.hasOwn(SORTS, order)) order = 'cost';
$('sort').onclick = e => { const s = e.target.dataset.s; if (!s) return; order = s; store.set('sort', s); const y = $('deck').scrollTop; cards(); $('deck').scrollTop = y; };
function cards() {
  putDown();
  if (!LB) leave(); mode = 'deck'; swap = null; screen('deck'); $('deck').classList.remove('swap');
  const rest = Object.keys(CARDS).filter(k => !deck.includes(k)).sort(SORTS[order]);
  $('mine').innerHTML = deck.map(tile).join(''); $('rest').innerHTML = rest.map((k, i) => (order === 'role' && (!i || roleNo(k) !== roleNo(rest[i - 1])) ? `<h3 class="c${CARDS[k].cls || ''}"><b>${CLS[CARDS[k].cls]?.n || '마법'}</b></h3>` : '') + tile(k)).join('');
  for (const b of $('sort').children) b.setAttribute('aria-pressed', b.dataset.s === order);
  $('cnt').textContent = `${rest.length}장`; $('avg').innerHTML = `평균 <b>${avgCost().toFixed(1)}</b>`;
  $('sets').innerHTML = decks.map((_, i) => `<button data-i="${i}" aria-pressed="${i === slot}">덱 ${i + 1}</button>`).join('');
}
$('sets').onclick = e => { const i = e.target.dataset.i; if (i === undefined) return; slot = +i; deck = decks[slot]; saveDeck(); cards(); };
function trade(a, b) {             // 카드 두 장의 자리를 바꿈. 한쪽이 덱 밖이면 덱에 넣고 빼는 것
  const i = deck.indexOf(a), j = deck.indexOf(b); if (a === b || i < 0 && j < 0) return;
  if (i >= 0) deck[i] = b; if (j >= 0) deck[j] = a;
  const y = $('deck').scrollTop; saveDeck(); cards(); $('deck').scrollTop = y; SND.play('card'); buzz(12);
}

/* 덱 카드 끌기. 덱에 든 카드는 바로, 보유 카드는 꾹 눌러야 잡혀서 화면 넘기기와 겹치지 않습니다. */
let carry = null, noTap = 0;
function lift() { const c = carry, r = c.b.getBoundingClientRect(); c.g = c.b.cloneNode(true); c.g.id = 'carry'; c.g.style.width = r.width + 'px'; c.w = r.width; c.h = r.height; c.b.classList.add('held'); $('game').append(c.g); buzz(12); SND.play('tap'); hover(); requestAnimationFrame(edge); }
function hover() {
  const c = carry; c.g.style.transform = `translate(${c.x - c.w / 2}px,${c.y - c.h * .62}px) rotate(3deg) scale(1.08)`;
  let t = document.elementFromPoint(c.x, c.y)?.closest('#deck .card'); if (t && (t === c.b || !deck.includes(t.dataset.k) && !deck.includes(c.k))) t = null;
  if (t !== c.t) { c.t?.classList.remove('over'); t?.classList.add('over'); c.t = t; }
}
function edge() { if (!carry?.g) return; const r = $('deck').getBoundingClientRect(), a = carry.y - r.top, b = r.bottom - carry.y, d = a < 70 ? a - 70 : b < 70 ? 70 - b : 0; if (d) { $('deck').scrollTop += d * .32; hover(); } requestAnimationFrame(edge); }
function putDown(ok) { const c = carry; carry = null; if (!c) return; clearTimeout(c.t0); if (!c.g) return; noTap = Date.now(); c.g.remove(); c.b.classList.remove('held'); c.t?.classList.remove('over'); if (ok && c.t) trade(c.k, c.t.dataset.k); }
$('deck').addEventListener('pointerdown', e => {
  const b = e.target.closest('.card'); noTap = 0; if (!b || swap || carry || e.button) return;
  const k = b.dataset.k; carry = {id: e.pointerId, b, k, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, now: deck.includes(k) || e.pointerType === 'mouse'};
  carry.t0 = setTimeout(() => carry && !carry.g && lift(), 260);
});
addEventListener('pointermove', e => {
  if (carry?.id !== e.pointerId) return; carry.x = e.clientX; carry.y = e.clientY; if (carry.g) return hover();
  if (Math.hypot(e.clientX - carry.x0, e.clientY - carry.y0) > 8) { if (carry.now) lift(); else putDown(); }
});
addEventListener('pointerup', e => { if (carry?.id === e.pointerId) putDown(true); }); addEventListener('pointercancel', e => { if (carry?.id === e.pointerId) putDown(); });
for (const t of ['touchstart', 'touchmove']) $('game').addEventListener(t, e => { if (carry?.g && e.cancelable) e.preventDefault(); }, {passive: false});       // 카드를 잡은 동안은 화면이 넘어가지 않게. $('deck').addEventListener('contextmenu', e => e.preventDefault());
const stats = c => {
  const L = c.spell ? [['피해', c.waves ? `${c.dmg}씩 ${c.waves}번` : c.dmg], ['범위', c.wide ? '가로 한 줄' : c.rad + '칸'], ['탑 피해', c.tongue ? '없음' : Math.round(spellDmg(c) * SPELL_TOWER)]]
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
  if (Date.now() - noTap < 350) return; const k = e.target.closest('.card')?.dataset.k;
  if (!swap) { if (k) info(k); return; }
  if (deck.includes(k)) trade(swap, k); else cards();
};

/* 기록 탭 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function log() {
  leave(); mode = 'log'; screen('log');
  $('rec').textContent = `${rec[0]}승 ${rec[1]}패 ${rec[2]}무`;
  $('hist').innerHTML = hist.map(h => `<div class="hit ${['w', 'l', 'd'][h.r]}"><b>${['승리', '패배', '무승부'][h.r]}</b><strong>${h.a} : ${h.b}</strong><span>${h.d > 0 ? '+' : ''}${h.d} 트로피</span><small>${h.lv < 0 ? '온라인' : LEVELS[h.lv].name}</small><small>${h.lv < 0 ? esc(h.n) + ' 님의 덱' : '컴퓨터 덱'}</small><span></span>${mini(h.foe.filter(k => CARDS[k]))}</div>`).join('') || '<p style="text-align:center;padding:28px 0">대전을 하면 여기에 기록이 쌓여요.</p>';
}
let hidAt = 0;
for (const id of ['cv', 'sea', 'ground']) $(id).addEventListener('contextrestored', () => setTimeout(repaint, 50));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { repaint(); setTimeout(repaint, 600); }
  if (document.hidden) { hidAt = Date.now(); if (mode === 'play' && !net) pause(); }
  else if (net && mode === 'play' && Date.now() - hidAt > 14000) { bail(); finish(1, '화면을 오래 떠나 있어서 대전이 끝났어요.'); }
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
  if (mode !== 'play' && mode !== 'pause' && mode !== 'over') return SND.music(null);
  if (!v.s) return fit();
  if (mode === 'play') {
    const guest = net && !net.host;
    let go = dt; if (hold > 0) { hold -= dt; debt += dt; go = 0; } else if (debt > 0) { const x = Math.min(debt, dt * .6); debt -= x; go += x; }
    if (net && netFrame(dt)) acc = 0;
    else for (acc += go; acc >= 1 / 60; acc -= 1 / 60) { MIND.move(G); update(G, 1 / 60); if (guest) G.over = null; }
    if (guest) G.ev = G.ev.filter(e => e.e !== 'over' || e.real);
    if (net?.host && G.over && mode === 'play') { share(); setTimeout(() => net?.host && G.over && share(), 400); }
    events();
  }
  if (mode === 'play' || mode === 'over') hud();
  SND.music(mode !== 'play' || G.over ? null : G.t >= FULL_TIME || G.t > FULL_TIME - 15 ? 2 : G.t > DOUBLE_AT ? 1 : 0);
  render(mode === 'pause' ? 0 : hold > 0 ? dt * .12 : dt);
}
async function boot(d) {
  let n = 0; await Promise.all([loadArt(() => $('load').textContent = `캐릭터 불러오는 중 ${++n}/${PICS.length}`), document.fonts?.load('16px Jua', '충렬고상대').catch(() => {})]); $('load').remove();
  G = newGame(deck, deck); home(); setTimeout(greet, 700);
  if (d?.G) { G = d.G; mode = 'play'; $('foelv').textContent = LEVELS[level].name; pause(); hud(); }          // 새 버전이 올라와도 하던 판을 이어서
  mute(); new ResizeObserver(fit).observe($('stage')); new ResizeObserver(sea).observe($('game')); requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => !net && (mode === 'play' || mode === 'pause') ? {G} : {});
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.peek = () => ({fx, hold, V, LB, G, mode, v, sel, deck, decks, slot, icon, stat, cups, net});       // 점검용
}
