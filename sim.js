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
const maxHp = e => DEF[e.k].hp * (1 + (DEF[e.k].eat || 0) * (e.ate || 0));      // 최대 체력
const skillOf = e => e.mute > 0 ? {} : DEF[e.k];                              // 침묵이면 특기가 없는 것으로 봄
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
  if (CARDS[k].any) return {x, y: clamp(y, .6, H - .6)};
  const open = !towerAlive(G, 1 - team, 'side', x < 9);
  if (open) h = h < 15 ? clamp(h, 9.5, 13.6) : Math.max(h, 16.4); else h = Math.max(h, 16.4);
  return {x, y: homeY(team, Math.min(h, H - .6))};
}
const spread = (c, x, y) => Array.from({length: c.n || 1}, (_, i, n = c.n || 1) => {      // 여러 마리는 둥글게 나옴
  const a = i / n * 6.283 + (n === 2 ? 0 : .5), r = n > 1 ? .45 + n * .08 : 0;
  return {x: x + Math.cos(a) * r, y: y + Math.sin(a) * r};
});
// 카드를 여기에 놓으면 누구와 싸우게 될지. hit은 때릴 수 있는 적, mad는 곧바로 나를 노릴 적의 id
function preview(G, team, k, x, y) {
  const c = CARDS[k], hit = new Set(), mad = new Set(); ({x, y} = snap(G, team, k, x, y));
  const foes = G.ents.filter(e => e.team !== team && e.hp > 0);
  if (c.spell) { for (const e of foes) if (inSpell(c, {x, y}, e) && !(c.tongue && DEF[e.k].tower)) hit.add(e.id); return {hit, mad}; }
  const me = spread(c, x, y).map((p, i) => ({...p, id: -1 - i, k, team, hp: c.hp, wait: 1})), sight = c.spd ? Math.max(c.hunt ? 6.5 : 5.5, c.range + .5) : c.range, all = {...G, ents: G.ents.concat(me)};
  for (const e of foes) {
    const d = DEF[e.k]; if (me.some(u => canHit(c, e) && gap(u, e) < sight)) hit.add(e.id);
    if (e.k === 'king' && !e.on) continue;
    const t = G.ents.find(q => q.id === e.tg), busy = t && t.hp > 0 && t.team !== e.team && gap(e, t) <= d.range + .3;
    if (c.taunt && !d.tower && !d.bld && me.some(u => canHit(d, u) && dist(e, u) < c.ar) || !busy && me.includes(findTarget(all, e))) mad.add(e.id);
  }
  return {hit, mad};
}
function play(G, team, slot, x, y) {
  const p = G.p[team], k = p.hand[slot], c = CARDS[k];
  if (G.over || !c || p.en < c.cost) return false;
  p.en -= c.cost;
  p.queue.push(k);
  if (G.p.some(q => LEVELS[q.lvl]?.look)) (p.log ||= []).push(k);     // 스스로 배운 컴퓨터는 서로 낸 카드를 세어 둠
  p.hand[slot] = p.queue.shift();
  ({x, y} = snap(G, team, k, x, y));
  if (c.spell) G.spells.push({k, team, x, y, t: c.delay});
  else {
    for (const p of spread(c, x, y)) addEnt(G, k, team, p.x, p.y);
  }
  G.ev.push({e: 'play', k, team, x, y});
  return true;
}
const unitCost = k => (DEF[k].cost || 1) / (DEF[k].n || 1);                    // 한 마리 값
const live = (G, id) => G.ents.find(e => e.id === id && e.hp > 0);
const mend = (e, v) => { if (e.hp > 0 && !DEF[e.k].tower) e.hp = Math.min(maxHp(e), e.hp + v); };
const pop = (G, e, s, c = '#fff') => G.ev.push({e: 'pop', x: e.x, y: e.y, s, c});
// 방해 효과(stun, slow, mute, lift, mark). 탑과 수도승 곁의 유닛은 걸리지 않습니다.
function afflict(e, key, sec) { if (!DEF[e.k].tower && !(e.calm > 0)) e[key] = Math.max(e[key] || 0, sec); }
function charm(G, e, sec) {
  if (!DEF[e.k].spd || e.calm > 0 || e.charm > 0 || e.hp <= 0) return;
  e.team = 1 - e.team; e.charm = sec; e.tg = 0; pop(G, e, '반했다!', '#ff9ec4');
}
// u가 지금 t를 때리면 들어갈 피해
function power(u, t, G) {
  const d = skillOf(u); let v = DEF[u.k].dmg * (1 + (DEF[u.k].eat || 0) * (u.ate || 0));
  if (u.buff > 0) v *= CARDS.u21.buff;
  if (d.stack) v *= 1 + d.stack * Math.min(10, u.hits - 1);
  if (d.run && u.run > 2) { v *= d.run; if (G) pop(G, u, '폭주 킥!', '#ffb347'); }
  if (d.qer && u.hits % 3 === 2) v *= 1.6;
  if (d.hunt && u.old !== t.id) { v *= d.hunt; u.old = t.id; if (G) pop(G, u, '슈퍼 펀치!', '#ff6b57'); }
  return v;
}
function hurt(G, e, dmg, u, passed, area) {       // u는 때린 유닛(없을 수 있음), passed는 수호상이 대신 맞는 피해, area는 범위 공격
  if (e.hp <= 0) return 0;
  const d = DEF[e.k], me = skillOf(e), by = u && skillOf(u);
  if (me.phase && u && !area && (e.ph = (e.ph || 0) + 1) % 2) { pop(G, e, '통과', '#d9ccff'); return 0; }
  if (e.mark > 0) dmg *= 1.35;
  if (e.calm > 0) dmg *= CARDS.u26.calm;
  if (d.tower) {
    if (u && DEF[u.k].any) dmg *= DEF[u.k].any;
    const s = !passed && G.ents.find(o => o.team === e.team && o.hp > 0 && !(o.wait > 0) && skillOf(o).guard && dist(o, e) < DEF[o.k].ar);
    if (s) { if (!(G.t - s.said < 2)) { s.said = G.t; pop(G, s, '수호!', '#d8d8c8'); } hurt(G, s, dmg * DEF[s.k].guard, null, 1); dmg *= 1 - DEF[s.k].guard; }
  }
  if (e.sh > 0) { const a = Math.min(e.sh, dmg); e.sh -= a; dmg -= a; e.hurt = .14; if (!dmg) return a; }
  dmg = Math.min(dmg, e.hp);
  e.hp -= dmg; e.hurt = .14;
  if (e.k === 'king') e.on = 1;
  // 견제: 저격에 맞으면 다음 공격이 늦어짐(1초에 한 번). 한 방은 버티고 들어감
  if (u && DEF[u.k].cls === 'R' && !d.tower && d.cls !== 'H' && !(e.held > 0) && !(e.calm > 0)) { e.held = HOLD.every; e.cd = Math.min(d.hit, e.cd + HOLD.sec); if (d.cls === 'A' && G.t - (G.said ?? -9) > .6) { G.said = G.t; pop(G, e, '주춤!', '#ffd35c'); } }
  if (by && !d.tower) {
    if (by.mute) afflict(e, 'mute', by.mute);
    if (by.mark) afflict(e, 'mark', by.mark);
    if (by.lift && u.hits % 4 === 0) { afflict(e, 'lift', by.lift); if (e.lift > 0) e.drop = by.fall; }
    if (by.poison) { e.psn = 3; e.pd = (e.pd || 0) + by.poison; }
    if (by.push && d.spd && !(e.calm > 0)) { const m = dist(u, e) || 1, f = (d.r > .7 ? .5 : 1.1) * by.push; e.x = clamp(e.x + (e.x - u.x) / m * f, .5, W - .5); e.y = clamp(e.y + (e.y - u.y) / m * f, .5, H - .5); }
    if (by.charm && u.hits % 4 === 0) charm(G, e, Math.min(4, by.charm / unitCost(e.k)));
  }
  if (e.hp > 0) return dmg;
  G.ev.push({e: 'die', k: e.k, team: e.team, x: e.x, y: e.y});
  if (by?.eat && d.cls !== 'S' && !MINIS[e.k]) { u.ate = Math.min(5, (u.ate || 0) + 1); mend(u, maxHp(u) * .3); pop(G, u, '냠!', '#ffd23f'); }
  if (by?.film) { if (!(u.film > 0)) pop(G, u, '촬영 모드!', '#ffe066'); u.film = by.film; }
  if (!d.tower) { fallen(G, e, me); return dmg; }
  G.fallen.push({k: e.k, x: e.x, y: e.y, team: e.team});
  const foe = G.p[1 - e.team];
  foe.crowns = e.k === 'king' ? 3 : Math.min(3, foe.crowns + 1);
  for (const o of G.ents) if (o.k === 'king' && o.team === e.team) o.on = 1;
  return dmg;
}
// 쓰러진 자리에서 다시 나오는 유닛. 전투 계산이 끝난 뒤 한꺼번에 세웁니다.
function fallen(G, e, me) {
  const team = e.charm > 0 ? 1 - e.team : e.team, born = G.born ||= [];
  const h = DEF[e.k].spd && !MINIS[e.k] && G.ents.find(o => o !== e && o.team === team && o.hp > 0 && !(o.wait > 0) && !(o.tm > 0) && skillOf(o).revive && dist(o, e) < DEF[o.k].ar);
  if (h) { h.tm = DEF[h.k].every; pop(G, e, '부활!', '#ff9ee0'); return born.push({k: e.k, team, x: e.x, y: e.y, hp: DEF[e.k].hp * DEF[h.k].revive}); }
  if (!me.spawn) return;
  const [k, n] = me.spawn; if (n === 1) pop(G, e, '역전!', '#ffd23f');
  for (let i = 0; i < n; i++) born.push({k, team, x: e.x + (n > 1 ? i - .5 : 0) * .7, y: e.y, hp: DEF[k].hp});
}
function blast(G, team, x, y, r, dmg, air, u) {
  for (const e of G.ents) if (e.team !== team && e.hp > 0 && (air || !DEF[e.k].fly) && dist(e, {x, y}) < r + DEF[e.k].r) hurt(G, e, dmg, u, 0, 1);
}
// 한 번의 공격이 닿았을 때. u는 이미 쓰러졌을 수도 있습니다.
function land(G, s, u, t, x, y) {
  const d = DEF[s.k], r = d.splash || s.boom;
  if (r) blast(G, s.team, x, y, r, s.dmg, d.air, u);
  else if (t && t.team !== s.team) hurt(G, t, s.dmg, u);
  if (s.q === 1 && t) {             // 권도훈 Q: 옆 적 둘에게 더 튕김
    const near = G.ents.filter(e => e !== t && e.team !== s.team && e.hp > 0 && dist(e, t) < 3.5).sort((a, b) => dist(a, t) - dist(b, t)).slice(0, 2);
    let from = t;
    for (const e of near) { G.ev.push({e: 'beam', k: s.k, x: from.x, y: from.y, x2: e.x, y2: e.y, w: .5}); hurt(G, e, s.dmg * .7, u); from = e; }
  }
}
function pierce(G, u, t, dmg) {     // 앞으로 쭉 뻗는 관통 공격
  const d = DEF[u.k], m = dist(u, t) || 1, dx = (t.x - u.x) / m, dy = (t.y - u.y) / m, L = Math.max(m, u.mute > 0 ? m : d.pierce);
  for (const e of G.ents.slice()) if (e.team !== u.team && e.hp > 0) {
    const f = (e.x - u.x) * dx + (e.y - u.y) * dy, side = Math.abs((e.x - u.x) * dy - (e.y - u.y) * dx);
    if (e === t || !(u.mute > 0) && f > 0 && f < L + DEF[e.k].r && side < .35 + DEF[e.k].r) hurt(G, e, dmg, u, 0, 1);
  }
  G.ev.push({e: 'beam', k: u.k, x: u.x, y: u.y, x2: u.x + dx * L, y2: u.y + dy * L, w: 1});
}
function auras(G) {                 // 0.5초마다 주변에 퍼지는 특기와 독
  for (const e of G.ents) if (e.psn > 0) { hurt(G, e, e.pd / 2); e.psn -= .5; if (e.psn <= 0) e.pd = 0; }
  for (const u of G.ents) {
    const d = skillOf(u);
    if (!d.ar || u.wait > 0 || u.hp <= 0) continue;
    for (const e of G.ents) if (e !== u && e.hp > 0 && !DEF[e.k].tower && dist(e, u) < d.ar) {
      if (e.team === u.team) {
        if (d.buff) e.buff = .7;
        if (d.calm) { e.calm = .7; e.stun = e.slow = e.mute = e.lift = e.mark = 0; }
      } else {
        if (d.sleepy) afflict(e, 'slow', d.sleepy);
        if (d.taunt && canHit(DEF[e.k], u) && !DEF[e.k].bld) { if (e.tg !== u.id && !(G.t - u.said < 2)) { u.said = G.t; pop(G, u, '도발!', '#ffb0b6'); } e.tg = u.id; }
      }
    }
    if (d.calm) u.calm = .7;
  }
}
// 일정 시간마다 쓰는 특기. 썼으면 true.
function cast(G, u, d) {
  const mates = G.ents.filter(e => e.team === u.team && e.hp > 0 && !DEF[e.k].tower);
  if (d.gift) { const p = G.p[u.team]; p.en = Math.min(10, p.en + d.gift); pop(G, u, '스태미나 +1', '#e59bff'); }
  else if (d.office) { const n = Math.min(4, mates.filter(e => e.k === u.k).length); for (const e of mates) e.haste = d.office * n; pop(G, u, '전원 출근!', '#fff'); }
  else if (d.brood) {                 // 몸에 가리지 않게 왼쪽, 오른쪽 번갈아 옆에 낳음
    u.side = -(u.side || -1); const x = clamp(u.x + u.side * (u.team ? -1.5 : 1.5), .5, W - .5), y = homeY(u.team, homeY(u.team, u.y) - .3);
    (G.born ||= []).push({k: d.brood, team: u.team, x, y, hp: DEF[d.brood].hp}); G.ev.push({e: 'spore', x, y}); pop(G, u, '포자 번식!', '#e6a8ff');
  }
  else if (d.lick) {
    const t = mates.filter(e => e !== u && e.hp < maxHp(e) && dist(e, u) < d.ar).sort((a, b) => a.hp / maxHp(a) - b.hp / maxHp(b))[0];
    if (!t) return false;
    mend(t, d.lick); G.ev.push({e: 'heal', x: t.x, y: t.y});
  } else if (d.dash) {
    const t = G.ents.filter(e => e.team !== u.team && e.hp > 0 && !DEF[e.k].tower && canHit(d, e) && dist(e, u) < d.dash && gap(e, u) > d.range).sort((a, b) => dist(b, u) - dist(a, u))[0];
    if (!t) return false;
    const m = dist(u, t) || 1, near = DEF[t.k].r + d.r + .2;
    G.ev.push({e: 'beam', k: u.k, x: u.x, y: u.y, x2: t.x, y2: t.y, w: .5});
    u.x = t.x + (t.x - u.x) / m * near; u.y = t.y + (t.y - u.y) / m * near; u.tg = t.id; u.cd = .1;
  }
  return true;
}
const canHit = (d, e) => (d.air || !DEF[e.k].fly) && (!d.bld || isBld(e));

// 탑과 맨 마지막까지 안 보이는 초코는 다른 상대가 없을 때만 고릅니다.
function findTarget(G, u) {
  const d = DEF[u.k], my = skillOf(u), sight = d.spd ? Math.max(my.hunt ? 6.5 : 5.5, d.range + .5) : d.range;
  let best = null, bs = 1e9;
  for (const e of G.ents) if (e.team !== u.team && e.hp > 0 && canHit(d, e)) {
    const g = gap(u, e), it = skillOf(e);
    if (it.taunt && !(e.wait > 0) && !d.tower && !d.bld && dist(u, e) < it.ar) return e;
    if (g >= sight) continue;
    const s = (it.shy ? 1e6 : 0) + (my.hunt ? (DEF[e.k].tower ? 1e5 : 0) - DEF[e.k].dmg : my.shy ? (DEF[e.k].tower ? 1e5 : 0) + e.hp : g);
    if (s < bs) { bs = s; best = e; }
  }
  if (best || !d.spd) return best;
  let bd = 1e9;
  for (const e of G.ents) if (e.team !== u.team && DEF[e.k].tower && dist(u, e) < bd) { bd = dist(u, e); best = e; }
  return best;
}
function heading(u, t) {   // 땅 위 유닛은 다리로 돌아갑니다.
  if (DEF[u.k].fly || DEF[u.k].leap) return t;
  const up = u.y >= RIVER[1] && t.y < RIVER[1], down = u.y <= RIVER[0] && t.y > RIVER[0];
  if (!up && !down) return t;
  const cost = b => Math.abs(u.x - b) + Math.abs(t.x - b);
  const b = cost(BRIDGES[0]) <= cost(BRIDGES[1]) ? BRIDGES[0] : BRIDGES[1];
  if (Math.abs(u.x - b) < 1.1) return {x: b + (u.x - b) * .8, y: up ? RIVER[0] - 1 : RIVER[1] + 1};
  return {x: b, y: up ? RIVER[1] + .3 : RIVER[0] - .3};
}
const spellDmg = c => c.dmg * (c.waves || 1);
const inSpell = (c, s, e) => c.wide ? Math.abs(e.y - s.y) < c.rad + DEF[e.k].r : dist(e, s) < c.rad + DEF[e.k].r;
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
    for (const s of ['stun', 'slow', 'mark', 'mute', 'buff', 'haste', 'calm', 'film', 'tm', 'held']) if (u[s] > 0) u[s] -= dt;
    if (u.charm > 0 && (u.charm -= dt) <= 0) { u.team = 1 - u.team; u.tg = 0; }
    if (u.lift > 0) { if ((u.lift -= dt) <= 0) { hurt(G, u, u.drop); G.ev.push({e: 'hit', k: 'u15', x: u.x, y: u.y, r: 1}); } continue; }
    if (u.wait > 0) {
      u.wait -= dt;
      if (u.wait <= 0 && d.enter) {
        for (const e of G.ents) if (e.team !== u.team && !DEF[e.k].tower && dist(e, u) < 2.4) { afflict(e, 'stun', d.enter); hurt(G, e, 90); }
        G.ev.push({e: 'frog', x: u.x, y: u.y});
      }
      continue;
    }
    if (u.life !== undefined) { u.life -= dt; u.hp -= d.hp / d.life * dt; if (u.hp <= 0) { u.hp = 1; hurt(G, u, 9); continue; } }
    if (u.k === 'king' && !u.on || u.stun > 0) continue;
    const my = skillOf(u);
    if (my.every && !my.revive && !(u.tm > 0)) { if (u.tm === undefined && !my.dash && !my.office) u.tm = my.first || my.every; else if (cast(G, u, my)) u.tm = my.every; }
    u.cd -= dt * (u.slow > 0 ? .65 : 1) * (u.haste > 0 ? 1.4 : 1) * (u.film > 0 ? 1.6 : 1);
    let t = byId.get(u.tg);
    if (!t || t.hp <= 0 || t.team === u.team || gap(u, t) > d.range + .3) { t = findTarget(G, u); u.tg = t ? t.id : 0; }
    if (!t) continue;
    if (Math.abs(t.x - u.x) > .1) u.face = t.x > u.x ? 1 : -1;
    if (gap(u, t) <= d.range) {
      if (u.cd <= 0) {
        u.cd = d.hit; u.atk = 0; u.hits = (u.hits || 0) + 1;
        const s = {k: u.k, id: u.id, team: u.team, dmg: power(u, t, G)};
        if (u.film > 0) s.boom = 1.2;
        if (my.qer) { s.q = u.hits % 3; if (!s.q) { for (const e of G.ents) if (e.team === u.team && !DEF[e.k].tower && dist(e, u) < d.ar) e.sh = d.shield; pop(G, u, '방벽!', '#ffd23c'); } }
        if (my.rob && u.hits % my.rob === 0) { const p = G.p[u.team], q = G.p[1 - u.team], v = Math.min(1, q.en); q.en -= v; p.en = Math.min(10, p.en + v); pop(G, u, '스태미나 강탈!', '#e59bff'); }
        if (d.pierce) pierce(G, u, t, s.dmg);
        else if (d.pv) G.shots.push({...s, x: u.x, y: u.y, x0: u.x, y0: u.y, tg: t.id, tx: t.x, ty: t.y});
        else { land(G, s, u, t, t.x, t.y); G.ev.push({e: 'hit', k: u.k, x: (u.x + t.x) / 2, y: (u.y + t.y) / 2, r: d.splash}); }
        u.run = 0;
        if (my.once) { u.hp = 0; G.ev.push({e: 'die', k: u.k, team: u.team, x: u.x, y: u.y, gone: u.face}); }      // 벌은 한 번 쏘고 떠남
      }
    } else if (d.spd) {
      const g = heading(u, t), m = Math.hypot(g.x - u.x, g.y - u.y) || 1, v = d.spd * (u.slow > 0 ? .6 : 1) * (u.haste > 0 ? 1.4 : 1) * dt;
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
    G.ev.push({e: 'hit', k: s.k, x: s.tx, y: s.ty, r: d.splash || s.boom});
  }
  for (const s of G.spells) if ((s.t -= dt) <= 0) {
    const c = CARDS[s.k];
    if (c.tongue) {                   // 혀는 한 번에 하나씩, 가장 많이 다친 유닛부터. 탑에는 닿지 않음
      const L = G.ents.filter(e => e.hp > 0 && e.team !== s.team && !DEF[e.k].tower && inSpell(c, s, e));
      if (!s.n) for (const e of L) afflict(e, 'stun', c.stun);
      const t = L.sort((a, b) => a.hp - b.hp)[0];
      if (t) { G.ev.push({e: 'beam', k: s.k, x: s.x, y: s.y, x2: t.x, y2: t.y, w: .7}); hurt(G, t, c.dmg); if (t.hp > 0 && t.hp < maxHp(t) * c.gulp) { pop(G, t, '꿀꺽!', '#a5e887'); hurt(G, t, 9e9); } }
    } else for (const e of G.ents) if (e.hp > 0 && inSpell(c, s, e)) {
      if (e.team === s.team) { if (c.mend && !DEF[e.k].tower) { mend(e, c.mend); G.ev.push({e: 'heal', x: e.x, y: e.y}); } continue; }
      if (DEF[e.k].tower) { hurt(G, e, c.dmg * SPELL_TOWER); continue; }
      if (c.slow) afflict(e, 'slow', c.slow);
      hurt(G, e, c.dmg * (c.cull && e.hp < maxHp(e) / 2 ? c.cull : 1));
    }
    G.ev.push({e: 'spell', k: s.k, x: s.x, y: s.y, r: c.rad, n: s.n || 0});
    if ((s.n = (s.n || 0) + 1) < (c.waves || 1)) s.t += c.gap;       // 나눠서 내리는 마법은 다음 차례를 기다림
  }
  G.shots = G.shots.filter(s => !s.done);
  G.spells = G.spells.filter(s => s.t > 0);
  G.ents = G.ents.filter(e => e.hp > 0);
  for (const b of G.born || []) { const e = addEnt(G, b.k, b.team, b.x, b.y); e.hp = b.hp; e.wait = 0; }
  G.born = [];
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
    if (DEF[u.k].fly || DEF[u.k].leap || u.y <= RIVER[0] || u.y >= RIVER[1]) continue;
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
const worth = e => DEF[e.k].cost ? DEF[e.k].cost / (DEF[e.k].n || 1) * (.4 + .6 * e.hp / maxHp(e)) : 0;
function think(G, team) {
  const p = G.p[team], L = LEVELS[p.lvl], foe = 1 - team;
  if (L.look && typeof MIND !== 'undefined' && MIND.turn(G, team, L.look)) return;
  const can = p.hand.map((k, i) => ({k, i, c: CARDS[k]})).filter(o => o.c.cost <= p.en);
  if (!can.length || Math.random() < L.slip * .5) return;
  const go = (o, x, h) => play(G, team, o.i, x, homeY(team, h));
  if (Math.random() < L.slip && p.en > 6) {
    const o = can.filter(o => !o.c.spell)[0];
    if (o) return go(o, 2 + Math.random() * 14, 18 + Math.random() * 9);
  }
  const foes = G.ents.filter(e => e.team === foe && !DEF[e.k].tower), mine = G.ents.filter(e => e.team === team && !DEF[e.k].tower);
  for (const o of can) if (o.c.spell) {
    const T = !o.c.tongue && G.ents.find(e => e.team === foe && DEF[e.k].tower && (e.k === 'side' || e.on) && e.hp <= spellDmg(o.c) * SPELL_TOWER);
    if (T) return go(o, T.x, homeY(team, T.y));
    let best = 0, at;
    for (const e of foes) {
      const v = foes.filter(q => inSpell(o.c, e, q)).reduce((s, q) => s + worth(q) * Math.min(1, spellDmg(o.c) / q.hp + (o.c.stun ? .3 : o.c.slow ? .15 : 0)), 0);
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
        s += BEAT[c.cls] === DEF[t.k].cls ? 3 : BEAT[DEF[t.k].cls] === c.cls ? -2.5 : 0;
        return s + Math.random() * .6;
      };
      const o = troops.map(o => ({...o, s: score(o)})).sort((a, b) => b.s - a.s)[0];
      if (o.s > -5) {
        const h = homeY(team, t.y), back = o.c.range > 3 ? 4 : 1.5;
        return go(o, o.c.life ? 9 + Math.sign(t.x - 9) * 1.5 : t.x + (t.x < 9 ? .8 : -.8), clamp(h + back, 17, 26));
      }
    }
  }
  const jump = can.find(o => o.c.any), prey = jump && foes.find(e => DEF[e.k].range > 3 && e.hp < 800 && homeY(team, e.y) < 14);
  if (prey) return play(G, team, jump.i, prey.x, prey.y);       // 박진오는 상대 원거리 유닛 위에 떨어뜨림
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
