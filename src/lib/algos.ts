// ======================= grid pathfinding =======================
export type Cell = 0 | 1 | 2; // 0 open, 1 wall, 2 mud (costs 5 to enter)
export type PathAlgo = "bfs" | "dfs" | "dijkstra" | "astar";
export const MUD_COST = 5;
export const PATH_ALGOS: { id: PathAlgo; name: string }[] = [
  { id: "bfs", name: "BFS" },
  { id: "dfs", name: "DFS" },
  { id: "dijkstra", name: "Dijkstra" },
  { id: "astar", name: "A*" },
];
export type PathResult = {
  visited: number[];
  path: number[];
  found: boolean;
  cost: number;
};

const stepCost = (g: Cell[], i: number) => (g[i] === 2 ? MUD_COST : 1);

function neighbours(
  i: number,
  cols: number,
  rows: number,
  g: Cell[],
): number[] {
  const x = i % cols;
  const y = (i / cols) | 0;
  const out: number[] = [];
  if (y > 0 && g[i - cols] !== 1) out.push(i - cols);
  if (x < cols - 1 && g[i + 1] !== 1) out.push(i + 1);
  if (y < rows - 1 && g[i + cols] !== 1) out.push(i + cols);
  if (x > 0 && g[i - 1] !== 1) out.push(i - 1);
  return out;
}

class MinHeap {
  private a: number[][] = [];
  get size() {
    return this.a.length;
  }
  private less(x: number[], y: number[]) {
    return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  }
  push(key: number, tie: number, value: number) {
    const a = this.a;
    a.push([key, tie, value]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i], a[p])) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop(): number[] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l], a[m])) m = l;
        if (r < a.length && this.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

export function findPath(
  g: Cell[],
  cols: number,
  rows: number,
  start: number,
  end: number,
  algo: PathAlgo,
): PathResult {
  const n = cols * rows;
  const parent = new Int32Array(n).fill(-1);
  const visited: number[] = [];
  let found = false;

  if (algo === "bfs") {
    const seen = new Uint8Array(n);
    seen[start] = 1;
    const q = [start];
    for (let h = 0; h < q.length; h++) {
      const cur = q[h];
      visited.push(cur);
      if (cur === end) {
        found = true;
        break;
      }
      for (const nb of neighbours(cur, cols, rows, g)) {
        if (!seen[nb]) {
          seen[nb] = 1;
          parent[nb] = cur;
          q.push(nb);
        }
      }
    }
  } else if (algo === "dfs") {
    const seen = new Uint8Array(n);
    const st = [start];
    while (st.length) {
      const cur = st.pop()!;
      if (seen[cur]) continue;
      seen[cur] = 1;
      visited.push(cur);
      if (cur === end) {
        found = true;
        break;
      }
      const nbs = neighbours(cur, cols, rows, g);
      for (let k = nbs.length - 1; k >= 0; k--) {
        if (!seen[nbs[k]]) {
          parent[nbs[k]] = cur;
          st.push(nbs[k]);
        }
      }
    }
  } else {
    // Dijkstra (cheapest path) and A* (Dijkstra plus a guess about how far the end is)
    const dist = new Float64Array(n).fill(Infinity);
    const done = new Uint8Array(n);
    const ex = end % cols,
      ey = (end / cols) | 0;
    const guess = (i: number) =>
      algo === "astar"
        ? Math.abs((i % cols) - ex) + Math.abs(((i / cols) | 0) - ey)
        : 0;
    dist[start] = 0;
    const heap = new MinHeap();
    heap.push(guess(start), 0, start);
    while (heap.size) {
      const cur = heap.pop()[2];
      if (done[cur]) continue;
      done[cur] = 1;
      visited.push(cur);
      if (cur === end) {
        found = true;
        break;
      }
      for (const nb of neighbours(cur, cols, rows, g)) {
        const nd = dist[cur] + stepCost(g, nb);
        if (nd < dist[nb]) {
          dist[nb] = nd;
          parent[nb] = cur;
          const h = guess(nb);
          heap.push(nd + h, h, nb);
        }
      }
    }
  }

  const path: number[] = [];
  let cost = 0;
  if (found) {
    for (let c = end; c !== -1; c = parent[c]) path.push(c);
    path.reverse();
    for (let k = 1; k < path.length; k++) cost += stepCost(g, path[k]);
  }
  return { visited, path, found, cost };
}

export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A random maze (cols and rows must be odd). Some walls are knocked out so there is more than one route.
export function makeMaze(
  cols: number,
  rows: number,
  rnd: () => number = Math.random,
): Cell[] {
  const g: Cell[] = new Array(cols * rows).fill(1);
  const stack: [number, number][] = [[1, 1]];
  g[cols + 1] = 0;
  const dirs: [number, number][] = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const opts = dirs.filter(([dx, dy]) => {
      const nx = x + dx,
        ny = y + dy;
      return (
        nx > 0 &&
        ny > 0 &&
        nx < cols - 1 &&
        ny < rows - 1 &&
        g[ny * cols + nx] === 1
      );
    });
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = opts[Math.floor(rnd() * opts.length)];
    g[(y + dy / 2) * cols + (x + dx / 2)] = 0;
    g[(y + dy) * cols + (x + dx)] = 0;
    stack.push([x + dx, y + dy]);
  }
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      if (g[i] !== 1) continue;
      const sideways =
        x % 2 === 0 && y % 2 === 1 && g[i - 1] === 0 && g[i + 1] === 0;
      const upDown =
        x % 2 === 1 && y % 2 === 0 && g[i - cols] === 0 && g[i + cols] === 0;
      if ((sideways || upDown) && rnd() < 0.12) g[i] = 0;
    }
  }
  return g;
}

// A few round patches of mud on open ground
export function addMud(
  g: Cell[],
  cols: number,
  rows: number,
  protect: number[],
  rnd: () => number = Math.random,
) {
  for (let k = 0; k < 6; k++) {
    const cx = Math.floor(rnd() * cols),
      cy = Math.floor(rnd() * rows),
      r = 2 + Math.floor(rnd() * 2);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const i = y * cols + x;
        if (
          g[i] === 0 &&
          !protect.includes(i) &&
          (x - cx) ** 2 + (y - cy) ** 2 <= r * r &&
          rnd() < 0.9
        )
          g[i] = 2;
      }
    }
  }
}

// ======================= sorting =======================
export type SortAlgo =
  | "bubble"
  | "insertion"
  | "selection"
  | "merge"
  | "quick"
  | "heap";
export const SORT_ALGOS: { id: SortAlgo; name: string; big: string }[] = [
  { id: "bubble", name: "Bubble Sort", big: "O(n²)" },
  { id: "insertion", name: "Insertion Sort", big: "O(n²)" },
  { id: "selection", name: "Selection Sort", big: "O(n²)" },
  { id: "merge", name: "Merge Sort", big: "O(n log n)" },
  { id: "quick", name: "Quick Sort", big: "O(n log n)" },
  { id: "heap", name: "Heap Sort", big: "O(n log n)" },
];
// [0, i, j] compare i and j   [1, i, j] swap i and j   [2, i, v] write value v at i
export type Op = [0 | 1 | 2, number, number];

export function sortOps(input: number[], algo: SortAlgo): Op[] {
  const a = input.slice();
  const n = a.length;
  const ops: Op[] = [];
  const cmp = (i: number, j: number) => {
    ops.push([0, i, j]);
    return a[i] - a[j];
  };
  const swap = (i: number, j: number) => {
    ops.push([1, i, j]);
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  };
  const write = (i: number, v: number) => {
    ops.push([2, i, v]);
    a[i] = v;
  };

  if (algo === "bubble") {
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      for (let j = 0; j < n - i - 1; j++)
        if (cmp(j, j + 1) > 0) {
          swap(j, j + 1);
          swapped = true;
        }
      if (!swapped) break;
    }
  } else if (algo === "insertion") {
    for (let i = 1; i < n; i++)
      for (let j = i; j > 0 && cmp(j - 1, j) > 0; j--) swap(j - 1, j);
  } else if (algo === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) if (cmp(j, m) < 0) m = j;
      if (m !== i) swap(i, m);
    }
  } else if (algo === "merge") {
    const aux = a.slice();
    const ms = (lo: number, hi: number) => {
      if (hi <= lo) return;
      const mid = (lo + hi) >> 1;
      ms(lo, mid);
      ms(mid + 1, hi);
      for (let k = lo; k <= hi; k++) aux[k] = a[k];
      let i = lo,
        j = mid + 1;
      for (let k = lo; k <= hi; k++) {
        if (i > mid) write(k, aux[j++]);
        else if (j > hi) write(k, aux[i++]);
        else {
          ops.push([0, i, j]);
          if (aux[i] <= aux[j]) write(k, aux[i++]);
          else write(k, aux[j++]);
        }
      }
    };
    ms(0, n - 1);
  } else if (algo === "quick") {
    const qs = (lo: number, hi: number) => {
      if (lo >= hi) return;
      let p = lo;
      for (let j = lo; j < hi; j++)
        if (cmp(j, hi) < 0) {
          if (p !== j) swap(p, j);
          p++;
        }
      if (p !== hi) swap(p, hi);
      qs(lo, p - 1);
      qs(p + 1, hi);
    };
    qs(0, n - 1);
  } else {
    const sift = (root: number, end: number) => {
      let r = root;
      for (;;) {
        let c = 2 * r + 1;
        if (c > end) break;
        if (c + 1 <= end && cmp(c, c + 1) < 0) c++;
        if (cmp(r, c) < 0) {
          swap(r, c);
          r = c;
        } else break;
      }
    };
    for (let i = (n >> 1) - 1; i >= 0; i--) sift(i, n - 1);
    for (let end = n - 1; end > 0; end--) {
      swap(0, end);
      sift(0, end - 1);
    }
  }
  return ops;
}

export function applyOp(a: number[], op: Op) {
  if (op[0] === 1) {
    const t = a[op[1]];
    a[op[1]] = a[op[2]];
    a[op[2]] = t;
  } else if (op[0] === 2) a[op[1]] = op[2];
}
