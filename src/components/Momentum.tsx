"use client";
import { BADGES, earnedIds, type Stats } from "@/lib/momentum";
import type { Problem } from "./Dashboard";

const DIFF: Record<string, string> = {
  Easy: "text-emerald-400",
  Medium: "text-amber-400",
  Hard: "text-rose-400",
};
const lcUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;
const ytUrl = (p: Problem) =>
  p.youtube ||
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`leetcode ${p.id} ${p.title}`)}`;

export default function Momentum({
  stats,
  daily,
  solved,
  signedIn,
  onToggle,
}: {
  stats: Stats;
  daily: Problem | null;
  solved: Record<number, string>;
  signedIn: boolean;
  onToggle: (id: number, at?: { x: number; y: number }) => void;
}) {
  const earned = new Set(earnedIds(stats));
  const nextBadge = BADGES.find((b) => !earned.has(b.id));
  const done = daily ? !!solved[daily.id] : false;

  return (
    <div className="space-y-4">
      {/* streak */}
      <div className="rounded-lg border border-line bg-ink p-3">
        <div className="flex items-center gap-3">
          <span
            className={`text-4xl ${stats.current > 0 ? "" : "opacity-50 grayscale"}`}
            aria-hidden
          >
            🔥
          </span>
          <div>
            <p className="text-2xl font-bold leading-none">
              {stats.current}{" "}
              <span className="text-sm font-normal text-slate-400">
                day streak
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Best: {stats.longest} · Active days: {stats.activeDays} · Solved:{" "}
              {stats.total}
            </p>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          {stats.doneToday
            ? "You’re on track today. See you tomorrow!"
            : stats.current > 0
              ? "Solve one problem today to keep your streak alive."
              : "Solve a problem today to start a streak."}
        </p>
        {!signedIn && (
          <p className="mt-1 text-xs text-glow">
            Sign in to keep your streak and badges.
          </p>
        )}
      </div>

      {/* daily challenge */}
      <div className="rounded-lg border border-brand/50 bg-brand/10 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">
          📅 Daily challenge
        </p>
        {daily ? (
          <>
            <a
              href={lcUrl(daily.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 block text-sm font-semibold hover:text-glow"
            >
              {daily.id}. {daily.title}
            </a>
            <p className="text-xs text-slate-400">
              <span className={DIFF[daily.difficulty]}>{daily.difficulty}</span>{" "}
              · {daily.topic}
            </p>
            <div className="mt-2 flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={done}
                  className="h-5 w-5 accent-[#7c6cf6]"
                  onChange={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    onToggle(daily.id, {
                      x: r.left + r.width / 2,
                      y: r.top + r.height / 2,
                    });
                  }}
                />
                {done ? "Solved" : "Mark solved"}
              </label>
              <a
                href={ytUrl(daily)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-glow hover:underline"
              >
                ▶ Video
              </a>
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm text-slate-400">
            No challenge available today.
          </p>
        )}
      </div>

      {/* badges */}
      <div>
        <p className="mb-2 text-sm font-semibold">
          Badges{" "}
          <span className="font-normal text-slate-400">
            {earned.size} of {BADGES.length}
          </span>
        </p>
        <ul className="grid grid-cols-5 gap-2">
          {BADGES.map((b) => {
            const has = earned.has(b.id);
            return (
              <li
                key={b.id}
                title={`${b.name}: ${b.desc}${has ? " (earned)" : ""}`}
                aria-label={`${b.name}: ${b.desc}${has ? ", earned" : ", locked"}`}
                className={`flex aspect-square flex-col items-center justify-center rounded-lg border text-center ${has ? "border-glow/60 bg-glow/10" : "border-line opacity-40 grayscale"}`}
              >
                <span className="text-2xl" aria-hidden>
                  {b.emoji}
                </span>
                <span className="px-0.5 text-[9px] leading-tight">
                  {b.name}
                </span>
              </li>
            );
          })}
        </ul>
        {nextBadge && (
          <p className="mt-2 text-xs text-slate-400">
            Next badge:{" "}
            <strong className="text-slate-200">
              {nextBadge.emoji} {nextBadge.name}
            </strong>
            , {nextBadge.desc.toLowerCase()}
          </p>
        )}
      </div>
    </div>
  );
}
