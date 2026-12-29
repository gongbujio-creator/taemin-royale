// 카드 능력치. 이름, 대사, 특기는 강태민 RPG와 브롤에서 가져왔습니다. 밸런스는 여기 숫자만 고치면 됩니다.
// 상성: 한 방(H)은 저격(R)을, 저격은 광역(A)을, 광역은 떼(S)를, 떼는 한 방을 이깁니다. 숨은 피해 배율은 없고 싸우는 방식에서 나옵니다.
//   저격에 맞으면 다음 공격이 HOLD.sec초 늦어지고(견제, 1초에 한 번), 한 방만 견제를 버팁니다. 나머지는 마릿수, 범위 피해, 사거리에서 나옵니다.
//   H 느리고 센 한 명 공격 + 단단함 / S 약한 여럿 / A 한 번에 떼를 지우는 범위 피해(떼 한 마리의 체력보다 커야 함) / R 광역보다 긴 사거리와 빠른 한 명 공격, 약한 몸
//   B 공성, G 지원과 건물은 고리 밖입니다. 능력치를 고친 뒤에는 도구의 duel.js로 고리가 유지되는지 확인하세요.
// 원칙: 특기는 카드마다 하나씩이고 겹치지 않습니다. 새 카드를 넣을 때도 다른 카드에 없는 특기를 주세요.
// hp 체력, dmg 공격력, hit 공격 간격(초), spd 초당 이동 칸, range 사거리, n 마릿수, r 몸 반지름, sz 그림 크기, pv 탄속
// fly 공중, air 공중 공격 가능, bld 건물만 공격, splash 범위 피해 반지름, life 건물 수명(초), ar 특기가 닿는 반지름, every 특기 간격(초), first 첫 특기까지(초)
// role 역할, skill 특기 이름, desc 특기 설명. 특기 동작은 sim.js에 있고 침묵(mute)에 걸리면 멈춥니다.
const CARDS = {
  u01: {name:'권도훈', cost:4, cls:'R', hp:430, dmg:100, hit:1.1, spd:1.2, range:4.8, r:.45, sz:2.6, air:1, pv:12, qer:1, ar:3.5, shield:75, col:'#ffd23c', line:'나이따!', role:'만능', skill:'Q · E · R', desc:'공격할 때마다 셋으로 튕기는 빔, 1.6배 강타, 주변 아군 보호막을 차례로 써요'},
  u04: {name:'이상채', cost:4, cls:'A', hp:1650, dmg:120, hit:1.2, spd:1.05, range:.8, r:.6, sz:2.8, splash:1.3, push:1, line:'버텨!', role:'밀어내는 탱커', skill:'충격파', desc:'검을 휘두를 때마다 앞의 적을 모두 뒤로 밀어내요'},
  u05: {name:'김재혁 여성화', cost:3, cls:'A', hp:600, dmg:100, hit:1.5, spd:1.15, range:3.6, r:.42, sz:2.5, air:1, splash:1.4, pv:9, mute:3, col:'#d6b8ff', shape:'star', line:'흥.', role:'특기 봉쇄', skill:'차가운 눈빛', desc:'맞은 적은 3초 동안 침묵해서 특기를 쓰지 못해요'},
  u06: {name:'김재혁', cost:3, cls:'R', hp:370, dmg:90, hit:1, spd:1.2, range:4.8, r:.42, sz:2.5, air:1, pv:9, charm:9, col:'#ff7fb0', shape:'heart', line:'귀엽지?', role:'적을 내 편으로', skill:'귀여움 어필', desc:'네 번째 하트마다 맞은 적이 반해서 잠시 내 편이 돼요. 비싼 적일수록 빨리 깨어나요 (1.5초에서 4초)'},
  u07: {name:'김태민', cost:4, cls:'A', hp:730, dmg:165, hit:2, spd:1.1, range:4.6, r:.45, sz:2.6, air:1, pierce:9.5, col:'#7fdcff', line:'태민 빔!', role:'한 줄 관통', skill:'태민 빔', desc:'사거리보다 긴 빔이 한 줄에 있는 적과 건물을 모두 꿰뚫어요'},
  u08: {name:'구독맨', cost:3, cls:'R', hp:305, dmg:95, hit:1.0, spd:1.15, range:5.4, r:.45, sz:2.4, air:1, pv:14, film:6, col:'#ffe066', line:'구독 좋아요!', role:'처치하면 변신', skill:'촬영 모드', desc:'적을 처치하면 6초 동안 커져서 1.6배 빠르게 폭발탄을 쏴요'},
  u09: {name:'박진오', cost:4, cls:'H', hp:760, dmg:230, hit:1.5, spd:1.5, range:.7, r:.5, sz:2.6, any:.4, enter:.9, line:'운동하자!', role:'어디든 착지', skill:'개구리 점프', desc:'전장 어디에나 놓을 수 있고, 착지하면 주변 적이 기절해요. 탑에는 피해 40%만 줘요'},
  u13: {name:'김수인', cost:4, cls:'H', hp:930, dmg:280, hit:1.7, spd:1.3, range:.6, r:.5, sz:2.5, eat:.15, line:'할말없냐?', role:'먹고 성장', skill:'든든한 한 끼', desc:'적을 쓰러뜨릴 때마다 먹어서 회복하고, 최대 체력과 공격력이 15%씩 늘어요 (5번까지). 떼로 나온 적은 배가 안 차요'},
  u14: {name:'문휘곤', cost:4, cls:'B', hp:1230, dmg:225, hit:1.4, spd:2.2, range:.6, r:.5, sz:2.5, bld:1, run:1.75, leap:1, line:'간다아!', role:'강을 뛰어넘는 돌격', skill:'폭주 달리기', desc:'다리로 돌아가지 않고 강을 뛰어넘어 건물로 달려가요. 달려와서 차는 첫 발차기는 1.75배'},
  u15: {name:'우주인 구독맨', cost:4, cls:'R', hp:450, dmg:110, hit:1, spd:1.15, range:5.4, r:.48, sz:2.6, air:1, pv:15, lift:1.4, fall:130, col:'#6ff0ff', line:'우주에서 생방송!', role:'띄워서 떨어뜨리기', skill:'무중력 폭탄', desc:'네 번째 공격마다 적을 둥실 띄워 묶고, 떨어질 때 130 피해를 줘요'},
  u16: {name:'요네 이상채', cost:4, cls:'H', hp:700, dmg:265, hit:1.5, spd:1.5, range:.8, r:.48, sz:2.7, dash:7, every:5, line:'운명이다.', role:'뒷줄 암살', skill:'혼령 베기', desc:'5초마다 7칸 안에서 가장 멀리 있는 적에게 순간이동해 베어요'},
  u17: {name:'애니메이션 김재혁', cost:4, cls:'G', hp:640, dmg:98, hit:1.2, spd:1.1, range:4.8, r:.45, sz:2.6, air:1, pv:9, revive:.45, ar:5, every:9, col:'#ff9ee0', shape:'heart', line:'러블리~', role:'아군 부활', skill:'매지컬 하트', desc:'가까이에서 쓰러진 아군을 체력 45%로 되살려요 (9초마다 한 번)'},
  u18: {name:'산타 권도훈', cost:4, cls:'A', hp:545, dmg:100, air:1, hit:1.6, spd:1.1, range:3.8, r:.45, sz:2.6, splash:1.5, pv:7, gift:1, every:8, col:'#ff5252', shape:'gift', line:'메리 크리스마스!', role:'스태미나 배달', skill:'선물 배달', desc:'살아 있는 동안 8초마다 나에게 스태미나 1을 줘요'},
  u19: {name:'슈퍼맨 김태민', cost:5, cls:'H', hp:960, dmg:355, hit:1.7, spd:1.6, range:.8, r:.55, sz:2.8, fly:1, air:1, hunt:2, line:'슈퍼 펀치!', role:'에이스 사냥', skill:'슈퍼 펀치', desc:'하늘을 날아 근처에서 공격력이 가장 센 적부터 노리고, 새 상대에게 날리는 첫 펀치는 2배'},
  u20: {name:'일진 문휘곤', cost:4, cls:'H', hp:790, dmg:190, hit:1.5, spd:1.3, range:.6, r:.55, sz:2.6, rob:3, line:'돈 있냐?', role:'스태미나 강탈', skill:'삥 뜯기', desc:'세 번 때릴 때마다 상대의 스태미나 1을 빼앗아 와요'},
  u21: {name:'왕족 김수인', cost:4, cls:'G', hp:910, dmg:105, hit:1.1, spd:1.1, range:4.6, r:.45, sz:2.5, air:1, pv:10, buff:1.35, ar:3.4, col:'#ffd94a', shape:'coin', line:'왕의 명령이다.', role:'공격력 지휘', skill:'왕의 명령', desc:'주변 아군의 공격력이 35% 올라가요'},
  u22: {name:'강단우', cost:3, cls:'G', hp:410, dmg:55, hit:1.2, spd:1.1, range:4.8, r:.42, sz:2.5, air:1, pv:11, lick:75, ar:6, every:1, col:'#ffb3d9', line:'아리야 가자!', role:'전담 치료', skill:'아리 힐링', desc:'아리가 6칸 안에서 가장 많이 다친 아군을 1초마다 75씩 치료해요'},
  u23: {name:'강단우 역전', cost:6, cls:'B', hp:2900, dmg:250, hit:1.5, spd:1, range:.6, r:.75, sz:3, bld:1, spawn:['u22', 1], line:'왈!', role:'쓰러져도 한 번 더', skill:'역전', desc:'건물만 노리는 거대 아리. 쓰러지면 안겨 있던 강단우가 나와 계속 싸워요'},
  u24: {name:'강지호', cost:2, cls:'R', hp:180, dmg:50, hit:1.17, spd:1.2, range:5.6, r:.42, sz:2.5, air:1, pv:14, mark:3, col:'#8fd3ff', line:'약점 발견.', role:'약점 분석', skill:'약점 분석', desc:'맞은 적은 3초 동안 모든 공격에서 피해를 35% 더 받아요'},
  u25: {name:'강지호 프라임', cost:4, cls:'R', hp:325, dmg:125, hit:1.5, spd:1, range:8, r:.42, sz:2.6, air:1, pv:18, stack:.06, col:'#ffb347', line:'프라임 타임.', role:'탑 밖 저격', skill:'프라임 샷', desc:'탑보다 사거리가 긴 유일한 저격수. 맞힐 때마다 6%씩 강해져요 (10번까지)'},
  u26: {name:'수도승 박진오', cost:4, cls:'A', hp:555, dmg:100, air:1, hit:1.5, spd:1.05, range:3.6, r:.45, sz:2.6, splash:1.5, pv:7, calm:.8, ar:3.6, col:'#c98a4a', shape:'mok', line:'나무아미타불.', role:'방해 면역', skill:'목탁 명상', desc:'주변 아군은 기절, 둔화, 침묵, 매혹에 걸리지 않고 받는 피해도 20% 줄어요'},
  u27: {name:'정장 문휘곤', cost:4, cls:'S', n:4, hp:100, dmg:55, hit:1.0, spd:1.35, range:4.6, r:0.38, sz:2.2, air:1, pv:12, office:1, every:8, col:'#ffffff', shape:'paper', line:'전원 출근!', role:'전장 전체 가속', skill:'전원 출근', desc:'넷이 함께 출근해요. 8초마다 모든 아군이 남은 사람 한 명에 1초씩 40% 빨라져요'},
  u28: {name:'홍정욱', cost:3, cls:'G', hp:1420, dmg:95, hit:1.1, spd:0, range:5, r:.75, sz:2.7, air:1, pv:13, life:28, sleepy:.7, ar:4.2, col:'#fff36a', shape:'zap', line:'으허허', role:'적이 느려지는 건물', skill:'노곤노곤', desc:'안마의자 주변에 온 적은 노곤해져서 이동과 공격이 느려져요'},
  u29: {name:'홍정욱 환자', cost:5, cls:'B', hp:2250, dmg:150, hit:1.2, spd:.95, range:.6, r:.75, sz:2.9, taunt:1, ar:4.5, line:'아니 나 환자라고', role:'도발', skill:'나 환자라고', desc:'주변 적이 모두 홍정욱만 공격해요. 탑과 건물만 노리는 적은 빼고요'},
  u30: {name:'구독맨 초코', cost:3, cls:'R', hp:295, dmg:100, hit:1.0, spd:1.2, range:5.5, r:.45, sz:2.4, air:1, pv:14, shy:1, col:'#c9a0ff', line:'...구독 취소.', role:'눈에 안 띄는 마무리', skill:'무관심', desc:'다른 아군이 있으면 적이 노리지 않아요. 근처에서 체력이 가장 적은 적부터 쏴요'},
  slime: {name:'슬라임 떼', cost:3, cls:'S', hp:90, dmg:42, hit:1.0, spd:1.6, range:.5, r:0.33, sz:1.35, n:5, spawn:['slimi', 2], role:'쓰러지면 분열', skill:'분열', desc:'슬라임 다섯 마리가 쓰러지면 각각 작은 슬라임 둘로 갈라져요'},
  bee: {name:'붕붕벌 떼', cost:2, cls:'S', hp:90, dmg:60, hit:1, spd:1.8, range:.8, r:.35, sz:1.5, n:6, fly:1, air:1, poison:45, once:1, role:'쌓이는 독', skill:'독침', desc:'한 마리가 딱 한 번 쏘고 떠나요. 쏘인 만큼 독이 쌓여 3초 동안 피해를 줘요'},
  ghost: {name:'꼬마유령', cost:2, cls:'S', hp:90, dmg:45, hit:1.3, spd:1.3, range:3.6, r:0.36, sz:1.6, n:3, fly:1, air:1, pv:9, phase:1, col:'#d9ccff', role:'공격 통과', skill:'반투명', desc:'하나씩 노린 공격은 두 번에 한 번 몸을 그냥 통과해요. 범위 공격과 마법은 통과하지 못해요'},
  garg: {name:'돌 수호상', cost:3, cls:'G', hp:1260, dmg:100, hit:1, spd:0, range:5.6, r:.65, sz:2.4, pv:12, life:32, guard:.5, ar:9, col:'#b9b9a8', role:'탑 대신 맞기', skill:'수호', desc:'9칸 안에 있는 내 탑이 받는 피해의 절반을 대신 맞아 줘요'},
  kmush: {name:'왕버섯', cost:6, cls:'A', hp:1840, dmg:175, hit:1.7, spd:.85, range:.8, r:.85, sz:3.2, splash:1.6, brood:'mushi', every:7, first:1.5, role:'부하 소환', skill:'포자 번식', desc:'느린 보스. 나오자마자 꼬마버섯을 하나 낳고, 그 뒤로 7초마다 하나씩 더 낳아요'},
  bus: {name:'사랑의 버스', cost:4, spell:1, dmg:440, rad:1.3, wide:1, delay:.8, role:'전장 가로지르기', skill:'버스는 사랑과 함께', desc:'버스가 전장을 왼쪽 끝에서 오른쪽 끝까지 가로지르며 모두 들이받아요'},
  storm: {name:'별빛 폭풍', cost:3, spell:1, dmg:70, rad:3, delay:.9, waves:4, gap:.5, cull:2, role:'다친 적 쓸어내기', skill:'별빛 폭풍', desc:'넓은 곳에 별비가 네 번 내려요. 체력이 절반 아래인 유닛에게는 2배 피해'},
  frog: {name:'개구리 소환', cost:3, spell:1, dmg:150, rad:2.3, delay:.7, tongue:1, waves:3, gap:.5, stun:2, gulp:.15, role:'기절시키고 꿀꺽', skill:'개구리 혀', desc:'2초 기절시키고, 혀를 세 번 날름거려 가장 많이 다친 유닛부터 때려요. 체력이 15% 아래로 떨어지면 삼켜요. 탑에는 닿지 않아요'},
  snow: {name:'메리 크리스마스', cost:2, spell:1, dmg:35, rad:3, delay:.5, waves:4, gap:.8, slow:1.2, mend:75, role:'적 둔화와 아군 회복', skill:'눈보라', desc:'눈이 네 번 내려요. 그때마다 적은 느려지고 아군은 체력을 75씩 회복해요'}
};
// 카드로는 낼 수 없고 특기로만 나오는 유닛. art는 빌려 쓰는 그림입니다.
const MINIS = {
  slimi: {name:'작은 슬라임', art:'slime', cost:.5, hp:45, dmg:24, hit:1, spd:1.8, range:.5, r:.28, sz:1.1},
  mushi: {name:'꼬마버섯', art:'kmush', cost:1, hp:260, dmg:75, hit:1.1, spd:1.4, range:.5, r:.38, sz:1.5}
};
const TOWERS = {
  side: {name:'종탑',   hp:2200, dmg:50, hit:1, spd:0, range:7.2, r:1.1, sz:3.6, air:1, pv:13, tower:1},
  king: {name:'충렬고', hp:3500, dmg:60, hit:1.1,  spd:0, range:7,   r:1.6, sz:4.4, air:1, pv:13, tower:1}
};
const DEF = {...CARDS, ...MINIS, ...TOWERS};
const START_DECK = ['u01','u04','u06','u14','u24','slime','bus','u19'];
// 학습 AI가 스스로 찾은 덱. 능력치를 바꾸면 taemin-royale-tools/brain/decks.cpp로 다시 찾을 것
const AI_DECKS = [
  ['snow','u20','u22','u26','u25','u09','frog','ghost'],
  ['u16','snow','bee','ghost','u18','u19','bus','u23'],
  ['u26','u29','u18','u21','slime','u30','u22','snow'],
  ['bus','u05','u29','u24','garg','u28','slime','u14'],
  ['snow','u14','bee','u28','frog','u17','kmush','u15'],
  ['u16','u08','u14','u28','u24','storm','kmush','u27']
];
const LEVELS = [
  {name:'쉬움',   note:'천천히 두는 컴퓨터예요', think:2.4, slip:.45, rate:.8},
  {name:'보통',   note:'스태미나 속도가 나와 같아요', think:1.1, slip:.12, rate:1},
  {name:'어려움', note:'스태미나가 나보다 15% 빨라요', think:.45, slip:0,   rate:1.15},
  {name:'학습 AI', note:'80만 판 넘게 혼자 연습한 컴퓨터예요', think:.5, slip:0,   rate:1, look:{K:8, R:16, T:12, ms:120}}      // 스스로 배운 컴퓨터. look은 brain.js의 pick() 참고
];
const BEAT = {H: 'R', R: 'A', A: 'S', S: 'H'}, HOLD = {sec: .5, every: 1};  // 앞이 뒤를 이김. 피해 배율은 없고, 이기는 까닭은 위에 적은 움직임에서 나옴
const CLS = {H: {n: '한 방', up: '저격', dn: '떼', how: '저격에 맞아도 주춤하지 않고 파고들어요'}, S: {n: '떼', up: '한 방', dn: '광역', how: '하나씩 때리는 적을 여럿이 둘러싸요'}, A: {n: '광역', up: '떼', dn: '저격', how: '한 번에 떼를 통째로 쓰러뜨려요'}, R: {n: '저격', up: '광역', dn: '한 방', how: '맞은 적의 다음 공격을 0.5초 늦춰요. 한 방에게는 안 통해요'}, B: {n: '공성', up: '탑', dn: '떼'}, G: {n: '지원'}};
// 등급은 강태민 RPG의 별 개수를 따릅니다.
const RARE = {3: ['u01','u04','u07','u15','u16','u18','u19','u21','u25','u26','u29','kmush'], 2: ['u05','u09','u17','u20','u23','u27','u30','bus','storm','frog','snow']};
const rare = k => RARE[3].includes(k) ? 3 : RARE[2].includes(k) ? 2 : 1;
const RARE_N = ['', '일반', '희귀', '영웅'];
