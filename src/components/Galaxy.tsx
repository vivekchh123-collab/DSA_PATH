"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import type { Problem } from "./Dashboard";
import {
  GRADES,
  daysBetween,
  intervalLabel,
  schedule,
  type Card,
  type Grade,
} from "@/lib/srs";
import {
  NODES,
  NODE_BY_TOPIC,
  TARGET_POINTS,
  UNLOCK_AT,
  forecast,
  nextDueDate,
  recommended,
  reviewQueue,
  topicMemory,
} from "@/lib/galaxy";

const R = 30; // star size
const CIRC = 2 * Math.PI * (R + 5);
const todayKey = () => new Date().toLocaleDateString("en-CA");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const lcUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;
const ytUrl = (p: Problem) =>
  p.youtube ||
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`leetcode ${p.id} ${p.title}`)}`;
const DIFF: Record<string, string> = {
  Easy: "text-emerald-400",
  Medium: "text-amber-400",
  Hard: "text-rose-400",
};

// a fixed sprinkle of background stars (same every time)
const STARS = (() => {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 70 }, () => ({
    x: rnd() * 900,
    y: rnd() * 700,
    r: 0.6 + rnd() * 1.4,
    o: 0.2 + rnd() * 0.5,
  }));
})();

type Props = {
  open: "map" | "review" | null;
  onClose: () => void;
  problems: Problem[];
  solved: Record<number, string>;
  cards: Record<number, Card>;
  rate: (problemId: number, grade: Grade, today: string) => Promise<void>;
  signedIn: boolean;
  onPickTopic: (topic: string) => void;
};

export default function Galaxy({
  open,
  onClose,
  problems,
  solved,
  cards,
  rate,
  signedIn,
  onPickTopic,
}: Props) {
  const [tab, setTab] = useState<"map" | "review">("map");
  const [sel, setSel] = useState("Arrays");
  const [done, setDone] = useState(0); // reviews finished in this session
  const [limit, setLimit] = useState(15);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  const [reduce, setReduce] = useState(false);
  const today = todayKey();

  const mem = useMemo(
    () => topicMemory(problems, solved, cards, today),
    [problems, solved, cards, today],
  );
  const queue = useMemo(
    () => reviewQueue(problems, solved, cards, today),
    [problems, solved, cards, today],
  );
  const rec = useMemo(() => recommended(mem), [mem]);
  const fc = useMemo(
    () => forecast(problems, solved, cards, today),
    [problems, solved, cards, today],
  );
  const nextDue = useMemo(
    () => nextDueDate(problems, solved, cards),
    [problems, solved, cards],
  );

  const totalSolved = NODES.reduce((s, n) => s + mem[n.topic].solved, 0);
  const avgMemory = totalSolved
    ? NODES.reduce(
        (s, n) => s + mem[n.topic].retention * mem[n.topic].solved,
        0,
      ) / totalSolved
    : 0;

  // when the window opens: pick the tab, select the recommended star, reset the session
  useEffect(() => {
    if (!open) return;
    setTab(open);
    setSel(rec ?? "Arrays");
    setDone(0);
    setLimit(15);
    setError("");
    setLast("");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setReduce(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Escape closes the window, and the page behind does not scroll
  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  const sessionOver = done >= limit && queue.length > 0;
  const current = sessionOver ? undefined : queue[0];

  async function answer(g: Grade) {
    if (!current || busy) return;
    setBusy(true);
    setError("");
    try {
      const preview = schedule(current.card, g, today);
      await rate(current.p.id, g, today);
      setDone((n) => n + 1);
      setLast(
        `${current.p.title}: next review in ${intervalLabel(preview.interval)}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  // keys 1 to 4 rate the card on screen
  const answerRef = useRef(answer);
  useEffect(() => {
    answerRef.current = answer;
  });
  useEffect(() => {
    if (!open || tab !== "review" || !signedIn) return;
    const onKey = (e: KeyboardEvent) => {
      const i = ["1", "2", "3", "4"].indexOf(e.key);
      if (i >= 0) answerRef.current(i as Grade);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, tab, signedIn]);

  if (!open) return null;

  const m = mem[sel] ?? mem["Arrays"];
  const node = NODE_BY_TOPIC[sel] ?? NODES[0];
  const maxFc = Math.max(1, ...fc);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="galaxy-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[95dvh] w-full max-w-4xl space-y-4 overflow-y-auto rounded-t-2xl border border-line bg-ink p-4 sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="galaxy-title" className="text-xl font-bold">
              🌌 Memory Galaxy
            </h2>
            <p className="text-xs text-slate-400">
              Your skills as a star map. A star glows while you remember a topic
              and fades as you forget it.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded border border-line px-2 py-1 text-sm hover:bg-panel"
          >
            ✕
          </button>
        </div>

        <div role="tablist" className="flex gap-1 rounded bg-panel p-1 text-sm">
          {(
            [
              ["map", "🌌 Galaxy"],
              [
                "review",
                `🧠 Review${signedIn && queue.length ? ` (${queue.length})` : ""}`,
              ],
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

        {tab === "map" ? (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-lg border border-line bg-[#0a0d1f]">
              <svg
                viewBox="0 0 900 700"
                width="900"
                height="700"
                role="img"
                aria-label="Map of DSA topics and how well you remember each"
                className="mx-auto block max-w-none"
              >
                <defs>
                  <filter
                    id="glow"
                    x="-60%"
                    y="-60%"
                    width="220%"
                    height="220%"
                  >
                    <feGaussianBlur stdDeviation="7" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {STARS.map((s, i) => (
                  <circle
                    key={i}
                    cx={s.x}
                    cy={s.y}
                    r={s.r}
                    fill="#c9cfe8"
                    opacity={s.o}
                  />
                ))}

                {/* prerequisite lines */}
                {NODES.flatMap((n) =>
                  n.needs.map((r) => {
                    const a = NODE_BY_TOPIC[r];
                    const lit = mem[r].coverage >= UNLOCK_AT;
                    const mx = (a.x + n.x) / 2;
                    return (
                      <path
                        key={`${r}>${n.topic}`}
                        d={`M ${a.x + R + 6} ${a.y} C ${mx} ${a.y}, ${mx} ${n.y}, ${n.x - R - 6} ${n.y}`}
                        fill="none"
                        stroke={lit ? "#7c6cf6" : "#2a3050"}
                        strokeWidth={lit ? 2 : 1.5}
                        strokeOpacity={lit ? 0.85 : 0.8}
                        strokeDasharray={lit ? undefined : "4 5"}
                      />
                    );
                  }),
                )}

                {/* stars */}
                {NODES.map((n) => {
                  const t = mem[n.topic];
                  const isSel = sel === n.topic;
                  return (
                    <g
                      key={n.topic}
                      role="button"
                      tabIndex={0}
                      style={{ cursor: "pointer" }}
                      aria-label={`${n.topic}: memory strength ${pct(t.strength)}, ${t.due} reviews due`}
                      onClick={() => setSel(n.topic)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSel(n.topic);
                        }
                      }}
                    >
                      {rec === n.topic && !reduce && (
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={R + 10}
                          fill="none"
                          stroke="#46a0fa"
                          strokeWidth="2"
                        >
                          <animate
                            attributeName="r"
                            values={`${R + 8};${R + 16};${R + 8}`}
                            dur="2.2s"
                            repeatCount="indefinite"
                          />
                          <animate
                            attributeName="opacity"
                            values="0.9;0.2;0.9"
                            dur="2.2s"
                            repeatCount="indefinite"
                          />
                        </circle>
                      )}
                      {rec === n.topic && reduce && (
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={R + 12}
                          fill="none"
                          stroke="#46a0fa"
                          strokeWidth="2"
                        />
                      )}
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={R + 5}
                        fill="none"
                        stroke="#252b4d"
                        strokeWidth="4"
                      />
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={R + 5}
                        fill="none"
                        stroke="#fb8a4a"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${t.coverage * CIRC} ${CIRC}`}
                        transform={`rotate(-90 ${n.x} ${n.y})`}
                      />
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={R}
                        fill="#10142b"
                        stroke={isSel ? "#ffffff" : "#3a4170"}
                        strokeWidth={isSel ? 2.5 : 1.5}
                      />
                      {t.strength > 0.03 && (
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={R - 3}
                          fill="#fb8a4a"
                          fillOpacity={0.15 + 0.85 * t.strength}
                          filter={t.strength > 0.35 ? "url(#glow)" : undefined}
                        />
                      )}
                      <text
                        x={n.x}
                        y={n.y + 5}
                        textAnchor="middle"
                        fontSize="14"
                        fontWeight="700"
                        fill="#ffffff"
                      >
                        {t.solved ? Math.round(t.strength * 100) : "–"}
                      </text>
                      <text
                        x={n.x}
                        y={n.y + R + 22}
                        textAnchor="middle"
                        fontSize="13"
                        fill="#c9cfe8"
                      >
                        {n.label}
                      </text>
                      {t.due > 0 && (
                        <g>
                          <circle
                            cx={n.x + R - 2}
                            cy={n.y - R + 2}
                            r="11"
                            fill="#f59e0b"
                          />
                          <text
                            x={n.x + R - 2}
                            y={n.y - R + 6.5}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="700"
                            fill="#1a1405"
                          >
                            {t.due > 99 ? "99+" : t.due}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            <p className="text-xs text-slate-400">
              Ring: how much of the foundation you have solved. Glow and number:
              how well you still remember it (an estimate from a forgetting
              curve). Amber badge: reviews due. Blue pulse: the topic to learn
              next. Dashed line: a prerequisite that is not ready yet.
            </p>

            <div className="rounded-lg border border-line bg-panel p-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold">{sel}</h3>
                {rec === sel && (
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs text-sky-300">
                    Recommended next
                  </span>
                )}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-slate-400">Foundation</dt>
                  <dd className="font-semibold">
                    {pct(m.coverage)}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      {m.points}/{TARGET_POINTS} pts
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Memory</dt>
                  <dd className="font-semibold">
                    {m.solved ? pct(m.retention) : "–"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Strength</dt>
                  <dd className="font-semibold">
                    {m.solved ? pct(m.strength) : "–"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Reviews due</dt>
                  <dd className="font-semibold">{m.due}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-slate-400">
                {node.needs.length ? (
                  <>
                    Builds on:{" "}
                    {node.needs.map((r) => (
                      <span
                        key={r}
                        className={`mr-2 ${mem[r].coverage >= UNLOCK_AT ? "text-emerald-400" : "text-slate-500"}`}
                      >
                        {mem[r].coverage >= UNLOCK_AT ? "✓" : "○"}{" "}
                        {NODE_BY_TOPIC[r].label}
                      </span>
                    ))}
                  </>
                ) : (
                  "A good place to start."
                )}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <button
                  onClick={() => {
                    onPickTopic(sel);
                    onClose();
                  }}
                  className="rounded bg-brand px-3 py-2 font-semibold text-white hover:opacity-90"
                >
                  Show {node.label} problems
                </button>
                {m.due > 0 && signedIn && (
                  <button
                    onClick={() => setTab("review")}
                    className="rounded border border-amber-400/60 px-3 py-2 text-amber-300 hover:bg-amber-400/10"
                  >
                    Review now ({queue.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {!signedIn && (
              <div className="rounded-lg border border-line bg-panel p-4 text-sm">
                <p className="mb-3">
                  Spaced review needs an account, so your schedule is saved. It
                  brings each problem you solved back just before you would
                  forget it.
                </p>
                <SignInButton mode="modal">
                  <button className="rounded bg-brand px-3 py-2 font-semibold text-white hover:opacity-90">
                    Sign in
                  </button>
                </SignInButton>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ["Due now", signedIn ? queue.length : 0],
                  ["Solved", totalSolved],
                  ["Avg memory", totalSolved ? pct(avgMemory) : "–"],
                ] as const
              ).map(([l, v]) => (
                <div
                  key={l}
                  className="rounded-lg border border-line bg-panel px-2 py-2"
                >
                  <div className="text-xl font-bold">{v}</div>
                  <div className="text-xs text-slate-400">{l}</div>
                </div>
              ))}
            </div>

            <div>
              <p className="mb-1 text-sm font-semibold">Next 7 days</p>
              <div className="flex h-24 items-end gap-2">
                {fc.map((n, i) => {
                  const [y, mo, d] = today.split("-").map(Number);
                  const label =
                    i === 0
                      ? "Today"
                      : new Date(y, mo - 1, d + i).toLocaleDateString("en-US", {
                          weekday: "short",
                        });
                  return (
                    <div
                      key={i}
                      className="flex flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="text-xs text-slate-400">{n}</span>
                      <div
                        className="w-full rounded-t bg-glow/80"
                        style={{
                          height: `${Math.max(4, (n / maxFc) * 60)}px`,
                          opacity: n ? 1 : 0.25,
                        }}
                      />
                      <span className="text-[10px] text-slate-500">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {signedIn && (
              <>
                {last && (
                  <p role="status" className="text-sm text-emerald-400">
                    ✓ {last}
                  </p>
                )}
                {error && (
                  <p role="alert" className="text-sm text-rose-400">
                    {error}
                  </p>
                )}

                {current ? (
                  <div className="rounded-xl border border-brand/50 bg-brand/10 p-4">
                    <p className="text-xs text-slate-400">
                      Review {done + 1} of{" "}
                      {Math.min(limit, done + queue.length)}
                    </p>
                    <a
                      href={lcUrl(current.p.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 block text-lg font-semibold hover:text-glow"
                    >
                      {current.p.id}. {current.p.title}
                    </a>
                    <p className="text-sm text-slate-400">
                      <span className={DIFF[current.p.difficulty]}>
                        {current.p.difficulty}
                      </span>{" "}
                      · {current.p.topic} · last seen{" "}
                      {daysBetween(current.card.last, today)} days ago · memory
                      about {pct(current.r)}
                    </p>
                    <p className="mt-3 text-sm">
                      Open it and try to solve it again from scratch. How did it
                      go?
                    </p>
                    <div className="mt-2 flex gap-4 text-sm">
                      <a
                        href={lcUrl(current.p.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-glow hover:underline"
                      >
                        Open on LeetCode ↗
                      </a>
                      <a
                        href={ytUrl(current.p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-glow hover:underline"
                      >
                        ▶ Video
                      </a>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {GRADES.map((g) => (
                        <button
                          key={g.g}
                          disabled={busy}
                          onClick={() => answer(g.g)}
                          className="rounded-lg border border-line bg-ink px-2 py-3 text-center text-sm hover:border-glow disabled:opacity-50"
                        >
                          <div className="text-xl">{g.emoji}</div>
                          <div className="font-semibold">{g.label}</div>
                          <div className="text-xs text-slate-400">
                            back in{" "}
                            {intervalLabel(
                              schedule(current.card, g.g, today).interval,
                            )}{" "}
                            · key {g.g + 1}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : sessionOver ? (
                  <div className="rounded-xl border border-line bg-panel p-4 text-center text-sm">
                    <p className="text-lg font-semibold">Session complete 🎉</p>
                    <p className="mt-1 text-slate-400">
                      You reviewed {done} problems. {queue.length} more are
                      waiting.
                    </p>
                    <button
                      onClick={() => setLimit((l) => l + 15)}
                      className="mt-3 rounded bg-brand px-4 py-2 font-semibold text-white hover:opacity-90"
                    >
                      Keep going (+15)
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-line bg-panel p-4 text-center text-sm">
                    <p className="text-lg font-semibold">
                      {totalSolved
                        ? "All caught up! 🎉"
                        : "Nothing to review yet"}
                    </p>
                    <p className="mt-1 text-slate-400">
                      {totalSolved && nextDue
                        ? `Your next review is ${nextDue > today ? `in ${daysBetween(today, nextDue)} day${daysBetween(today, nextDue) === 1 ? "" : "s"}` : "now"}.`
                        : "Solve a problem and its first review appears the next day."}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
