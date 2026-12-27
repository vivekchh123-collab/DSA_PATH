import { daysBetween, newCard, retention, type Card } from "@/lib/srs";
import type { Problem } from "@/components/Dashboard";

export const TARGET_POINTS = 20; // Easy = 1, Medium = 2, Hard = 3 points. 20 points = a solid foundation.
export const UNLOCK_AT = 0.3; // a topic "opens" when its prerequisites are 30% covered
const POINTS: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3 };

export type GNode = {
  topic: string;
  label: string;
  x: number;
  y: number;
  needs: string[];
};
const STR = "Strings (Basic and Medium)";

// The map: left to right is the order to learn. "needs" are the prerequisites.
export const NODES: GNode[] = [
  { topic: "Arrays", label: "Arrays", x: 90, y: 350, needs: [] },
  { topic: "Sorting", label: "Sorting", x: 300, y: 70, needs: ["Arrays"] },
  { topic: "Hashing", label: "Hashing", x: 300, y: 165, needs: ["Arrays"] },
  { topic: STR, label: "Strings", x: 300, y: 260, needs: ["Arrays"] },
  { topic: "Recursion", label: "Recursion", x: 300, y: 355, needs: ["Arrays"] },
  {
    topic: "Linked-List",
    label: "Linked List",
    x: 300,
    y: 450,
    needs: ["Arrays"],
  },
  {
    topic: "Bit Manipulation",
    label: "Bit Manip.",
    x: 300,
    y: 545,
    needs: ["Arrays"],
  },
  { topic: "Maths", label: "Maths", x: 300, y: 640, needs: ["Arrays"] },
  {
    topic: "Binary Search",
    label: "Binary Search",
    x: 550,
    y: 70,
    needs: ["Sorting"],
  },
  {
    topic: "Greedy Algorithms",
    label: "Greedy",
    x: 550,
    y: 160,
    needs: ["Sorting"],
  },
  {
    topic: "Sliding Window / 2 Pointer",
    label: "Sliding Window",
    x: 550,
    y: 250,
    needs: ["Arrays", "Hashing"],
  },
  {
    topic: "Strings (Advanced Algo)",
    label: "Strings Adv.",
    x: 550,
    y: 340,
    needs: [STR, "Hashing"],
  },
  {
    topic: "Binary Trees",
    label: "Binary Trees",
    x: 550,
    y: 430,
    needs: ["Recursion"],
  },
  {
    topic: "Dynamic Programming",
    label: "DP",
    x: 550,
    y: 520,
    needs: ["Recursion", "Arrays"],
  },
  {
    topic: "Stack / Queues",
    label: "Stack / Queue",
    x: 550,
    y: 610,
    needs: ["Linked-List"],
  },
  {
    topic: "Binary Search Trees",
    label: "BST",
    x: 800,
    y: 150,
    needs: ["Binary Trees", "Binary Search"],
  },
  {
    topic: "Heaps",
    label: "Heaps",
    x: 800,
    y: 290,
    needs: ["Binary Trees", "Sorting"],
  },
  {
    topic: "Graphs",
    label: "Graphs",
    x: 800,
    y: 470,
    needs: ["Binary Trees", "Stack / Queues"],
  },
  {
    topic: "Tries",
    label: "Tries",
    x: 800,
    y: 610,
    needs: ["Binary Trees", STR],
  },
];
export const NODE_BY_TOPIC: Record<string, GNode> = Object.fromEntries(
  NODES.map((n) => [n.topic, n]),
);

export type TopicMemory = {
  points: number;
  coverage: number;
  retention: number;
  strength: number;
  solved: number;
  due: number;
};

// coverage = how much of the foundation you solved. retention = how well you still remember it.
// strength = coverage x retention. This is what makes a star glow.
export function topicMemory(
  problems: Problem[],
  solved: Record<number, string>,
  cards: Record<number, Card>,
  today: string,
): Record<string, TopicMemory> {
  const acc: Record<
    string,
    { pts: number; n: number; rsum: number; due: number }
  > = {};
  for (const p of problems) {
    const on = solved[p.id];
    if (!on) continue;
    const c = cards[p.id] ?? newCard(on);
    const a = (acc[p.topic] ??= { pts: 0, n: 0, rsum: 0, due: 0 });
    a.pts += POINTS[p.difficulty] ?? 1;
    a.n++;
    a.rsum += retention(c, today);
    if (c.due <= today) a.due++;
  }
  const out: Record<string, TopicMemory> = {};
  for (const n of NODES) {
    const a = acc[n.topic];
    const coverage = a ? Math.min(1, a.pts / TARGET_POINTS) : 0;
    const ret = a ? a.rsum / a.n : 0;
    out[n.topic] = {
      points: a?.pts ?? 0,
      coverage,
      retention: ret,
      strength: coverage * ret,
      solved: a?.n ?? 0,
      due: a?.due ?? 0,
    };
  }
  return out;
}

// Foundations first: the earliest open topic that is under 60% covered
export function recommended(mem: Record<string, TopicMemory>): string | null {
  const open = NODES.filter(
    (n) =>
      n.needs.every((r) => mem[r].coverage >= UNLOCK_AT) &&
      mem[n.topic].coverage < 1,
  );
  return (
    (open.find((n) => mem[n.topic].coverage < 0.6) ?? open[0])?.topic ?? null
  );
}

export type QueueItem = { p: Problem; card: Card; r: number };
// Everything due, the most forgotten first
export function reviewQueue(
  problems: Problem[],
  solved: Record<number, string>,
  cards: Record<number, Card>,
  today: string,
): QueueItem[] {
  const items: QueueItem[] = [];
  for (const p of problems) {
    const on = solved[p.id];
    if (!on) continue;
    const card = cards[p.id] ?? newCard(on);
    if (card.due <= today) items.push({ p, card, r: retention(card, today) });
  }
  return items.sort((a, b) => a.r - b.r || a.p.id - b.p.id);
}

export function dueCount(
  problems: Problem[],
  solved: Record<number, string>,
  cards: Record<number, Card>,
  today: string,
) {
  let n = 0;
  for (const p of problems) {
    const on = solved[p.id];
    if (on && (cards[p.id] ?? newCard(on)).due <= today) n++;
  }
  return n;
}

// How many reviews fall on each of the next 7 days (today includes anything overdue)
export function forecast(
  problems: Problem[],
  solved: Record<number, string>,
  cards: Record<number, Card>,
  today: string,
  days = 7,
): number[] {
  const out = Array<number>(days).fill(0);
  for (const p of problems) {
    const on = solved[p.id];
    if (!on) continue;
    const c = cards[p.id] ?? newCard(on);
    const idx = c.due <= today ? 0 : daysBetween(today, c.due);
    if (idx < days) out[idx]++;
  }
  return out;
}

export function nextDueDate(
  problems: Problem[],
  solved: Record<number, string>,
  cards: Record<number, Card>,
): string | null {
  let best: string | null = null;
  for (const p of problems) {
    const on = solved[p.id];
    if (!on) continue;
    const d = (cards[p.id] ?? newCard(on)).due;
    if (!best || d < best) best = d;
  }
  return best;
}
