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

// Only real LeetCode problem numbers from your own list are accepted
const VALID_IDS = new Set<number>(
  (problems as { id: number }[]).map((p) => p.id),
);

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ solved: {} });

  const { data, error } = await db
    .from("progress")
    .select("problem_id, solved_on")
    .eq("user_id", userId);
  if (error) {
    console.error("progress GET:", error.message);
    return Response.json({ error: "Could not load progress" }, { status: 500 });
  }
  const solved: Record<number, string> = {};
  for (const r of data ?? []) solved[r.problem_id] = r.solved_on;
  return Response.json({ solved });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { userId } = await auth();
  if (!userId)
    return Response.json({ error: "Sign in first" }, { status: 401 });
  if (!(await allow(`progress:${userId}`, 120, 60))) return tooMany();

  const body = await req.json().catch(() => null);
  const problemId = body?.problemId;
  if (
    !Number.isInteger(problemId) ||
    !VALID_IDS.has(problemId) ||
    typeof body?.solved !== "boolean"
  ) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }

  if (body.solved) {
    if (!validDay(body.solvedOn))
      return Response.json({ error: "bad date" }, { status: 400 });
    const { error } = await db
      .from("progress")
      .upsert(
        { user_id: userId, problem_id: problemId, solved_on: body.solvedOn },
        { onConflict: "user_id,problem_id" },
      );
    if (error) {
      console.error("progress save:", error.message);
      return Response.json({ error: "Could not save" }, { status: 500 });
    }
  } else {
    const { error } = await db
      .from("progress")
      .delete()
      .eq("user_id", userId)
      .eq("problem_id", problemId);
    if (error) {
      console.error("progress delete:", error.message);
      return Response.json({ error: "Could not save" }, { status: 500 });
    }
  }
  return Response.json({ ok: true });
}
