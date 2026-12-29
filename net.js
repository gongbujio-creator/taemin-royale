// 온라인 대전. Supabase Realtime의 방송 채널만 쓰고 데이터베이스는 읽거나 쓰지 않습니다.
// 방장이 전투를 계산해 0.5초마다 상태를 보내고, 손님은 그 사이를 스스로 계산하며 카드 낸 것만 보냅니다.
const SB_URL = 'https://agnzbpudzkwccrpramis.supabase.co';
const SB_KEY = 'sb_publishable_Kwu040e9vJnPC15Y2oxZAw_H8QZqVA7';   // 공개용 키
const NET_V = 8;                                         // 규칙이나 메시지가 바뀌면 올립니다. 다른 버전끼리는 만나지 않습니다.
const PLAY_URL = 'https://gongbujio-creator.github.io/taemin-royale/';
const NET_LOCAL = new URLSearchParams(location.search).has('local');      // 같은 브라우저의 두 탭으로 시험할 때
const NET_OK = NET_LOCAL || /(^|\.)github\.io$|^localhost$/.test(location.hostname);
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const wait = ms => new Promise(ok => setTimeout(ok, ms));

let sbLoad, sb;
async function openBus(topic, onMsg) {                   // {send, close}
  topic = `troyale${NET_V}-${topic}`;
  const take = m => { try { if (m && typeof m === 'object') onMsg(m); } catch (e) { console.warn('net', e); } };
  if (NET_LOCAL) { const c = new BroadcastChannel(topic); c.onmessage = e => take(e.data); return {send: m => c.postMessage(m), close: () => c.close()}; }
  await (sbLoad ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/supabase.js'; s.onload = ok; s.onerror = () => { sbLoad = null; no(new Error('load')); }; document.head.append(s); }));
  sb ||= window.supabase.createClient(SB_URL, SB_KEY, {auth: {persistSession: false, autoRefreshToken: false}, realtime: {params: {eventsPerSecond: 20}}});
  const c = sb.channel(topic, {config: {broadcast: {self: false, ack: false}}});
  let up = false;
  c.on('broadcast', {event: 'm'}, ({payload}) => take(payload));
  try {
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('timeout')), 9000);
      c.subscribe(s => { up = s === 'SUBSCRIBED'; if (up) { clearTimeout(t); ok(); } });
    });
  } catch (e) { sb.removeChannel(c); throw e; }
  return {send: m => { if (up) c.send({type: 'broadcast', event: 'm', payload: m}); }, close: () => sb.removeChannel(c)};
}

const cleanNick = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 8);
const isCard = k => typeof k === 'string' && Object.hasOwn(CARDS, k);
const cleanDeck = d => Array.isArray(d) && d.length === 8 && new Set(d).size === 8 && d.every(isCard) ? d.slice() : null;
const cleanFoe = m => { const deck = cleanDeck(m.deck); const hero = isCard(m.hero) && !CARDS[m.hero].spell ? m.hero : deck?.find(k => !CARDS[k].spell); return deck && {hero, icon: isIcon(m.icon) ? m.icon : 'u07', ready: !!m.r, here: !!m.in, id: String(m.id).slice(0, 20), nick: cleanNick(m.nick) || '상대', cups: Math.max(0, Math.min(99999, m.cups | 0)), deck}; };

// 빠른 대전: 대기실에서 짝을 찾습니다. 찾으면 {code, host}, 취소하면 null.
async function findMatch(me, alive) {
  let done = null, lock = null;
  const bus = await openBus('lobby', m => {
    if (done || m.id === me.id || m.v !== NET_V) return;
    if (m.t === 'seek' && me.id < m.id && (!lock || Date.now() > lock.until)) { lock = {id: m.id, code: rid(12), until: Date.now() + 2500}; bus.send({t: 'offer', v: NET_V, id: me.id, to: m.id, code: lock.code}); }
    if (m.to !== me.id) return;
    if (m.t === 'offer' && (!lock || Date.now() > lock.until) && /^[a-z0-9]{12}$/.test(m.code)) { bus.send({t: 'accept', v: NET_V, id: me.id, to: m.id, code: m.code}); done = {code: m.code, host: false}; }
    if (m.t === 'accept' && lock && lock.id === m.id && lock.code === m.code) done = {code: m.code, host: true};
  });
  for (let i = 0; !done && alive(); i++) { if (i % 6 === 0) bus.send({t: 'seek', v: NET_V, id: me.id}); await wait(200); }
  await wait(300); bus.close();
  return alive() ? done : null;
}

// 방 하나. on: {start(foe, snap), msg(m), full(), none(), join(foe, again)}
// lobby면 두 사람이 모여도 바로 시작하지 않고 대기실에서 기다립니다.
async function openRoom(code, host, me, on, lobby) {
  const R = {code, host, foe: null, closed: false};
  const hello = {t: 'hi', id: me.id, nick: me.nick, cups: me.cups, deck: me.deck, hero: me.hero, icon: me.icon};
  let taken = false, heard = false;
  const bus = await openBus(code, m => {
    if (R.closed || m.id === me.id) return;
    if (host) {
      if (m.t === 'who') return bus.send({t: 'taken', id: me.id, to: m.id});
      if (m.t === 'taken' && m.to === me.id && !R.foe) { taken = true; return; }
      if (m.t === 'hi' || lobby && m.t === 'rd' && !R.foe) {
        if (R.foe && R.foe.id !== m.id) return bus.send({t: 'full', id: me.id, to: m.id});
        const foe = cleanFoe(m); if (!foe) return;
        const again = !!R.foe; R.foe = foe; return lobby ? on.join(foe, again) : on.start(foe, null, again);
      }
    } else {
      if (m.to && m.to !== me.id) return;
      if (m.t === 'full') { R.close(); return on.full(); }
      if (m.t === 'room' && !R.foe) { const foe = cleanFoe(m); if (!foe) return; heard = true; R.foe = foe; return on.join(foe); }
      if (m.t === 'start') { const foe = cleanFoe(m); if (!foe || R.foe && R.foe.id !== foe.id) return; heard = true; R.foe = foe; return on.start(foe, m.s); }
    }
    if (R.foe && m.id === R.foe.id) on.msg(m);
  });
  R.send = m => { if (!R.closed) bus.send({...m, id: me.id}); };
  R.close = () => { if (!R.closed) { R.closed = true; bus.close(); } };
  if (host) { bus.send({t: 'who', id: me.id}); await wait(700); if (taken) { R.close(); return null; } }
  else (async () => { for (let i = 0; i < 9 && !heard && !R.closed; i++) { bus.send(hello); await wait(1000); } if (!heard && !R.closed) { R.close(); on.none(); } })();
  R.hello = () => bus.send(hello);
  return R;
}

// 상태를 상대 쪽에서 본 모습으로 뒤집습니다(전장을 180도 돌리고 팀을 바꿈).
const round3 = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
const pack = G => round3({...G, ev: []});
function flipGame(s) {
  const G = structuredClone(s), F = o => { o.team = 1 - o.team; o.x = W - o.x; o.y = H - o.y; };
  G.ents.forEach(e => { F(e); e.face = -e.face; }); G.spells.forEach(F); G.fallen.forEach(F);
  G.shots.forEach(q => { F(q); q.x0 = W - q.x0; q.y0 = H - q.y0; q.tx = W - q.tx; q.ty = H - q.ty; });
  G.p.reverse(); if (G.over && G.over.win >= 0) G.over.win = 1 - G.over.win;
  G.ev = [];
  return G;
}
function validGame(G) {
  const num = (o, ...ks) => ks.every(k => Number.isFinite(o[k])), own = e => Object.hasOwn(DEF, e.k) && (e.team === 0 || e.team === 1);
  return G && num(G, 't') && [G.ents, G.shots, G.spells, G.fallen].every(a => Array.isArray(a) && a.length < 200) && Array.isArray(G.p) && G.p.length === 2
    && G.p.every(p => num(p, 'en', 'crowns') && p.hand?.length === 4 && p.queue?.length === 4 && [...p.hand, ...p.queue].every(isCard))
    && G.ents.every(e => own(e) && num(e, 'id', 'x', 'y', 'hp')) && G.shots.every(e => own(e) && num(e, 'x', 'y', 'tx', 'ty', 'x0', 'y0', 'dmg')) && G.spells.every(e => own(e) && CARDS[e.k]?.spell && num(e, 'x', 'y', 't')) && G.fallen.every(own);
}
