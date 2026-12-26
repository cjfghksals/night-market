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
const STAGE = ['빈자리', '수레', '노점', '가게', '랜드마크'], won = x => Math.round(x / 10) * 10;
const TOLL = (price, lv) => won(price * [0, .4, .9, 1.6, 3][lv]);
const COST = (price, lv) => won(price * [0, 1, .5, .6, 1][lv]);                       // lv 단계 하나를 짓는 값
const worth = (price, lv) => { let v = 0; for (let k = 1; k <= lv; k++) v += COST(price, k); return v };   // 지금까지 지은 값
const BUYOUT = (price, lv) => won(worth(price, lv) * 1.5);
const ROUNDS = [0, 22, 22, 18, 15], DEAL = [0, 6, 6, 4, 3], PRIZE = [[], [150], [150, 70], [150, 90, 50], [150, 100, 60, 30]];
const LAP = 200, BAIL = 200, AID = 200;

/* ───────── 카드 ───────── */
const CARDS = {
  three: ['주사위 하나 더', '이번에 주사위 3개를 던진다'], pick: ['맞춤 주사위', '2~12칸 중 원하는 만큼 간다'], free: ['통행료 면제', '통행료를 한 번 안 낸다. 돈 낼 때 쓴다'],
  out: ['보호자 도착', '미아보호소에서 바로 나온다'], crowd: ['손님 몰이', '내 가게 한 곳의 다음 통행료가 2배'], swap: ['자리 바꾸기', '고른 사람과 말 위치를 바꾼다'],
  half: ['반값 공사', '이번 차례에 짓는 값이 절반'], debt: ['외상값 받기', '고른 사람에게서 100냥을 받는다'], twice: ['상금 두 배', '다음 미니게임에서 내 상금이 2배'],
};
/* ───────── 미니게임. better: 점수가 큰 쪽(1)이나 작은 쪽(-1)이 이긴다 ───────── */
const GAMES = {
  mash: { name: '떡메치기', rule: '10초 동안 화면을 계속 두드린다. 많이 친 사람이 이긴다.', better: 1, unit: n => n + '번' },
  flip: { name: '호떡 뒤집기', rule: '정해진 시간을 속으로 세고 딱 한 번 누른다. 가장 가까운 사람이 이긴다.', better: -1, unit: n => (n / 1000).toFixed(2) + '초 차이' },
  cart: { name: '몰래 고르기', rule: '손수레 하나를 몰래 고른다. 혼자 고르면 점수를 갖고, 겹치면 0점. 세 번 한다.', better: 1, unit: n => n + '점' },
};
const COUNTDOWN = 3000, MASH = 10000;

/* ───────── 상태 ───────── */
const zero = v => [v, v, v, v], fresh = () => ({ v: 0, phase: 'lobby', seats: zero(null), pos: zero(0), shops: null, turn: -1, no: 0, stage: 'wait', ask: null, dice: null, say: '', out: [] });
const who = S => [0, 1, 2, 3].filter(i => S.seats[i]);
const nick = (S, i) => S.seats[i]?.name ?? '';
const hot = S => S.round > S.rounds - 3 ? 2 : 1;                                       // 막판 대목: 마지막 3라운드
const owned = (S, i) => SHOPS.filter(t => S.shops[t.s][0] && S.shops[t.s][1] === i);
const asset = (S, i) => S.cash[i] + owned(S, i).reduce((v, t) => v + worth(t.price, S.shops[t.s][0]), 0);
const tollOf = (S, t) => { const [lv, , boost] = S.shops[t.s]; return TOLL(t.price, lv) * hot(S) * (boost ? 2 : 1) };
const rankOf = (S, i) => 1 + who(S).filter(j => asset(S, j) > asset(S, i)).length;
const money = (S, i, d, why) => { if (d) { S.cash[i] += d; S.book[i] = [[d, why], ...S.book[i]].slice(0, 6) } };
const ask = (S, i, kind, opts, more) => Object.assign(S, { stage: 'ask', no: S.no + 1, ask: { who: i, kind, opts, d: 0, ...more } });
const show = (S, say, ms = 1800) => Object.assign(S, { stage: 'show', no: S.no + 1, ask: null, ms, say });
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a };

function begin(S, rnd = Math.random) {
  const p = who(S), n = p.length, deck = shuffle(SHOPS.map(t => t.s), rnd);
  Object.assign(S, { phase: 'play', round: 1, rounds: ROUNDS[n], pot: 200, dry: 0, played: false, pos: zero(0), from: 0, jail: zero(0), cash: zero(0), wins: zero(0), book: [[], [], [], []], cards: [[], [], [], []], twice: zero(false), got: null, game: null, rank: null, dice: null, rolls: 0, shops: SHOPS.map(() => [0, 0, 0]) });
  p.forEach((i, k) => { S.cash[i] = 600 + 100 * k; for (let j = 0; j < DEAL[n]; j++) S.shops[deck.pop()] = [1, i, 0] });
  S.turn = p[0]; turnStart(S);
}
function turnStart(S) { Object.assign(S, { used: false, three: false, half: false, dice: null, debt: null, got: null, fast: false }); const i = S.turn; if (S.jail[i] === 3) S.jail[i] = 0; S.say = nick(S, i) + ' 차례'; turnAsk(S) }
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
  ask(S, i, 'turn', opts, { jail, dice: S.three ? 3 : 2, half: S.half });
}
function go(S, n, fast = false) { const i = S.turn; S.from = S.pos[i]; S.pos[i] += n; Object.assign(S, { stage: 'move', no: S.no + 1, ask: null, fast }) }
function roll(S, rnd) {
  const i = S.turn, d = Array.from({ length: S.three ? 3 : 2 }, () => 1 + (rnd() * 6 | 0)), sum = d.reduce((a, b) => a + b), same = new Set(d).size < d.length;
  S.dice = d; S.rolls++; if (same) money(S, i, 50, '같은 눈');
  if (S.jail[i] && !same) { const last = ++S.jail[i] === 3; return show(S, `${nick(S, i)}: 같은 수가 안 나옴. ${last ? '다음 차례에는 나간다' : '한 번 더 기다린다'}`, 3000) }
  S.say = `${nick(S, i)}: ${S.jail[i] ? '탈출! ' : ''}${sum}칸${same ? ', 같은 눈 50냥' : ''}`; S.jail[i] = 0; go(S, sum);
}
// 고른 것 하나를 처리한다. 지금 묻는 사람이 지금 질문(no)에 목록에 있는 번호로 답했을 때만 참
function act(S, i, no, k, rnd = Math.random) {
  const q = S.ask, o = Number.isInteger(k) ? q?.opts[k] : null; if (S.phase !== 'play' || S.stage !== 'ask' || q.who !== i || no !== S.no || !o) return false;
  const me = nick(S, i), t = SHOPS[o.s], drop = c => S.cards[i].splice(S.cards[i].indexOf(c), 1);
  if (o.t === 'roll') roll(S, rnd);
  else if (o.t === 'bail') { money(S, i, -BAIL, '탈출비'); S.pot += BAIL; S.jail[i] = 0; S.say = `${me}: 탈출비 ${BAIL}냥 내고 나옴`; turnAsk(S) }
  else if (o.t === 'card') {
    drop(o.c); S.used = true; S.say = `${me}: ${CARDS[o.c][0]} 사용`;
    if (o.c === 'pick') { S.say = `${me}: 맞춤 주사위로 ${o.n}칸`; return go(S, o.n), true }
    if (o.c === 'three') S.three = true; if (o.c === 'half') S.half = true; if (o.c === 'twice') S.twice[i] = true; if (o.c === 'out') S.jail[i] = 0;
    if (o.c === 'crowd') { S.shops[o.s][2] = 1; S.say = `${me}: ${t.name}에 손님 몰이. 다음 통행료 2배` }
    if (o.c === 'swap') { [S.pos[i], S.pos[o.j]] = [S.pos[o.j] % 40, S.pos[i] % 40]; S.say = `${me}: ${nick(S, o.j)}님과 자리 바꿈` }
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
    const all = Object.keys(CARDS), c = all[rnd() * all.length | 0]; S.cards[i].push(c); S.got = c;
    S.cards[i].length > 2 ? (S.say = `${me}: 카드가 석 장. 한 장 버리는 중`, ask(S, i, 'drop', S.cards[i].map(c => ({ t: 'drop', c })), { d: 2 })) : show(S, `${me}: 비밀 카드를 뽑음`, 4500);
  }
  else if (o.t === 'drop') { S.cards[i].splice(k, 1); S.got = null; show(S, `${me}: 카드 한 장 버림`, 1200) }
  else if (o.t === 'game') openGame(S, o.id, q.mult, rnd);
  return true;
}
/* ───────── 도착 ───────── */
function land(S) {
  const i = S.turn, p = S.pos[i], t = TILES[p % 40], me = nick(S, i), laps = Math.floor(p / 40) - Math.floor(S.from / 40);
  if (laps) money(S, i, LAP * laps, '입구 통과'); S.say = `${me} 도착: ${t.name}`;
  if (t.kind === 'P') return S.shops[t.s][0] && S.shops[t.s][1] !== i ? toll(S, t) : build(S, t);
  if (t.kind === 'M' || t.kind === 'B') return ask(S, i, 'pick', Object.keys(GAMES).map(id => ({ t: 'game', id })), { mult: t.kind === 'B' ? 1.5 : 1 });   // ponytail: 게임이 3개라 전부 보여 준다. 늘어나면 3개만 섞어서 보여 준다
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
  if (lv < 4 && S.round < S.rounds && S.cash[i] >= cost) return ask(S, i, 'buy', [{ t: 'skip' }, { t: 'buy', s: t.s, cost }], { s: t.s, lv, to, cost });
  show(S, S.say, 2000);
}
/* ───────── 미니게임: ready(설명) → go → (reveal → go) → result ───────── */
function openGame(S, id, mult = 1, rnd = Math.random) {
  S.played = true; S.game = { id, mult, step: 'ready', done: zero(false), score: zero(null), k: 1 };
  if (id === 'flip') S.game.sec = 7 + (rnd() * 6 | 0);
  Object.assign(S, { stage: 'game', no: S.no + 1, ask: null, dice: null, say: '미니게임: ' + GAMES[id].name });
}
const waiting = S => S.stage === 'game' && ['ready', 'go'].includes(S.game.step) ? who(S).filter(i => !S.game.done[i]) : [];
const gameMs = ({ step, id, sec }) => step === 'ready' ? 25000 : step === 'reveal' ? 5000 : step === 'result' ? 7000 : id === 'mash' ? COUNTDOWN + MASH + 5000 : id === 'flip' ? COUNTDOWN + sec * 1000 + 9000 : 20000;
function gameIn(S, i, no, x) {
  const g = S.game; if (no !== S.no || !waiting(S).includes(i)) return false;
  if (g.step === 'go') {
    if (!Number.isSafeInteger(x) || x < 0 || x > (g.id === 'cart' ? g.carts.length - 1 : g.id === 'mash' ? 400 : 60000)) return false;
    g.id === 'cart' ? g.pick[i] = x : g.score[i] = x;
  }
  g.done[i] = true; return true;
}
function gameNext(S, rnd = Math.random) {
  const g = S.game, p = who(S), better = GAMES[g.id].better; S.no++;
  const deal = () => { g.carts = shuffle([10, 20, 30, 40, 50, 60, 70, 80, 90], rnd).slice(0, p.length + 1); g.pick = zero(null) };
  if (g.step === 'result') { g.res = null; S.game = null; return next(S, rnd) }
  g.done = zero(false);
  if (g.step === 'ready') { g.step = 'go'; if (g.id === 'cart') { p.forEach(i => g.score[i] = 0); deal() } return }
  if (g.step === 'go' && g.id === 'cart') { g.step = 'reveal'; g.won = zero(0); p.forEach(i => { if (g.pick[i] !== null && p.filter(j => g.pick[j] === g.pick[i]).length === 1) g.score[i] += g.won[i] = g.carts[g.pick[i]] }); return }
  if (g.step === 'reveal' && g.k < 3) { g.k++; g.step = 'go'; return deal() }
  // 순위와 상금. 같은 점수는 높은 쪽 상금, 답이 없으면 상금도 없다
  g.step = 'result'; g.res = p.map(i => {
    const x = g.score[i], rank = 1 + p.filter(j => x === null ? g.score[j] !== null : g.score[j] !== null && (g.score[j] - x) * better > 0).length;
    const prize = x === null ? 0 : won(PRIZE[p.length][rank - 1] * g.mult) * hot(S) * (S.twice[i] ? 2 : 1); return { i, x, rank, prize };
  }).sort((a, b) => a.rank - b.rank || a.i - b.i);
  g.res.forEach(r => { money(S, r.i, r.prize, `${GAMES[g.id].name} ${r.rank}등`); if (r.rank === 1 && r.x !== null) S.wins[r.i]++; S.twice[r.i] = false });
  S.say = `${GAMES[g.id].name} 1등: ${g.res.filter(r => r.rank === 1 && r.x !== null).map(r => nick(S, r.i)).join(', ') || '없음'}`;
}
/* ───────── 다음 차례, 라운드, 끝 ───────── */
function step(S, rnd = Math.random) { S.stage === 'move' ? land(S) : S.stage === 'show' && next(S, rnd) }
function next(S, rnd) {
  const p = who(S), k = p.indexOf(S.turn) + 1;
  if (k >= p.length) {
    S.dry = S.played ? 0 : S.dry + 1; S.played = false;
    if (S.dry >= 2) { const all = Object.keys(GAMES); return openGame(S, all[rnd() * all.length | 0], 1, rnd) }   // 두 라운드 내내 미니게임이 없었으면 하나 연다
    if (S.round === S.rounds) return over(S); S.round++;
  }
  S.turn = p[k % p.length]; turnStart(S);
}
function over(S) {
  S.rank = who(S).map(i => ({ i, total: asset(S, i), cash: S.cash[i], shops: owned(S, i).length, wins: S.wins[i] })).sort((a, b) => b.total - a.total || b.wins - a.wins);
  Object.assign(S, { phase: 'over', stage: 'wait', no: S.no + 1, ask: null, dice: null, game: null, say: nick(S, S.rank[0].i) + ' 우승!' });
}
/* ───────── 휴대폰 하나에 보내는 내용. 남의 카드, 남이 고르는 목록, 몰래 고른 것은 빼고 보낸다 ───────── */
function view(S, i) {
  const o = { v: S.v, phase: S.phase, me: i, no: S.no, names: S.seats.map(q => q?.name ?? null) }; if (S.phase === 'lobby') return o;
  const { turn, stage, dice, rolls, say, round, rounds, pot, pos, jail, cash, shops, rank, game: g } = S, a = S.ask;
  Object.assign(o, { turn, stage, dice, rolls, say, round, rounds, pot, pos, jail, cash, shops, rank, total: S.seats.map((q, j) => q ? asset(S, j) : 0), held: S.cards.map(c => c.length), cards: S.cards[i], book: S.book[i], twice: S.twice[i], got: S.turn === i ? S.got : null, ask: a && (a.who === i ? a : { who: a.who, kind: a.kind }) });
  if (stage === 'move') o.pos = pos.map((p, j) => j === turn ? S.from : p);             // 말이 도착하기 전에 휴대폰이 먼저 알려 주지 않게
  if (g) o.game = { ...g, pick: g.step === 'reveal' || !g.pick ? g.pick : g.pick.map((x, j) => j === i ? x : null), score: g.id === 'cart' || g.step === 'result' ? g.score : zero(null) };
  return o;
}
return { TILES, SHOPS, SIDES, STAGE, CARDS, GAMES, PRIZE, COUNTDOWN, MASH, TOLL, COST, BUYOUT, worth, won, fresh, begin, act, step, view, who, owned, asset, tollOf, waiting, gameIn, gameNext, gameMs, openGame, turnStart, hot, rankOf };
})();
if (typeof module !== 'undefined') module.exports = Rule;
