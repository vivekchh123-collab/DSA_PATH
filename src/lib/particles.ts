// The engine behind the opening screen: particles that fly together into a logo,
// then a real breadth-first search runs through them.

export type Pt = { x: number; y: number; t: number }; // t = 0..1 across the text (for colour)

const STOPS: [number, number, number][] = [
  [70, 160, 250],
  [124, 108, 246],
  [251, 113, 133],
  [251, 138, 74],
];
export function gradientColor(t: number) {
  const k = Math.min(0.999, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.floor(k),
    f = k - i;
  const c = STOPS[i].map((v, j) => Math.round(v + (STOPS[i + 1][j] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Draw the words on an off-screen canvas and keep a point for every few pixels of ink
export function sampleText(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lines: string[],
  maxCount: number,
) {
  const fam = 'ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif';
  ctx.clearRect(0, 0, w, h);
  ctx.font = `800 100px ${fam}`;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const size = Math.max(
    24,
    Math.min(((w * 0.84) / widest) * 100, (h * 0.34) / (lines.length * 1.08)),
  );
  ctx.font = `800 ${size}px ${fam}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  const lh = size * 1.08;
  const top = h * 0.33 - (lh * (lines.length - 1)) / 2;
  lines.forEach((l, i) => ctx.fillText(l, w / 2, top + i * lh));
  const data = ctx.getImageData(0, 0, w, h).data;

  for (let step = 3; step < 40; step++) {
    const pts: Pt[] = [];
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step)
        if (data[(y * w + x) * 4 + 3] > 140) pts.push({ x, y, t: 0 });
    }
    if (pts.length <= maxCount) {
      let lo = Infinity,
        hi = -Infinity;
      for (const p of pts) {
        lo = Math.min(lo, p.x);
        hi = Math.max(hi, p.x);
      }
      for (const p of pts) p.t = hi > lo ? (p.x - lo) / (hi - lo) : 0;
      return { pts, step };
    }
  }
  return { pts: [] as Pt[], step: 40 };
}

// Link every point to its nearest neighbours, then join the separate letters so one search can reach all
export function buildGraph(
  pts: { x: number; y: number }[],
  radius: number,
  maxDeg = 5,
): number[][] {
  const n = pts.length;
  const adj: number[][] = pts.map(() => []);
  const grid = new Map<number, number[]>();
  const key = (cx: number, cy: number) => cx * 100003 + cy;
  pts.forEach((p, i) => {
    const k = key(Math.floor(p.x / radius), Math.floor(p.y / radius));
    const cell = grid.get(k);
    if (cell) cell.push(i);
    else grid.set(k, [i]);
  });
  const r2 = radius * radius;
  const link = (i: number, j: number) => {
    if (!adj[i].includes(j)) adj[i].push(j);
    if (!adj[j].includes(i)) adj[j].push(i);
  };
  pts.forEach((p, i) => {
    const cx = Math.floor(p.x / radius),
      cy = Math.floor(p.y / radius);
    const near: [number, number][] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        for (const j of grid.get(key(cx + dx, cy + dy)) ?? []) {
          if (j === i) continue;
          const d = (pts[j].x - p.x) ** 2 + (pts[j].y - p.y) ** 2;
          if (d <= r2) near.push([d, j]);
        }
      }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, j] of near.slice(0, maxDeg)) link(i, j);
  });

  // find the separate pieces (the letters)
  const comp = new Int32Array(n).fill(-1);
  const comps: number[][] = [];
  for (let s = 0; s < n; s++) {
    if (comp[s] >= 0) continue;
    const id = comps.length,
      list = [s];
    comp[s] = id;
    for (let h = 0; h < list.length; h++)
      for (const v of adj[list[h]])
        if (comp[v] < 0) {
          comp[v] = id;
          list.push(v);
        }
    comps.push(list);
  }
  // join neighbouring pieces, left to right, at their closest pair of points
  const order = comps
    .map((c, id) => ({ id, x: c.reduce((s, i) => s + pts[i].x, 0) / c.length }))
    .sort((a, b) => a.x - b.x);
  for (let k = 0; k + 1 < order.length; k++) {
    const A = comps[order[k].id],
      B = comps[order[k + 1].id];
    let best = Infinity,
      bi = A[0],
      bj = B[0];
    for (const i of A)
      for (const j of B) {
        const d = (pts[i].x - pts[j].x) ** 2 + (pts[i].y - pts[j].y) ** 2;
        if (d < best) {
          best = d;
          bi = i;
          bj = j;
        }
      }
    link(bi, bj);
  }
  return adj;
}

export function bfsTree(adj: number[][], src: number) {
  const depth = new Int32Array(adj.length).fill(-1);
  const parent = new Int32Array(adj.length).fill(-1);
  depth[src] = 0;
  const q = [src];
  for (let h = 0; h < q.length; h++) {
    const u = q[h];
    for (const v of adj[u])
      if (depth[v] < 0) {
        depth[v] = depth[u] + 1;
        parent[v] = u;
        q.push(v);
      }
  }
  return { depth, parent, maxDepth: depth[q[q.length - 1]], reached: q.length };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Mouse = { x: number; y: number; on: boolean };
const BUCKETS = 24;

export class Swarm {
  readonly n: number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  tx: Float32Array;
  ty: Float32Array;
  depth: Int32Array;
  parent: Int32Array;
  maxDepth = 0;
  time = 0;
  formed = false;
  waveT = -1;
  private speed = 40;
  private lastWaveEnd = 0;
  private frames = 0;
  private adj: number[][];
  private lists: number[][] = Array.from({ length: BUCKETS }, () => []);
  private bk: Uint8Array;
  private dot: number;
  private colors = Array.from({ length: BUCKETS }, (_, b) =>
    gradientColor((b + 0.5) / BUCKETS),
  );
  private dust: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    o: number;
  }[];

  constructor(
    pts: Pt[],
    readonly step: number,
    readonly w: number,
    readonly h: number,
    private still = false,
  ) {
    const n = (this.n = pts.length);
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.tx = new Float32Array(n);
    this.ty = new Float32Array(n);
    this.depth = new Int32Array(n).fill(-1);
    this.parent = new Int32Array(n).fill(-1);
    this.bk = new Uint8Array(n);
    this.dot = Math.max(1.8, Math.min(3.2, step * 0.45));
    for (let i = 0; i < n; i++) {
      this.tx[i] = pts[i].x;
      this.ty[i] = pts[i].y;
      if (still) {
        this.x[i] = pts[i].x;
        this.y[i] = pts[i].y;
      } else if (Math.random() < 0.4) {
        this.x[i] = Math.random() * w;
        this.y[i] = Math.random() * h;
      } else {
        const a = Math.random() * Math.PI * 2,
          r = Math.max(w, h) * (0.55 + Math.random() * 0.5);
        this.x[i] = w / 2 + Math.cos(a) * r;
        this.y[i] = h / 2 + Math.sin(a) * r * 0.8;
      }
      this.bk[i] = Math.min(BUCKETS - 1, Math.floor(pts[i].t * BUCKETS));
      this.lists[this.bk[i]].push(i);
    }
    this.adj = buildGraph(pts, step * 1.9);
    this.dust = Array.from({ length: 90 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      r: 0.6 + Math.random() * 1.2,
      o: 0.15 + Math.random() * 0.3,
    }));
    if (still) this.formed = true;
  }

  nearest(px: number, py: number) {
    let best = 0,
      bd = Infinity;
    for (let i = 0; i < this.n; i++) {
      const d = (this.x[i] - px) ** 2 + (this.y[i] - py) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  // run a real breadth-first search through the particles, starting at particle `src`
  startWave(src: number) {
    if (!this.n) return;
    const t = bfsTree(this.adj, src);
    this.depth = t.depth;
    this.parent = t.parent;
    this.maxDepth = t.maxDepth;
    this.speed = (t.maxDepth + 1) / 2.4; // the whole logo is covered in about 2.4 seconds
    this.waveT = 0;
  }

  update(dt: number, mouse: Mouse) {
    this.time += dt;
    this.frames++;
    for (const d of this.dust) {
      d.x = (d.x + d.vx * dt + this.w) % this.w;
      d.y = (d.y + d.vy * dt + this.h) % this.h;
    }
    if (!this.still) {
      const pull = smooth(0.35, 1.3, this.time);
      const K = 46 * pull,
        damp = 0.4 + 8.6 * pull;
      const curl = 7 * Math.max(0, 1 - (this.time - 0.3) / 2.4) * pull;
      const R = 90,
        R2 = R * R;
      for (let i = 0; i < this.n; i++) {
        const dx = this.tx[i] - this.x[i],
          dy = this.ty[i] - this.y[i];
        this.vx[i] += (dx * K - dy * curl - this.vx[i] * damp) * dt;
        this.vy[i] += (dy * K + dx * curl - this.vy[i] * damp) * dt;
        if (mouse.on) {
          const mx = this.x[i] - mouse.x,
            my = this.y[i] - mouse.y,
            d2 = mx * mx + my * my;
          if (d2 < R2) {
            const d = Math.sqrt(d2) + 0.001,
              f = 1 - d / R;
            this.vx[i] += (mx / d) * f * f * 1400 * dt;
            this.vy[i] += (my / d) * f * f * 1400 * dt;
          }
        }
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
      }
      if (!this.formed && this.time > 1.2 && this.frames % 8 === 0) {
        let err = 0;
        for (let i = 0; i < this.n; i++)
          err +=
            Math.abs(this.tx[i] - this.x[i]) + Math.abs(this.ty[i] - this.y[i]);
        if (err / Math.max(1, this.n) < 3 || this.time > 5) {
          this.formed = true;
          this.startWave(this.nearest(this.w * 0.12, this.h * 0.33));
        }
      }
    }
    if (this.waveT >= 0) {
      this.waveT += dt;
      if (this.waveT * this.speed > this.maxDepth + this.speed * 1.8) {
        this.waveT = -1;
        this.lastWaveEnd = this.time;
      }
    } else if (this.formed && !this.still && this.time - this.lastWaveEnd > 6) {
      this.startWave(Math.floor(Math.random() * this.n));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const { w, h } = this;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(7,10,24,0.30)"; // leaves a short glowing trail behind moving particles
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#c9cfe8";
    for (const d of this.dust) {
      ctx.globalAlpha = d.o;
      ctx.fillRect(d.x, d.y, d.r, d.r);
    }

    ctx.globalAlpha = 0.85;
    for (let b = 0; b < BUCKETS; b++) {
      ctx.fillStyle = this.colors[b];
      for (const i of this.lists[b])
        ctx.fillRect(
          this.x[i] - this.dot / 2,
          this.y[i] - this.dot / 2,
          this.dot,
          this.dot,
        );
    }

    if (this.waveT >= 0) {
      const level = this.waveT * this.speed;
      const maxEdge = (this.step * 3.2) ** 2; // the jump between two letters is not drawn as a line
      ctx.globalCompositeOperation = "lighter";
      const paths = [new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < this.n; i++) {
        const d = this.depth[i];
        if (d < 0 || d > level) continue;
        const age = (level - d) / this.speed;
        if (age > 1.6) continue;
        const I = Math.exp(-age * 2.2);
        const p = this.parent[i];
        if (p >= 0 && age < 0.9) {
          const ex = this.x[i] - this.x[p],
            ey = this.y[i] - this.y[p];
          if (ex * ex + ey * ey < maxEdge) {
            const pth = paths[I > 0.6 ? 2 : I > 0.3 ? 1 : 0];
            pth.moveTo(this.x[p], this.y[p]);
            pth.lineTo(this.x[i], this.y[i]);
          }
        }
        ctx.fillStyle = I > 0.72 ? "#ffffff" : this.colors[this.bk[i]];
        ctx.globalAlpha = Math.min(1, I * 1.25);
        ctx.beginPath();
        ctx.arc(
          this.x[i],
          this.y[i],
          this.dot * 0.55 + 1.3 * I,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        if (age < 0.25) {
          // a soft halo around the search front
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = this.colors[this.bk[i]];
          ctx.beginPath();
          ctx.arc(this.x[i], this.y[i], this.dot * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = "#9fd0ff";
      ctx.lineWidth = 1;
      [0.2, 0.45, 0.85].forEach((al, k) => {
        ctx.globalAlpha = al;
        ctx.stroke(paths[k]);
      });
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
  }
}
