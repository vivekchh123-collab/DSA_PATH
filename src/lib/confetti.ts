const COLORS = [
  "#7c6cf6",
  "#fb8a4a",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#46a0fa",
];

// A small burst of confetti from a point on the screen
export function burst(x: number, y: number, count = 28) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    const size = 6 + Math.random() * 6;
    Object.assign(el.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      width: `${size}px`,
      height: `${size * 0.6}px`,
      background: COLORS[i % COLORS.length],
      borderRadius: "2px",
      pointerEvents: "none",
      zIndex: "9999",
    });
    document.body.appendChild(el);

    const angle = Math.random() * Math.PI * 2;
    const dist = 50 + Math.random() * 110;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 40;
    const anim = el.animate(
      [
        { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
        {
          transform: `translate(${dx}px, ${dy + 130}px) rotate(${Math.random() * 540}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 900 + Math.random() * 600,
        easing: "cubic-bezier(.2,.7,.3,1)",
      },
    );
    anim.onfinish = () => el.remove();
  }
}
