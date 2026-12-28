"use client";
import { useEffect, useRef, useState } from "react";
import { Swarm, sampleText } from "@/lib/particles";

type Props = {
  problemCount: number;
  online: number | null;
  onEnter: () => void;
  onTheater: () => void;
};

export default function Intro({
  problemCount,
  online,
  onEnter,
  onTheater,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const swarmRef = useRef<Swarm | null>(null);
  const mouse = useRef({ x: -999, y: -999, on: false });
  const enterRef = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(0);
  const [still, setStill] = useState(false);

  // the animation: build the particles, then draw them every frame
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setStill(reduce);
    let raf = 0,
      last = performance.now(),
      resizeTimer = 0,
      told = false;

    const build = () => {
      const w = window.innerWidth,
        h = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#070a18";
      ctx.fillRect(0, 0, w, h);
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const phone = w < 640;
      const { pts, step } = sampleText(
        off.getContext("2d", { willReadFrequently: true })!,
        w,
        h,
        phone ? ["DSA", "PATH"] : ["DSA PATH"],
        phone ? 1300 : 3300,
      );
      swarmRef.current = new Swarm(pts, step, w, h, reduce);
      if (reduce) swarmRef.current.draw(ctx);
    };

    const frame = (now: number) => {
      const sw = swarmRef.current;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (sw && !reduce) {
        sw.update(dt, mouse.current);
        sw.draw(ctx);
      }
      if (sw && sw.formed && !told) {
        told = true;
        setReady(true);
      }
      raf = requestAnimationFrame(frame);
    };

    build();
    if (reduce) setReady(true);
    raf = requestAnimationFrame(frame);
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Escape skips the intro
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEnter();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEnter]);

  // count up to the number of problems, then focus the main button
  useEffect(() => {
    if (!ready) return;
    enterRef.current?.focus({ preventScroll: true });
    if (still) {
      setCount(problemCount);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1400);
      setCount(Math.round(problemCount * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, still, problemCount]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to DSA Path"
      className="intro-in fixed inset-0 z-[70] overflow-hidden bg-[#070a18]"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 45% at 50% 33%, rgba(124,108,246,0.22), transparent 70%), radial-gradient(50% 40% at 85% 95%, rgba(251,138,74,0.14), transparent 70%)",
        }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 touch-none"
        onPointerMove={(e) => {
          const p = point(e);
          mouse.current = { ...p, on: true };
        }}
        onPointerLeave={() => {
          mouse.current.on = false;
        }}
        onPointerDown={(e) => {
          const p = point(e);
          mouse.current = { ...p, on: true };
          const sw = swarmRef.current;
          if (sw && sw.formed) sw.startWave(sw.nearest(p.x, p.y)); // run a new search from the particle you tapped
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse") mouse.current.on = false;
        }}
      />
      <h1 className="sr-only">DSA Path</h1>

      <button
        onClick={onEnter}
        className="absolute right-4 top-4 z-10 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm text-slate-200 backdrop-blur hover:bg-white/10"
      >
        Skip ›
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-5 pb-8 text-center sm:gap-5 sm:pb-12">
        {ready && (
          <>
            <span className="rise rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300">
              ●{" "}
              {online
                ? `${online} learning right now`
                : "Your DSA journey starts here"}
            </span>
            <p
              className="rise max-w-2xl text-2xl font-semibold text-white sm:text-4xl"
              style={{ animationDelay: "0.12s" }}
            >
              Know exactly what to solve next.
            </p>
            <p
              className="rise text-sm text-slate-300 sm:text-base"
              style={{ animationDelay: "0.24s" }}
            >
              <strong className="text-white">{count.toLocaleString()}</strong>{" "}
              problems · 19 topics · a review engine that fights forgetting
            </p>
            <div
              className="rise pointer-events-auto mt-1 flex flex-wrap items-center justify-center gap-3"
              style={{ animationDelay: "0.36s" }}
            >
              <button
                ref={enterRef}
                onClick={onEnter}
                className="rounded-full bg-brand px-6 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition hover:scale-105 hover:opacity-95"
              >
                Enter DSA Path →
              </button>
              <button
                onClick={onTheater}
                className="rounded-full border border-white/25 bg-white/5 px-5 py-3 text-sm text-white backdrop-blur transition hover:bg-white/10"
              >
                🎭 Play with algorithms
              </button>
            </div>
            <p
              className="rise text-xs text-slate-500"
              style={{ animationDelay: "0.5s" }}
            >
              Tap the logo: it runs a breadth-first search through itself.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
