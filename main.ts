import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const fl = (face: string, n: number) => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET = [
  [fl('U', 9), fl('R', 1), fl('F', 3)], [fl('U', 7), fl('F', 1), fl('L', 3)],
  [fl('U', 1), fl('L', 1), fl('B', 3)], [fl('U', 3), fl('B', 1), fl('R', 3)],
  [fl('D', 3), fl('F', 9), fl('R', 7)], [fl('D', 1), fl('L', 9), fl('F', 7)],
  [fl('D', 7), fl('B', 9), fl('L', 7)], [fl('D', 9), fl('R', 9), fl('B', 7)],
];
const EDGE_FACELET = [
  [fl('U', 6), fl('R', 2)], [fl('U', 8), fl('F', 2)], [fl('U', 4), fl('L', 2)], [fl('U', 2), fl('B', 2)],
  [fl('D', 6), fl('R', 8)], [fl('D', 2), fl('F', 8)], [fl('D', 4), fl('L', 8)], [fl('D', 8), fl('B', 8)],
  [fl('F', 6), fl('R', 4)], [fl('F', 4), fl('L', 6)], [fl('B', 6), fl('L', 4)], [fl('B', 4), fl('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const CORNER_ID = new Map(CORNER_COLOR.map((s, i) => [s, i]));
const EDGE_ID = new Map(EDGE_COLOR.map((s, i) => [s, i]));

interface Move {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}
interface State {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const zeros = (n: number) => new Array<number>(n).fill(0);

const BASIC_SPEC = [
  { c: [[[0, 1, 2, 3], [0, 0, 0, 0]]], e: [[[0, 1, 2, 3], [0, 0, 0, 0]]] },
  { c: [[[0, 3, 7, 4], [1, 2, 1, 2]]], e: [[[0, 11, 4, 8], [0, 0, 0, 0]]] },
  { c: [[[0, 4, 5, 1], [2, 1, 2, 1]]], e: [[[1, 8, 5, 9], [1, 1, 1, 1]]] },
  { c: [[[4, 7, 6, 5], [0, 0, 0, 0]]], e: [[[4, 7, 6, 5], [0, 0, 0, 0]]] },
  { c: [[[1, 5, 6, 2], [2, 1, 2, 1]]], e: [[[2, 9, 6, 10], [0, 0, 0, 0]]] },
  { c: [[[2, 6, 7, 3], [2, 1, 2, 1]]], e: [[[3, 10, 7, 11], [1, 1, 1, 1]]] },
];

function basicMove(spec: { c: [number[], number[]][]; e: [number[], number[]][] }): Move {
  const m: Move = { cp: range(8), co: zeros(8), ep: range(12), eo: zeros(12) };
  for (const [cycle, delta] of spec.c) {
    for (let k = 0; k < cycle.length; k++) {
      const from = cycle[k];
      const to = cycle[(k + 1) % cycle.length];
      m.cp[to] = from;
      m.co[to] = delta[k] % 3;
    }
  }
  for (const [cycle, delta] of spec.e) {
    for (let k = 0; k < cycle.length; k++) {
      const from = cycle[k];
      const to = cycle[(k + 1) % cycle.length];
      m.ep[to] = from;
      m.eo[to] = delta[k] % 2;
    }
  }
  return m;
}

function applyMove(s: State, m: Move): State {
  const cp = zeros(8), co = zeros(8), ep = zeros(12), eo = zeros(12);
  for (let to = 0; to < 8; to++) {
    const from = m.cp[to];
    cp[to] = s.cp[from];
    co[to] = (s.co[from] + m.co[to]) % 3;
  }
  for (let to = 0; to < 12; to++) {
    const from = m.ep[to];
    ep[to] = s.ep[from];
    eo[to] = (s.eo[from] + m.eo[to]) % 2;
  }
  return { cp, co, ep, eo };
}

const solvedState = (): State => ({ cp: range(8), co: zeros(8), ep: range(12), eo: zeros(12) });

function parseFacelets(text: string): State | null {
  const s = text.trim();
  if (!/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = solvedState();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const key = s[CORNER_FACELET[i][ori]] + s[CORNER_FACELET[i][(ori + 1) % 3]] + s[CORNER_FACELET[i][(ori + 2) % 3]];
    const id = CORNER_ID.get(key);
    if (id === undefined) return null;
    c.cp[i] = id;
    c.co[i] = ori;
  }
  const seenC = new Set(c.cp);
  if (seenC.size !== 8) return null;
  const seenE = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let id = EDGE_ID.get(a + b);
    let o = 0;
    if (id === undefined) {
      id = EDGE_ID.get(b + a);
      o = 1;
    }
    if (id === undefined || seenE.has(id)) return null;
    seenE.add(id);
    c.ep[i] = id;
    c.eo[i] = o;
  }
  return c;
}

const N_TWIST = 2187;
const N_FLIP = 2048;
const N_SLICE = 495;
const N_CP = 40320;
const N_E8 = 40320;
const N_SLICE4 = 24;
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const P2 = new Int8Array(18).fill(-1);
MOVES2.forEach((m, i) => { P2[m] = i; });

const faceOf = (m: number) => (m / 3) | 0;
const okNext = (last: number, face: number) => last === 6 || (face !== last && !(last >= 3 && face === last - 3));

const NEXT1: Int8Array[] = [];
const NEXT2: Int8Array[] = [];
for (let last = 0; last < 7; last++) {
  const a: number[] = [], b: number[] = [];
  for (let m = 0; m < 18; m++) if (okNext(last, faceOf(m))) a.push(m);
  for (const m of MOVES2) if (okNext(last, faceOf(m))) b.push(m);
  NEXT1.push(Int8Array.from(a));
  NEXT2.push(Int8Array.from(b));
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
function rankPerm(p: number[]): number {
  const n = p.length;
  let code = 0;
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) k++;
    code = code * (n - i) + k;
  }
  return code;
}
function unrankPerm(idx: number, n: number, out: number[]): void {
  const rem = range(n);
  let x = idx;
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const d = (x / f) | 0;
    x %= f;
    out[i] = rem.splice(d, 1)[0];
  }
}

let MOVES: Move[] = [];
let twistMove = new Int32Array(0);
let flipMove = new Int32Array(0);
let sliceMove = new Int32Array(0);
let cpMove = new Int32Array(0);
let e8Move = new Int32Array(0);
let s4Move = new Int32Array(0);
let twistDist = new Uint8Array(0);
let flipDist = new Uint8Array(0);
let sliceDist = new Uint8Array(0);
let stDist = new Uint8Array(0);
let sfDist = new Uint8Array(0);
let cpDist = new Uint8Array(0);
let e8Dist = new Uint8Array(0);
let s4Dist = new Uint8Array(0);
let cpS4Dist = new Uint8Array(0);
let e8S4Dist = new Uint8Array(0);
let tfDist = new Uint8Array(0);
let SLICE_GOAL = 0;
let maskRank = new Int32Array(0);
let ready = false;

function rankTwist(co: number[]): number {
  let v = 0;
  for (let i = 0; i < 7; i++) v = 3 * v + co[i];
  return v;
}
function unrankTwist(idx: number, out: number[]): void {
  let x = idx;
  for (let i = 6; i >= 0; i--) {
    out[i] = x % 3;
    x = (x / 3) | 0;
  }
  let s = 0;
  for (let i = 0; i < 7; i++) s += out[i];
  out[7] = (3 - (s % 3)) % 3;
}
function rankFlip(eo: number[]): number {
  let v = 0;
  for (let i = 0; i < 11; i++) v = 2 * v + eo[i];
  return v;
}
function unrankFlip(idx: number, out: number[]): void {
  let x = idx;
  for (let i = 10; i >= 0; i--) {
    out[i] = x & 1;
    x >>= 1;
  }
  let s = 0;
  for (let i = 0; i < 11; i++) s += out[i];
  out[11] = s & 1;
}
function edgeSliceMask(ep: number[]): number {
  let mask = 0;
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) mask |= 1 << i;
  return mask;
}

function bfsLinear(size: number, start: number, table: Int32Array, stride: number): Uint8Array {
  const dist = new Uint8Array(size).fill(255);
  const q = new Int32Array(size);
  let h = 0, t = 0;
  dist[start] = 0;
  q[t++] = start;
  while (h < t) {
    const s = q[h++];
    const d = dist[s] + 1;
    const base = s * stride;
    for (let m = 0; m < stride; m++) {
      const n = table[base + m];
      if (dist[n] === 255) {
        dist[n] = d;
        q[t++] = n;
        if (t === size) return dist;
      }
    }
  }
  return dist;
}

function bfsPair(aSize: number, bSize: number, a0: number, b0: number, ta: Int32Array, tb: Int32Array, stride: number): Uint8Array {
  const size = aSize * bSize;
  const dist = new Uint8Array(size).fill(255);
  const q = new Int32Array(size);
  let h = 0, t = 0;
  const start = a0 * bSize + b0;
  dist[start] = 0;
  q[t++] = start;
  while (h < t) {
    const s = q[h++];
    const d = dist[s] + 1;
    const a = (s / bSize) | 0;
    const b = s - a * bSize;
    const ba = a * stride;
    const bb = b * stride;
    for (let m = 0; m < stride; m++) {
      const na = ta[ba + m];
      const nb = tb[bb + m];
      const n = na * bSize + nb;
      if (dist[n] === 255) {
        dist[n] = d;
        q[t++] = n;
        if (t === size) return dist;
      }
    }
  }
  return dist;
}

function init(): void {
  if (ready) return;
  const basic = BASIC_SPEC.map(basicMove);
  MOVES = [];
  for (let face = 0; face < 6; face++) {
    for (let power = 0; power < 3; power++) {
      let s = solvedState();
      for (let k = 0; k <= power; k++) s = applyMove(s, basic[face]);
      MOVES.push(s);
    }
  }

  twistMove = new Int32Array(N_TWIST * 18);
  flipMove = new Int32Array(N_FLIP * 18);
  const co = zeros(8), nco = zeros(8), eo = zeros(12), neo = zeros(12);
  const p8 = zeros(8), np8 = zeros(8), p4 = zeros(4), np4 = zeros(4);
  for (let i = 0; i < N_TWIST; i++) {
    unrankTwist(i, co);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let to = 0; to < 8; to++) nco[to] = (co[mv.cp[to]] + mv.co[to]) % 3;
      twistMove[i * 18 + m] = rankTwist(nco);
    }
  }
  for (let i = 0; i < N_FLIP; i++) {
    unrankFlip(i, eo);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let to = 0; to < 12; to++) neo[to] = (eo[mv.ep[to]] + mv.eo[to]) % 2;
      flipMove[i * 18 + m] = rankFlip(neo);
    }
  }

  const masks: number[] = [];
  maskRank = new Int32Array(4096).fill(-1);
  for (let mask = 0; mask < 4096; mask++) {
    let bits = 0;
    for (let i = 0; i < 12; i++) if (mask & (1 << i)) bits++;
    if (bits === 4) {
      maskRank[mask] = masks.length;
      masks.push(mask);
    }
  }
  SLICE_GOAL = maskRank[0xf00];
  sliceMove = new Int32Array(N_SLICE * 18);
  for (let i = 0; i < N_SLICE; i++) {
    const mask = masks[i];
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      let nm = 0;
      for (let to = 0; to < 12; to++) if (mask & (1 << mv.ep[to])) nm |= 1 << to;
      sliceMove[i * 18 + m] = maskRank[nm];
    }
  }

  cpMove = new Int32Array(N_CP * 10);
  e8Move = new Int32Array(N_E8 * 10);
  s4Move = new Int32Array(N_SLICE4 * 10);
  for (let i = 0; i < N_CP; i++) {
    unrankPerm(i, 8, p8);
    for (let j = 0; j < 10; j++) {
      const mv = MOVES[MOVES2[j]];
      for (let to = 0; to < 8; to++) np8[to] = p8[mv.cp[to]];
      cpMove[i * 10 + j] = rankPerm(np8);
    }
  }
  for (let i = 0; i < N_E8; i++) {
    unrankPerm(i, 8, p8);
    for (let j = 0; j < 10; j++) {
      const mv = MOVES[MOVES2[j]];
      for (let to = 0; to < 8; to++) {
        const from = mv.ep[to];
        if (from >= 8) throw new Error('phase two edge coordinate crossed the slice');
        np8[to] = p8[from];
      }
      e8Move[i * 10 + j] = rankPerm(np8);
    }
  }
  for (let i = 0; i < N_SLICE4; i++) {
    unrankPerm(i, 4, p4);
    for (let j = 0; j < 10; j++) {
      const mv = MOVES[MOVES2[j]];
      for (let to = 0; to < 4; to++) {
        const from = mv.ep[8 + to];
        if (from < 8) throw new Error('phase two slice coordinate crossed the slice');
        np4[to] = p4[from - 8];
      }
      s4Move[i * 10 + j] = rankPerm(np4);
    }
  }

  twistDist = bfsLinear(N_TWIST, 0, twistMove, 18);
  flipDist = bfsLinear(N_FLIP, 0, flipMove, 18);
  sliceDist = bfsLinear(N_SLICE, SLICE_GOAL, sliceMove, 18);
  stDist = bfsPair(N_TWIST, N_SLICE, 0, SLICE_GOAL, twistMove, sliceMove, 18);
  sfDist = bfsPair(N_FLIP, N_SLICE, 0, SLICE_GOAL, flipMove, sliceMove, 18);
  tfDist = bfsPair(N_TWIST, N_FLIP, 0, 0, twistMove, flipMove, 18);
  cpDist = bfsLinear(N_CP, 0, cpMove, 10);
  e8Dist = bfsLinear(N_E8, 0, e8Move, 10);
  s4Dist = bfsLinear(N_SLICE4, 0, s4Move, 10);
  cpS4Dist = bfsPair(N_CP, N_SLICE4, 0, 0, cpMove, s4Move, 10);
  e8S4Dist = bfsPair(N_E8, N_SLICE4, 0, 0, e8Move, s4Move, 10);
  ready = true;
}

const path = new Int8Array(64);
const ORD = 18;
const ordMove = new Int8Array(64 * ORD);
const ordA = new Int32Array(64 * ORD);
const ordB = new Int32Array(64 * ORD);
const ordC = new Int32Array(64 * ORD);
const ordD = new Int16Array(64 * ORD);
let nodes = 0;
let budget = 0;
let stop = false;
let best: number[] | null = null;
let bestLen = 0;
let goalLen = 0;
let twist0 = 0, flip0 = 0, slice0 = 0;
let initState: State;

const dist1 = (twist: number, flip: number, slice: number) => {
  const a = stDist[twist * N_SLICE + slice];
  const b = sfDist[flip * N_SLICE + slice];
  const c = tfDist[twist * N_FLIP + flip];
  return a > b ? (a > c ? a : c) : (b > c ? b : c);
};
const dist2 = (cp: number, e8: number, s4: number) => Math.max(cpS4Dist[cp * N_SLICE4 + s4], e8S4Dist[e8 * N_SLICE4 + s4], cpDist[cp], e8Dist[e8], s4Dist[s4]);

function phase2(depth: number, togo: number, cp: number, e8: number, s4: number, last: number): boolean {
  if (++nodes > budget) {
    stop = true;
    return false;
  }
  const d = dist2(cp, e8, s4);
  if (togo === 0) return d === 0;
  if (d > togo) return false;
  const next = NEXT2[last];
  const base = depth * ORD;
  let n = 0;
  for (let k = 0; k < next.length; k++) {
    const m = next[k];
    const j = P2[m];
    const c = cpMove[cp * 10 + j];
    const e = e8Move[e8 * 10 + j];
    const s4n = s4Move[s4 * 10 + j];
    let d = cpS4Dist[c * N_SLICE4 + s4n];
    const d2 = e8S4Dist[e * N_SLICE4 + s4n];
    if (d2 > d) d = d2;
    const dc = cpDist[c];
    if (dc > d) d = dc;
    const de = e8Dist[e];
    if (de > d) d = de;
    const ds = s4Dist[s4n];
    if (ds > d) d = ds;
    if (d > togo - 1) continue;
    const o = base + n++;
    ordMove[o] = m;
    ordA[o] = c;
    ordB[o] = e;
    ordC[o] = s4n;
    ordD[o] = d;
  }
  for (let a = 1; a < n; a++) {
    const o = base + a;
    const m = ordMove[o], c = ordA[o], e = ordB[o], s4n = ordC[o], d = ordD[o];
    let b = a - 1;
    while (b >= 0 && ordD[base + b] > d) {
      const p = base + b;
      ordMove[p + 1] = ordMove[p]; ordA[p + 1] = ordA[p]; ordB[p + 1] = ordB[p]; ordC[p + 1] = ordC[p]; ordD[p + 1] = ordD[p];
      b--;
    }
    const p = base + b + 1;
    ordMove[p] = m; ordA[p] = c; ordB[p] = e; ordC[p] = s4n; ordD[p] = d;
  }
  for (let k = 0; k < n; k++) {
    const o = base + k;
    const m = ordMove[o];
    path[depth] = m;
    if (phase2(depth + 1, togo - 1, ordA[o], ordB[o], ordC[o], faceOf(m))) return true;
    if (stop) return false;
  }
  return false;
}

function startPhase2(d1: number): void {
  let s = initState;
  for (let i = 0; i < d1; i++) s = applyMove(s, MOVES[path[i]]);
  for (let i = 0; i < 8; i++) if (s.co[i] !== 0) return;
  for (let i = 0; i < 12; i++) if (s.eo[i] !== 0) return;
  const cp = zeros(8), e8 = zeros(8), s4 = zeros(4);
  for (let i = 0; i < 8; i++) cp[i] = s.cp[i];
  for (let i = 0; i < 8; i++) {
    if (s.ep[i] >= 8) return;
    e8[i] = s.ep[i];
  }
  for (let i = 0; i < 4; i++) {
    if (s.ep[8 + i] < 8) return;
    s4[i] = s.ep[8 + i] - 8;
  }
  const ci = rankPerm(cp), ei = rankPerm(e8), si = rankPerm(s4);
  const last = d1 === 0 ? 6 : faceOf(path[d1 - 1]);
  const dmin = dist2(ci, ei, si);
  for (let d2 = dmin; d1 + d2 < bestLen; d2++) {
    if (phase2(d1, d2, ci, ei, si, last)) {
      best = Array.from(path.subarray(0, d1 + d2));
      bestLen = d1 + d2;
      if (bestLen <= goalLen) stop = true;
      return;
    }
    if (stop) return;
  }
}

function phase1(depth: number, togo: number, twist: number, flip: number, slice: number, last: number, need: number): void {
  if (++nodes > budget) {
    stop = true;
    return;
  }
  if (need > togo) return;
  if (togo === 0) {
    if (need === 0) startPhase2(depth);
    return;
  }
  const next = NEXT1[last];
  const base = depth * ORD;
  let n = 0;
  for (let k = 0; k < next.length; k++) {
    const m = next[k];
    const t = twistMove[twist * 18 + m];
    const f = flipMove[flip * 18 + m];
    const s = sliceMove[slice * 18 + m];
    const st = stDist[t * N_SLICE + s];
    const sf = sfDist[f * N_SLICE + s];
    let need2 = st > sf ? st : sf;
    if (need2 > togo - 1) continue;
    const tf = tfDist[t * N_FLIP + f];
    if (tf > need2) need2 = tf;
    if (need2 > togo - 1) continue;
    const o = base + n++;
    ordMove[o] = m;
    ordA[o] = t;
    ordB[o] = f;
    ordC[o] = s;
    ordD[o] = need2;
  }
  for (let a = 1; a < n; a++) {
    const o = base + a;
    const m = ordMove[o], t = ordA[o], f = ordB[o], s = ordC[o], d = ordD[o];
    let b = a - 1;
    while (b >= 0 && ordD[base + b] > d) {
      const p = base + b;
      ordMove[p + 1] = ordMove[p]; ordA[p + 1] = ordA[p]; ordB[p + 1] = ordB[p]; ordC[p + 1] = ordC[p]; ordD[p + 1] = ordD[p];
      b--;
    }
    const p = base + b + 1;
    ordMove[p] = m; ordA[p] = t; ordB[p] = f; ordC[p] = s; ordD[p] = d;
  }
  for (let k = 0; k < n; k++) {
    const o = base + k;
    const m = ordMove[o];
    path[depth] = m;
    phase1(depth + 1, togo - 1, ordA[o], ordB[o], ordC[o], faceOf(m), ordD[o]);
    if (stop) return;
  }
}

function searchBounded(maxLength: number, nodeBudget: number, goal: number): number[] | null {
  nodes = 0;
  budget = nodeBudget;
  stop = false;
  best = null;
  bestLen = maxLength + 1;
  goalLen = goal;
  for (let d1 = 0; d1 < bestLen && !stop; d1++) {
    phase1(0, d1, twist0, flip0, slice0, 6, dist1(twist0, flip0, slice0));
  }
  return best;
}

function solveCube(s: State, maxLength: number, budget: number, goal: number): number[] | null {
  initState = s;
  twist0 = rankTwist(s.co);
  flip0 = rankFlip(s.eo);
  slice0 = maskRank[edgeSliceMask(s.ep)];
  return searchBounded(maxLength, budget, goal);
}

function moveName(m: number): string {
  return FACES[faceOf(m)] + (m % 3 === 0 ? '' : m % 3 === 1 ? '2' : "'");
}

init();
const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const ids = readdirSync(I).sort();
const states: State[] = [];
for (const id of ids) {
  const cube = parseFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8'));
  if (cube === null) throw new Error(id + '/cube.txt names no cube');
  states.push(cube);
}

const POOL = 34000000;
const CAP0 = 4000000;
const sols: number[][] = new Array(ids.length);
const p1nodes = new Array(ids.length).fill(0);
let spent = 0;

for (let i = 0; i < ids.length; i++) {
  let b = Math.floor((POOL - spent) / (ids.length - i));
  if (b > CAP0) b = CAP0;
  let sol = solveCube(states[i], 20, b, 20);
  let used = nodes;
  if (sol === null) {
    sol = solveCube(states[i], 20, 8000000, 20);
    used += nodes;
  }
  if (sol === null) {
    sol = solveCube(states[i], 22, 16000000, 22);
    used += nodes;
  }
  if (sol === null) sol = [];
  sols[i] = sol;
  spent += used;
  p1nodes[i] = used;
}

const dead = new Array(ids.length).fill(0);
for (;;) {
  const cand: number[] = [];
  for (let i = 0; i < ids.length; i++) {
    if (sols[i].length >= 17 && sols[i].length !== dead[i]) cand.push(i);
  }
  if (cand.length === 0 || spent >= POOL) break;
  cand.sort((a, b) => sols[b].length - sols[a].length || p1nodes[a] - p1nodes[b] || a - b);
  let improved = false;
  for (let k = 0; k < cand.length; k++) {
    if (spent >= POOL) break;
    const i = cand[k];
    const L = sols[i].length;
    const b = Math.floor((POOL - spent) / (cand.length - k));
    if (b <= 0) break;
    const sol = solveCube(states[i], L - 1, b, L - 1);
    spent += nodes;
    if (sol !== null && sol.length < L) {
      sols[i] = sol;
      improved = true;
    } else {
      dead[i] = L;
    }
  }
  if (!improved) break;
}

for (let i = 0; i < ids.length; i++) {
  mkdirSync(join(O, ids[i]), { recursive: true });
  writeFileSync(join(O, ids[i], 'solution.txt'), sols[i].map(moveName).join(' ') + '\n');
}
