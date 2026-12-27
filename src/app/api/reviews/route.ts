import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/supabase";
import problems from "@/data/problems.json";
import {
  allow,
  forbidden,
  sameOrigin,
  tooMany,
  validDay,
} from "@/lib/security";
import {
  daysBetween,
  newCard,
  schedule,
  type Card,
  type Grade,
} from "@/lib/srs";

const VALID_IDS = new Set<number>(
  (problems as { id: number }[]).map((p) => p.id),
);

type Row = {
  reps: number;
  interval_days: number;
  ease: number;
  lapses: number;
  last_reviewed: string;
  due: string;
};
const COLUMNS = "reps, interval_days, ease, lapses, last_reviewed, due";
const toCard = (r: Row): Card => ({
  reps: r.reps,
  interval: r.interval_days,
  ease: Number(r.ease),
  lapses: r.lapses,
  last: r.last_reviewed,
  due: r.due,
});

// All of this user's saved review cards
export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ cards: {} });

  const { data, error } = await db
    .from("reviews")
    .select(`problem_id, ${COLUMNS}`)
    .eq("user_id", userId);
  if (error) {
    console.error("reviews GET:", error.message);
    return Response.json({ error: "Could not load reviews" }, { status: 500 });
  }
  const cards: Record<number, Card> = {};
  for (const r of data ?? []) cards[r.problem_id] = toCard(r as Row);
  return Response.json({ cards });
}

// Rate one review. The browser sends only the problem and the grade (0 to 3).
// The server works out the new schedule, so nobody can write their own intervals.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { userId } = await auth();
  if (!userId)
    return Response.json({ error: "Sign in first" }, { status: 401 });
  if (!(await allow(`review:${userId}`, 300, 3600))) return tooMany();

  const body = await req.json().catch(() => null);
  const problemId = body?.problemId;
  const grade = body?.grade;
  const today = body?.today;
  if (
    !Number.isInteger(problemId) ||
    !VALID_IDS.has(problemId) ||
    ![0, 1, 2, 3].includes(grade) ||
    !validDay(today)
  ) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  // the user's local date can differ from the server's by at most one day
  if (Math.abs(daysBetween(new Date().toISOString().slice(0, 10), today)) > 1) {
    return Response.json({ error: "bad date" }, { status: 400 });
  }

  const [prog, rev] = await Promise.all([
    db
      .from("progress")
      .select("solved_on")
      .eq("user_id", userId)
      .eq("problem_id", problemId)
      .maybeSingle(),
    db
      .from("reviews")
      .select(COLUMNS)
      .eq("user_id", userId)
      .eq("problem_id", problemId)
      .maybeSingle(),
  ]);
  if (prog.error || rev.error) {
    console.error(
      "reviews POST read:",
      prog.error?.message ?? rev.error?.message,
    );
    return Response.json(
      { error: "Could not save your review." },
      { status: 500 },
    );
  }
  if (!prog.data)
    return Response.json(
      { error: "Solve this problem first." },
      { status: 400 },
    );

  const base = rev.data
    ? toCard(rev.data as Row)
    : newCard(prog.data.solved_on);
  const next = schedule(base, grade as Grade, today);

  const { error } = await db.from("reviews").upsert(
    {
      user_id: userId,
      problem_id: problemId,
      reps: next.reps,
      interval_days: next.interval,
      ease: next.ease,
      lapses: next.lapses,
      last_reviewed: next.last,
      due: next.due,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,problem_id" },
  );
  if (error) {
    console.error("reviews POST save:", error.message);
    return Response.json(
      { error: "Could not save your review." },
      { status: 500 },
    );
  }
  return Response.json({ card: next });
}
