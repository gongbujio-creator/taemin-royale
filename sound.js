// 소리. 녹음 파일 없이 모두 코드로 만듭니다. 효과음 하나는 "딱 하는 시작 + 몸통 + 여운"을 겹쳐서 무게를 냅니다.
// SND.play(이름, {pan: -1~1, w: 0~1 무게}), SND.music(null | 0 | 1 | 2), SND.mode(0 전부 | 1 효과음만 | 2 끔)
const SND = (() => {
  let ac, out, fxBus, muBus, hiss, state = 0, live = 0;
  const last = {}, ready = () => ac && state < 2 && (ac.state === 'running' || ac.startRendering);
  function init(ctx) {
    if (ac && !ctx) { if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); return; }
    try { ac = ctx || new AudioContext(); } catch { return; }
    out = ac.createDynamicsCompressor(); out.threshold.value = -10; out.knee.value = 8; out.ratio.value = 8; out.attack.value = .002; out.release.value = .16;
    const lid = ac.createGain(); lid.gain.value = .8; out.connect(lid).connect(ac.destination);
    fxBus = ac.createGain(); fxBus.connect(out); muBus = ac.createGain(); muBus.gain.value = .5; muBus.connect(out);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (!ctx && ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function env(src, t0, len, vol, atk, pan, bus) {
    const a = ac.createGain(); a.gain.setValueAtTime(.0001, t0); a.gain.linearRampToValueAtTime(vol, t0 + atk); a.gain.exponentialRampToValueAtTime(vol * .3, t0 + len * .45); a.gain.exponentialRampToValueAtTime(Math.min(.001, vol * .01), t0 + len);
    let end = a; if (pan) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, pan)); a.connect(p); end = p; }
    src.connect(a); end.connect(bus || fxBus); live++; return a;
  }
  // 음 하나. f에서 to로 미끄러짐
  function tone(f, to, len, vol, o = {}) {
    const t0 = (o.t ?? ac.currentTime) + (o.at || 0), s = ac.createOscillator(); s.type = o.type || 'sine';
    s.frequency.setValueAtTime(f, t0); if (to !== f) s.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + len * (o.slide || 1));
    env(s, t0, len, vol, o.atk || .002, o.pan, o.bus); s.start(t0); s.stop(t0 + len + .02); s.onended = () => live--;
  }
  // 바람, 부딪힘, 먼지 같은 소리
  function wind(f, to, len, vol, o = {}) {
    const t0 = (o.t ?? ac.currentTime) + (o.at || 0), s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = hiss; s.loop = true;
    q.type = o.type || 'bandpass'; q.Q.value = o.q ?? 1; q.frequency.setValueAtTime(f, t0); q.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + len);
    s.connect(q); env(q, t0, len, vol, o.atk || .001, o.pan, o.bus); s.start(t0, Math.random() * .8); s.stop(t0 + len + .02); s.onended = () => live--;
  }
  const bell = (f, len, vol, o = {}) => { for (const [m, v, l] of [[1, 1, 1], [2.01, .5, .7], [2.98, .28, .45], [4.2, .16, .25]]) tone(f * m, f * m, len * l, vol * v, o); };
  const R = (a, b) => a + Math.random() * (b - a);
  const S = {
    tap: () => { tone(620, 420, .05, .1, {type: 'triangle'}); },
    card: () => { wind(900, 3200, .12, .16, {q: .8}); tone(300, 520, .09, .1, {type: 'triangle'}); },
    land: o => { const w = o.w; tone(R(120, 140) - w * 40, 38, .16 + w * .16, .3 + w * .4, o); wind(500, 120, .14 + w * .2, .18 + w * .22, {...o, type: 'lowpass'}); },
    swing: o => wind(700 - o.w * 250, 2400 - o.w * 900, .11 + o.w * .08, .07 + o.w * .12, {...o, q: 1.4, atk: .03}),
    poke: o => { const f = R(.9, 1.12); tone(300 * f, 110, .06, .13, {...o, type: 'triangle'}); wind(2600 * f, 900, .035, .09, o); },
    hit: o => { const f = R(.9, 1.12), w = o.w; tone(210 * f, 60, .09 + w * .08, .22 + w * .25, o); wind(1900 * f, 500, .06 + w * .05, .16 + w * .14, {...o, q: .7}); },
    crush: o => { tone(150, 34, .3, .75, o); tone(420, 80, .07, .3, {...o, type: 'square'}); wind(3200, 200, .2, .42, {...o, q: .5}); wind(300, 60, .34, .3, {...o, type: 'lowpass', at: .02}); },
    shot: o => { const f = R(.95, 1.06); tone(880 * f, 260, .08, .08, {...o, type: 'square'}); wind(3000, 1200, .04, .07, o); },
    laser: o => { tone(1500, 240, .16, .1, {...o, type: 'sawtooth'}); tone(900, 180, .2, .1, o); },
    heart: o => { tone(880, 1320, .1, .1, {...o, type: 'triangle'}); tone(1320, 1760, .1, .07, {...o, at: .05}); },
    coin: o => { tone(1560, 1560, .06, .08, {...o, type: 'square'}); tone(2080, 2080, .16, .07, {...o, type: 'square', at: .05}); },
    mok: o => { tone(760, 640, .07, .28, {...o, type: 'triangle'}); tone(1520, 1300, .03, .1, o); },
    paper: o => wind(4200, 1800, .06, .12, {...o, q: 2}),
    zap: o => { tone(240, 90, .12, .1, {...o, type: 'sawtooth'}); wind(5000, 2500, .08, .08, o); },
    beam: o => { tone(180, 720, .1, .16, {...o, type: 'sawtooth'}); tone(1100, 160, .42, .2, {...o, type: 'sawtooth', at: .05}); wind(5200, 700, .4, .2, {...o, at: .05, q: .6}); tone(90, 40, .4, .4, {...o, at: .05}); },
    ding: o => bell(1174 * R(.99, 1.01), .3, .05, o),                 // 종탑은 종소리로 쏨
    dong: o => bell(523, .5, .09, o),
    brick: o => { const f = R(.85, 1.15); tone(150 * f, 55, .12, .32, o); wind(1300 * f, 300, .1, .24, {...o, q: .6}); },
    boom: o => { tone(120, 36, .28, .42, o); wind(1500, 160, .26, .3, {...o, type: 'lowpass'}); },
    die: o => { const f = 1.25 - o.w * .6; tone(430 * f, 120 * f, .16, .13, {...o, type: 'triangle'}); wind(1600, 500, .16, .13, {...o, at: .04, q: .8}); },
    fall: o => { tone(95, 26, 1.1, .8, o); wind(900, 70, 1.3, .6, {...o, type: 'lowpass'}); for (let i = 0; i < 7; i++) wind(R(600, 1500), 200, .1, .26, {...o, at: .12 + i * R(.07, .12), q: .8}); bell(392, 1.6, .16, {...o, at: .06}); bell(370, 1.4, .1, {...o, at: .34}); },
    bus: o => { tone(415, 415, .3, .14, {...o, type: 'square'}); tone(523, 523, .3, .12, {...o, type: 'square'}); S.crush({...o}); wind(260, 90, .7, .4, {...o, type: 'lowpass'}); },
    frog: o => { tone(150, 320, .1, .24, {...o, type: 'square'}); tone(130, 260, .14, .24, {...o, type: 'square', at: .13}); S.boom(o); },
    storm: o => { for (let i = 0; i < 7; i++) tone(1900 - i * 170, 900 - i * 60, .22, .08, {...o, type: 'triangle', at: i * .035}); S.boom(o); },
    snow: o => { [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, .4, .05, {...o, at: i * .05})); wind(6000, 2500, .5, .1, o); },
    heal: o => { tone(784, 1047, .14, .07, {...o, type: 'triangle'}); },
    good: o => { tone(660, 660, .07, .1, {...o, type: 'square'}); tone(990, 990, .12, .1, {...o, type: 'square', at: .06}); },
    crown: o => { bell(1047 * (1 + .122 * (o.i || 0)), .7, .15, o); },
    alarm: () => { for (const i of [0, 1]) tone(740, 740, .1, .12, {type: 'square', at: i * .14}); },
    tick: () => tone(1200, 1200, .05, .12, {type: 'square'}),
    chime: () => [659, 523, 587, 392].forEach((f, i) => bell(f, 1, .12, {at: i * .24})),          // 딩동댕동
    hype: () => { wind(300, 5000, .5, .22, {atk: .4}); [440, 554, 659, 880].forEach((f, i) => tone(f, f, .16, .13, {type: 'square', at: .1 + i * .09})); },
    win: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { const at = [0, .13, .26, .39, .6, .73, .86][i], n = i === 6 ? .9 : .2; tone(f, f, n, .16, {type: 'square', at}); tone(f / 2, f / 2, n, .2, {type: 'triangle', at}); }); },
    lose: () => [440, 392, 349, 294].forEach((f, i) => { tone(f, f * .98, i === 3 ? .9 : .3, .15, {type: 'triangle', at: i * .24}); tone(f / 2, f / 2, .3, .14, {at: i * .24}); })
  };
  const gapOf = {poke: .045, hit: .05, brick: .06, shot: .05, laser: .05, heart: .05, paper: .05, coin: .05, mok: .05, zap: .05, ding: .09, dong: .09, die: .05, swing: .05, crush: .09, boom: .07, heal: .3};
  function play(name, o = {}) {
    if (!ready() || !S[name]) return;
    const now = ac.currentTime; if (now - (last[name] ?? -9) < (gapOf[name] || 0) || live > 60 && gapOf[name]) return;
    last[name] = now; S[name]({w: .4, ...o});
    if (o.w > .7 || name === 'fall' || name === 'bus') { muBus.gain.cancelScheduledValues(now); muBus.gain.setValueAtTime(.16, now); muBus.gain.linearRampToValueAtTime(.5, now + (name === 'fall' ? 1.4 : .35)); }     // 큰 소리 때 음악이 비켜 줌
  }
  // 말풍선 목소리: 글자마다 짧게 웅얼거림. 높낮이는 캐릭터마다 다름
  function voice(text, seed, pan) {
    if (!ready()) return; const base = 170 + seed * 61 % 260;
    [...text].filter(c => /[가-힣a-z]/i.test(c)).slice(0, 8).forEach((c, i, L) => { const f = base * (1 + (c.charCodeAt(0) % 7 - 3) * .045) * (i === L.length - 1 ? 1.12 : 1); tone(f, f * .94, .07, .1, {type: 'square', at: .3 + i * .072, pan, atk: .008}); tone(f * 2.6, f * 2.2, .05, .04, {type: 'triangle', at: .3 + i * .072, pan}); });
  }
  /* 전투 음악: 여덟 마디 반복. 단계가 오르면 빨라지고 북과 가락이 더해짐 */
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const CH = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]];
  const ME = [[76, 0, 72, 74, 76, 0, 81, 0], [77, 0, 76, 74, 72, 0, 69, 0], [67, 0, 72, 74, 76, 0, 79, 0], [74, 0, 71, 72, 74, 0, 67, 0], [76, 0, 72, 74, 76, 0, 81, 83], [84, 0, 83, 81, 77, 0, 81, 0], [81, 0, 77, 74, 77, 76, 74, 0], [76, 0, 80, 0, 83, 0, 76, 0]];
  let level = null, step = 0, next = 0;
  function bar16(t, n, lv) {
    const bar = (n >> 4) % 16, b = bar % 8, i = n % 16, c = CH[b], o = {t, bus: muBus}, eighth = 60 / BPM[lv] / 2;
    if (i % 2 === 0) tone(hz(c[0] + (i % 8 === 6 ? 12 : 0)), hz(c[0] + (i % 8 === 6 ? 12 : 0)), eighth * .9, .2, {...o, type: 'triangle'});
    tone(hz(c[1 + [0, 1, 2, 1][i % 4]] + (lv > 1 ? 12 : 0)), hz(c[1 + [0, 1, 2, 1][i % 4]] + (lv > 1 ? 12 : 0)), .09, .045, {...o, type: 'square'});
    if (i % (lv ? 4 : 8) === 0) tone(130, 40, .13, .42, o);
    if (i % 8 === 4) { wind(1800, 900, .1, lv ? .2 : .1, {...o, q: .6}); if (lv) tone(210, 120, .08, .14, {...o, type: 'triangle'}); }
    if (lv && i % 2 === 0 || lv > 1) wind(8000, 7000, .025, .06, {...o, type: 'highpass'});
    const m = i % 2 === 0 && (lv || bar > 7) && ME[b][i / 2]; if (m) { tone(hz(m), hz(m), eighth * 1.3, .075, {...o, type: 'square', atk: .006}); tone(hz(m - 12), hz(m - 12), eighth * 1.3, .06, {...o, type: 'triangle'}); }
  }
  const BPM = [124, 142, 156];
  function music(lv) {            // 매 화면마다 불러 주면 조금 앞까지 미리 예약
    if (!ready() || state || lv === null) { level = null; return; }
    if (level === null) { step = 0; next = ac.currentTime + 1.05; }          // 딩동댕동이 끝날 즈음 시작
    level = lv; if (next < ac.currentTime) next = ac.currentTime + .03;
    while (next < ac.currentTime + .14) { bar16(next, step++, lv); next += 60 / BPM[lv] / 4; }
  }
  document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); });
  return {init, play, voice, music, mode(m) { state = m; if (m && muBus) level = null; }, names: Object.keys(S), bar16, BPM};
})();
