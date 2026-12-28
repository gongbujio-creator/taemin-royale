// 스스로 배운 컴퓨터의 두뇌. 화면과 따로 도는 일꾼(Worker)이라 생각하는 동안에도 게임이 끊기지 않습니다.
// brain.wasm = 규칙 + 수읽기, brain.bin = 자기 자신과 수십만 판 겨루며 배운 값. 만드는 법은 taemin-royale-tools/brain/
'use strict';
class Brain {
  static async make(wasm, weights, seed) {
    const none = () => 0, {instance} = await WebAssembly.instantiate(wasm, {wasi_snapshot_preview1: {fd_close: none, fd_seek: none, fd_write: none}}), f = instance.exports;
    f._initialize?.();
    if (weights.byteLength !== f.wlen()) throw Error('두뇌 크기가 맞지 않음');
    new Uint8Array(f.memory.buffer, f.wbuf(), f.wlen()).set(new Uint8Array(weights)); f.init(seed);
    const b = new Brain(); b.f = f; return b;
  }
  // 전장(board가 적은 숫자들)을 보고 고른 수. slot이 -1이면 기다림, v는 이길 가능성(-1~1)
  // K = 살펴볼 수, T = 내다볼 초, R = 바퀴 수. 느린 기기에서는 ms만큼만 생각하고(적어도 3바퀴) 그때까지 가장 좋은 수를 둠
  pick(nums, team, {K, R, T, ms = 1e9}) {
    const f = this.f, t = performance.now(); new Float64Array(f.memory.buffer, f.io(), nums.length).set(nums);
    let n = 0, v;
    if (!K) v = f.quick(team);
    else { if (f.begin(team, K, T)) while (n < R && (n < 3 || performance.now() - t < ms)) n = f.round(); v = f.end(); }
    const [slot, x, y] = new Float64Array(f.memory.buffer, f.io(), 3);
    return {slot, x, y, v, n};
  }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const v = self.location.search, get = async f => { const r = await fetch(f + v); if (!r.ok) throw Error(f); return r.arrayBuffer(); };
  const ready = Promise.all([get('brain.wasm'), get('brain.bin')]).then(([w, b]) => Brain.make(w, b, Date.now() % 1e9));
  ready.then(() => postMessage({ok: 1}), e => postMessage({bad: String(e)}));
  onmessage = async ({data: m}) => { const b = await ready, t = performance.now(), r = b.pick(m.nums, m.team, m.look); postMessage({...r, id: m.id, ms: performance.now() - t}); };
}
if (typeof module !== 'undefined') module.exports = Brain;
