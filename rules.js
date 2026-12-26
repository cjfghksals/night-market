// 게임 규칙 (기획.md 와 같음). 화면 코드는 없다. PC 가 돌리고, 휴대폰은 칸 이름과 금액만 가져다 쓴다
// 흐름: ask(누가 고르는 중) → act → move(말이 가는 중) → step → ask 또는 show(잠깐 보여 주기) → step → 다음 사람
// 고를 수 있는 것은 전부 ask.opts 에 있다. 휴대폰은 번호만 보내므로 목록에 없는 행동은 할 수 없다

const Rule = (() => {
/* ───────── 보드 ───────── */
const KIND = 'S P P M P C P P T P I P P M P C P P M P F P P C P B P P M P G P P M P C P T P P'.split(' ');
const SIDES = [
  { name: '한국', streets: [[100, '#2f6fe0', ['떡볶이', '순대', '튀김']], [350, '#f0752a', ['닭꼬치', '파전', '꼼장어']]] },
  { name: '중국', streets: [[120, '#cf2436', ['양꼬치', '마라꼬치', '탕후루']], [300, '#c98a12', ['군만두', '딤섬', '샤오롱바오']]] },
  { name: '일본', streets: [[150, '#e2558a', ['타코야키', '야키소바', '오코노미야키']], [250, '#7a4bc9', ['금붕어 뜨기', '여우 가면', '과녁 맞히기']]] },
  { name: '동남아', streets: [[180, '#249a55', ['망고밥', '코코넛 아이스크림', '할로할로']], [200, '#0f8f9c', ['팟타이', '쌀국수', '락사']]] },
];
const SPECIAL = { S: '야시장 입구', M: '미니게임', C: '뽑기 캡슐', T: '자릿세', I: '미아보호소', F: '복고양이', B: '큰 무대', G: '툭툭' };
const TILES = [];
SIDES.forEach((s, k) => {
  let n = 0;
  for (let i = 0; i < 10; i++) {
    const kind = KIND[k * 10 + i];
    if (kind === 'P') { const st = n / 3 | 0, [price, color, list] = s.streets[st]; TILES.push({ kind, k, i, st, price, color, name: list[n % 3] }); n++ }
    else TILES.push({ kind, k, i, name: SPECIAL[kind] });
  }
});
const SHOPS = TILES.filter(t => t.kind === 'P'); SHOPS.forEach((t, s) => { t.s = s; t.at = TILES.indexOf(t) });

/* ───────── 금액 ───────── */
const STAGE = ['빈자리', '수레', '노점', '맛집', '랜드마크'], won = x => Math.round(x / 10) * 10;
const TOLL = (price, lv) => won(price * [0, .4, .9, 1.6, 3][lv]);
const COST = (price, lv) => won(price * [0, 1, .5, .6, 1][lv]);                       // lv 단계 하나를 짓는 값
const worth = (price, lv) => { let v = 0; for (let k = 1; k <= lv; k++) v += COST(price, k); return v };   // 지금까지 지은 값
const BUYOUT = (price, lv) => won(worth(price, lv) * 1.5);
const DEAL = [0, 6, 6, 4, 3], PRIZE = [[], [150], [150, 70], [150, 90, 50], [150, 100, 60, 30]];
const LAP = 200, BAIL = 200, AID = 200;

/* ───────── 카드 ───────── */
const CARDS = {
  three: ['주사위 하나 더', '이번에 주사위 3개를 던진다'], pick: ['맞춤 주사위', '2~12칸 중 원하는 만큼 간다'], free: ['통행료 면제', '통행료를 한 번 안 낸다. 돈 낼 때 쓴다'],
  out: ['보호자 도착', '미아보호소에서 바로 나온다'], crowd: ['손님 몰이', '내 가게 한 곳의 다음 통행료가 2배'], swap: ['자리 바꾸기', '고른 사람과 말 위치를 바꾼다. 돈 바퀴 수도 같이 바뀐다'],
  half: ['반값 공사', '이번 차례에 짓는 값이 절반'], debt: ['외상값 받기', '고른 사람에게서 100냥을 받는다'], twice: ['상금 두 배', '다음 미니게임에서 내 상금이 2배'],
};
/* ───────── 벌칙: 뽑기 캡슐 셋 중 하나는 카드 대신 벌칙이다. 거실에서 바로 할 수 있고 다칠 일이 없는 것만 ───────── */
const CLAP = 50, FINE = 100, DARES = [
  ['엉덩이로 이름 쓰기', '자리에서 일어나 엉덩이로 자기 이름을 크게 쓴다'], ['한 발로 서기', '두 팔을 벌리고 한 발로 10초를 버틴다. 다른 사람이 숫자를 센다'], ['동물 흉내', '다른 사람이 정해 주는 동물 셋을 소리와 몸짓으로 흉내 낸다'],
  ['골라 골라', '야시장 사장님처럼 큰 소리로 10초 동안 손님을 부른다'], ['칭찬 세 가지', '옆 사람의 눈을 보며 칭찬을 세 가지 한다'], ['노래 한 소절', '좋아하는 노래를 한 소절 부른다'], ['로봇 춤', '로봇처럼 10초 동안 춤을 춘다'],
  ['가장 웃긴 표정', '가장 웃긴 표정을 짓고 5초 동안 멈춘다'], ['어깨 주무르기', '옆 사람의 어깨를 20번 주물러 준다'], ['음식 다섯 가지', '5초 안에 야시장 음식 이름을 다섯 가지 말한다. 다른 사람이 숫자를 센다'], ['슬로 모션 달리기', '제자리에서 10초 동안 아주 느리게 달린다'], ['홈쇼핑', '지금 손에 잡히는 물건 하나를 10초 동안 파는 척한다'],
];
/* ───────── 미니게임. better: 점수가 큰 쪽(1)이나 작은 쪽(-1)이 이긴다. show: PC 가 보여 주는 시간, ms: 하는 시간 ───────── */
const NO = 60000, sec = n => (n / 1000).toFixed(2) + '초';                              // NO: 시간 안에 못 끝냄
const GAMES = {
  mash: { name: '떡메치기', rule: '10초 동안 화면을 계속 두드린다. 많이 친 사람이 이긴다.', better: 1, ms: 10000, unit: n => n + '번' },
  flip: { name: '호떡 뒤집기', rule: '정해진 시간을 속으로 세고 딱 한 번 누른다. 가장 가까운 사람이 이긴다.', better: -1, ms: 4000, unit: n => sec(n) + ' 차이' },
  cart: { name: '몰래 고르기', rule: '손수레 하나를 몰래 고른다. 혼자 고르면 점수를 갖고, 겹치면 0점. 세 번 한다.', better: 1, ms: 12000, unit: n => n + '점' },
  order: { name: '주문 외우기', rule: 'PC 화면에 차례로 나오는 꼬치 8개를 외워서 순서대로 누른다. 자리가 맞은 개수로 겨룬다.', better: 1, show: 7200, ms: 16000, unit: n => n + '개 맞음' },
  count: { name: '등불 세기', rule: 'PC 화면에 떠오르는 빨간 등불만 센다. 정답에 가까운 사람이 이긴다.', better: -1, show: 10000, ms: 6000, unit: n => n ? n + '개 차이' : '정확히 맞힘' },
  balloon: { name: '풍선 불기', rule: '누르고 있으면 풍선이 커진다. 터지기 전에 손을 뗀다. 가장 큰 풍선이 이긴다.', better: 1, ms: 12000, unit: n => n ? (n / 100).toFixed(1) + 'cm' : '터짐' },
  change: { name: '거스름돈', rule: '동전을 눌러 거스름돈을 딱 맞춘다. 세 번을 먼저 끝낸 사람이 이긴다.', better: -1, ms: 30000, unit: n => n < NO ? sec(n) : '못 끝냄' },
  auction: { name: '비밀 경매', rule: '속을 모르는 돈 상자에 내 돈으로 몰래 값을 적는다. 가장 높은 값을 혼자 적은 사람이 산다.', better: 1, ms: 20000, unit: n => n ? n.toLocaleString('ko-KR') + '냥 적음' : '안 적음' },
  fish: { name: '금붕어 뜨기', rule: '뜰채를 천천히 끌어 금붕어에 댄다. 빨리 움직이면 찢어진다. 많이 뜬 사람이 이긴다.', better: 1, ms: 20000, unit: n => n + '마리' },
  run: { name: '사장님이 본다', rule: '누르고 있으면 몰래 걸어간다. 사장님이 돌아보면 손을 뗀다. 먼저 도착한 사람이 이긴다.', better: -1, ms: 30000, unit: n => n < NO ? sec(n) : '도착 못 함' },
};
const COUNTDOWN = 3000, SKEWERS = ['', '탕후루', '떡꼬치', '소시지', '어묵', '새우'];
// 끝난 뒤에 알려 주는 정답
const answer = g => g.id === 'order' ? '정답: ' + g.seq.map(k => SKEWERS[k]).join(', ') : g.id === 'count' ? `빨간 등불은 ${g.n}개` : g.id === 'balloon' ? `${(g.pop / 100).toFixed(1)}cm에서 터지는 풍선` : g.id === 'auction' ? `상자 속은 ${g.box}냥` : '';

/* ───────── 상태 ───────── */
const zero = v => [v, v, v, v], fresh = () => ({ v: 0, phase: 'lobby', goal: 3, seats: zero(null), pos: zero(0), shops: null, turn: -1, no: 0, stage: 'wait', ask: null, dice: null, say: '', out: [] });
const who = S => [0, 1, 2, 3].filter(i => S.seats[i]);
const nick = (S, i) => S.seats[i]?.name ?? '';
// 게임 길이는 바퀴 수(goal)로 정한다. 누가 그만큼 돌면 그 차례 묶음까지 하고 끝낸다. pos 는 0 부터 계속 늘어나므로 40 으로 나누면 바퀴 수다
const at = (S, i) => S.stage === 'move' && i === S.turn ? S.from : S.pos[i];            // 가는 중인 말은 떠난 칸에 있는 것으로 본다
const lead = S => Math.max(...[0, 1, 2, 3].map(i => at(S, i))), lapOf = (S, i) => Math.floor(at(S, i) / 40);
const last = S => lead(S) >= 40 * S.goal;                                              // 다 돈 사람이 나왔다. 남은 사람은 마지막 차례
const hot = S => lead(S) >= 40 * S.goal - 20 ? 2 : 1;                                  // 막판 대목: 앞선 말이 마지막 바퀴의 절반(복고양이)에 온 뒤
const owned = (S, i) => SHOPS.filter(t => S.shops[t.s][0] && S.shops[t.s][1] === i);
const asset = (S, i) => S.cash[i] + owned(S, i).reduce((v, t) => v + worth(t.price, S.shops[t.s][0]), 0);
const tollOf = (S, t) => { const [lv, , boost] = S.shops[t.s]; return TOLL(t.price, lv) * hot(S) * (boost ? 2 : 1) };
const rankOf = (S, i) => 1 + who(S).filter(j => asset(S, j) > asset(S, i)).length;
const money = (S, i, d, why) => { if (d) { S.cash[i] += d; S.book[i] = [[d, why], ...S.book[i]].slice(0, 6) } };
const ask = (S, i, kind, opts, more) => Object.assign(S, { stage: 'ask', no: S.no + 1, ask: { who: i, kind, opts, d: 0, ...more } });
const show = (S, say, ms = 1800) => Object.assign(S, { stage: 'show', no: S.no + 1, ask: null, ms, say });
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a };

const lapText = S => `${Math.min(S.goal, Math.floor(lead(S) / 40) + 1)} / ${S.goal}바퀴`, nth = (S, i) => lapOf(S, i) < S.goal ? lapOf(S, i) + 1 + '바퀴째' : '다 돌았음';
const minutes = (n, goal) => Math.max(5, Math.round([0, 5, 7, 9, 11][n] * goal / 5) * 5);   // 예상 시간(분). 한 바퀴에 걸리는 시간은 test/rules.js 가 봇으로 잰 값
function begin(S, rnd = Math.random) {
  const p = who(S), n = p.length, deck = shuffle(SHOPS.map(t => t.s), rnd);
  Object.assign(S, { phase: 'play', pot: 200, dry: 0, played: false, combo: 0, dares: [], games: [], recent: '', pos: zero(0), from: 0, jail: zero(0), cash: zero(0), wins: zero(0), book: [[], [], [], []], cards: [[], [], [], []], twice: zero(false), got: null, vote: null, game: null, rank: null, dice: null, rolls: 0, shops: SHOPS.map(() => [0, 0, 0]) });
  p.forEach((i, k) => { S.cash[i] = 600 + 100 * k; for (let j = 0; j < DEAL[n]; j++) S.shops[deck.pop()] = [1, i, 0] });
  S.turn = p[0]; turnStart(S);
}
function turnStart(S) { Object.assign(S, { used: false, three: false, half: false, dice: null, debt: null, got: null, fast: false }); const i = S.turn; if (S.jail[i] === 3) S.jail[i] = 0; S.say = S.combo ? `더블! ${nick(S, i)} 한 번 더` : nick(S, i) + (last(S) ? '의 마지막 차례' : ' 차례'); turnAsk(S) }
// 차례 시작: 던지기, 탈출비, 카드
function turnAsk(S) {
  const i = S.turn, jail = S.jail[i], opts = [{ t: 'roll' }], rest = who(S).filter(j => j !== i);
  if (jail && S.cash[i] >= BAIL) opts.push({ t: 'bail', cost: BAIL });
  if (!S.used) new Set(S.cards[i]).forEach(c => {
    const put = more => opts.push({ t: 'card', c, ...more });
    if (c === 'out') jail && put(); else if (c === 'half') !S.half && put(); else if (c === 'twice') !S.twice[i] && put();
    else if (c === 'crowd') owned(S, i).forEach(t => S.shops[t.s][2] || put({ s: t.s }));
    else if (c === 'debt') rest.forEach(j => S.cash[j] > 0 && put({ j }));
    else if (jail) return;                                                              // 갇혀 있으면 움직이는 카드는 못 쓴다
    else if (c === 'three') put(); else if (c === 'pick') for (let n = 2; n < 13; n++) put({ n });
    else if (c === 'swap') rest.forEach(j => !S.jail[j] && S.pos[j] % 40 !== S.pos[i] % 40 && put({ j }));
  });
  ask(S, i, 'turn', opts, { jail, dice: S.three ? 3 : 2, half: S.half, combo: S.combo });
}
function go(S, n, fast = false) { const i = S.turn; S.from = S.pos[i]; S.pos[i] += n; Object.assign(S, { stage: 'move', no: S.no + 1, ask: null, fast }) }
// 더블이면 도착한 칸의 일을 마친 뒤 한 번 더 던진다. 세 번 잇따라 나오면 미아보호소. 갇혔다가 더블로 나올 때는 그만큼 가기만 한다
function roll(S, rnd) {
  const i = S.turn, d = Array.from({ length: S.three ? 3 : 2 }, () => 1 + (rnd() * 6 | 0)), sum = d.reduce((a, b) => a + b), same = new Set(d).size === 1;   // 주사위 3개는 셋이 모두 같아야 더블
  S.dice = d; S.rolls++; S.combo = same && !S.jail[i] ? (S.combo || 0) + 1 : 0;
  if (S.jail[i] && !same) { const last = ++S.jail[i] === 3; return show(S, `${nick(S, i)}: 더블이 안 나옴. ${last ? '다음 차례에는 나간다' : '한 번 더 기다린다'}`, 3000) }
  if (S.combo > 2) { S.pos[i] = lapOf(S, i) * 40 + 10; S.jail[i] = 1; return show(S, `${nick(S, i)}: 더블 세 번! 신나게 달리다 길을 잃고 미아보호소로`, 4200) }   // 바퀴 수는 그대로
  S.say = `${nick(S, i)}: ${S.jail[i] ? '더블로 탈출! ' : ''}${sum}칸${S.combo ? '. 더블이라 한 번 더!' : ''}`; S.jail[i] = 0; go(S, sum);
}
// 고른 것 하나를 처리한다. 지금 묻는 사람이 지금 질문(no)에 목록에 있는 번호로 답했을 때만 참
function act(S, i, no, k, rnd = Math.random) {
  const q = S.ask, o = Number.isInteger(k) ? q?.opts[k] : null; if (S.phase !== 'play' || S.stage !== 'ask' || q.who !== i || no !== S.no || !o) return false;
  const me = nick(S, i), t = SHOPS[o.s], drop = c => S.cards[i].splice(S.cards[i].indexOf(c), 1);
  if (o.t === 'roll') roll(S, rnd);
  else if (o.t === 'bail') { money(S, i, -BAIL, '탈출비'); S.pot += BAIL; S.jail[i] = 0; S.say = `${me}: 탈출비 ${BAIL}냥 내고 나옴`; turnAsk(S) }
  else if (o.t === 'card') {
    drop(o.c); S.used = true; if (o.c === 'pick') S.combo = 0; S.say = `${me}: ${CARDS[o.c][0]} 사용`;
    if (o.c === 'pick') { S.say = `${me}: 맞춤 주사위로 ${o.n}칸`; return go(S, o.n), true }
    if (o.c === 'three') S.three = true; if (o.c === 'half') S.half = true; if (o.c === 'twice') S.twice[i] = true; if (o.c === 'out') S.jail[i] = 0;
    if (o.c === 'crowd') { S.shops[o.s][2] = 1; S.say = `${me}: ${t.name}에 손님 몰이. 다음 통행료 2배` }
    if (o.c === 'swap') { [S.pos[i], S.pos[o.j]] = [S.pos[o.j], S.pos[i]]; S.say = `${me}: ${nick(S, o.j)}님과 자리 바꿈` }
    if (o.c === 'debt') { const x = Math.min(100, S.cash[o.j]); money(S, o.j, -x, `${me}에게 외상값`); money(S, i, x, `${nick(S, o.j)} 외상값`); S.say = `${me}: ${nick(S, o.j)}에게 외상값 ${x}냥 받음` }
    turnAsk(S);
  }
  else if (o.t === 'build') { const had = S.shops[o.s][0]; money(S, i, -o.cost, `${t.name} ${STAGE[o.lv]}`); S.shops[o.s] = [o.lv, i, had ? S.shops[o.s][2] : 0]; show(S, `${me}: ${t.name} ${STAGE[o.lv]} 완성`, o.lv === 4 ? 3600 : 2400) }
  else if (o.t === 'buy') { const from = S.shops[o.s][1]; money(S, i, -o.cost, `${t.name} 인수`); money(S, from, o.cost, `${t.name} 넘김`); S.shops[o.s] = [S.shops[o.s][0], i, 0]; show(S, `${me}: ${nick(S, from)}의 ${t.name} 인수`, 2400) }
  else if (o.t === 'skip') show(S, S.say, 300);
  else if (o.t === 'ride') { S.say = `${me}: 툭툭 타고 ${t.name}`; go(S, (t.at - S.pos[i] % 40 + 40) % 40, true) }
  else if (o.t === 'pay') paid(S, S.debt.amt);
  else if (o.t === 'broke') { const x = S.cash[i]; paid(S, x, true) }
  else if (o.t === 'free') { drop('free'); S.shops[o.s][2] = 0; S.say = `${me}: 통행료 면제 카드`; afterToll(S) }
  else if (o.t === 'sell') { money(S, i, o.gain, `${t.name} 팔기`); S.shops[o.s] = [0, 0, 0]; S.say = `${me}: ${t.name} 팔아서 ${o.gain}냥`; settle(S) }
  else if (o.t === 'draw') {
    if (rnd() < 1 / 3) {
      if (!S.dares?.length) S.dares = shuffle(DARES.map((_, k) => k), rnd); const dare = S.dares.pop(), fine = Math.min(FINE, S.cash[i]);   // 다 나올 때까지 같은 벌칙은 안 나온다
      S.say = `${me}: 벌칙! ${DARES[dare][0]}`; return ask(S, i, 'dare', [{ t: 'done' }, fine && { t: 'fine', cost: fine }].filter(Boolean), { dare, d: fine ? 1 : 0 }), true;
    }
    const all = Object.keys(CARDS), c = all[rnd() * all.length | 0]; S.cards[i].push(c); S.got = c;
    S.cards[i].length > 2 ? (S.say = `${me}: 카드가 석 장. 한 장 버리는 중`, ask(S, i, 'drop', S.cards[i].map(c => ({ t: 'drop', c })), { d: 2 })) : show(S, `${me}: 비밀 카드를 뽑음`, 4500);
  }
  else if (o.t === 'done') Object.assign(S, { stage: 'vote', no: S.no + 1, vote: { who: i, dare: q.dare, by: zero(null) }, ask: null, say: `${me}의 ${DARES[q.dare][0]}, 잘했나요?` });
  else if (o.t === 'fine') { money(S, i, -o.cost, '벌칙 벌금'); S.pot += o.cost; show(S, `${me}: 벌칙 대신 벌금 ${o.cost}냥`, 2600) }
  else if (o.t === 'drop') { S.cards[i].splice(k, 1); S.got = null; show(S, `${me}: 카드 한 장 버림`, 1200) }
  return true;
}
// 벌칙 투표: 모두가 1(잘했다)이나 0(못했다)을 고른다. 잘했다가 더 많아야 통과. 같은 수면 실패라서 둘이 할 때도 본인 표만으로는 통과하지 못한다
function voted(S) {
  const { who: i, by } = S.vote, n = x => by.filter(y => y === x).length, fine = Math.min(FINE, S.cash[i]), ok = S.vote.ok = n(1) > n(0);
  if (ok) money(S, i, CLAP, '벌칙 박수값'); else { money(S, i, -fine, '벌칙 벌금'); S.pot += fine }
  show(S, `${nick(S, i)}: 벌칙 ${ok ? `성공! 박수값 ${CLAP}냥` : `실패, 벌금 ${fine}냥`}`, 4500);
}
/* ───────── 도착 ───────── */
// 미니게임은 무작위로 정한다. 열 개가 다 나올 때까지 같은 것은 안 나온다
const nextGame = (S, rnd) => { if (!S.games?.length) { S.games = shuffle(Object.keys(GAMES), rnd); if (S.games.at(-1) === S.recent) S.games.reverse() } return S.games.pop() };
function land(S, rnd) {
  S.stage = 'wait'; const i = S.turn, p = S.pos[i], t = TILES[p % 40], me = nick(S, i), laps = Math.floor(p / 40) - Math.floor(S.from / 40);
  if (laps) money(S, i, LAP * laps, '입구 통과'); S.say = `${me} 도착: ${t.name}`;
  if (t.kind === 'P') return S.shops[t.s][0] && S.shops[t.s][1] !== i ? toll(S, t) : build(S, t);
  if (t.kind === 'M' || t.kind === 'B') return openGame(S, nextGame(S, rnd), t.kind === 'B' ? 1.5 : 1, rnd);
  if (t.kind === 'C') return ask(S, i, 'draw', [{ t: 'draw' }]);
  if (t.kind === 'T') { S.debt = { amt: won(asset(S, i) * .1), to: -1, why: '자릿세' }; S.say = `${me}: 자릿세 ${S.debt.amt}냥`; return settle(S) }
  if (t.kind === 'I') { S.jail[i] = 1; return show(S, `${me}: 미아보호소에 갇힘`, 2600) }
  if (t.kind === 'F') { const x = S.pot; money(S, i, x, '복고양이'); S.pot = 200; return show(S, `${me}: 복고양이에게서 ${x}냥`, 2600) }
  if (t.kind === 'G') return ask(S, i, 'ride', [{ t: 'skip' }, ...SHOPS.map(q => ({ t: 'ride', s: q.s }))]);
  show(S, S.say);
}
function build(S, t) {
  const i = S.turn, lv = S.shops[t.s][0], me = nick(S, i), opts = [{ t: 'skip' }]; let cost = 0;
  if (lv === 4) return show(S, `${me}의 ${t.name} 랜드마크`);
  for (let k = lv + 1; k <= (lv === 3 ? 4 : 3); k++) { cost += S.half ? won(COST(t.price, k) / 2) : COST(t.price, k); if (cost <= S.cash[i]) opts.push({ t: 'build', s: t.s, lv: k, cost }) }
  S.say = lv ? `${me}의 ${t.name} ${STAGE[lv]}` : `${me} 도착: ${t.name} 빈자리`;
  opts.length > 1 ? ask(S, i, 'build', opts, { s: t.s, lv, half: S.half }) : show(S, S.say + ', 지을 돈이 모자람', 2400);
}
function toll(S, t) { const [lv, to] = S.shops[t.s]; S.debt = { amt: tollOf(S, t), to, s: t.s, why: t.name + ' 통행료' }; S.say = `${nick(S, to)}의 ${t.name} ${STAGE[lv]}: 통행료 ${S.debt.amt}냥`; settle(S) }
// 돈이 되면 내기, 모자라면 가게를 팔아서 채우기, 팔 것도 없으면 있는 만큼 내고 200냥을 받는다
function settle(S) {
  const i = S.turn, { amt, to, s } = S.debt, mine = owned(S, i), short = amt - S.cash[i];
  const opts = short <= 0 ? [{ t: 'pay', amt }] : mine.length ? mine.map(t => ({ t: 'sell', s: t.s, gain: won(worth(t.price, S.shops[t.s][0]) / 2) })).sort((a, b) => a.gain - b.gain) : [{ t: 'broke', amt: S.cash[i] }];
  if (to >= 0 && S.cards[i].includes('free')) opts.push({ t: 'free', s });
  ask(S, i, 'pay', opts, { amt, to, s, short: Math.max(0, short), why: S.debt.why });
}
function paid(S, x, broke) {
  const i = S.turn, { to, s, why } = S.debt; money(S, i, -x, why); to < 0 ? S.pot += x : money(S, to, x, `${nick(S, i)} ${why}`);
  S.say = `${nick(S, i)}: ${why} ${x}냥 냄`; if (broke) { money(S, i, AID, '지원금'); S.say += `, 지원금 ${AID}냥 받음` }
  if (to < 0) return show(S, S.say, 2000); S.shops[s][2] = 0; afterToll(S);
}
function afterToll(S) {
  const i = S.turn, t = SHOPS[S.debt.s], [lv, to] = S.shops[t.s], cost = BUYOUT(t.price, lv);
  if (lv < 4 && !last(S) && S.cash[i] >= cost) return ask(S, i, 'buy', [{ t: 'skip' }, { t: 'buy', s: t.s, cost }], { s: t.s, lv, to, cost });
  show(S, S.say, 2000);
}
/* ───────── 미니게임: ready(설명) → go → (reveal → go) → result ───────── */
function openGame(S, id, mult = 1, rnd = Math.random) {
  const g = S.game = { id, mult, step: 'ready', done: zero(false), score: zero(null), k: 1 }, any = (a, b) => a + (rnd() * (b - a + 1) | 0); S.played = true; S.recent = id;
  // 문제는 PC 가 내서 모두에게 같은 것을 보낸다
  if (id === 'flip') g.sec = any(7, 12);
  if (id === 'order') g.seq = Array.from({ length: 8 }, () => any(1, 5));
  if (id === 'count') { g.n = any(8, 20); g.m = any(6, 14) }                           // 빨간 등불, 노란 등불
  if (id === 'balloon') g.pop = any(2500, 9500);
  if (id === 'change') g.sums = [1, 2, 3].map(() => any(0, 1) * 500 + any(1, 4) * 100 + any(0, 1) * 50 + any(1, 4) * 10);
  if (id === 'auction') { g.top = 400 * mult * hot(S); g.box = won(rnd() * g.top); g.tip = zero(0).map(() => won(Math.min(g.top, Math.max(0, g.box + (rnd() * 2 - 1) * g.top / 4)))) }   // tip: 사람마다 다른 귀띔
  if (id === 'run') g.look = Array.from({ length: 26 }, (_, k) => k % 2 ? any(1000, 1800) : any(1500, 3500));   // 등 돌린 시간, 보는 시간을 번갈아
  Object.assign(S, { stage: 'game', no: S.no + 1, ask: null, dice: null, say: '미니게임: ' + GAMES[id].name });
}
const waiting = S => S.stage === 'vote' ? who(S).filter(i => S.vote.by[i] === null) : S.stage === 'game' && ['ready', 'go'].includes(S.game.step) ? who(S).filter(i => !S.game.done[i]) : [];
const gameMs = ({ step, id, sec = 0 }) => step === 'ready' ? 25000 : step === 'reveal' ? 5000 : step === 'result' ? 7000 : COUNTDOWN + sec * 1000 + (GAMES[id].show || 0) + GAMES[id].ms + 5000;
function gameIn(S, i, no, x) {
  const g = S.game; if (no !== S.no || !waiting(S).includes(i)) return false;
  if (S.stage === 'vote') return (x === 0 || x === 1) && (S.vote.by[i] = x, true);
  if (g.step === 'go') {
    if (!Number.isSafeInteger(x) || x < 0 || x > ({ cart: g.carts?.length - 1, mash: 400, order: 6 ** 8 - 1, count: 99, fish: 99, auction: S.cash[i] }[g.id] ?? NO)) return false;
    if (g.id === 'cart') g.pick[i] = x;
    else g.score[i] = g.id === 'count' ? Math.abs(x - g.n) : g.id === 'order' ? g.seq.filter((k, j) => (x / 6 ** (7 - j) | 0) % 6 === k).length : x;   // 주문: 여섯 진수 여덟 자리, 0 은 빈칸
  }
  g.done[i] = true; return true;
}
function gameNext(S, rnd = Math.random) {
  if (S.stage === 'vote') return voted(S);
  const g = S.game, p = who(S), better = GAMES[g.id].better; S.no++;
  const deal = () => { g.carts = shuffle([10, 20, 30, 40, 50, 60, 70, 80, 90], rnd).slice(0, p.length + 1); g.pick = zero(null) };
  if (g.step === 'result') { g.res = null; S.game = null; return next(S, rnd) }
  g.done = zero(false);
  if (g.step === 'ready') { g.step = 'go'; if (g.id === 'cart') { p.forEach(i => g.score[i] = 0); deal() } return }
  if (g.step === 'go' && g.id === 'cart') { g.step = 'reveal'; g.won = zero(0); p.forEach(i => { if (g.pick[i] !== null && p.filter(j => g.pick[j] === g.pick[i]).length === 1) g.score[i] += g.won[i] = g.carts[g.pick[i]] }); return }
  if (g.step === 'reveal' && g.k < 3) { g.k++; g.step = 'go'; return deal() }
  // 순위와 상금. 같은 점수는 높은 쪽 상금. 답이 없거나, 0점이거나, 시간 안에 못 끝냈으면 상금도 없다
  const sell = g.id === 'auction', x = i => g.score[i], good = i => x(i) !== null && (better > 0 ? x(i) > 0 : x(i) < NO), name = GAMES[g.id].name;
  const buyer = sell ? p.filter(i => good(i) && !p.some(j => j !== i && x(j) === x(i))).sort((a, b) => x(b) - x(a))[0] : -1;   // 경매: 혼자 적은 값 중 가장 높은 값
  g.step = 'result'; g.res = p.map(i => {
    const twice = S.twice[i] ? 2 : 1, rank = sell ? i === buyer ? 1 : 2 : 1 + p.filter(j => good(j) && (!good(i) || (x(j) - x(i)) * better > 0)).length;
    if (i === buyer) { money(S, i, -x(i), '경매에서 산 값'); money(S, i, g.box * twice, '상자 속 돈') }
    const prize = i === buyer ? g.box * twice - x(i) : sell || !good(i) ? 0 : won(PRIZE[p.length][rank - 1] * g.mult) * hot(S) * twice; if (!sell) money(S, i, prize, `${name} ${rank}등`);
    if (rank === 1 && prize > 0) S.wins[i]++; S.twice[i] = false; return { i, x: x(i), rank, prize };
  }).sort((a, b) => a.rank - b.rank || b.x - a.x || a.i - b.i);
  const top = g.res.filter(r => r.rank === 1 && (sell || r.prize)).map(r => nick(S, r.i)).join(', ');
  S.say = sell ? `${name}: ${top ? top + ' 낙찰' : '아무도 못 삼'}` : `${name} 1등: ${top || '없음'}`;
}
/* ───────── 다음 차례와 끝 ───────── */
function step(S, rnd = Math.random) { S.stage === 'move' ? land(S, rnd) : S.stage === 'show' && next(S, rnd) }
function next(S, rnd) {
  S.vote = null;
  if (S.combo && !S.jail[S.turn]) return turnStart(S); S.combo = 0;                     // 더블: 같은 사람이 한 번 더
  const p = who(S), k = p.indexOf(S.turn) + 1;
  if (k >= p.length) {
    S.dry = S.played ? 0 : S.dry + 1; S.played = false;
    if (S.dry >= 2) return openGame(S, nextGame(S, rnd), 1, rnd);                       // 모두 두 차례씩 하는 동안 미니게임이 없었으면 하나 연다
    if (last(S)) return over(S);
  }
  S.turn = p[k % p.length]; turnStart(S);
}
function over(S) {
  S.rank = who(S).map(i => ({ i, total: asset(S, i), cash: S.cash[i], shops: owned(S, i).length, wins: S.wins[i] })).sort((a, b) => b.total - a.total || b.wins - a.wins);
  Object.assign(S, { phase: 'over', stage: 'wait', no: S.no + 1, ask: null, dice: null, game: null, say: nick(S, S.rank[0].i) + ' 우승!' });
}
/* ───────── 휴대폰 하나에 보내는 내용. 남의 카드, 남이 고르는 목록, 몰래 고른 것은 빼고 보낸다 ───────── */
function view(S, i) {
  const o = { v: S.v, phase: S.phase, me: i, no: S.no, goal: S.goal, names: S.seats.map(q => q?.name ?? null) }; if (S.phase === 'lobby') return o;
  const { turn, stage, dice, rolls, say, from, pot, pos, jail, cash, shops, rank, game: g } = S, a = S.ask;
  Object.assign(o, { turn, stage, dice, rolls, say, from, pot, pos, jail, cash, shops, rank, total: S.seats.map((q, j) => q ? asset(S, j) : 0), held: S.cards.map(c => c.length), cards: S.cards[i], book: S.book[i], twice: S.twice[i], got: S.turn === i ? S.got : null, ask: a && (a.who === i ? a : { who: a.who, kind: a.kind }) });
  if (stage === 'move') o.pos = pos.map((p, j) => j === turn ? S.from : p);             // 말이 도착하기 전에 휴대폰이 먼저 알려 주지 않게
  if (S.vote) o.vote = { ...S.vote, by: stage === 'vote' ? S.vote.by.map((x, j) => j === i ? x : null) : S.vote.by };   // 남의 표는 끝난 뒤에
  if (g) o.game = { ...g, pick: g.step === 'reveal' || !g.pick ? g.pick : g.pick.map((x, j) => j === i ? x : null), score: g.id === 'cart' || g.step === 'result' ? g.score : zero(null), tip: g.tip?.[i] };
  if (g && g.step !== 'result') ['seq', 'n', 'm', 'box'].forEach(k => delete o.game[k]);   // 정답은 끝난 뒤에
  return o;
}
return { TILES, SHOPS, SIDES, STAGE, CARDS, DARES, CLAP, FINE, VOTE: 20000, GAMES, PRIZE, COUNTDOWN, SKEWERS, NO, answer, TOLL, COST, BUYOUT, worth, won, fresh, begin, act, step, view, who, owned, asset, tollOf, waiting, gameIn, gameNext, gameMs, openGame, turnStart, hot, last, lead, lapOf, lapText, nth, minutes, rankOf };
})();
if (typeof module !== 'undefined') module.exports = Rule;
