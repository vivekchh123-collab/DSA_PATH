import { writeFileSync } from "fs";

const key = process.env.CLERK_SECRET_KEY;
if (!key?.startsWith("sk_live_"))
  throw new Error("Use the production secret key");

const sql = ["begin;"];
for (let offset = 0; ; offset += 500) {
  const res = await fetch(
    `https://api.clerk.com/v1/users?limit=500&offset=${offset}`,
    {
      headers: { Authorization: `Bearer ${key}` },
    },
  );
  if (!res.ok) throw new Error(`Clerk error ${res.status}`);
  const users = await res.json();
  for (const u of users) {
    if (!u.external_id) continue; // not an imported user
    for (const table of ["progress", "reviews", "feedback"])
      sql.push(
        `update ${table} set user_id = '${u.id}' where user_id = '${u.external_id}';`,
      );
  }
  if (users.length < 500) break;
}
sql.push("commit;");
writeFileSync("remap.sql", sql.join("\n"));
console.log(`Wrote ${sql.length - 2} updates to remap.sql`);
