import { useEffect, useRef } from "react";

/** Rotating dot-and-line sphere, the mbodi.ai hero motif. Light = pink on white, dark = white on navy. */
export default function NetworkSphere({ dark = false, className = "" }: { dark?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext("2d")!;
    const N = 170, pts = Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = i * 2.399963;
      return [Math.cos(t) * r, y, Math.sin(t) * r];
    });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let a = 0, raf = 0;
    const draw = () => {
      const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
      c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.46, cos = Math.cos(a), sin = Math.sin(a);
      const p = pts.map(([x, y, z]) => { const X = x * cos + z * sin, Z = -x * sin + z * cos; return { x: w / 2 + X * R, y: h / 2 + y * R, z: Z }; });
      const col = dark ? "255,255,255" : "232,55,95";
      for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) {
        const dx = p[i].x - p[k].x, dy = p[i].y - p[k].y, d = Math.hypot(dx, dy);
        if (d < R * 0.26) { ctx.strokeStyle = `rgba(${col},${(1 - d / (R * 0.26)) * (dark ? 0.22 : 0.14)})`; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[k].x, p[k].y); ctx.stroke(); }
      }
      p.forEach((q) => { ctx.fillStyle = `rgba(${col},${0.25 + (q.z + 1) * 0.25})`; ctx.beginPath(); ctx.arc(q.x, q.y, 1.6, 0, 7); ctx.fill(); });
      if (!reduce) { a += 0.0018; raf = requestAnimationFrame(draw); }
    };
    draw();
    const onResize = () => draw();
    addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", onResize); };
  }, [dark]);
  return <canvas ref={ref} className={`pointer-events-none h-full w-full ${className}`} aria-hidden />;
}
