// 규칙과 전투 계산. 화면과 무관하며 G는 JSON으로 저장할 수 있는 값만 담습니다.
// 전장은 가로 18칸, 세로 30칸. 팀 0(나)이 아래, 팀 1(상대)이 위.
const W = 18, H = 30, RIVER = [14, 16], BRIDGES = [3.5, 14.5];
const DOUBLE_AT = 120, FULL_TIME = 180, OVERTIME = 240, SPELL_TOWER = .35;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const homeY = (team, y) => team ? H - y : y;            // 자기 진영 쪽이 30
const gap = (a, b) => dist(a, b) - DEF[a.k].r - DEF[b.k].r;
const isBld = e => !!(DEF[e.k].tower || DEF[e.k].life);

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function randomDeck() {
  for (;;) {
    const d = shuffle(Object.keys(CARDS)).slice(0, 8), n = f => d.filter(k => f(CARDS[k])).length;
    if (n(c => c.spell) >= 1 && n(c => c.air) >= 2 && n(c => c.bld) >= 1) return d;
  }
}
function newGame(deck0, deck1, lvl1, lvl0) {
  const G = {t: 0, nid: 1, ents: [], shots: [], spells: [], fallen: [], ev: [], over: null, p: []};
  for (const [i, d] of [deck0, deck1].entries()) {
    const q = shuffle(d), lvl = i ? lvl1 : lvl0;
    G.p.push({en: 5, hand: q.slice(0, 4), queue: q.slice(4), crowns: 0, lvl: lvl ?? null, cd: 2});
  }
  for (const team of [0, 1]) for (const [k, x, y] of [['side', 3.5, 24], ['side', 14.5, 24], ['king', 9, 27]])
    addEnt(G, k, team, x, homeY(team, y)).wait = 0;
  return G;
}
function addEnt(G, k, team, x, y) {
  const d = DEF[k], e = {id: G.nid++, k, team, x, y, hp: d.hp, cd: .3, wait: 1, tg: 0, face: 1, atk: 9, hurt: 0, walk: 0};
  if (d.life) e.life = d.life;
  G.ents.push(e);
  return e;
}
const towerAlive = (G, team, k, left) => G.ents.some(e => e.team === team && e.k === k && (k === 'king' || (e.x < 9) === left));

// 놓을 수 없는 자리면 가장 가까운 가능한 자리로 옮깁니다.
function snap(G, team, k, x, y) {
  x = clamp(x, .7, W - .7);
  let h = homeY(team, y);
  if (CARDS[k].spell) return {x, y: clamp(y, .5, H - .5)};
  const open = !towerAlive(G, 1 - team, 'side', x < 9);
  if (open) h = h < 15 ? clamp(h, 9.5, 13.6) : Math.max(h, 16.4); else h = Math.max(h, 16.4);
  return {x, y: homeY(team, Math.min(h, H - .6))};
}
function play(G, team, slot, x, y) {
  const p = G.p[team], k = p.hand[slot], c = CARDS[k];
  if (G.over || !c || p.en < c.cost) return false;
  p.en -= c.cost;
  p.queue.push(k);
  p.hand[slot] = p.queue.shift();
  ({x, y} = snap(G, team, k, x, y));
  if (c.spell) G.spells.push({k, team, x, y, t: c.delay});
  else {
    const n = c.n || 1;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + (n === 2 ? 0 : .5), r = n > 1 ? .45 + n * .08 : 0;
      addEnt(G, k, team, x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  }
  G.ev.push({e: 'play', k, team, x, y});
  return true;
}
const live = (G, id) => G.ents.find(e => e.id === id && e.hp > 0);
const mend = (e, v) => { if (e.hp > 0 && !DEF[e.k].tower) e.hp = Math.min(DEF[e.k].hp, e.hp + v); };
// u가 지금 때리면 들어갈 피해
function power(u) {
  const d = DEF[u.k]; let v = d.dmg;
  if (u.buff > 0) v *= 1.25;
  if (u.weak > 0) v *= .75;
  if (d.stack) v *= 1 + d.stack * Math.min(8, u.hits || 0);
  if (d.run && u.run > 2) v *= d.run;
  return v;
}
function hurt(G, e, dmg, u) {       // u는 때린 유닛(없을 수 있음)
  if (e.hp <= 0) return 0;
  const d = DEF[e.k], by = u && DEF[u.k];
  if (e.mark > 0) dmg *= 1.2;
  if (d.dr) dmg *= 1 - d.dr;
  if (d.lowdr && e.hp < d.hp / 2) dmg *= 1 - d.lowdr;
  if (by?.exec && e.hp < d.hp / 2) dmg *= 1 + by.exec;
  dmg = Math.min(dmg, e.hp);
  e.hp -= dmg; e.hurt = .14;
  if (e.k === 'king') e.on = 1;
  if (by && !d.tower) {
    if (by.slow) e.slow = Math.max(e.slow || 0, by.slow);
    if (by.mark) e.mark = by.mark;
    if (by.weak) e.weak = by.weak;
    if (by.stun3 && u.hits % 3 === 0) e.stun = Math.max(e.stun || 0, by.stun3);
    if (d.reflect && u.hp > 0) hurt(G, u, dmg * d.reflect);
  }
  if (by?.steal) mend(u, dmg * by.steal);
  if (e.hp > 0) return dmg;
  G.ev.push({e: 'die', k: e.k, team: e.team, x: e.x, y: e.y});
  if (by?.killheal) mend(u, by.hp * by.killheal);
  if (by?.reload) u.cd = Math.min(u.cd, .15);
  if (!d.tower) return dmg;
  G.fallen.push({k: e.k, x: e.x, y: e.y, team: e.team});
  const foe = G.p[1 - e.team];
  foe.crowns = e.k === 'king' ? 3 : Math.min(3, foe.crowns + 1);
  for (const o of G.ents) if (o.k === 'king' && o.team === e.team) o.on = 1;
  return dmg;
}
function blast(G, team, x, y, r, dmg, air, towerMul, u) {
  let sum = 0;
  for (const e of G.ents) if (e.team !== team && e.hp > 0 && (air || !DEF[e.k].fly) && dist(e, {x, y}) < r + DEF[e.k].r)
    sum += hurt(G, e, DEF[e.k].tower ? dmg * towerMul : dmg, u);
  return sum;
}
// 한 번의 공격이 닿았을 때. u는 이미 쓰러졌을 수도 있습니다.
function land(G, s, u, t, x, y) {
  const d = DEF[s.k]; let sum = 0;
  if (d.splash) sum = blast(G, s.team, x, y, d.splash, s.dmg, d.air, 1, u);
  else if (t) sum = hurt(G, t, s.dmg, u);
  if (d.chain && t) {
    let best = null, bd = 3;
    for (const e of G.ents) if (e !== t && e.team !== s.team && e.hp > 0 && dist(e, t) < bd) { bd = dist(e, t); best = e; }
    if (best) { hurt(G, best, s.dmg * d.chain, u); G.ev.push({e: 'beam', k: s.k, x: t.x, y: t.y, x2: best.x, y2: best.y, w: .5}); }
  }
  if (d.share && sum) {
    let low = null;
    for (const e of G.ents) if (e.team === s.team && !DEF[e.k].tower && e.hp < DEF[e.k].hp && dist(e, d.splash ? {x, y} : u || {x, y}) < 4 && (!low || e.hp / DEF[e.k].hp < low.hp / DEF[low.k].hp)) low = e;
    if (low) { mend(low, sum * d.share); G.ev.push({e: 'heal', x: low.x, y: low.y}); }
  }
}
function pierce(G, u, t) {          // 앞으로 쭉 뻗는 관통 공격
  const d = DEF[u.k], m = dist(u, t) || 1, dx = (t.x - u.x) / m, dy = (t.y - u.y) / m, L = Math.max(m, d.range + d.r), dmg = power(u);
  let first = 1;
  const row = G.ents.filter(e => e.team !== u.team && e.hp > 0).map(e => ({e, f: (e.x - u.x) * dx + (e.y - u.y) * dy, s: Math.abs((e.x - u.x) * dy - (e.y - u.y) * dx)}))
    .filter(o => o.f > 0 && o.f < L + DEF[o.e.k].r && (o.e === t || o.s < .35 + DEF[o.e.k].r)).sort((a, b) => a.f - b.f);
  for (const {e} of row) { hurt(G, e, first ? dmg : dmg * d.pierce, u); first = 0; }
  G.ev.push({e: 'beam', k: u.k, x: u.x, y: u.y, x2: u.x + dx * L, y2: u.y + dy * L, w: 1});
}
function auras(G) {                 // 0.5초마다 주변 아군을 돕습니다.
  for (const u of G.ents) {
    const d = DEF[u.k];
    if (!d.ar || u.wait > 0) continue;
    for (const e of G.ents) if (e.team === u.team && !DEF[e.k].tower && dist(e, u) < d.ar) {
      if (d.heal && !(e === u && d.life)) { if (e.hp < DEF[e.k].hp) G.ev.push({e: 'heal', x: e.x, y: e.y}); mend(e, d.heal / 2); }
      if (d.buff && e !== u) e.buff = .7;
      if (d.haste && e !== u) e.haste = .7;
    }
  }
}
const canHit = (d, e) => (d.air || !DEF[e.k].fly) && (!d.bld || isBld(e));

function findTarget(G, u) {
  const d = DEF[u.k], sight = d.spd ? Math.max(5.5, d.range + .5) : d.range;
  let best = null, bd = sight;
  for (const e of G.ents) if (e.team !== u.team && e.hp > 0 && canHit(d, e)) {
    const g = gap(u, e);
    if (g < bd) { bd = g; best = e; }
  }
  if (best || !d.spd) return best;
  bd = 1e9;
  for (const e of G.ents) if (e.team !== u.team && DEF[e.k].tower && dist(u, e) < bd) { bd = dist(u, e); best = e; }
  return best;
}
function heading(u, t) {   // 땅 위 유닛은 다리로 돌아갑니다.
  if (DEF[u.k].fly) return t;
  const up = u.y >= RIVER[1] && t.y < RIVER[1], down = u.y <= RIVER[0] && t.y > RIVER[0];
  if (!up && !down) return t;
  const cost = b => Math.abs(u.x - b) + Math.abs(t.x - b);
  const b = cost(BRIDGES[0]) <= cost(BRIDGES[1]) ? BRIDGES[0] : BRIDGES[1];
  if (Math.abs(u.x - b) < 1.1) return {x: b + (u.x - b) * .8, y: up ? RIVER[0] - 1 : RIVER[1] + 1};
  return {x: b, y: up ? RIVER[1] + .3 : RIVER[0] - .3};
}
function update(G, dt) {
  if (G.over) return;
  G.t += dt;
  const rate = dt / 2.8 * (G.t > DOUBLE_AT ? 2 : 1);
  for (const [team, p] of G.p.entries()) {
    p.en = Math.min(10, p.en + rate * (p.lvl === null ? 1 : LEVELS[p.lvl].rate));
    if (p.lvl !== null && (p.cd -= dt) <= 0) { p.cd = LEVELS[p.lvl].think * (.7 + Math.random() * .6); think(G, team); }
  }
  if ((G.tick = (G.tick || 0) + dt) >= .5) { G.tick -= .5; auras(G); }
  const byId = new Map(G.ents.map(e => [e.id, e]));
  for (const u of G.ents) {
    if (u.hp <= 0) continue;
    const d = DEF[u.k];
    u.atk += dt; u.hurt = Math.max(0, u.hurt - dt);
    for (const s of ['stun', 'slow', 'mark', 'weak', 'buff', 'haste']) if (u[s] > 0) u[s] -= dt;
    if (u.wait > 0) {
      u.wait -= dt;
      if (u.wait <= 0 && d.enter) {
        for (const e of G.ents) if (e.team !== u.team && !DEF[e.k].tower && dist(e, u) < 2.4) { e.stun = d.enter; hurt(G, e, 90); }
        G.ev.push({e: 'frog', x: u.x, y: u.y});
      }
      continue;
    }
    if (u.life !== undefined) { u.life -= dt; u.hp -= d.hp / d.life * dt; if (u.hp <= 0) { u.hp = 1; hurt(G, u, 9); continue; } }
    if (u.k === 'king' && !u.on || u.stun > 0) continue;
    u.cd -= dt * (u.slow > 0 ? .7 : 1);
    let t = byId.get(u.tg);
    if (!t || t.hp <= 0 || gap(u, t) > d.range + .3) { t = findTarget(G, u); u.tg = t ? t.id : 0; }
    if (!t) continue;
    if (Math.abs(t.x - u.x) > .1) u.face = t.x > u.x ? 1 : -1;
    if (gap(u, t) <= d.range) {
      if (u.cd <= 0) {
        u.cd = d.hit; u.atk = 0; u.hits = (u.hits || 0) + 1;
        const s = {k: u.k, id: u.id, team: u.team, dmg: power(u)};
        if (d.pierce) pierce(G, u, t);
        else if (d.pv) G.shots.push({...s, x: u.x, y: u.y, x0: u.x, y0: u.y, tg: t.id, tx: t.x, ty: t.y});
        else { land(G, s, u, t, t.x, t.y); G.ev.push({e: 'hit', k: u.k, x: (u.x + t.x) / 2, y: (u.y + t.y) / 2, r: d.splash}); }
        u.run = 0;
      }
    } else if (d.spd) {
      const g = heading(u, t), m = Math.hypot(g.x - u.x, g.y - u.y) || 1, v = d.spd * (u.slow > 0 ? .6 : 1) * (u.haste > 0 ? 1.3 : 1) * dt;
      u.x += (g.x - u.x) / m * v; u.y += (g.y - u.y) / m * v;
      u.walk += v; u.run = (u.run || 0) + v;
      if (u.cd < .25) u.cd = .25;
    }
  }
  separate(G, dt);
  for (const s of G.shots) {
    const d = DEF[s.k], t = byId.get(s.tg);
    if (t && t.hp > 0) { s.tx = t.x; s.ty = t.y; }
    const m = Math.hypot(s.tx - s.x, s.ty - s.y), step = d.pv * dt;
    if (m > step) { s.x += (s.tx - s.x) / m * step; s.y += (s.ty - s.y) / m * step; continue; }
    s.done = 1;
    land(G, s, live(G, s.id), t && t.hp > 0 ? t : null, s.tx, s.ty);
    G.ev.push({e: 'hit', k: s.k, x: s.tx, y: s.ty, r: d.splash});
  }
  for (const s of G.spells) if ((s.t -= dt) <= 0) {
    const c = CARDS[s.k];
    for (const e of G.ents) if (!DEF[e.k].tower && dist(e, s) < c.rad + DEF[e.k].r) {
      if (e.team === s.team) { if (c.mend) { mend(e, c.mend); G.ev.push({e: 'heal', x: e.x, y: e.y}); } }
      else { if (c.stun) e.stun = c.stun; if (c.slow) e.slow = c.slow; }
    }
    blast(G, s.team, s.x, s.y, c.rad, c.dmg, 1, SPELL_TOWER);
    G.ev.push({e: 'spell', k: s.k, x: s.x, y: s.y, r: c.rad});
  }
  G.shots = G.shots.filter(s => !s.done);
  G.spells = G.spells.filter(s => s.t > 0);
  G.ents = G.ents.filter(e => e.hp > 0);
  judge(G);
}
function separate(G, dt) {
  const L = G.ents;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], da = DEF[a.k], db = DEF[b.k];
    if (!da.fly !== !db.fly) continue;
    let dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy);
    const o = da.r + db.r - m;
    if (o <= 0) continue;
    if (m < .01) { dx = .01; dy = .01; m = .014; }
    const fa = da.spd ? 1 : 0, fb = db.spd ? 1 : 0, wa = fa * db.r / (da.r + db.r), wb = fb * da.r / (da.r + db.r);
    const s = (wa + wb ? o / (wa + wb) : 0) * (fa && fb ? .3 : 1);
    a.x -= dx / m * s * wa; a.y -= dy / m * s * wa;
    b.x += dx / m * s * wb; b.y += dy / m * s * wb;
    if (fa !== fb) {      // 건물 옆으로 미끄러져 돌아가기
      const u = fa ? a : b, c = fa ? b : a, side = u.x >= c.x ? 1 : -1;
      if (u.team === c.team) u.x += side * DEF[u.k].spd * dt;
    }
  }
  for (const u of L) if (DEF[u.k].spd) {
    u.x = clamp(u.x, .5, W - .5); u.y = clamp(u.y, .5, H - .5);
    if (DEF[u.k].fly || u.y <= RIVER[0] || u.y >= RIVER[1]) continue;
    const b = u.x < 9 ? BRIDGES[0] : BRIDGES[1];
    if (Math.abs(u.x - b) > 1.9) u.y = u.y < 15 ? RIVER[0] : RIVER[1];
    else u.x = clamp(u.x, b - 1.15, b + 1.15);
  }
}
function judge(G) {
  const [a, b] = G.p.map(p => p.crowns);
  const end = w => { G.over = {win: w}; G.ev.push({e: 'over', win: w}); };
  if (a === 3 || b === 3) return end(a === b ? -1 : a > b ? 0 : 1);
  if (G.t < FULL_TIME) return;
  if (a !== b) return end(a > b ? 0 : 1);
  if (G.t < OVERTIME) return;
  const low = team => Math.min(...G.ents.filter(e => e.team === team && DEF[e.k].tower).map(e => e.hp / DEF[e.k].hp));
  const x = low(0), y = low(1);
  end(Math.abs(x - y) < .005 ? -1 : x > y ? 0 : 1);
}

// 컴퓨터 상대
const worth = e => CARDS[e.k] ? CARDS[e.k].cost / (CARDS[e.k].n || 1) * (.4 + .6 * e.hp / DEF[e.k].hp) : 0;
function think(G, team) {
  const p = G.p[team], L = LEVELS[p.lvl], foe = 1 - team;
  const can = p.hand.map((k, i) => ({k, i, c: CARDS[k]})).filter(o => o.c.cost <= p.en);
  if (!can.length || Math.random() < L.slip * .5) return;
  const go = (o, x, h) => play(G, team, o.i, x, homeY(team, h));
  if (Math.random() < L.slip && p.en > 6) {
    const o = can.filter(o => !o.c.spell)[0];
    if (o) return go(o, 2 + Math.random() * 14, 18 + Math.random() * 9);
  }
  const foes = G.ents.filter(e => e.team === foe && !DEF[e.k].tower), mine = G.ents.filter(e => e.team === team && !DEF[e.k].tower);
  for (const o of can) if (o.c.spell) {
    const T = G.ents.find(e => e.team === foe && DEF[e.k].tower && (e.k === 'side' || e.on) && e.hp <= o.c.dmg * SPELL_TOWER);
    if (T) return go(o, T.x, homeY(team, T.y));
    let best = 0, at;
    for (const e of foes) {
      const v = foes.filter(q => dist(q, e) < o.c.rad).reduce((s, q) => s + worth(q) * Math.min(1, o.c.dmg / q.hp + (o.c.stun ? .3 : o.c.slow ? .15 : 0)), 0);
      if (v > best) { best = v; at = e; }
    }
    if (best >= o.c.cost * .85) return go(o, at.x, homeY(team, at.y + (DEF[at.k].spd && at.wait <= 0 ? (foe ? 1 : -1) * DEF[at.k].spd * .6 : 0)));
  }
  const troops = can.filter(o => !o.c.spell);
  if (!troops.length) return;
  const threats = foes.filter(e => homeY(team, e.y) > 13).sort((a, b) => homeY(team, b.y) - homeY(team, a.y));
  if (threats.length) {
    const t = threats[0], near = threats.filter(e => dist(e, t) < 5);
    const danger = near.reduce((s, e) => s + worth(e), 0);
    const guard = mine.filter(e => dist(e, t) < 6.5 && !DEF[e.k].bld && canHit(DEF[e.k], t)).reduce((s, e) => s + worth(e), 0);
    if (guard < danger * .9) {
      const score = o => {
        const c = o.c; let s = -c.cost * .25;
        if (c.bld || !canHit(c, t)) return -9;
        if (near.length >= 3) s += c.splash ? 3 : (c.n || 0) * .3;
        if (t.hp > 700) s += c.dmg * (c.n || 1) / c.hit / 80;
        if (DEF[t.k].bld && c.life) s += 2.5;
        if (near.some(e => DEF[e.k].splash) && c.n > 2) s -= 1.5;
        if (c.ar && !c.life) s -= .8;
        return s + Math.random() * .6;
      };
      const o = troops.map(o => ({...o, s: score(o)})).sort((a, b) => b.s - a.s)[0];
      if (o.s > -5) {
        const h = homeY(team, t.y), back = o.c.range > 3 ? 4 : 1.5;
        return go(o, o.c.life ? 9 + Math.sign(t.x - 9) * 1.5 : t.x + (t.x < 9 ? .8 : -.8), clamp(h + back, 17, 26));
      }
    }
  }
  const push = mine.filter(e => DEF[e.k].spd && homeY(team, e.y) < 22).sort((a, b) => homeY(team, a.y) - homeY(team, b.y))[0];
  if (p.en < (push ? 6 : 8.5) - (G.t > DOUBLE_AT ? 1 : 0)) return;
  const hpOf = left => G.ents.find(e => e.team === foe && e.k === 'side' && (e.x < 9) === left)?.hp ?? 9e3;
  const left = push ? push.x < 9 : hpOf(true) === hpOf(false) ? Math.random() < .5 : hpOf(true) < hpOf(false);
  const x = left ? 3.5 : 14.5;
  const score = o => (o.c.life ? -3 : 0) + (push ? (o.c.range > 3 ? 2 : 0) + (o.c.bld ? .5 : 0) + (o.c.ar ? 1.2 : 0) : (o.c.hp * (o.c.n || 1) > 1000 ? 2 : 0) + (o.c.bld ? 1 : 0) - (o.c.ar ? 1.5 : 0)) + Math.random() * 2;
  const o = troops.map(o => ({...o, s: score(o)})).sort((a, b) => b.s - a.s)[0];
  if (o.s < -1 && p.en < 9.9) return;
  if (o.c.life) return go(o, 9, 20);
  go(o, x + Math.random() - .5, push ? Math.max(17, homeY(team, push.y) + 2) : o.c.spd > 1.7 ? 17 : 21 + Math.random() * 5);
}
