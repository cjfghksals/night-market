// 효과음. 소리 파일 없이 브라우저가 바로 만든다 (Web Audio)
// 큰 소리는 PC 가 내고, 휴대폰은 자기 손으로 누른 소리와 미니게임 소리만 낸다. 여러 대가 같은 소리를 겹쳐 내지 않게 하기 위해서다
const Sound = (() => {
  // 재료: 음, 바람 소리, 나무 두드리는 소리, 줄 튕기는 소리
  function tools(ac, out) {
    const N = ac.sampleRate, buf = ac.createBuffer(1, N, N), d = buf.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    const env = (t, dur, vol) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(out); return g };
    const tone = (t, f, dur, vol = .2, type = 'sine', to = f) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); o.connect(env(t, dur, vol)); o.start(t); o.stop(t + dur + .02) };
    const hiss = (t, f, dur, vol = .2, q = 1, to = f) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = buf; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur); s.connect(b).connect(env(t, dur, vol)); s.start(t, Math.random() * .9); s.stop(t + dur + .02) };
    const knock = (t, f, vol = .3) => { tone(t, f, .07, vol, 'triangle', f * .7); hiss(t, f * 2.2, .03, vol * .8, 2) };
    const pluck = (t, f, vol = .22, dur = .5) => { tone(t, f, dur, vol, 'triangle'); tone(t, f * 2, dur * .45, vol * .4) };
    const drum = (t, vol = .5, f = 150) => { tone(t, f, .28, vol, 'sine', f * .4); hiss(t, 320, .06, vol * .5) };
    return { tone, hiss, knock, pluck, drum };
  }
  const C = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];                          // 다섯 음 가락
  const run = (p, t, list, gap, vol, dur) => list.forEach((n, k) => p(t + k * gap, C[n], vol, dur));
  const KIT = {
    tap: ['누르기', (s, t) => s.knock(t, 760, .22)],
    join: ['들어옴', (s, t) => run(s.pluck, t, [0, 3], .09, .24)],
    turn: ['차례 시작', (s, t, i = 0) => run(s.pluck, t, [i, i + 2, i + 3], .11, .26)],
    dice: ['주사위', (s, t) => { for (let k = 0; k < 10; k++) s.knock(t + k * .085 + Math.random() * .03, 900 + Math.random() * 900, .1 + Math.random() * .14); s.knock(t + .92, 620, .4); s.knock(t + .99, 500, .34) }],
    double: ['더블', (s, t) => { run(s.pluck, t, [4, 6, 8], .09, .3, .6); s.hiss(t + .2, 8000, .4, .08, 2) }],
    hop: ['한 칸 이동', (s, t, k = 0) => s.knock(t, 430 + k % 6 * 45, .24)],
    honk: ['툭툭', (s, t) => [0, .17].forEach(d => { s.tone(t + d, 415, .13, .1, 'square'); s.tone(t + d, 523, .13, .1, 'square') })],
    coin: ['돈 받기', (s, t) => { s.tone(t, 1760, .1, .16, 'triangle'); s.tone(t + .08, 2349, .4, .2, 'triangle'); s.hiss(t + .08, 7000, .12, .09, 3) }],
    pay: ['돈 내기', (s, t) => [1976, 1568, 1319].forEach((f, k) => { s.tone(t + k * .1, f, .16, .19, 'triangle'); s.hiss(t + k * .1, 6000, .04, .1, 3) })],
    build: ['짓기', (s, t, lv = 1) => {
      for (let k = 0; k <= Math.min(lv, 3); k++) s.knock(t + k * .14, 340 + k % 2 * 60, .42); const u = t + .14 * Math.min(lv, 3) + .22;
      if (lv < 4) return run(s.pluck, u, [[0, 2, 3], [0, 2, 3, 4], [0, 2, 3, 4, 5]][lv - 1], .08, .22);
      s.drum(u, .5, 110); s.tone(u, 196, 1.8, .16); s.tone(u, 294, 1.5, .1); run(s.pluck, u, [0, 2, 3, 5, 3, 5, 7, 8], .12, .24, .7); s.hiss(u + .9, 8000, .7, .07, 2);
    }],
    flag: ['인수', (s, t) => { s.drum(t, .4); run(s.pluck, t + .12, [3, 1, 4], .1, .24) }],
    capsule: ['뽑기', (s, t) => { for (let k = 0; k < 4; k++) s.knock(t + k * .09, 500 + k * 90, .26); s.tone(t + .44, 260, .16, .4, 'sine', 900); run(s.pluck, t + .62, [4, 6, 8], .07, .2) }],
    card: ['카드 쓰기', (s, t) => { s.hiss(t, 700, .22, .3, 1.5, 3600); run(s.pluck, t + .16, [2, 5], .09, .24) }],
    jail: ['미아보호소', (s, t) => { [392, 349, 294, 220].forEach((f, k) => s.tone(t + k * .17, f, k > 2 ? .6 : .2, .24, 'triangle')); s.drum(t + .51, .4, 90) }],
    dare: ['벌칙', (s, t) => { s.tone(t, 208, .3, .22, 'square', 156); s.tone(t + .32, 156, .55, .22, 'square', 104); [.9, 1.05, 1.2].forEach(d => s.drum(t + d, .4, 150)) }],
    clap: ['박수', (s, t) => { for (let k = 0; k < 26; k++) s.hiss(t + Math.random() * 1.5, 1400 + Math.random() * 1400, .03, .22, 1.4) }],
    open: ['미니게임 열림', (s, t) => { for (let k = 0; k < 8; k++) s.drum(t + k * .07, .1 + k * .035, 190); run(s.pluck, t + .6, [0, 3, 5, 8], .11, .27, .6) }],
    ok: ['준비', (s, t) => s.tone(t, 420, .11, .34, 'sine', 840)],
    tick: ['셋 둘 하나', (s, t) => s.tone(t, 740, .12, .3, 'triangle')],
    go: ['시작', (s, t) => { s.tone(t, 1109, .4, .3, 'triangle'); s.tone(t, 1480, .4, .16) }],
    hit: ['떡 치기', (s, t) => { s.tone(t, 170, .13, .6, 'sine', 65); s.hiss(t, 480, .05, .34) }],
    end: ['시간 끝', (s, t) => [0, .2].forEach(d => s.tone(t + d, 988, .16, .26, 'triangle'))],
    flip: ['호떡 뒤집기', (s, t) => { s.hiss(t, 500, .22, .35, 1.2, 2600); s.drum(t + .3, .3, 130); s.hiss(t + .3, 5200, .8, .16, .7) }],
    note: ['꼬치 하나', (s, t, k = 1) => s.pluck(t, C[k + 1], .3, .5)],
    pop: ['풍선 터짐', (s, t) => { s.hiss(t, 1800, .09, .7, .6); s.tone(t, 320, .14, .5, 'triangle', 70) }],
    splash: ['금붕어 뜸', (s, t) => { s.hiss(t, 900, .2, .3, 1.2, 3000); s.tone(t + .05, 520, .14, .26, 'sine', 1040) }],
    caught: ['들킴', (s, t) => [0, .13].forEach((d, k) => s.tone(t + d, 311 - k * 65, .16, .24, 'square'))],
    reveal: ['손수레 공개', (s, t) => { s.drum(t, .45); s.drum(t + .16, .5); run(s.pluck, t + .34, [2, 4], .1, .24) }],
    prize: ['미니게임 순위', (s, t) => { run(s.pluck, t, [3, 3, 3, 5], .13, .28, .6); run(s.pluck, t + .65, [4, 5, 7], .13, .26, .8); s.hiss(t + .9, 8000, .5, .07, 2) }],
    final: ['최종 순위', (s, t) => { s.drum(t, .5, 110); run(s.pluck, t, [0, 2, 3, 5, 4, 3, 4, 5], .16, .26, .6); s.drum(t + 1.36, .5, 110); [0, 2, 3, 5, 7].forEach(n => s.pluck(t + 1.36, C[n], .13, 1.6)); s.hiss(t + 1.4, 8000, 1.1, .08, 2) }],
  };
  // 배경음악. 네 나라 야시장마다 짧은 가락 셋을 돌려 가며 튼다. 숫자는 그 나라 음계의 몇 번째 음, 점은 쉼
  // step: 한 칸의 길이(초), keys: 음계(반음), beat: 장단(D 북, k 나무 소리)
  const VOL = .4, ORDER = [0, 1, 0, 2, 2, 1], SONGS = [
    { name: '한국', step: .2, root: 60, keys: [0, 2, 5, 7, 9], tunes: ['5..5.64..3..2..3.42.....', '4..5.67..5..6..4.35.....', '7..6.54..5..3..4.32.....'], beat: 'D..k.kD..kk.D..k.kD.....', note: (s, t, f, v) => { s.tone(t, f * 1.03, .6, .2 * v, 'triangle', f); s.tone(t, f * 2, .2, .06 * v) } },
    { name: '중국', step: .24, root: 62, keys: [0, 2, 4, 7, 9], tunes: ['5.6.7.653...5...', '3.5.6.5.32..1...', '7.6.5.3.2.3.5...'], beat: 'k...k.k.k...k.k.', note: (s, t, f, v) => { s.pluck(t, f, .16 * v, .4); s.pluck(t + .12, f, .07 * v, .3) } },
    { name: '일본', step: .3, root: 62, keys: [0, 1, 5, 7, 8], tunes: ['5...6.5.3...5...', '3.4.3.2.1...0...', '2.3.5.6.5...3...'], beat: 'D.......D..k....', note: (s, t, f, v) => s.pluck(t, f, .19 * v, 1.2) },
    { name: '동남아', step: .21, root: 65, keys: [0, 2, 4, 7, 9], tunes: ['5..3..5.6..5..3.', '2..3..5.3..2..0.', '7..6..5.3..5..6.'], beat: 'D.k.k.D.D.k.kkk.', note: (s, t, f, v) => { s.tone(t, f, .5, .18 * v); s.tone(t, f * 2.76, .16, .06 * v); s.knock(t, f, .05 * v) } },
  ];
  // 가락 한 칸: 음 하나, 낮은 음, 장단
  const beat = (s, t, g, tune, i) => {
    const row = g.tunes[tune], hz = (k, low = 0) => 440 * 2 ** ((g.root - 69 - low + g.keys[k % 5] + 12 * Math.floor(k / 5)) / 12), v = .85 + Math.random() * .3;
    if (row[i] !== '.') g.note(s, t, hz(+row[i]), v);
    if (i % (row.length / 2) === 0) s.tone(t, hz(i ? 3 : 0, 24), row.length * g.step * .45, .16, 'triangle');
    if (g.beat[i] === 'D') s.tone(t, 120, .22, .15 * v, 'sine', 60); else if (g.beat[i] === 'k') s.knock(t, 620, .07 * v);
  };
  let side = -1, cur = 0, tune = 0, at = 0, next = 0, sung = false, hush, band, clock;
  function conduct() {
    if (!ac) return; const want = live() && side >= 0 && !document.hidden;
    if (want !== sung) { sung = want; next = at = 0; hush.gain.setTargetAtTime(want ? loud() : 0, ac.currentTime, want ? .5 : .12) }
    if (!want) return; if (next < ac.currentTime) next = ac.currentTime + .15;
    while (next < ac.currentTime + .4) { if (!at) cur = side < 4 ? side : Math.floor(tune / ORDER.length) % 4; const g = SONGS[cur]; beat(band, next, g, ORDER[tune % ORDER.length], at); next += g.step; if (++at === g.beat.length) { at = 0; tune++ } }
  }
  // 소리는 화면을 한 번 누른 뒤에만 낼 수 있다 (브라우저 규칙). 누를 때마다 깨운다
  let ac, kit, on = true, level = 50; try { on = localStorage.getItem('nm-mute') !== '1'; level = +(localStorage.getItem('nm-music') ?? 50) } catch { }
  const loud = () => VOL * (level / 50) ** 1.5;                                        // 막대 가운데(50)가 VOL, 0 은 음악 없음, 100 은 약 2.8배
  const live = () => on && ac?.state === 'running', labels = new Set(), paint = () => labels.forEach(b => b.textContent = live() ? '소리 끄기' : '소리 켜기');
  const wake = () => { if (!ac) { ac = new AudioContext(); const lid = ac.createDynamicsCompressor(); lid.connect(ac.destination); kit = tools(ac, lid); hush = ac.createGain(); hush.gain.value = 0; hush.connect(ac.destination); band = tools(ac, hush); ac.onstatechange = paint } if (ac.state !== 'running') ac.resume().catch(() => { }) };
  ['pointerdown', 'pointerup', 'keydown'].forEach(k => addEventListener(k, e => e.target.closest?.('.sound') || wake(), true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ac) wake() });
  return {
    KIT, tools, SONGS, ORDER, VOL, beat,
    // 배경음악: 0 한국, 1 중국, 2 일본, 3 동남아, 4 네 나라를 차례로, -1 멈춤. 나라가 바뀌면 부르던 가락을 마치고 넘어간다
    music(k) { side = k; clock ??= setInterval(conduct, 100) },
    play(name, arg, delay = 0) { try { if (live()) KIT[name][1](kit, ac.currentTime + .005 + delay, arg) } catch (e) { console.error(name, e) } },   // 소리가 잘못돼도 게임은 멈추지 않는다
    // 소리 켜기, 끄기 단추
    button(b) { b.classList.add('sound'); labels.add(b); paint(); b.onclick = () => { on = !live(); try { localStorage.setItem('nm-mute', on ? '0' : '1') } catch { } if (on) wake(); paint(); conduct() } },
    // 음악 크기 막대 (0~100). 꺼 둔 채로 움직이면 소리도 켠다
    slider(i) { i.value = level; i.oninput = () => { level = +i.value; if (!on) { on = true; wake(); paint() } if (sung) hush.gain.setTargetAtTime(loud(), ac.currentTime, .05); try { localStorage.setItem('nm-music', level); localStorage.setItem('nm-mute', '0') } catch { } } },
  };
})();
