import "server-only";
import { createHmac } from "crypto";
import { db } from "@/lib/supabase";

// Browsers always send Origin on POST. Reject requests that come from another site.
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// A hashed visitor key, so raw IP addresses are never stored
export function clientKey(req: Request) {
  const ip =
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return createHmac("sha256", process.env.CLERK_SECRET_KEY ?? "dev")
    .update(ip)
    .digest("hex")
    .slice(0, 32);
}

// true = allowed, false = too many requests
export async function allow(key: string, max: number, windowSeconds: number) {
  const { data, error } = await db.rpc("rate_limit", {
    p_key: key,
    p_max: max,
    p_window: windowSeconds,
  });
  if (error) {
    console.error("rate_limit:", error.message);
    return true;
  } // if the database is down, keep the site usable
  return data === true;
}

export const tooMany = () =>
  Response.json(
    { error: "Too many requests. Please slow down." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
export const forbidden = () =>
  Response.json({ error: "Forbidden" }, { status: 403 });

// Strip control and text-direction characters, collapse spaces, cap the length
export const clean = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .normalize("NFKC")
        // eslint-disable-next-line no-control-regex
        .replace(
          /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g,
          " ",
        )
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

// A real calendar date (YYYY-MM-DD) between 2020-01-01 and tomorrow
export function validDay(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s)
    return false; // rejects 2026-02-31
  const tomorrow = new Date(Date.now() + 36 * 3600 * 1000)
    .toISOString()
    .slice(0, 10); // allows for time zones
  return s >= "2020-01-01" && s <= tomorrow;
}
