"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ListSkeleton } from "@/components/Skeleton";

type Row = { name: string; username: string; points: number; streak: number };
type Data = { rows: Row[]; me?: string | null; code?: string };

export default function Leaderboard() {
  const [range, setRange] = useState("daily");
  const [data, setData] = useState<Data | null>(null);
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/leetcode?range=${range}`);
    if (res.ok) setData(await res.json());
    else setMessage("Could not load the leaderboard");
  }, [range]);

  const send = useCallback(async (body: object) => {
    const res = await fetch("/api/leetcode", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const out = await res.json().catch(() => ({}));
    setMessage(out.error ?? "");
  }, []);

  useEffect(() => {
    send({}).then(load);
  }, [send, load]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link href="/" className="text-sm text-slate-400 hover:text-white">
        Back to DSA Path
      </Link>
      <h1 className="my-3 text-2xl font-bold">Leaderboard</h1>

      {data?.code && !data.me && (
        <section className="mb-6 rounded-lg border border-line p-4 text-sm">
          <h2 className="mb-2 font-semibold text-white">How to join</h2>
          <ol className="mb-3 list-decimal space-y-1 pl-5">
            <li>
              On LeetCode, open your profile and click{" "}
              <strong>Edit Profile</strong>.
            </li>
            <li>
              Add <code className="select-all text-glow">{data.code}</code> to
              your About Me (ReadMe) and save.
            </li>
            <li>Copy your LeetCode username (not your full name).</li>
            <li>
              Enter the username below and click <strong>Connect</strong>.
            </li>
          </ol>
          <p className="mb-3 text-slate-400">
            Your first name, username, points and streak will be public.
          </p>
          <div className="flex gap-2">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="LeetCode username"
              aria-label="LeetCode username"
              className="min-w-0 flex-1 rounded border border-line bg-ink px-3 py-2"
            />
            <button
              onClick={() => send({ username }).then(load)}
              className="rounded border border-glow px-4 text-glow"
            >
              Connect
            </button>
          </div>
        </section>
      )}
      {message && (
        <p role="alert" className="mb-3 text-sm text-glow">
          {message}
        </p>
      )}

      <div className="mb-3 flex gap-2">
        {["daily", "weekly", "total"].map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            aria-pressed={range === r}
            className={`rounded px-3 py-1 text-sm capitalize ${range === r ? "bg-line text-white" : "text-slate-400"}`}
          >
            {r}
          </button>
        ))}
      </div>
      {!data && !message && <ListSkeleton />}
      <ol>
        {data?.rows.map((row, i) => (
          <li
            key={row.username}
            className={`flex gap-3 border-b border-line px-2 py-2 ${row.username === data.me ? "text-glow" : ""}`}
          >
            <span className="w-8 text-slate-400">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">
              {row.name}{" "}
              <span className="text-xs text-slate-400">@{row.username}</span>
            </span>
            <span className="text-xs text-slate-400">
              {row.streak} day streak
            </span>
            <span className="w-16 text-right font-semibold">{row.points}</span>
          </li>
        ))}
      </ol>
      {data && !data.rows.length && (
        <p className="text-slate-400">No one has joined yet.</p>
      )}
    </main>
  );
}
