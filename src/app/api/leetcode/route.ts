import { createHash } from "crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/supabase";
import problems from "@/data/problems.json";
import { allow, forbidden, sameOrigin, tooMany } from "@/lib/security";

const ID_BY_SLUG = new Map(
  (problems as { id: number; slug: string }[]).map((p) => [p.slug, p.id]),
);
const istDay = (ms: number) =>
  new Date(ms + 19800000).toISOString().slice(0, 10);
const codeFor = (id: string) =>
  "dsapath-" + createHash("sha256").update(id).digest("hex").slice(0, 8);
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });

const QUERY = `query($u:String!){
  matchedUser(username:$u){ profile{aboutMe} submitStatsGlobal{acSubmissionNum{difficulty count}} userCalendar{submissionCalendar} }
  recentAcSubmissionList(username:$u,limit:20){ titleSlug timestamp }
}`;

async function leetcode(username: string) {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com",
    },
    body: JSON.stringify({ query: QUERY, variables: { u: username } }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("LeetCode " + res.status);
  return (await res.json()).data;
}

// consecutive active days, ending today or yesterday
function streakOf(calendar: string) {
  const days = new Set(
    Object.keys(JSON.parse(calendar)).map((t) => Math.floor(Number(t) / 86400)),
  );
  let d = Math.floor(Date.now() / 86400000);
  if (!days.has(d)) d--;
  let n = 0;
  while (days.has(d--)) n++;
  return n;
}

// GET ?range=daily|weekly|total
export async function GET(req: Request) {
  const range = new URL(req.url).searchParams.get("range");
  const today = istDay(Date.now());
  const monday = new Date(today);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const since =
    range === "daily"
      ? today
      : range === "weekly"
        ? monday.toISOString().slice(0, 10)
        : null;
  const { data, error } = await db.rpc("leaderboard", { since });
  if (error) return fail("Could not load", 500);

  const { userId } = await auth();
  if (!userId) return Response.json({ rows: data });
  const { data: me } = await db
    .from("lc_accounts")
    .select("username")
    .eq("user_id", userId)
    .maybeSingle();
  return Response.json({
    rows: data,
    me: me?.username ?? null,
    code: codeFor(userId),
  });
}

// POST {username} connects an account; POST {} syncs it
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { userId } = await auth();
  if (!userId) return fail("Sign in first", 401);
  if (!(await allow(`leetcode:${userId}`, 10, 60))) return tooMany();

  const body = await req.json().catch(() => null);
  const { data: saved } = await db
    .from("lc_accounts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  const username: string =
    typeof body?.username === "string"
      ? body.username.trim()
      : (saved?.username ?? "");
  if (!username) return Response.json({ connected: false });
  if (!/^[\w-]{1,40}$/.test(username))
    return fail("That username is not valid");

  const data = await leetcode(username).catch(() => null);
  if (!data) return fail("Could not reach LeetCode. Try again later.", 502);
  const user = data.matchedUser;
  if (!user) return fail("LeetCode user not found");

  const connecting = saved?.username !== username.toLowerCase();
  if (connecting && !user.profile.aboutMe?.includes(codeFor(userId)))
    return fail("Code not found in your LeetCode About Me");

  const count = (d: string) =>
    user.submitStatsGlobal.acSubmissionNum.find(
      (x: { difficulty: string }) => x.difficulty === d,
    )?.count ?? 0;
  const now = {
    easy: count("Easy"),
    medium: count("Medium"),
    hard: count("Hard"),
  };
  const streak = streakOf(user.userCalendar.submissionCalendar);

  if (connecting) {
    // first connect: old solves count in Total only, not in today or this week
    const name = (await currentUser())?.firstName || username;
    const { error } = await db
      .from("lc_accounts")
      .upsert({
        user_id: userId,
        username: username.toLowerCase(),
        name,
        streak,
        ...now,
      });
    if (error) return fail("This LeetCode account is already connected", 409);
  } else {
    // the match on old counts stops two syncs from adding the same points twice
    const { data: updated } = await db
      .from("lc_accounts")
      .update({ ...now, streak })
      .match({
        user_id: userId,
        easy: saved.easy,
        medium: saved.medium,
        hard: saved.hard,
      })
      .select();
    const points =
      Math.max(0, now.easy - saved.easy) +
      3 * Math.max(0, now.medium - saved.medium) +
      5 * Math.max(0, now.hard - saved.hard);
    if (updated?.length && points)
      await db
        .from("lc_points")
        .insert({ user_id: userId, day: istDay(Date.now()), points });
  }

  // tick the recent accepted problems; existing ticks and dates stay as they are
  const ticks = new Map<number, string>();
  for (const s of data.recentAcSubmissionList ?? []) {
    const id = ID_BY_SLUG.get(s.titleSlug);
    if (id && !ticks.has(id)) ticks.set(id, istDay(Number(s.timestamp) * 1000));
  }
  if (ticks.size)
    await db.from("progress").upsert(
      [...ticks].map(([problem_id, solved_on]) => ({
        user_id: userId,
        problem_id,
        solved_on,
      })),
      { onConflict: "user_id,problem_id", ignoreDuplicates: true },
    );
  return Response.json({ connected: true });
}
