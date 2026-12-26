import { clerkClient } from "@clerk/nextjs/server";
import { db } from "@/lib/supabase";
import {
  allow,
  clientKey,
  forbidden,
  sameOrigin,
  tooMany,
} from "@/lib/security";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let cached: { n: number; at: number } | null = null; // registered count, kept for 60 seconds

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  // 300 per minute per visitor address (a whole college sharing one address still fits)
  if (!(await allow(`ping:${clientKey(req)}`, 300, 60))) return tooMany();

  const body = await req.json().catch(() => null);
  const id = body?.id;
  if (typeof id !== "string" || !UUID.test(id))
    return Response.json({ error: "bad id" }, { status: 400 });

  let visitors: number | null = null;
  let online: number | null = null;
  try {
    const up = await db
      .from("visitors")
      .upsert({ visitor_id: id, last_seen: new Date().toISOString() });
    if (up.error) throw up.error;
    const { data, error } = await db.rpc("site_stats");
    if (error) throw error;
    visitors = Number(data?.[0]?.visitors ?? 0);
    online = Number(data?.[0]?.online ?? 0);
  } catch (e) {
    console.error("ping/supabase:", e);
  }

  if (!cached || Date.now() - cached.at > 60_000) {
    try {
      const clerk = await clerkClient();
      cached = { n: await clerk.users.getCount(), at: Date.now() };
    } catch (e) {
      console.error("ping/clerk:", e);
    }
  }
  return Response.json({ visitors, online, registered: cached?.n ?? null });
}
