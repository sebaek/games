/* 윷놀이 규칙 엔진 + 컴퓨터
   칸 번호
     바깥: 0(참먹이, 오른쪽 아래) → 1~4 위로 → 5(오른쪽 위 모서리) → 6~9 왼쪽으로 → 10(왼쪽 위 모서리)
           → 11~14 아래로 → 15(왼쪽 아래 모서리) → 16~19 오른쪽으로 → 0 → 나감
     대각선: 5→20→21→22(방)→23→24→15,  10→25→26→22(방)→27→28→0
   말 위치: -1 = 집(아직 안 나감), 0~28 = 판 위, 99 = 남(완주) */
(function (root) {
  const HOME = -1, DONE = 99, EXIT = 'EXIT';
  const BACKDO = -1;
  const NAMES = { [-1]: '빽도', 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모' };

  const outerFrom = k => { const a = []; for (let i = k; i <= 19; i++) a.push(i); a.push(0, EXIT); return a; };
  // 이번 이동을 시작하는 칸에서 앞으로 갈 길
  function path(node) {
    switch (node) {
      case HOME: return outerFrom(1);
      case 0: return [EXIT];                       // 한 바퀴 돌고 참먹이에 선 말
      case 5: return [20, 21, 22, 23, 24, ...outerFrom(15)];
      case 10: return [25, 26, 22, 27, 28, 0, EXIT];
      case 22: return [27, 28, 0, EXIT];
      case 20: return [21, 22, 23, 24, ...outerFrom(15)];
      case 21: return [22, 23, 24, ...outerFrom(15)];
      case 23: return [24, ...outerFrom(15)];
      case 24: return outerFrom(15);
      case 25: return [26, 22, 27, 28, 0, EXIT];
      case 26: return [22, 27, 28, 0, EXIT];
      case 27: return [28, 0, EXIT];
      case 28: return [0, EXIT];
      default: return outerFrom(node + 1);
    }
  }
  // 빽도: 한 칸 뒤로 (prev = 직전에 지나온 칸)
  function backNode(node, prev) {
    switch (node) {
      case 20: return 5; case 25: return 10;
      case 21: return 20; case 26: return 25;
      case 23: return 22; case 27: return 22;
      case 24: return 23; case 28: return 27;
      case 22: return prev === 26 ? 26 : prev === 21 ? 21 : 21;
      case 15: return prev === 24 ? 24 : 14;
      case 0: return prev === 28 ? 28 : 19;
      case 1: return 0;
      default: return node - 1;
    }
  }
  // 남은 거리 (나가기까지 몇 칸)
  const remain = node => node === DONE ? 0 : path(node).indexOf(EXIT) + 1;

  // ---------- 윷 던지기 ----------
  // 실제 윷가락은 평평한 면(배)이 조금 더 잘 나온다
  const FLAT_P = 0.6;
  function throwSticks(rand = Math.random, backdo = true) {
    const sticks = [0, 1, 2, 3].map(() => rand() < FLAT_P);   // true = 배(평평한 면)
    const n = sticks.filter(Boolean).length;
    let value = n === 0 ? 5 : n;
    // 표시된 가락(0번) 하나만 배가 나오면 빽도
    if (backdo && n === 1 && sticks[0]) value = BACKDO;
    return { sticks, value };
  }
  const extraThrow = v => v === 4 || v === 5;

  // ---------- 게임 상태 ----------
  // opts: { players: 2~4, pieces: 2~4, backdo: bool, teams: bool(4명일 때 1·3 대 2·4) }
  function create(opts) {
    const n = opts.players, k = opts.pieces;
    return {
      n, k, backdo: !!opts.backdo, teams: !!opts.teams && n === 4,
      pos: Array.from({ length: n }, () => Array(k).fill(HOME)),
      prev: Array.from({ length: n }, () => Array(k).fill(null)),
      turn: 0, queue: [], phase: 'throw', winner: null, log: [],
    };
  }
  const teamOf = (s, p) => s.teams ? p % 2 : p;
  const allies = (s, a, b) => teamOf(s, a) === teamOf(s, b);
  const finished = (s, p) => s.pos[p].every(x => x === DONE);
  // 이 차례에 움직일 수 있는 말의 주인들 (팀전에서 내 말이 다 나면 짝의 말)
  function controlled(s, p) {
    if (s.teams && finished(s, p)) return [(p + 2) % 4];
    return [p];
  }

  // 선택지: { qi(쌓인 결과 번호), owner, node(출발 칸, -1=집), to(도착 칸 또는 DONE) }
  function options(s) {
    if (s.phase !== 'move') return [];
    const out = [], seen = new Set();
    for (let qi = 0; qi < s.queue.length; qi++) {
      const v = s.queue[qi];
      if (seen.has('v' + v)) continue;   // 같은 결과는 한 번만 계산
      seen.add('v' + v);
      for (const owner of controlled(s, s.turn)) {
        const nodes = new Set();
        s.pos[owner].forEach(x => { if (x !== DONE) nodes.add(x); });
        for (const node of nodes) {
          if (v === BACKDO) {
            if (node === HOME) continue;
            const pi = s.pos[owner].indexOf(node);
            out.push({ qi, v, owner, node, to: backNode(node, s.prev[owner][pi]) });
          } else {
            const p = path(node), t = p[v - 1];
            out.push({ qi, v, owner, node, to: t === EXIT || t === undefined ? DONE : t, via: p.slice(0, v) });
          }
        }
      }
    }
    return out;
  }

  // 결과 적용. events: { captured:[{owner,count}], exited, stacked }
  function apply(s, o) {
    const ev = { captured: [], exited: 0, stacked: 0, moved: 0 };
    const { owner, node, to } = o;
    const idx = [];
    s.pos[owner].forEach((x, i) => { if (x === node) idx.push(node === HOME ? i : i); });
    const moving = node === HOME ? [idx[0]] : idx;   // 집에서는 한 개만 나간다
    ev.moved = moving.length;
    // 도착 칸에 원래 있던 내 말 → 업기
    if (to !== DONE) ev.stacked = s.pos[owner].filter((x, i) => x === to && !moving.includes(i)).length;
    const before = o.via && o.via.length >= 2 ? o.via[o.via.length - 2] : node;
    for (const i of moving) {
      s.pos[owner][i] = to;
      s.prev[owner][i] = o.v === BACKDO ? null : (to === DONE ? null : (o.via.length >= 2 ? before : (node === HOME ? null : node)));
    }
    if (to === DONE) ev.exited = moving.length;
    else {
      // 잡기
      for (let p = 0; p < s.n; p++) {
        if (allies(s, p, owner) || p === owner) continue;
        const cnt = s.pos[p].filter(x => x === to).length;
        if (cnt) {
          s.pos[p] = s.pos[p].map(x => (x === to ? HOME : x));
          s.prev[p] = s.prev[p].map((x, i) => (s.pos[p][i] === HOME ? null : x));
          ev.captured.push({ owner: p, count: cnt });
        }
      }
    }
    s.queue.splice(o.qi, 1);
    // 승리
    const t = teamOf(s, s.turn);
    const teamDone = [...Array(s.n).keys()].filter(p => teamOf(s, p) === t).every(p => finished(s, p));
    if (teamDone) { s.phase = 'over'; s.winner = t; return ev; }
    if (ev.captured.length) s.phase = 'throw';            // 잡으면 한 번 더
    else if (!s.queue.length) endTurn(s);
    else settle(s);
    return ev;
  }

  // 던지기 결과 넣기
  function addThrow(s, value) {
    s.queue.push(value);
    if (extraThrow(value)) { s.phase = 'throw'; return; }
    s.phase = 'move';
    settle(s);
  }
  // 쓸 수 없는 결과(말이 없는데 빽도 등)는 버리고, 아무것도 못 하면 차례를 넘긴다
  function settle(s) {
    if (s.phase !== 'move') return;
    let opts = options(s);
    while (s.queue.length && !opts.length) {
      s.queue.length = 0;
    }
    if (!s.queue.length) endTurn(s);
    else {
      // 개별 결과 중 쓸 수 없는 것 제거
      s.queue = s.queue.filter(v => opts.some(o => o.v === v));
      if (!s.queue.length) endTurn(s);
    }
  }
  function endTurn(s) {
    s.queue = [];
    s.phase = 'throw';
    let next = (s.turn + 1) % s.n, guard = 0;
    // (개인전에서 이미 다 난 사람은 없음: 한 명이라도 다 나면 끝)
    while (s.teams && finished(s, next) && finished(s, (next + 2) % 4) && guard++ < 4) next = (next + 1) % s.n;
    s.turn = next;
  }

  // ---------- 컴퓨터 ----------
  const PROB = (() => {
    const p = FLAT_P, q = 1 - p;
    return { 1: 4 * p * q ** 3, 2: 6 * p * p * q * q, 3: 4 * p ** 3 * q, 4: p ** 4, 5: q ** 4 };
  })();
  function danger(s, me, node) {
    // 상대 말이 다음 한 번 던져서 이 칸에 올 확률
    if (node === DONE || node === HOME) return 0;
    let risk = 0;
    for (let p = 0; p < s.n; p++) {
      if (allies(s, p, me)) continue;
      const nodes = new Set(s.pos[p].filter(x => x !== DONE));
      let pr = 0;
      for (const n of nodes) {
        const pa = path(n);
        for (let v = 1; v <= 5; v++) if (pa[v - 1] === node) pr += PROB[v];
      }
      risk += Math.min(1, pr);
    }
    return Math.min(1, risk);
  }
  function scoreOption(s, o) {
    const me = s.turn;
    const cnt = o.node === HOME ? 1 : s.pos[o.owner].filter(x => x === o.node).length;
    let sc = 0;
    const gain = remain(o.node) - remain(o.to);
    sc += gain * 3 * cnt;
    if (o.to === DONE) sc += 60 * cnt;
    // 잡기
    if (o.to !== DONE) for (let p = 0; p < s.n; p++) {
      if (allies(s, p, o.owner)) continue;
      const c = s.pos[p].filter(x => x === o.to).length;
      if (c) sc += 90 + 40 * c + (21 - remain(o.to)) * 2;
    }
    // 업기
    if (o.to !== DONE && o.to !== HOME) {
      const st = s.pos[o.owner].filter(x => x === o.to).length;
      if (st) sc += 18 * st;
    }
    // 지름길 자리
    if (o.to === 5 || o.to === 10) sc += 22;
    if (o.to === 22) sc += 26;
    // 잡힐 위험
    const totalCnt = cnt + (o.to !== DONE ? s.pos[o.owner].filter(x => x === o.to).length : 0);
    sc -= danger(s, me, o.to) * (40 + 30 * totalCnt + (21 - remain(o.to)) * 2);
    // 원래 자리가 위험했다면 피한 것도 이득
    if (o.node !== HOME) sc += danger(s, me, o.node) * (25 + 20 * cnt);
    if (o.v === BACKDO && o.node === 1) sc += 15;   // 참먹이로 돌아가면 다음에 바로 날 수 있음
    return sc;
  }
  function choose(s, level = 'normal', rand = Math.random) {
    const opts = options(s);
    if (!opts.length) return null;
    const noise = level === 'easy' ? 70 : 6;
    let best = null, bv = -Infinity;
    for (const o of opts) {
      const v = scoreOption(s, o) + (rand() - 0.5) * noise;
      if (v > bv) { bv = v; best = o; }
    }
    return best;
  }

  function clone(s) { return JSON.parse(JSON.stringify(s)); }

  const Yut = { HOME, DONE, EXIT, BACKDO, NAMES, path, backNode, remain, throwSticks, extraThrow, create, options, apply, addThrow, settle, endTurn, teamOf, allies, finished, controlled, choose, clone, PROB };
  root.Yut = Yut;
  if (typeof module !== 'undefined') module.exports = Yut;
})(typeof self !== 'undefined' ? self : this);
