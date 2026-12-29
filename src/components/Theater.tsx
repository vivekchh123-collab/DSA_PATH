"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  PATH_ALGOS,
  SORT_ALGOS,
  addMud,
  applyOp,
  findPath,
  makeMaze,
  sortOps,
  type Cell,
  type Op,
  type PathAlgo,
  type PathResult,
  type SortAlgo,
} from "@/lib/algos";
import TheaterTour, { tourDone } from "@/components/TheaterTour";

const btn =
  "rounded border border-line bg-panel px-3 py-2 text-sm hover:bg-line disabled:opacity-50";
const on = "border-brand bg-brand/20";
// tells the tutorial what the user just did
const say = (action: string) =>
  window.dispatchEvent(new CustomEvent("theater:action", { detail: action }));

/* ============================ PATHFINDING ============================ */
type Tool = "wall" | "mud" | "erase";
type Row = {
  id: PathAlgo;
  name: string;
  found: boolean;
  visited: number;
  steps: number;
  cost: number;
};
type PState = {
  cols: number;
  rows: number;
  cs: number;
  grid: Cell[];
  start: number;
  end: number;
  res: PathResult | null;
  order: Int32Array;
  shown: number;
  pathShown: number;
  drag: "start" | "end" | "paint" | null;
  speed: number;
};

function PathLab() {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const S = useRef<PState | null>(null);
  const [algo, setAlgo] = useState<PathAlgo>("astar");
  const [tool, setTool] = useState<Tool>("wall");
  const [speed, setSpeed] = useState(4);
  const [info, setInfo] = useState(
    "Drag on the board to draw. Drag the green and pink dots to move them.",
  );
  const [table, setTable] = useState<{ rows: Row[]; note: string } | null>(
    null,
  );

  useEffect(() => {
    if (S.current) S.current.speed = speed;
  }, [speed]);

  const finished = (st: PState) =>
    !!st.res &&
    st.shown >= st.res.visited.length &&
    st.pathShown >= st.res.path.length;

  function run(instant: boolean, which: PathAlgo = algo) {
    const st = S.current;
    if (!st) return;
    const res = findPath(st.grid, st.cols, st.rows, st.start, st.end, which);
    st.res = res;
    st.order = new Int32Array(st.cols * st.rows).fill(-1);
    res.visited.forEach((c, i) => {
      st.order[c] = i;
    });
    st.shown = instant ? res.visited.length : 0;
    st.pathShown = instant ? res.path.length : 0;
    const name = PATH_ALGOS.find((a) => a.id === which)?.name ?? "";
    setInfo(
      res.found
        ? `${name}: visited ${res.visited.length} cells, path of ${res.path.length - 1} steps, total cost ${res.cost}`
        : `${name}: no path! It explored ${res.visited.length} cells and ran out of road.`,
    );
  }

  function clearRun() {
    const st = S.current;
    if (!st) return;
    st.res = null;
    st.shown = 0;
    st.pathShown = 0;
    setTable(null);
  }

  // after you change the board: if a result is on screen, recompute it instantly (so it follows your mouse)
  function edited() {
    const st = S.current;
    if (!st) return;
    if (finished(st)) run(true);
    else clearRun();
    setTable(null);
  }

  function fresh(kind: "maze" | "open" | "walls") {
    const st = S.current;
    if (!st) return;
    st.start = st.cols + 1;
    st.end = (st.rows - 2) * st.cols + (st.cols - 2);
    st.grid =
      kind === "maze"
        ? makeMaze(st.cols, st.rows)
        : (Array.from({ length: st.cols * st.rows }, (_, i) =>
            kind === "walls" &&
            i !== st.start &&
            i !== st.end &&
            Math.random() < 0.27
              ? 1
              : 0,
          ) as Cell[]);
    clearRun();
    setInfo(
      kind === "maze"
        ? "A fresh maze. Pick an algorithm to watch it solve it."
        : kind === "walls"
          ? "Random walls. Move the dots, or draw your own."
          : "An empty field. Draw something!",
    );
  }

  function compare() {
    const st = S.current;
    if (!st) return;
    const rows = PATH_ALGOS.map((a) => {
      const r = findPath(st.grid, st.cols, st.rows, st.start, st.end, a.id);
      return {
        id: a.id,
        name: a.name,
        found: r.found,
        visited: r.visited.length,
        steps: Math.max(0, r.path.length - 1),
        cost: r.cost,
      };
    });
    const by = Object.fromEntries(rows.map((r) => [r.id, r])) as Record<
      PathAlgo,
      Row
    >;
    const notes: string[] = [];
    if (!by.bfs.found)
      notes.push(
        "There is no path at all, so every algorithm explores everything it can reach and gives up.",
      );
    else {
      if (by.bfs.cost > by.dijkstra.cost)
        notes.push(
          `BFS takes the fewest steps but pays ${by.bfs.cost}; Dijkstra finds the cheaper route (${by.dijkstra.cost}) because it understands mud.`,
        );
      if (
        by.astar.cost === by.dijkstra.cost &&
        by.astar.visited < by.dijkstra.visited
      )
        notes.push(
          `A* found the same cheapest route while exploring ${Math.round((1 - by.astar.visited / by.dijkstra.visited) * 100)}% fewer cells.`,
        );
      if (by.dfs.steps > by.bfs.steps)
        notes.push(
          `DFS found a path ${by.dfs.steps - by.bfs.steps} steps longer than the shortest one.`,
        );
    }
    setTable({
      rows,
      note:
        notes.join(" ") ||
        "All four agree on this board. Add mud or walls and compare again.",
    });
  }

  // set up the board and run the animation loop
  useEffect(() => {
    const el = cv.current,
      box = wrap.current;
    const ctx = el?.getContext("2d");
    if (!el || !box || !ctx) return;
    const cols = window.innerWidth < 640 ? 21 : 41,
      rows = 21;
    const cs = Math.max(8, Math.floor(box.clientWidth / cols));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cs * cols,
      H = cs * rows;
    el.width = W * dpr;
    el.height = H * dpr;
    el.style.width = `${W}px`;
    el.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.current = {
      cols,
      rows,
      cs,
      grid: makeMaze(cols, rows),
      start: cols + 1,
      end: (rows - 2) * cols + (cols - 2),
      res: null,
      order: new Int32Array(cols * rows).fill(-1),
      shown: 0,
      pathShown: 0,
      drag: null,
      speed: 4,
    };
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let raf = 0;
    const frame = () => {
      const st = S.current!;
      if (st.res) {
        const per = 2 ** (st.speed - 1);
        if (st.shown < st.res.visited.length)
          st.shown = Math.min(st.res.visited.length, st.shown + per);
        else if (st.pathShown < st.res.path.length)
          st.pathShown = Math.min(st.res.path.length, st.pathShown + 1);
      }
      const total = Math.max(1, st.res?.visited.length ?? 1);
      ctx.fillStyle = "#0a0d1f";
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < cols * rows; i++) {
        const x = (i % cols) * cs,
          y = Math.floor(i / cols) * cs,
          c = st.grid[i];
        ctx.fillStyle = c === 1 ? "#5d679c" : c === 2 ? "#6b4420" : "#10152e";
        ctx.fillRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
        const o = st.order[i];
        if (o >= 0 && o < st.shown && i !== st.start && i !== st.end) {
          const grow = Math.min(1, 0.2 + (st.shown - o) / 7); // new cells pop in
          const pad = (cs * (1 - grow)) / 2 + 0.5;
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = `hsl(${215 + (o / total) * 75} 85% ${c === 2 ? 48 : 58}%)`;
          ctx.fillRect(x + pad, y + pad, cs - 2 * pad, cs - 2 * pad);
          ctx.globalAlpha = 1;
        }
      }
      if (st.res) {
        ctx.fillStyle = "#fb8a4a";
        for (let k = 0; k < st.pathShown; k++) {
          const c = st.res.path[k];
          if (c === st.start || c === st.end) continue;
          ctx.fillRect(
            (c % cols) * cs + 2,
            Math.floor(c / cols) * cs + 2,
            cs - 4,
            cs - 4,
          );
        }
      }
      for (const [c, col] of [
        [st.start, "#34d399"],
        [st.end, "#fb7185"],
      ] as const) {
        ctx.beginPath();
        ctx.arc(
          (c % cols) * cs + cs / 2,
          Math.floor(c / cols) * cs + cs / 2,
          cs * 0.38,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = col;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const kick = window.setTimeout(() => run(reduce, "astar"), 500); // solve the first maze by itself
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(kick);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cellAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = S.current;
    if (!st) return -1;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * st.cols);
    const y = Math.floor(((e.clientY - r.top) / r.height) * st.rows);
    return x < 0 || y < 0 || x >= st.cols || y >= st.rows
      ? -1
      : y * st.cols + x;
  };
  const paint = (i: number) => {
    const st = S.current!;
    if (i === st.start || i === st.end) return;
    const v: Cell = tool === "wall" ? 1 : tool === "mud" ? 2 : 0;
    if (st.grid[i] === v) return;
    st.grid[i] = v;
    edited();
    say("paint");
  };
  const move = (i: number) => {
    const st = S.current!;
    if (st.grid[i] === 1 || i === st.start || i === st.end) return;
    if (st.drag === "start") {
      st.start = i;
      edited();
      say("move");
    } else if (st.drag === "end") {
      st.end = i;
      edited();
      say("move");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          data-tour="algos"
          className="flex flex-wrap items-center gap-2 rounded-lg p-1"
        >
          {PATH_ALGOS.map((a) => (
            <button
              key={a.id}
              className={`${btn} ${algo === a.id ? on : ""}`}
              onClick={() => {
                setAlgo(a.id);
                run(false, a.id);
                say("algo");
              }}
            >
              {a.name}
            </button>
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <div
          data-tour="tools"
          className="flex flex-wrap items-center gap-2 rounded-lg p-1"
        >
          {(
            [
              ["wall", "🧱 Wall"],
              ["mud", "🟫 Mud"],
              ["erase", "🧽 Erase"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              data-tour={k === "mud" ? "mud" : undefined}
              className={`${btn} ${tool === k ? on : ""}`}
              onClick={() => {
                setTool(k);
                if (k === "mud") say("mud");
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div ref={wrap} data-tour="board" className="w-full rounded-lg">
        <canvas
          ref={cv}
          aria-label="Pathfinding board. Draw walls with the mouse or your finger."
          className="mx-auto block touch-none rounded-lg border border-line"
          onPointerDown={(e) => {
            const i = cellAt(e),
              st = S.current;
            if (i < 0 || !st) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            if (i === st.start) st.drag = "start";
            else if (i === st.end) st.drag = "end";
            else {
              st.drag = "paint";
              paint(i);
            }
          }}
          onPointerMove={(e) => {
            const st = S.current;
            if (!st || !st.drag) return;
            const i = cellAt(e);
            if (i < 0) return;
            if (st.drag === "paint") paint(i);
            else move(i);
          }}
          onPointerUp={() => {
            if (S.current) S.current.drag = null;
          }}
          onPointerCancel={() => {
            if (S.current) S.current.drag = null;
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className={`${btn} bg-brand/30`} onClick={() => run(false)}>
          ▶ Visualize
        </button>
        <button className={btn} onClick={() => fresh("maze")}>
          🌀 Maze
        </button>
        <button className={btn} onClick={() => fresh("walls")}>
          🧱 Random walls
        </button>
        <button
          data-tour="mud"
          className={btn}
          onClick={() => {
            const st = S.current;
            if (st) {
              addMud(st.grid, st.cols, st.rows, [st.start, st.end]);
              edited();
              say("mud");
            }
          }}
        >
          🟫 Add mud
        </button>
        <button className={btn} onClick={() => fresh("open")}>
          🧹 Clear
        </button>
        <button
          data-tour="compare"
          className={`${btn} border-glow/60 text-glow`}
          onClick={() => {
            compare();
            say("compare");
          }}
        >
          ⚔ Compare all
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-400">
          Speed
          <input
            type="range"
            min={1}
            max={8}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Animation speed"
          />
        </label>
      </div>

      <p role="status" className="text-sm text-slate-200">
        {info}
      </p>
      <p className="text-xs text-slate-500">
        🟩 start · 🟥 goal · 🟫 mud costs {5} to cross (open ground costs 1).
        Drag the dots after a run: the result follows you live.
      </p>

      {table && (
        <div className="rounded-lg border border-line bg-panel p-3">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="py-1">Algorithm</th>
                <th>Cells explored</th>
                <th>Steps</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="py-1 font-semibold">{r.name}</td>
                  <td
                    className={
                      r.visited ===
                      Math.min(...table.rows.map((x) => x.visited))
                        ? "text-emerald-400"
                        : ""
                    }
                  >
                    {r.visited}
                  </td>
                  <td>{r.found ? r.steps : "–"}</td>
                  <td
                    className={
                      r.found &&
                      r.cost ===
                        Math.min(
                          ...table.rows
                            .filter((x) => x.found)
                            .map((x) => x.cost),
                        )
                        ? "text-emerald-400"
                        : ""
                    }
                  >
                    {r.found ? r.cost : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-sm text-slate-300">{table.note}</p>
        </div>
      )}
    </div>
  );
}

/* ============================ SORTING RACE ============================ */
type Racer = {
  arr: number[];
  ops: Op[];
  i: number;
  cmp: number;
  wr: number;
  hi: [number, number] | null;
  hot: boolean;
  done: boolean;
};
type Race = { data: number[]; r: [Racer, Racer]; running: boolean; n: number };
const PER_FRAME = [1, 2, 3, 5, 8, 13, 21, 34];

function shuffled(n: number) {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const makeRacer = (data: number[], algo: SortAlgo): Racer => ({
  arr: data.slice(),
  ops: sortOps(data, algo),
  i: 0,
  cmp: 0,
  wr: 0,
  hi: null,
  hot: false,
  done: false,
});
const algoName = (id: SortAlgo) =>
  SORT_ALGOS.find((a) => a.id === id)?.name ?? id;

function drawBars(el: HTMLCanvasElement | null, r: Racer, n: number) {
  const ctx = el?.getContext("2d");
  if (!el || !ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = el.clientWidth,
    h = el.clientHeight;
  if (el.width !== Math.round(w * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0a0d1f";
  ctx.fillRect(0, 0, w, h);
  const bw = w / n;
  for (let k = 0; k < n; k++) {
    const v = r.arr[k],
      bh = (v / n) * (h - 6);
    let col = `hsl(${215 - (v / n) * 185} 80% 58%)`;
    if (r.done) col = "#34d399";
    else if (r.hi && (k === r.hi[0] || k === r.hi[1]))
      col = r.hot ? "#fb8a4a" : "#ffffff";
    ctx.fillStyle = col;
    ctx.fillRect(k * bw + 0.5, h - bh, Math.max(1, bw - 1), bh);
  }
}

// a short beep: higher value = higher pitch, left racer in the left ear, right racer in the right
function tone(ctx: AudioContext, pan: number, v: number, n: number) {
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime;
  o.type = "triangle";
  o.frequency.value = 180 * Math.pow(2, (v / n) * 3.2);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g);
  if (typeof ctx.createStereoPanner === "function") {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(ctx.destination);
  } else g.connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.08);
}

function SortLab() {
  const c0 = useRef<HTMLCanvasElement>(null);
  const c1 = useRef<HTMLCanvasElement>(null);
  const race = useRef<Race | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const raf = useRef(0);
  const [a0, setA0] = useState<SortAlgo>("bubble");
  const [a1, setA1] = useState<SortAlgo>("quick");
  const [n, setN] = useState(() => (window.innerWidth < 640 ? 32 : 64));
  const [speed, setSpeed] = useState(4);
  const [sound, setSound] = useState(false);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState(
    "Pick two algorithms and press Start. Turn on sound to hear the race in stereo.",
  );
  const [stat, setStat] = useState<[string, string]>(["", ""]);
  const speedRef = useRef(speed);
  const soundRef = useRef(sound);
  useEffect(() => {
    speedRef.current = speed;
    soundRef.current = sound;
  }, [speed, sound]);

  const label = (r: Racer) => `${r.cmp} comparisons · ${r.wr} writes`;

  const prepare = useCallback(
    (freshData: boolean) => {
      cancelAnimationFrame(raf.current);
      const data =
        freshData || !race.current || race.current.n !== n
          ? shuffled(n)
          : race.current.data;
      const R: Race = {
        data,
        r: [makeRacer(data, a0), makeRacer(data, a1)],
        running: false,
        n,
      };
      race.current = R;
      setRunning(false);
      setMsg(
        "Pick two algorithms and press Start. Turn on sound to hear the race in stereo.",
      );
      setStat([label(R.r[0]), label(R.r[1])]);
      drawBars(c0.current, R.r[0], n);
      drawBars(c1.current, R.r[1], n);
    },
    [n, a0, a1],
  );

  useEffect(() => {
    prepare(true);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    prepare(false);
  }, [a0, a1]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      audio.current?.close().catch(() => {});
    },
    [],
  );

  const start = () => {
    prepare(false);
    const R = race.current!;
    R.running = true;
    setRunning(true);
    setMsg("Racing…");
    say("start");
    if (soundRef.current && !audio.current) audio.current = new AudioContext();
    let frame = 0;
    const loop = () => {
      if (!R.running) return;
      frame++;
      const per = PER_FRAME[speedRef.current - 1];
      for (let t = 0; t < per; t++) {
        R.r.forEach((r) => {
          if (r.done) return;
          if (r.i >= r.ops.length) {
            r.done = true;
            return;
          }
          const op = r.ops[r.i++];
          applyOp(r.arr, op);
          if (op[0] === 0) r.cmp++;
          else r.wr += op[0] === 1 ? 2 : 1;
          r.hi = [op[1], op[0] === 2 ? op[1] : op[2]];
          r.hot = op[0] !== 0;
          if (r.i >= r.ops.length) r.done = true;
        });
      }
      if (soundRef.current && audio.current) {
        R.r.forEach((r, idx) => {
          if (!r.done && r.hi)
            tone(audio.current!, idx ? 0.7 : -0.7, r.arr[r.hi[0]], R.n);
        });
      }
      drawBars(c0.current, R.r[0], R.n);
      drawBars(c1.current, R.r[1], R.n);
      if (frame % 3 === 0) setStat([label(R.r[0]), label(R.r[1])]);
      if (R.r[0].done && R.r[1].done) {
        R.running = false;
        setRunning(false);
        setStat([label(R.r[0]), label(R.r[1])]);
        const o0 = R.r[0].ops.length,
          o1 = R.r[1].ops.length;
        const win = o0 < o1 ? a0 : a1,
          lo = Math.min(o0, o1),
          hi = Math.max(o0, o1);
        setMsg(
          o0 === o1
            ? "A tie! Both needed the same number of steps."
            : `🏁 ${algoName(win)} wins with ${lo} steps against ${hi} (${(hi / lo).toFixed(1)}× fewer).`,
        );
        return;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  };

  const stop = () => {
    if (race.current) race.current.running = false;
    cancelAnimationFrame(raf.current);
    setRunning(false);
    setMsg("Stopped. Press Start to race again on the same numbers.");
  };

  const select = "rounded border border-line bg-ink px-2 py-2 text-sm";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          data-tour="sort-pick"
          className="flex flex-wrap items-center gap-2 rounded-lg p-1"
        >
          <select
            className={select}
            value={a0}
            disabled={running}
            onChange={(e) => {
              setA0(e.target.value as SortAlgo);
              say("pick");
            }}
            aria-label="Left algorithm"
          >
            {SORT_ALGOS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <span className="text-slate-500">vs</span>
          <select
            className={select}
            value={a1}
            disabled={running}
            onChange={(e) => {
              setA1(e.target.value as SortAlgo);
              say("pick");
            }}
            aria-label="Right algorithm"
          >
            {SORT_ALGOS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            className={select}
            value={n}
            disabled={running}
            onChange={(e) => setN(Number(e.target.value))}
            aria-label="Number of bars"
          >
            {[16, 32, 64, 96].map((v) => (
              <option key={v} value={v}>
                {v} bars
              </option>
            ))}
          </select>
        </div>
        <button
          data-tour="sound"
          className={`${btn} ${sound ? on : ""}`}
          aria-pressed={sound}
          onClick={() => {
            const next = !sound;
            setSound(next);
            say("sound");
            if (next && !audio.current) audio.current = new AudioContext();
          }}
        >
          {sound ? "🔊 Sound on" : "🔇 Sound off"}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            [c0, a0, 0],
            [c1, a1, 1],
          ] as const
        ).map(([ref, a, k]) => (
          <div key={k} className="rounded-lg border border-line bg-panel p-2">
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <strong>{algoName(a)}</strong>
              <span className="text-xs text-slate-400">
                {SORT_ALGOS.find((x) => x.id === a)?.big}
              </span>
            </div>
            <canvas
              ref={ref}
              aria-label={`${algoName(a)} bars`}
              className="block h-36 w-full rounded sm:h-52"
            />
            <p className="mt-1 text-xs text-slate-400">{stat[k]}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {running ? (
          <button className={`${btn} bg-rose-500/30`} onClick={stop}>
            ⏹ Stop
          </button>
        ) : (
          <button
            data-tour="start"
            className={`${btn} bg-brand/30`}
            onClick={start}
          >
            🏁 Start race
          </button>
        )}
        <button
          data-tour="shuffle"
          className={btn}
          disabled={running}
          onClick={() => {
            prepare(true);
            say("shuffle");
          }}
        >
          🔀 New numbers
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-400">
          Speed
          <input
            type="range"
            min={1}
            max={8}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Race speed"
          />
        </label>
      </div>
      <p role="status" className="text-sm text-slate-200">
        {msg}
      </p>
    </div>
  );
}

/* ============================ THE WINDOW ============================ */
export default function Theater({
  onClose,
  onReplayIntro,
}: {
  onClose: () => void;
  onReplayIntro: () => void;
}) {
  const [tab, setTab] = useState<"path" | "sort">("path");
  const [tour, setTour] = useState<"path" | "sort" | null>(null);
  const [tourKey, setTourKey] = useState(0);

  // the first time someone opens each tab, the tutorial starts by itself
  useEffect(() => {
    setTour(null);
    if (tourDone(tab)) return;
    const t = window.setTimeout(() => {
      setTourKey((k) => k + 1);
      setTour(tab);
    }, 800);
    return () => window.clearTimeout(t);
  }, [tab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="theater-title"
          onClick={(e) => e.stopPropagation()}
          className={`max-h-[95dvh] w-full max-w-5xl space-y-4 overflow-y-auto rounded-t-2xl border border-line bg-ink p-4 sm:rounded-2xl sm:p-5 ${tour ? "pb-56" : ""}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="theater-title" className="text-xl font-bold">
                🎭 Algorithm Theater
              </h2>
              <p className="text-xs text-slate-400">
                See algorithms think. Everything here runs live in your browser.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setTourKey((k) => k + 1);
                  setTour(tab);
                }}
                className="rounded border border-line px-3 py-1 text-sm hover:bg-panel"
              >
                ❓ Tutorial
              </button>
              <button
                onClick={onReplayIntro}
                className="rounded border border-line px-3 py-1 text-sm hover:bg-panel"
              >
                ✨ Replay intro
              </button>
              <button
                onClick={onClose}
                aria-label="Close"
                className="rounded border border-line px-2 py-1 text-sm hover:bg-panel"
              >
                ✕
              </button>
            </div>
          </div>
          <div
            role="tablist"
            className="flex gap-1 rounded bg-panel p-1 text-sm"
          >
            {(
              [
                ["path", "🧭 Pathfinding"],
                ["sort", "📊 Sorting race"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`flex-1 rounded px-3 py-2 ${tab === k ? "bg-line font-semibold" : "text-slate-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "path" ? <PathLab /> : <SortLab />}
        </div>
      </div>
      {/* outside the dark backdrop, so clicking the tutorial never closes the Theater */}
      {tour && (
        <TheaterTour
          key={`${tour}-${tourKey}`}
          which={tour}
          onEnd={() => setTour(null)}
        />
      )}
    </>
  );
}
