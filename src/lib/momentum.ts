import { TOPICS } from "@/lib/topics";
import type { Problem } from "@/components/Dashboard";

export type Solved = Record<number, string>;
export type Stats = {
  total: number;
  easy: number;
  medium: number;
  hard: number;
  current: number;
  longest: number;
  activeDays: number;
  topics: number;
  allRounder: boolean;
  doneToday: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n)); // local-date maths, so time zones cannot shift the day
};

// Everything the streak card and the badges need, computed from the ticks
export function calcStats(
  solved: Solved,
  byId: Map<number, Problem>,
  today: string,
): Stats {
  const perDay = new Map<string, Set<string>>(); // date -> which difficulties were solved that day
  const topics = new Set<string>();
  let easy = 0,
    medium = 0,
    hard = 0,
    total = 0;

  for (const [idStr, date] of Object.entries(solved)) {
    const p = byId.get(Number(idStr));
    if (!p) continue;
    total++;
    if (p.difficulty === "Easy") easy++;
    else if (p.difficulty === "Medium") medium++;
    else hard++;
    topics.add(p.topic);
    if (!perDay.has(date)) perDay.set(date, new Set());
    perDay.get(date)!.add(p.difficulty);
  }

  const days = [...perDay.keys()].sort();
  let longest = 0,
    run = 0,
    prev = "";
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }

  // the streak is still alive if you solved yesterday but not yet today
  let current = 0;
  let k = perDay.has(today) ? today : addDays(today, -1);
  while (perDay.has(k)) {
    current++;
    k = addDays(k, -1);
  }

  return {
    total,
    easy,
    medium,
    hard,
    current,
    longest,
    activeDays: days.length,
    topics: topics.size,
    allRounder: [...perDay.values()].some((s) => s.size === 3),
    doneToday: perDay.has(today),
  };
}

export type Badge = {
  id: string;
  emoji: string;
  name: string;
  desc: string;
  earned: (s: Stats) => boolean;
};
export const BADGES: Badge[] = [
  {
    id: "first",
    emoji: "🌱",
    name: "First Step",
    desc: "Solve your first problem",
    earned: (s) => s.total >= 1,
  },
  {
    id: "ten",
    emoji: "💪",
    name: "Warming Up",
    desc: "Solve 10 problems",
    earned: (s) => s.total >= 10,
  },
  {
    id: "fifty",
    emoji: "⚡",
    name: "Half Century",
    desc: "Solve 50 problems",
    earned: (s) => s.total >= 50,
  },
  {
    id: "hundred",
    emoji: "💯",
    name: "Centurion",
    desc: "Solve 100 problems",
    earned: (s) => s.total >= 100,
  },
  {
    id: "streak3",
    emoji: "🎯",
    name: "On a Roll",
    desc: "Solve on 3 days in a row",
    earned: (s) => s.longest >= 3,
  },
  {
    id: "streak7",
    emoji: "🗓️",
    name: "Week Warrior",
    desc: "Solve on 7 days in a row",
    earned: (s) => s.longest >= 7,
  },
  {
    id: "streak30",
    emoji: "🚀",
    name: "Unstoppable",
    desc: "Solve on 30 days in a row",
    earned: (s) => s.longest >= 30,
  },
  {
    id: "explorer",
    emoji: "🧭",
    name: "Explorer",
    desc: "Solve in 5 different topics",
    earned: (s) => s.topics >= 5,
  },
  {
    id: "hard5",
    emoji: "🧗",
    name: "Hard Hitter",
    desc: "Solve 5 Hard problems",
    earned: (s) => s.hard >= 5,
  },
  {
    id: "allround",
    emoji: "🌈",
    name: "All-Rounder",
    desc: "Easy, Medium and Hard on one day",
    earned: (s) => s.allRounder,
  },
];
export const earnedIds = (s: Stats) =>
  BADGES.filter((b) => b.earned(s)).map((b) => b.id);

// Same problem for everyone on the same date. Sunday is Hard, Mon to Wed Easy, Thu to Sat Medium.
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const LEVEL_BY_WEEKDAY = [
  "Hard",
  "Easy",
  "Easy",
  "Easy",
  "Medium",
  "Medium",
  "Medium",
]; // Sun..Sat
export function dailyChallenge(
  problems: Problem[],
  today: string,
): Problem | null {
  const [y, m, d] = today.split("-").map(Number);
  const level = LEVEL_BY_WEEKDAY[new Date(y, m - 1, d).getDay()];
  // "Maths" is skipped for now because that bucket also holds SQL and JavaScript questions
  const pool = problems.filter(
    (p) => !p.premium && p.difficulty === level && p.topic !== "Maths",
  );
  return pool.length ? pool[hash(today) % pool.length] : null;
}

// What to solve next: the topic you are viewing, else the topic you have worked on most, else the first topic.
// Inside a topic: Easy, then Medium, then Hard, then by problem number. Premium problems are skipped.
const RANK: Record<string, number> = { Easy: 0, Medium: 1, Hard: 2 };
export function nextUp(
  problems: Problem[],
  solved: Solved,
  topic: string,
): Problem | null {
  const open = (list: Problem[]) =>
    list
      .filter((p) => !solved[p.id] && !p.premium)
      .sort(
        (a, b) => RANK[a.difficulty] - RANK[b.difficulty] || a.id - b.id,
      )[0] ?? null;

  if (topic !== "All") {
    const p = open(problems.filter((x) => x.topic === topic));
    if (p) return p;
  }
  const doneBy: Record<string, number> = {};
  for (const p of problems)
    if (solved[p.id]) doneBy[p.topic] = (doneBy[p.topic] ?? 0) + 1;
  const started = Object.keys(doneBy).sort((a, b) => doneBy[b] - doneBy[a]);
  for (const t of [...started, ...TOPICS]) {
    const p = open(problems.filter((x) => x.topic === t));
    if (p) return p;
  }
  return open(problems);
}
