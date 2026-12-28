/* 프로필 아이콘과 얻는 조건. [그림, 이름, 조건, 목표, 지금까지 한 만큼] */
const ICONS = [
  ['u07', '김태민', '처음부터 있어요', 0], ['u06', '김재혁', '처음부터 있어요', 0], ['u24', '강지호', '처음부터 있어요', 0],
  ['u01', '권도훈', '첫 승리하기', 1, s => s.win],
  ['slime', '슬라임', '슬라임 떼 20번 내기', 20, s => s.use.slime || 0],
  ['u22', '강단우', '대전 10번 하기', 10, s => s.game],
  ['u04', '이상채', '왕관 10개 모으기', 10, s => s.crown],
  ['bee', '붕붕벌', '2분 안에 이기기', 1, s => s.fast],
  ['u26', '수도승 박진오', '탑을 하나도 안 잃고 이기기', 1, s => s.clean],
  ['u20', '일진 문휘곤', '3번 연달아 이기기', 3, s => s.best],
  ['ghost', '꼬마유령', '연장전에서 이기기', 1, s => s.late],
  ['u23', '강단우 역전', '왕관이 뒤지다가 이기기', 1, s => s.back],
  ['u14', '문휘곤', '왕관 3개로 5번 이기기', 5, s => s.three],
  ['u18', '산타 권도훈', '마법 카드 50번 쓰기', 50, s => Object.entries(s.use).reduce((n, [k, c]) => n + (CARDS[k]?.spell ? c : 0), 0)],
  ['u19', '슈퍼맨 김태민', '어려움 컴퓨터 이기기', 1, s => s.hard],
  ['u16', '요네 이상채', '어려움 컴퓨터 10번 이기기', 10, s => s.hard],
  ['kmush', '왕버섯', '평균 스태미나 4.3 이상인 덱으로 이기기', 1, s => s.heavy],
  ['u29', '홍정욱 환자', '10번 져도 포기하지 않기', 10, s => s.lose],
  ['u08', '구독맨', '온라인에서 이기기', 1, s => s.online],
  ['u30', '구독맨 초코', '온라인에서 10번 이기기', 10, s => s.online],
  ['u21', '왕족 김수인', '트로피 300개 넘기', 300, s => s.cups],
  ['u25', '강지호 프라임', '트로피 1000개 넘기', 1000, s => s.cups],
  ['u13', '김수인', '카드 34장을 모두 한 번씩 내기', 34, s => Object.keys(s.use).filter(k => CARDS[k]).length],
  ['u27', '정장 문휘곤', '30번 이기기', 30, s => s.win]
].map(([k, name, how, goal, now]) => ({k, name, how, goal, now: now || (() => 0)}));
const isIcon = k => ICONS.some(i => i.k === k), hasIcon = (i, s) => i.now(s) >= i.goal;
/* 전부터 하던 사람은 남아 있는 전적으로 시작합니다. */
const newStat = (rec, cups, hist) => ({game: rec[0] + rec[1] + rec[2], win: rec[0], lose: rec[1], cups, crown: hist.reduce((n, h) => n + h.a, 0), streak: 0, best: 0,
  fast: 0, clean: +hist.some(h => !h.r && !h.b), late: 0, back: 0, three: hist.filter(h => !h.r && h.a === 3).length, hard: hist.filter(h => !h.r && h.lv === 2).length, heavy: 0, online: hist.filter(h => !h.r && h.lv < 0).length, use: {}});
/* 한 판이 끝났을 때. r: 0 승 1 패 2 무, G.p[0]이 나 */
function countGame(s, r, G, o) {
  const [a, b] = G.p.map(p => p.crowns), w = r === 0; s.game++; s.crown += a; s.cups = Math.max(s.cups, o.cups);
  if (r === 1 && !o.quit) s.lose++;
  s.streak = w ? s.streak + 1 : r === 1 ? 0 : s.streak; s.best = Math.max(s.best, s.streak); if (!w) return;
  s.win++; if (o.online) s.online++; else if (o.level === 2) s.hard++;
  if (o.quit) return;              // 상대가 나가서 이긴 판은 내용 조건에 넣지 않음
  if (G.t < 120) s.fast++; if (!b) s.clean++; if (G.t >= FULL_TIME) s.late++; if (o.behind) s.back++; if (a === 3) s.three++; if (o.avg >= 4.3) s.heavy++;
}
