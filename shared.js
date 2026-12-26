// PC 화면(index.html)과 휴대폰(phone.html)이 같이 쓰는 코드: 통신, 말 색과 기본 얼굴, 주사위
// 통신. 방 코드(QR 안에만 있음)를 아는 기기끼리만 읽을 수 있게 암호화해서 공용 중계 서버로 주고받는다
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', enc = s => new TextEncoder().encode(s);
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % 32]).join('');
const APP = 'night-market', VER = new URL(document.currentScript.src).search;   // ?v=...: 올릴 때마다 바뀌는 판 번호 (test/version.js)
// ---------- 중계: 공용 MQTT 서버 두 곳에 동시에 붙는다. 하나가 죽어도 게임은 이어진다 ----------
// 내용은 방 코드로 만든 키로 암호화한다. ponytail: 공용 무료 서버라 보장은 없다. 자주 쓰게 되면 여기 주소만 전용 서버로 교체.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
let key, base, nets = [];
async function useRoom(code) {
  const m = await crypto.subtle.importKey('raw', enc(code), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc(APP), iterations: 100000 }, m, 384));
  base = APP + '/' + Array.from(b.slice(0, 16), x => x.toString(16).padStart(2, '0')).join('') + '/';
  key = await crypto.subtle.importKey('raw', b.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function connect(url, topic, onReady, onMsg) {
  const str = s => { const b = enc(s); return [b.length >> 8, b.length & 255, ...b] };
  const pkt = (type, body) => { const len = []; let n = body.length; do { len.push(n % 128 | (n > 127 ? 128 : 0)); n >>= 7 } while (n); return Uint8Array.from([type, ...len, ...body]) };
  const net = { ready: false, heard: 0 };
  let ws, patience = 4000;
  function redo() { net.ready = false; const old = ws; ws = null; old.onopen = old.onmessage = old.onclose = null; old.close(); go() }
  function go() {
    let buf = new Uint8Array(0); net.heard = Date.now();
    const me = ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    setTimeout(() => { if (me === ws && me.readyState === 0) { patience = Math.min(patience * 2, 20000); redo() } }, patience);   // 첫 연결이 가끔 10초쯤 멈춘다
    ws.onopen = () => me.send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('nm' + rand(16))]));
    ws.onclose = () => { if (me === ws) { net.ready = false; setTimeout(() => me === ws && go(), 1000) } };   // 그사이 check 가 새로 이었으면 또 잇지 않는다
    ws.onmessage = e => {
      net.heard = Date.now();
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        let len = 0, i = 1, shift = 0, more = true;
        while (more && i < buf.length) { len |= (buf[i] & 127) << shift; shift += 7; more = buf[i++] > 127 }
        if (more || buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + len); buf = buf.slice(i + len);
        if (type === 2) me.send(pkt(0x82, [0, 1, ...str(topic), 0]));
        else if (type === 9) { net.ready = true; patience = 4000; onReady() }
        else if (type === 3) onMsg(body.slice(2 + (body[0] << 8 | body[1])));
      }
    };
  }
  net.send = (tp, bytes) => { if (net.ready && ws.readyState === 1) ws.send(pkt(0x30, [...str(tp), ...bytes])) };
  net.check = limit => {                                            // 폰이 잠들었다 깨면 소켓이 죽은 채 열린 것처럼 보인다
    if (ws.readyState === 1) ws.send(pkt(0xC0, []));
    if (Date.now() - net.heard > limit) redo();
  };
  go(); return net;
}
async function post(to, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  for (const n of nets) n.send(base + to, out);
}
function listen(topic, onReady, onMsg) {
  nets = BROKERS.map(u => connect(u, base + topic, onReady, async b => {
    let m; try { m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))) } catch { return }
    if (m && typeof m === 'object') onMsg(m);
  }));
}
setInterval(() => nets.forEach(n => n.check(25000)), 10000);

// ---------- 말 색과 기본 얼굴 ----------
const PLAYERS = [['빨강', 0xe8344a], ['파랑', 0x2f7fe0], ['노랑', 0xffb814], ['초록', 0x2fae6a]];
const css = n => '#' + PLAYERS[n][1].toString(16).padStart(6, '0');
const cleanName = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 8) || '손님';
function baseFace(cv, n) {                                          // 사진이 없을 때 쓰는 얼굴 (256 x 256)
  const g = cv.getContext('2d'), dot = (x, y, a, b = a) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill() };
  g.fillStyle = ['#ffe0b8', '#f2c79a', '#ffd9c0', '#d9a374'][n]; g.fillRect(0, 0, 256, 256);
  g.fillStyle = ['#3a2016', '#1c1a24', '#7a4320', '#241812'][n]; dot(128, 34, 140, [62, 48, 70, 40][n]); if (n % 2 === 0) { dot(8, 120, 30, 80); dot(248, 120, 30, 80) }
  g.fillStyle = '#1c1418';[88, 168].forEach(x => dot(x, 132, 11, n === 1 ? 5 : 15)); g.fillStyle = '#ff8f8f99';[56, 200].forEach(x => dot(x, 168, 20, 12));
  g.strokeStyle = '#5a1c1c'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(128, 162, 34, .25, Math.PI - .25); g.stroke();
}
// ---------- 주사위: 눈이 빠르게 바뀌다 멈춘다 ----------
const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieSvg = n => `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="2" y="2" width="56" height="56" rx="10" fill="#fffaf0"/>${(PIPS[n] || []).map(p => `<circle cx="${16 + p % 3 * 14}" cy="${16 + (p / 3 | 0) * 14}" r="${n === 1 ? 8 : 5.4}" fill="${n === 1 ? '#d8283c' : '#1c1a24'}"/>`).join('')}</svg>`;
function showDice(el, ...d) {
  const t0 = Date.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  (function turn() { const end = still || Date.now() - t0 > 900; el.innerHTML = d.map(n => dieSvg(end ? n : 1 + Math.random() * 6 | 0)).join(''); el.classList.toggle('roll', !end); if (!end) setTimeout(turn, 80) })();
}
// ---------- 화면 조각: 이름은 늘 글자로만 넣는다 (h 는 HTML 을 해석하지 않는다) ----------
const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e };
const pic = (cls, svg) => { const e = h('i', cls); e.setAttribute('aria-hidden', 'true'); e.innerHTML = svg; return e };
const nyang = n => n.toLocaleString('ko-KR') + '냥';
const DOING = { turn: '던질 차례', build: '지을지 고르는 중', pay: '돈 내는 중', buy: '인수할지 고르는 중', ride: '어디로 갈지 고르는 중', draw: '캡슐 뽑는 중', dare: '벌칙 하는 중', drop: '버릴 카드 고르는 중' };
// 가게 단계 그림: 빈자리, 수레, 노점, 가게, 랜드마크. c 는 지붕 색
function shopSvg(lv, c = '#c8321e') {
  const box = (x, y, w, t, f) => `<rect x="${x}" y="${y}" width="${w}" height="${t}" fill="${f}"/>`, roof = (y, w) => `<path d="M${24 - w / 2} ${y}l4-7h${w - 8}l4 7z" fill="${c}"/>`, wood = '#8a5a34', wall = '#dd9f55', dark = '#4a2a18';
  return `<svg viewBox="0 0 48 48">` + [
    `<path d="M8 40V28M40 40V28M8 31h32" stroke="#a08a6a" stroke-width="3" fill="none" stroke-dasharray="5 4"/>`,
    `<path d="M8 20a16 12 0 0 1 32 0z" fill="${c}"/>` + box(23, 18, 2, 12, dark) + box(9, 28, 30, 9, wood) + `<circle cx="16" cy="40" r="5" fill="${dark}"/><circle cx="32" cy="40" r="5" fill="${dark}"/>`,
    roof(19, 40) + box(9, 19, 3, 23, dark) + box(36, 19, 3, 23, dark) + box(7, 30, 34, 12, wood),
    box(9, 26, 30, 17, wall) + box(13, 12, 22, 9, wall) + roof(13, 30) + roof(27, 38) + box(20, 32, 8, 11, dark),
    [[36, 40, 9], [23, 32, 7], [11, 24, 6]].map(([y, w, t], k) => box(24 - w / 2 + 6, y, w - 12, t, wall) + `<path d="M${24 - w / 2 - 2} ${y - 2}q5 1 8-5h${w - 12}q3 6 8 5l-3 3h${2 - w}z" fill="${c}"/>` + (k ? box(21, y + 1, 6, 4, '#fff3a0') : box(20, 38, 8, 7, dark))).join('') + `<circle cx="24" cy="2.5" r="2.5" fill="#d9870f"/>`,
  ][lv] + '</svg>';
}
// 주문 외우기의 꼬치 다섯 가지: 색만 다르면 헷갈리므로 모양도 다르게 한다
const skewSvg = k => '<svg viewBox="0 0 60 150"><path d="M30 6v138" stroke="#e2bf88" stroke-width="5" stroke-linecap="round"/>' + ['',
  [26, 53, 80, 107].map(y => `<circle cx="30" cy="${y}" r="14" fill="#e0142a"/><circle cx="25" cy="${y - 5}" r="4" fill="#ffc4c4"/>`).join(''),
  [16, 44, 72, 100].map(y => `<rect x="10" y="${y}" width="40" height="22" rx="7" fill="#f4e6cf"/><path d="M12 ${y + 6}q18 12 36 0v6q-18 12-36 0z" fill="#d8401c"/>`).join(''),
  '<rect x="15" y="14" width="30" height="106" rx="15" fill="#b4532f"/><path d="M18 40l24-10M18 62l24-10M18 84l24-10M18 106l24-10" stroke="#5c2210" stroke-width="5"/>',
  '<path d="M12 16h36L12 42h36L12 68h36L12 94h36L22 116" fill="none" stroke="#e9b85a" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/>',
  [30, 72].map(y => `<path d="M44 ${y - 12}a19 19 0 1 0 2 24" fill="none" stroke="#ff8248" stroke-width="13" stroke-linecap="round"/><path d="M16 ${y - 10}l9 5M12 ${y + 3}l11 0M17 ${y + 15}l9-6" stroke="#fff0e0" stroke-width="3"/><path d="M45 ${y + 12}l10-3-3 13z" fill="#d8401c"/>`).join('')][k] + '</svg>';
const chestSvg = '<svg viewBox="0 0 160 120"><path d="M14 52q0-40 66-40t66 40z" fill="#a8622a"/><rect x="14" y="52" width="132" height="58" rx="4" fill="#8a4a1c"/><path d="M34 18v92M126 18v92" stroke="#e8b33a" stroke-width="9"/><path d="M14 52h132" stroke="#e8b33a" stroke-width="9"/><rect x="64" y="42" width="32" height="34" rx="5" fill="#ffcf5a"/><path d="M80 52a5 5 0 0 1 3 9l2 9H75l2-9a5 5 0 0 1 3-9z" fill="#4a2410"/></svg>';
const lampSvg = c => `<svg viewBox="0 0 60 84"><path d="M30 0v10M30 70v14" stroke="#e8b33a" stroke-width="3"/><rect x="20" y="8" width="20" height="7" fill="#e8b33a"/><ellipse cx="30" cy="42" rx="27" ry="28" fill="${c}"/><path d="M30 14v56M16 18q-9 24 0 48M44 18q9 24 0 48" stroke="#0003" stroke-width="2.5" fill="none"/><rect x="20" y="68" width="20" height="7" fill="#e8b33a"/></svg>`;
// 미니게임 결과: 등수와 받은 돈 (경매는 산 사람만 있고, 손해를 볼 수도 있다)
const placeOf = (g, r) => g.id === 'auction' ? r.rank === 1 ? '낙찰' : '못 삼' : r.rank + '등', gainOf = r => r.prize ? (r.prize > 0 ? '+' : '−') + nyang(Math.abs(r.prize)) : '상금 없음';
const cartSvg = c => `<svg viewBox="0 0 100 84"><path d="M8 34 18 10h64l10 24z" fill="${c}"/><path d="M29 10 25 34h16l2-24zM57 10l2 24h16l-4-24z" fill="#fff3d6"/><path d="M14 34h4v18h-4zM82 34h4v18h-4z" fill="#4a2a18"/><rect x="8" y="50" width="84" height="18" rx="3" fill="#8a5a34"/><circle cx="28" cy="72" r="10" fill="#4a2a18"/><circle cx="72" cy="72" r="10" fill="#4a2a18"/><circle cx="28" cy="72" r="3" fill="#ffb52e"/><circle cx="72" cy="72" r="3" fill="#ffb52e"/></svg>`;
