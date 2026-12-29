"use client";
import { useEffect, useState } from "react";

// One step of the tutorial. `target` is the data-tour name of the control to highlight.
// `action` is what the user is asked to do; the labs announce it with a "theater:action" event.
type Step = {
  title: string;
  body: string;
  target: string;
  action?: string;
  hint?: string;
  after?: string;
};

const PATH_STEPS: Step[] = [
  {
    title: "Welcome to the Theater 🎭",
    body: "An algorithm is a recipe a computer follows. Here, four different recipes try to find a route from the green dot to the pink dot through a maze. Blue cells show where each one looked. The orange line is the route it found.",
    target: "board",
  },
  {
    title: "Try another algorithm",
    body: "BFS spreads out evenly, like a ripple. DFS dives down one corridor until it is stuck. Dijkstra and A* count the cost of every move. Press each one and see how much of the maze it explores.",
    target: "algos",
    action: "algo",
    hint: "Click any algorithm button.",
    after:
      "See the difference? The more blue, the more work that algorithm did.",
  },
  {
    title: "Draw your own walls",
    body: "Walls block the way, so the algorithm has to find a new route around them.",
    target: "board",
    action: "paint",
    hint: "Click and drag on the board.",
    after:
      "Nice! Try walling off the pink dot completely. Every algorithm will report that there is no path.",
  },
  {
    title: "Move the start and the goal",
    body: "Grab the green or the pink dot and drag it somewhere else. Once a route is on screen, it updates instantly while you drag.",
    target: "board",
    action: "move",
    hint: "Drag the pink dot to a new spot.",
    after:
      "That is the algorithm solving the maze again and again, many times a second.",
  },
  {
    title: "Add some mud 🟫",
    body: "Mud costs 5 to cross, while open ground costs 1. Some algorithms only count steps, others count the real cost. Which ones will walk around the mud?",
    target: "mud",
    action: "mud",
    hint: "Press Add mud, or pick the Mud tool and paint.",
    after:
      "Now run BFS, then Dijkstra. They choose different routes because they measure different things.",
  },
  {
    title: "Compare them all ⚔",
    body: "This runs all four on your board and fills a table. Green numbers are the best. The note under the table explains what happened.",
    target: "compare",
    action: "compare",
    hint: "Press Compare all.",
    after:
      "That is the idea of the Theater: the same problem, different strategies, different costs.",
  },
];

const SORT_STEPS: Step[] = [
  {
    title: "Two sorting algorithms, same numbers",
    body: "Each bar is a number, and the goal is to arrange them from shortest to tallest. Pick two algorithms and they race on identical data.",
    target: "sort-pick",
    action: "pick",
    hint: "Change one of the algorithm menus.",
    after:
      "Bubble, Insertion and Selection are slow (O(n²)). Merge, Quick and Heap are fast (O(n log n)).",
  },
  {
    title: "Start the race",
    body: "White bars are being compared. Orange bars are being swapped or rewritten. Green means finished.",
    target: "start",
    action: "start",
    hint: "Press Start race.",
    after:
      "Watch the counters under each chart. They count every comparison and every write.",
  },
  {
    title: "Hear the race 🔊",
    body: "With sound on, every move plays a note: a taller bar gives a higher pitch. The left algorithm plays in your left ear and the right one in your right ear. Headphones work best!",
    target: "sound",
    action: "sound",
    hint: "Turn sound on, then press Start race again.",
    after: "Notice how the faster algorithm finishes its melody much sooner.",
  },
  {
    title: "Try different numbers",
    body: "Shuffle the bars, or pick 96 bars and race Bubble Sort against Merge Sort. The bigger the list, the bigger the gap between slow and fast algorithms.",
    target: "shuffle",
    action: "shuffle",
    hint: "Press New numbers.",
    after: "That is it. You now know how to read the Theater. Have fun!",
  },
];

type Which = "path" | "sort";
const keyOf = (w: Which) => `dsapath-tour-${w}-v1`;
export const tourDone = (w: Which) => {
  try {
    return !!localStorage.getItem(keyOf(w));
  } catch {
    return false;
  }
};
const markDone = (w: Which) => {
  try {
    localStorage.setItem(keyOf(w), "1");
  } catch {
    /* ignore */
  }
};

export default function TheaterTour({
  which,
  onEnd,
}: {
  which: Which;
  onEnd: () => void;
}) {
  const steps = which === "path" ? PATH_STEPS : SORT_STEPS;
  const [i, setI] = useState(0);
  const [did, setDid] = useState(false); // has the user done what this step asked?
  const step = steps[i];
  const last = i === steps.length - 1;

  // put a pulsing ring around the control this step is about
  useEffect(() => {
    const els = Array.from(
      document.querySelectorAll<HTMLElement>(`[data-tour~="${step.target}"]`),
    );
    els.forEach((el) => el.classList.add("tour-hl"));
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
    els[0]?.scrollIntoView({
      block: "center",
      behavior: smooth ? "smooth" : "auto",
    });
    return () => els.forEach((el) => el.classList.remove("tour-hl"));
  }, [step.target]);

  // wait for the user to try it
  useEffect(() => {
    setDid(false);
    if (!step.action) return;
    const onAct = (e: Event) => {
      if ((e as CustomEvent<string>).detail === step.action) setDid(true);
    };
    window.addEventListener("theater:action", onAct);
    return () => window.removeEventListener("theater:action", onAct);
  }, [i, step.action]);

  const finish = () => {
    markDone(which);
    onEnd();
  };

  return (
    <div
      role="region"
      aria-label="Tutorial"
      className="fixed inset-x-3 bottom-3 z-[65] mx-auto max-w-xl rounded-2xl border border-brand/60 bg-[#12163a] p-4 shadow-2xl shadow-black/60"
    >
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          Tutorial · step {i + 1} of {steps.length}
        </span>
        <button
          onClick={finish}
          className="rounded px-2 py-1 hover:bg-white/10 hover:text-white"
        >
          Skip tutorial
        </button>
      </div>

      <div aria-live="polite">
        <h3 className="mt-1 text-lg font-bold text-white">{step.title}</h3>
        <p className="mt-1 text-sm text-slate-200">{step.body}</p>
        {step.action && (
          <p
            className={`mt-2 text-sm font-medium ${did ? "text-emerald-400" : "text-glow"}`}
          >
            {did ? `✓ ${step.after}` : `👉 ${step.hint}`}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex gap-1" aria-hidden="true">
          {steps.map((_, k) => (
            <span
              key={k}
              className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-glow" : k < i ? "w-1.5 bg-brand" : "w-1.5 bg-line"}`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setI((n) => Math.max(0, n - 1))}
            disabled={i === 0}
            className="rounded border border-line px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-40"
          >
            Back
          </button>
          <button
            onClick={() => (last ? finish() : setI((n) => n + 1))}
            className={`rounded bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90 ${did ? "ring-2 ring-glow" : ""}`}
          >
            {last ? "Finish ✓" : "Next →"}
          </button>
        </div>
      </div>
    </div>
  );
}
