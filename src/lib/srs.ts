// Spaced repetition for solved problems: a simplified SM-2 scheduler (the idea behind Anki)
export type Card = { reps: number; interval: number; ease: number; lapses: number; last: string; due: string };
export type Grade = 0 | 1 | 2 | 3; // Forgot, Hard, Good, Easy

export const GRADES: { g: Grade; label: string; emoji: string }[] = [
  { g: 0, label: "Forgot", emoji: "😵" },
  { g: 1, label: "Hard", emoji: "😓" },
  { g: 2, label: "Good", emoji: "🙂" },
  { g: 3, label: "Easy", emoji: "😎" },
];
export const MAX_INTERVAL = 365;

const pad = (n: number) => String(n).padStart(2, "0");
export const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(y, m - 1, d + n); // local-date maths, so time zones cannot shift the day
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
};
export const daysBetween = (a: string, b: string) => {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
};

// A problem you solved but never reviewed: its first review is due the day after you solved it
export const newCard = (solvedOn: string): Card => ({
  reps: 0, interval: 1, ease: 2.5, lapses: 0, last: solvedOn, due: addDays(solvedOn, 1),
});

export function schedule(c: Card, g: Grade, today: string): Card {
  let { reps, interval, ease, lapses } = c;
  if (g === 0) {
    reps = 0; lapses += 1; interval = 1; ease = Math.max(1.3, ease - 0.2);
  } else {
    if (reps === 0) interval = [1, 3, 5][g - 1];
    else if (reps === 1) interval = [3, 6, 9][g - 1];
    else {
      const factor = g === 1 ? 1.2 : g === 2 ? ease : ease * 1.3;
      interval = Math.max(interval + 1, Math.round(interval * factor));
    }
    ease = Math.min(3, Math.max(1.3, ease + (g === 1 ? -0.15 : g === 3 ? 0.15 : 0)));
    reps += 1;
  }
  interval = Math.min(MAX_INTERVAL, interval);
  return { reps, interval, ease, lapses, last: today, due: addDays(today, interval) };
}

// Estimated chance you still remember it: 90% on the due date, falling after that (a forgetting curve)
export function retention(c: Card, today: string) {
  const t = Math.max(0, daysBetween(c.last, today));
  return Math.pow(0.9, t / Math.max(1, c.interval));
}

export const intervalLabel = (d: number) => (d < 30 ? `${d}d` : d < 365 ? `${Math.round(d / 30)}mo` : "1y");