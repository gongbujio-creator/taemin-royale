// 카드 능력치. 이름, 대사, 성격은 강태민 RPG와 브롤에서 가져왔습니다. 밸런스는 여기 숫자만 고치면 됩니다.
// hp 체력, dmg 공격력, hit 공격 간격(초), spd 초당 이동 칸, range 사거리, n 마릿수
// fly 공중, air 공중 공격 가능, bld 건물만 공격, splash 범위 피해 반지름, life 건물 수명(초)
// 특기: dr 받는 피해 감소, lowdr 체력 절반 이하일 때 감소, steal 흡혈, slow 둔화(초), stun3 세 번째 명중마다 기절(초)
//       pierce 일직선 관통, chain 옆 적에게 튕김, run 달린 뒤 첫 공격 배율, mark 약점 표시, weak 공격력 감소, stack 명중마다 강해짐
//       exec 체력 절반 이하 적에게 추가 피해, killheal 처치 시 회복, reload 처치 시 바로 발사, reflect 반사, share 맞힌 피해만큼 아군 회복
//       heal/buff/haste + ar 주변 아군 회복(초당)/공격 강화/이동 강화와 그 반지름, enter 등장할 때 주변 기절(초)
const CARDS = {
  u01: {name:'권도훈', cost:4, hp:680, dmg:118, hit:1.1, spd:1.2, range:4.8, r:.45, sz:2.6, air:1, pv:12, chain:.6, col:'#ffd23c', line:'나이따!', desc:'굴절 빔이 옆 적에게 한 번 튕겨요'},
  u04: {name:'이상채', cost:5, hp:2050, dmg:135, hit:1.2, spd:1.05, range:.8, r:.6, sz:2.8, splash:1.3, dr:.15, line:'버텨!', desc:'넓은 검기로 앞의 적을 모두 베는 탱커'},
  u05: {name:'김재혁 여성화', cost:4, hp:520, dmg:105, hit:1.4, spd:1.15, range:5, r:.42, sz:2.5, air:1, splash:1.1, pv:9, slow:1.2, col:'#d6b8ff', shape:'star', line:'흥.', desc:'차가운 별로 적을 느리게 해요'},
  u06: {name:'김재혁', cost:3, hp:490, dmg:80, hit:1, spd:1.2, range:4.8, r:.42, sz:2.5, air:1, pv:9, share:.6, col:'#ff7fb0', shape:'heart', line:'귀엽지?', desc:'하트로 때리고 가까운 아군을 회복'},
  u07: {name:'김태민', cost:5, hp:560, dmg:208, hit:2, spd:1.1, range:6.6, r:.45, sz:2.6, air:1, pierce:.6, col:'#7fdcff', line:'태민 빔!', desc:'한 줄을 통째로 꿰뚫는 태민 빔'},
  u08: {name:'구독맨', cost:3, hp:430, dmg:92, hit:.95, spd:1.15, range:5.4, r:.45, sz:2.4, air:1, pv:14, reload:1, col:'#ffe066', line:'구독 좋아요!', desc:'적을 처치하면 바로 다음 발사'},
  u09: {name:'박진오', cost:4, hp:1150, dmg:160, hit:1.1, spd:1.65, range:.7, r:.5, sz:2.6, enter:.9, line:'운동하자!', desc:'등장하며 개구리로 주변을 기절시켜요'},
  u13: {name:'김수인', cost:4, hp:1200, dmg:190, hit:1.2, spd:1.45, range:.6, r:.5, sz:2.5, killheal:.3, line:'할말없냐?', desc:'적을 먹어 치우면 체력 30% 회복'},
  u14: {name:'문휘곤', cost:4, hp:1050, dmg:170, hit:1.4, spd:2.2, range:.6, r:.5, sz:2.5, bld:1, run:1.75, line:'간다아!', desc:'건물로 달려가 첫 발차기 1.75배'},
  u15: {name:'우주인 구독맨', cost:4, hp:600, dmg:104, hit:1, spd:1.15, range:5.4, r:.48, sz:2.6, air:1, pv:15, stun3:.6, col:'#6ff0ff', line:'우주에서 생방송!', desc:'세 번째 명중마다 적을 기절'},
  u16: {name:'요네 이상채', cost:4, hp:900, dmg:180, hit:.95, spd:1.6, range:.8, r:.48, sz:2.7, steal:.25, line:'운명이다.', desc:'빠르게 베고 피해의 25%를 흡혈'},
  u17: {name:'애니메이션 김재혁', cost:4, hp:700, dmg:70, hit:1.2, spd:1.1, range:4.5, r:.45, sz:2.6, air:1, pv:9, heal:42, ar:3, col:'#ff9ee0', shape:'heart', line:'러블리~', desc:'주변 아군을 계속 회복시켜요'},
  u18: {name:'산타 권도훈', cost:4, hp:620, dmg:130, hit:1.5, spd:1.1, range:5.2, r:.45, sz:2.6, splash:1.4, pv:7, slow:1.5, col:'#ff5252', shape:'gift', line:'메리 크리스마스!', desc:'선물 폭탄. 터진 곳의 적이 느려져요'},
  u19: {name:'슈퍼맨 김태민', cost:5, hp:1080, dmg:180, hit:1.2, spd:1.6, range:.8, r:.55, sz:2.8, fly:1, air:1, dr:.15, line:'슈퍼 펀치!', desc:'강을 날아 넘는 강철 몸'},
  u20: {name:'일진 문휘곤', cost:4, hp:1550, dmg:120, hit:1.1, spd:1.4, range:.6, r:.55, sz:2.6, weak:2, line:'돈 있냐?', desc:'맞은 적의 공격력을 25% 깎아요'},
  u21: {name:'왕족 김수인', cost:4, hp:700, dmg:88, hit:1.1, spd:1.1, range:4.6, r:.45, sz:2.5, air:1, pv:10, buff:1.25, ar:3.2, col:'#ffd94a', shape:'coin', line:'왕의 명령이다.', desc:'주변 아군의 공격력을 25% 올려요'},
  u22: {name:'강단우', cost:3, hp:560, dmg:78, hit:1.3, spd:1.1, range:4.8, r:.42, sz:2.5, air:1, pierce:.6, heal:22, ar:2.6, col:'#ffb3d9', line:'아리야 가자!', desc:'아리의 음파가 관통하고 아군은 회복'},
  u23: {name:'강단우 역전', cost:5, hp:2500, dmg:170, hit:1.5, spd:1, range:.6, r:.75, sz:3, bld:1, reflect:.1, line:'왈!', desc:'건물만 노리는 거대 아리. 피해 10% 반사'},
  u24: {name:'강지호', cost:3, hp:470, dmg:95, hit:1.1, spd:1.2, range:5.6, r:.42, sz:2.5, air:1, pv:14, mark:3, col:'#8fd3ff', line:'약점 발견.', desc:'맞은 적은 3초간 피해를 20% 더 받아요'},
  u25: {name:'강지호 프라임', cost:4, hp:420, dmg:165, hit:1.5, spd:1.15, range:7, r:.42, sz:2.6, air:1, pv:18, stack:.04, col:'#ffb347', line:'프라임 타임.', desc:'가장 먼 저격. 맞힐수록 강해져요'},
  u26: {name:'수도승 박진오', cost:4, hp:720, dmg:120, hit:1.5, spd:1.05, range:4.8, r:.45, sz:2.6, splash:1.4, pv:7, share:.5, col:'#c98a4a', shape:'mok', line:'나무아미타불.', desc:'목탁이 떨어지면 적은 피해, 아군은 회복'},
  u27: {name:'정장 문휘곤', cost:3, hp:560, dmg:82, hit:1, spd:1.35, range:4.6, r:.42, sz:2.5, air:1, pv:12, haste:1.3, ar:3.2, col:'#ffffff', shape:'paper', line:'전원 출근!', desc:'주변 아군이 30% 빨라져요'},
  u28: {name:'홍정욱', cost:3, hp:1050, dmg:95, hit:1.1, spd:0, range:5, r:.75, sz:2.7, air:1, pv:13, life:28, heal:40, ar:3.4, col:'#fff36a', shape:'zap', line:'으허허', desc:'안마의자에 앉아 방어하고 아군을 회복'},
  u29: {name:'홍정욱 환자', cost:5, hp:2150, dmg:125, hit:1.2, spd:.95, range:.6, r:.75, sz:2.9, lowdr:.35, line:'아니 나 환자라고', desc:'체력이 절반 아래면 더 단단해져요'},
  u30: {name:'구독맨 초코', cost:3, hp:440, dmg:84, hit:.95, spd:1.2, range:5.5, r:.45, sz:2.4, air:1, pv:14, exec:.35, col:'#c9a0ff', line:'...구독 취소.', desc:'체력이 절반 아래인 적에게 35% 추가 피해'},
  slime: {name:'슬라임 떼', cost:2, hp:145, dmg:66, hit:1.1, spd:1.7, range:.5, r:.33, sz:1.3, n:4, desc:'값싸게 적을 에워싸는 네 마리'},
  bee: {name:'붕붕벌 떼', cost:3, hp:185, dmg:76, hit:1, spd:1.8, range:.8, r:.35, sz:1.5, n:3, fly:1, air:1, desc:'강을 넘어 나는 벌 세 마리'},
  ghost: {name:'꼬마유령', cost:3, hp:230, dmg:70, hit:1.3, spd:1.3, range:3.6, r:.4, sz:1.8, n:2, fly:1, air:1, pv:9, col:'#d9ccff', desc:'날면서 멀리서 쏘는 유령 둘'},
  garg: {name:'돌 수호상', cost:3, hp:860, dmg:96, hit:.95, spd:0, range:5.6, r:.65, sz:2.4, pv:12, life:30, col:'#b9b9a8', desc:'땅 위의 적을 막는 방어 건물'},
  kmush: {name:'왕버섯', cost:6, hp:2900, dmg:230, hit:1.7, spd:.85, range:.8, r:.85, sz:3.2, splash:1.6, desc:'느리지만 주변을 한꺼번에 짓누르는 보스'},
  bus: {name:'사랑의 버스', cost:4, spell:1, dmg:440, rad:1.9, delay:.8, desc:'김재혁의 버스가 들이받는 강한 한 방'},
  storm: {name:'별빛 폭풍', cost:3, spell:1, dmg:215, rad:3, delay:.9, desc:'넓은 곳에 별비를 내려요'},
  frog: {name:'개구리 소환', cost:3, spell:1, dmg:190, rad:2.3, delay:.7, stun:2, desc:'거대 개구리가 떨어져 2초 기절'},
  snow: {name:'메리 크리스마스', cost:3, spell:1, dmg:130, rad:3, delay:.5, slow:4, mend:320, desc:'눈보라. 적은 느려지고 아군은 회복'}
};
const TOWERS = {
  side: {name:'종탑',   hp:1900, dmg:74, hit:.8, spd:0, range:7.2, r:1.1, sz:3.6, air:1, pv:13, tower:1},
  king: {name:'충렬고', hp:3000, dmg:88, hit:1,  spd:0, range:7,   r:1.6, sz:4.4, air:1, pv:13, tower:1}
};
const DEF = {...CARDS, ...TOWERS};
const START_DECK = ['u01','u04','u06','u14','u24','slime','bus','u19'];
const LEVELS = [
  {name:'쉬움',   think:2.4, slip:.45, rate:.8},
  {name:'보통',   think:1.1, slip:.12, rate:1},
  {name:'어려움', think:.45, slip:0,   rate:1.15}
];
// 등급은 강태민 RPG의 별 개수를 따릅니다.
const RARE = {3: ['u01','u04','u07','u15','u16','u18','u19','u21','u25','u26','u29','kmush'], 2: ['u05','u09','u17','u20','u23','u27','u30','bus','storm','frog','snow']};
const rare = k => RARE[3].includes(k) ? 3 : RARE[2].includes(k) ? 2 : 1;
const RARE_N = ['', '일반', '희귀', '영웅'];
