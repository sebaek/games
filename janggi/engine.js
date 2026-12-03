/* 장기 규칙 엔진 + AI
   판: 9열(x 0~8) × 10행(y 0~9), 칸 번호 = y*9 + x
   진영: 1 = 초(아래, 선공, 앞 = y-1), 2 = 한(위, 앞 = y+1)
   기물 코드 = 진영*8 + 종류 (0 = 빈칸) */
(function (root) {
  const K = 1, R = 2, C = 3, H = 4, E = 5, A = 6, P = 7;
  const W = 9, HGT = 10, N = 90;
  const side = p => p >> 3, type = p => p & 7;
  const sq = (x, y) => y * W + x;
  const X = s => s % W, Y = s => (s / W) | 0;
  const inB = (x, y) => x >= 0 && x < W && y >= 0 && y < HGT;

  // 기물 점수(대국 판정용)와 탐색용 가치
  const POINTS = { [R]: 13, [C]: 7, [H]: 5, [E]: 3, [A]: 3, [P]: 2, [K]: 0 };
  const VALUE = { [K]: 0, [R]: 1300, [C]: 700, [H]: 500, [E]: 300, [A]: 300, [P]: 200 };
  const MATE = 100000;

  // ---------- 궁성 ----------
  const inPalace = (x, y) => x >= 3 && x <= 5 && ((y >= 0 && y <= 2) || (y >= 7 && y <= 9));
  const ownPalace = (sd, x, y) => x >= 3 && x <= 5 && (sd === 1 ? y >= 7 && y <= 9 : y >= 0 && y <= 2);
  // 궁성 대각선 위의 점인지 (네 귀퉁이 + 가운데)
  const onDiag = (x, y) => inPalace(x, y) && (x === 4) === ((y === 1) || (y === 8));
  // 칸 (x,y)에서 (x+dx,y+dy)로 대각선 이동이 궁성 선을 따라가는지
  function diagOK(x, y, dx, dy) {
    const nx = x + dx, ny = y + dy;
    if (!onDiag(x, y) || !onDiag(nx, ny)) return false;
    // 같은 궁성 안이어야 함
    return (y <= 2) === (ny <= 2);
  }
  const DIAGS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // ---------- 초기 배치 ----------
  // layout: 'MSMS'(마상마상) 'SMSM'(상마상마) 'MSSM'(마상상마) 'SMMS'(상마마상) — 자기 쪽에서 본 왼쪽부터
  const LAYOUTS = { MSMS: [H, E, H, E], SMSM: [E, H, E, H], MSSM: [H, E, E, H], SMMS: [E, H, H, E] };
  function initial(choLayout = 'MSMS', hanLayout = 'MSMS') {
    const b = new Array(N).fill(0);
    const put = (sd, x, y, t) => { b[sq(x, y)] = sd * 8 + t; };
    // 초 (아래)
    const cl = LAYOUTS[choLayout] || LAYOUTS.MSMS;
    [[0, R], [1, cl[0]], [2, cl[1]], [3, A], [5, A], [6, cl[2]], [7, cl[3]], [8, R]].forEach(([x, t]) => put(1, x, 9, t));
    put(1, 4, 8, K); put(1, 1, 7, C); put(1, 7, 7, C);
    [0, 2, 4, 6, 8].forEach(x => put(1, x, 6, P));
    // 한 (위) — 한의 왼쪽은 화면 오른쪽
    const hl = LAYOUTS[hanLayout] || LAYOUTS.MSMS;
    [[8, R], [7, hl[0]], [6, hl[1]], [5, A], [3, A], [2, hl[2]], [1, hl[3]], [0, R]].forEach(([x, t]) => put(2, x, 0, t));
    put(2, 4, 1, K); put(2, 1, 2, C); put(2, 7, 2, C);
    [0, 2, 4, 6, 8].forEach(x => put(2, x, 3, P));
    return b;
  }

  // ---------- 수 생성 (궁 안전 여부는 고려하지 않음) ----------
  function genPiece(b, s, out, capturesOnly) {
    const p = b[s]; if (!p) return;
    const sd = side(p), t = type(p), x = X(s), y = Y(s);
    const add = (nx, ny) => {
      const to = sq(nx, ny), q = b[to];
      if (q && side(q) === sd) return false;
      if (capturesOnly && !q) return true;
      out.push(s * 100 + to);
      return true;
    };
    switch (t) {
      case K: case A: {
        for (const [dx, dy] of ORTH) { const nx = x + dx, ny = y + dy; if (ownPalace(sd, nx, ny)) add(nx, ny); }
        for (const [dx, dy] of DIAGS) { const nx = x + dx, ny = y + dy; if (ownPalace(sd, nx, ny) && diagOK(x, y, dx, dy)) add(nx, ny); }
        break;
      }
      case R: {
        for (const [dx, dy] of ORTH) {
          let nx = x + dx, ny = y + dy;
          while (inB(nx, ny)) { const q = b[sq(nx, ny)]; add(nx, ny); if (q) break; nx += dx; ny += dy; }
        }
        for (const [dx, dy] of DIAGS) {
          let cx = x, cy = y;
          while (diagOK(cx, cy, dx, dy)) {
            cx += dx; cy += dy;
            const q = b[sq(cx, cy)]; add(cx, cy); if (q) break;
          }
        }
        break;
      }
      case C: {
        for (const [dx, dy] of ORTH) {
          let nx = x + dx, ny = y + dy, jumped = false;
          while (inB(nx, ny)) {
            const q = b[sq(nx, ny)];
            if (!jumped) {
              if (q) { if (type(q) === C) break; jumped = true; }
            } else {
              if (!q) { if (!capturesOnly) out.push(s * 100 + sq(nx, ny)); }
              else { if (type(q) !== C && side(q) !== sd) out.push(s * 100 + sq(nx, ny)); break; }
            }
            nx += dx; ny += dy;
          }
        }
        // 궁성 대각선: 귀퉁이 → (가운데를 넘어) → 반대 귀퉁이
        for (const [dx, dy] of DIAGS) {
          if (!diagOK(x, y, dx, dy)) continue;
          const mx = x + dx, my = y + dy;
          if (!diagOK(mx, my, dx, dy)) continue;
          const mid = b[sq(mx, my)];
          if (!mid || type(mid) === C) continue;
          const tx = mx + dx, ty = my + dy, q = b[sq(tx, ty)];
          if (!q) { if (!capturesOnly) out.push(s * 100 + sq(tx, ty)); }
          else if (type(q) !== C && side(q) !== sd) out.push(s * 100 + sq(tx, ty));
        }
        break;
      }
      case H: {
        for (const [dx, dy] of ORTH) {
          const lx = x + dx, ly = y + dy;
          if (!inB(lx, ly) || b[sq(lx, ly)]) continue;   // 멱
          const pairs = dx ? [[dx, 1], [dx, -1]] : [[1, dy], [-1, dy]];
          for (const [ex, ey] of pairs) { const nx = lx + ex, ny = ly + ey; if (inB(nx, ny)) add(nx, ny); }
        }
        break;
      }
      case E: {
        for (const [dx, dy] of ORTH) {
          const lx = x + dx, ly = y + dy;
          if (!inB(lx, ly) || b[sq(lx, ly)]) continue;
          const pairs = dx ? [[dx, 1], [dx, -1]] : [[1, dy], [-1, dy]];
          for (const [ex, ey] of pairs) {
            const mx = lx + ex, my = ly + ey;
            if (!inB(mx, my) || b[sq(mx, my)]) continue;
            const nx = mx + ex, ny = my + ey;
            if (inB(nx, ny)) add(nx, ny);
          }
        }
        break;
      }
      case P: {
        const fy = sd === 1 ? -1 : 1;
        if (inB(x, y + fy)) add(x, y + fy);
        if (inB(x - 1, y)) add(x - 1, y);
        if (inB(x + 1, y)) add(x + 1, y);
        for (const dx of [-1, 1]) if (diagOK(x, y, dx, fy)) add(x + dx, y + fy);
        break;
      }
    }
  }

  function pseudoMoves(b, sd, capturesOnly = false) {
    const out = [];
    for (let s = 0; s < N; s++) if (b[s] && side(b[s]) === sd) genPiece(b, s, out, capturesOnly);
    return out;
  }

  function kingSq(b, sd) { const k = sd * 8 + K; for (let s = 0; s < N; s++) if (b[s] === k) return s; return -1; }

  function attacked(b, target, bySide) {
    const out = [];
    for (let s = 0; s < N; s++) {
      if (!b[s] || side(b[s]) !== bySide) continue;
      out.length = 0;
      genPiece(b, s, out, true);
      for (const m of out) if (m % 100 === target) return true;
    }
    return false;
  }
  function inCheck(b, sd) { const k = kingSq(b, sd); return k < 0 || attacked(b, k, 3 - sd); }

  // 두 궁이 같은 세로줄에서 사이에 아무것도 없이 마주 보는지
  function isBikjang(b) {
    const a = kingSq(b, 1), c = kingSq(b, 2);
    if (a < 0 || c < 0 || X(a) !== X(c)) return false;
    for (let y = Y(c) + 1; y < Y(a); y++) if (b[sq(X(a), y)]) return false;
    return true;
  }

  function apply(b, m) {
    const nb = b.slice(), f = (m / 100) | 0, t = m % 100;
    nb[t] = nb[f]; nb[f] = 0;
    return nb;
  }

  function legalMoves(b, sd) {
    return pseudoMoves(b, sd).filter(m => !inCheck(apply(b, m), sd));
  }

  function score(b) {
    const s = { 1: 0, 2: 1.5 };
    for (let i = 0; i < N; i++) if (b[i]) s[side(b[i])] += POINTS[type(b[i])];
    return s;
  }

  function key(b, sd) { return sd + b.join(','); }

  // ---------- AI ----------
  // 위치 보너스: 졸은 전진할수록, 마·포는 중앙에 가까울수록
  function posBonus(t, sd, x, y) {
    const fwd = sd === 1 ? 9 - y : y;   // 자기 진영 끝에서 얼마나 나왔는지
    switch (t) {
      case P: return fwd >= 7 ? (inPalace(x, y) ? 60 : 30) : (fwd - 3) * 8 - Math.abs(x - 4) * 2;
      case H: return 20 - (Math.abs(x - 4) + Math.abs(y - 4.5)) * 4;
      case C: return x === 4 ? 15 : 0;
      case R: return fwd > 2 ? 10 : 0;
      case E: return 10 - Math.abs(x - 4) * 2;
      case K: return (x === 4 ? 12 : 0) + (fwd === 1 ? 8 : 0);
      default: return 0;
    }
  }
  function evaluate(b, sd) {
    let v = 0;
    for (let s = 0; s < N; s++) {
      const p = b[s]; if (!p) continue;
      const ps = side(p), t = type(p);
      const val = VALUE[t] + posBonus(t, ps, X(s), Y(s));
      v += ps === sd ? val : -val;
    }
    return v + (sd === 2 ? 150 : -150);   // 덤 1.5점
  }

  function search(b0, sd, opts = {}) {
    const maxDepth = opts.depth || 4;
    const timeLimit = opts.time || 1500;
    const noise = opts.noise || 0;
    const t0 = Date.now();
    let nodes = 0, stop = false;
    const killers = [];

    function order(b, moves, ply, pv) {
      return moves.map(m => {
        const q = b[m % 100];
        let sc = q ? 10 * VALUE[type(q)] - VALUE[type(b[(m / 100) | 0])] / 10 + 100000 : 0;
        if (m === pv) sc += 1e7;
        if (killers[ply] && killers[ply].includes(m)) sc += 5000;
        return [sc, m];
      }).sort((a, c) => c[0] - a[0]).map(e => e[1]);
    }

    function quiesce(b, s, alpha, beta, qd) {
      nodes++;
      if (kingSq(b, s) < 0) return -MATE;
      const stand = evaluate(b, s);
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (qd > 4) return stand;
      const caps = order(b, pseudoMoves(b, s, true), 30 + qd);
      for (const m of caps) {
        const q = b[m % 100];
        if (type(q) === K) return MATE;
        const v = -quiesce(apply(b, m), 3 - s, -beta, -alpha, qd + 1);
        if (v >= beta) return v;
        if (v > alpha) alpha = v;
      }
      return alpha;
    }

    function negamax(b, s, depth, alpha, beta, ply) {
      if ((++nodes & 1023) === 0 && Date.now() - t0 > timeLimit) stop = true;
      if (stop) return 0;
      if (kingSq(b, s) < 0) return -MATE + ply;
      if (depth <= 0) return quiesce(b, s, alpha, beta, 0);
      let best = -Infinity, any = false;
      const moves = order(b, pseudoMoves(b, s), ply);
      for (const m of moves) {
        const q = b[m % 100];
        if (q && type(q) === K) return MATE - ply;
        const v = -negamax(apply(b, m), 3 - s, depth - 1, -beta, -alpha, ply + 1);
        if (stop) return 0;
        any = true;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) {
          if (!q) { killers[ply] = killers[ply] || []; if (!killers[ply].includes(m)) { killers[ply].unshift(m); killers[ply].length = Math.min(2, killers[ply].length); } }
          break;
        }
      }
      if (!any) return evaluate(b, s);
      return best;
    }

    let rootMoves = legalMoves(b0, sd);
    if (opts.exclude) rootMoves = rootMoves.filter(m => !opts.exclude.includes(m));
    if (!rootMoves.length) return { move: null };
    let bestMove = rootMoves[0], bestScore = -Infinity, depthDone = 0;
    for (let d = 1; d <= maxDepth; d++) {
      let alpha = -Infinity, curBest = null, curScore = -Infinity;
      const scored = [];
      for (const m of order(b0, rootMoves, 0, bestMove)) {
        // 무작위성을 쓸 때는 정확한 점수가 필요하므로 창을 좁히지 않는다
        const v = -negamax(apply(b0, m), 3 - sd, d - 1, -Infinity, noise ? Infinity : -alpha, 1);
        if (stop) break;
        const vv = v + (noise ? (Math.random() - 0.5) * noise : 0);
        scored.push([vv, m]);
        if (vv > curScore) { curScore = vv; curBest = m; }
        if (vv > alpha) alpha = vv;
      }
      if (stop && curBest === null) break;
      if (curBest !== null && (!stop || curScore > bestScore)) { bestMove = curBest; bestScore = curScore; depthDone = d; }
      if (stop || Math.abs(bestScore) > MATE / 2) break;
    }
    return { move: bestMove, score: bestScore, depth: depthDone, nodes, ms: Date.now() - t0 };
  }

  const Engine = {
    K, R, C, H, E, A, P, W, HGT, N, LAYOUTS, POINTS,
    side, type, sq, X, Y, inPalace,
    initial, legalMoves, inCheck, isBikjang, apply, score, key, search, kingSq,
  };
  root.Engine = Engine;

  // 웹 워커로 실행될 때
  if (typeof window === 'undefined' && typeof self !== 'undefined' && typeof module === 'undefined') {
    self.onmessage = e => {
      const { id, board, side: sd, opts } = e.data;
      const r = search(board, sd, opts);
      self.postMessage({ id, ...r });
    };
  }
  if (typeof module !== 'undefined') module.exports = Engine;
})(typeof self !== 'undefined' ? self : this);
