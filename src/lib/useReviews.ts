"use client";
import { useCallback, useEffect, useState } from "react";
import type { Card, Grade } from "@/lib/srs";

// Loads this user's saved review cards and lets the UI rate one
export function useReviews(signedIn: boolean | undefined) {
  const [cards, setCards] = useState<Record<number, Card>>({});

  const reload = useCallback(() => {
    fetch("/api/reviews", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCards(d.cards ?? {}))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (signedIn) reload();
    else setCards({});
  }, [signedIn, reload]);

  const rate = useCallback(
    async (problemId: number, grade: Grade, today: string) => {
      const r = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId, grade, today }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not save your review.");
      setCards((c) => ({ ...c, [problemId]: d.card as Card }));
    },
    [],
  );

  return { cards, rate, reload };
}
