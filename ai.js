// 스스로 배운 컴퓨터에게 전장을 보여 주고 답을 받아 두는 곳. 상대의 손패는 적지 않고 지금까지 낸 카드만 알려 줍니다.
const MIND = (() => {
  const KI = Object.fromEntries(Object.keys(DEF).map((k, i) => [k, i]));
  const NUM = ['x', 'y', 'hp', 'cd', 'wait', 'atk', 'life', 'tm', 'stun', 'slow', 'mark', 'mute', 'buff', 'haste', 'calm', 'film', 'charm', 'lift', 'drop', 'sh', 'psn', 'pd', 'run', 'held'];
  let man = null, state = 'off', id = 0, ask = null, ms = 0, lost = null;
  function board(G, me) {
    const a = [G.t, G.tick || 0, G.nid];
    G.p.forEach((p, i) => { const log = p.log || [];
      a.push(p.en, p.crowns, ...(i === me ? [...p.hand, ...p.queue].map(k => KI[k]) : Array(8).fill(0)), log.length, ...log.map(k => KI[k])); });
    a.push(G.ents.length);
    for (const e of G.ents) a.push(e.id, KI[e.k], e.team, e.tg || 0, e.hits || 0, e.ate || 0, e.ph || 0, e.old || 0, e.on ? 1 : 0, e.side || 0, e.tm === undefined ? 0 : 1, ...NUM.map(n => e[n] || 0));
    a.push(G.shots.length);
    for (const s of G.shots) a.push(KI[s.k], s.id, s.team, s.tg || 0, s.q ?? -1, s.dmg, s.boom || 0, s.x, s.y, s.tx, s.ty);
    a.push(G.spells.length);
    for (const s of G.spells) a.push(KI[s.k], s.team, s.x, s.y, s.t, s.n || 0);
    return new Float64Array(a);
  }
  function wake() {                                // 두뇌를 미리 불러 둠. 못 부르면 think()가 원래 방식으로 둠
    if (state === 'load' || state === 'ready') return; state = 'load';
    try {
      man = new Worker('brain.js' + (document.querySelector('script[src^="sim.js"]')?.src.match(/\?.*/) || ''));
      man.onmessage = ({data: m}) => { if (m.ok) state = 'ready'; else if (m.bad) state = 'bad'; else if (ask && m.id === ask.id) { ask.got = m; ms = m.ms; } };
      man.onerror = () => { state = 'bad'; };
    } catch { state = 'bad'; }
  }
  // 생각할 차례마다 전장을 보여 주고 물어봄. 두뇌가 없으면 false
  function turn(G, team, look) {
    if (state === 'off') wake();
    if (ask && ask.G === G && !ask.got) { if (G.t - ask.at > 5) state = 'bad'; else return true; }      // 5초 넘게 답이 없으면 포기
    if (state === 'bad' && lost !== G) { lost = G; api.onlost?.(); }           // 한 판에 한 번만 알림
    if (state !== 'ready') return false;
    ask = {G, team, hand: [...G.p[team].hand], at: G.t, id: ++id}; man.postMessage({id, nums: board(G, team), team, look});
    return true;
  }
  function move(G) {                               // 답이 와 있으면 카드를 냄. 매 걸음 불림
    if (!ask?.got || ask.G !== G) return;
    const {team, hand, got} = ask; ask = null;
    if (got.slot >= 0 && G.p[team].hand[got.slot] === hand[got.slot]) play(G, team, got.slot, got.x, got.y);
  }
  const api = {onlost: null, board, wake, turn, move, get state() { return state; }, get ms() { return ms; }};
  return api;
})();
