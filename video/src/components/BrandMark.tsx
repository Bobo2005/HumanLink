import React, { useMemo } from "react";
import { COLORS, FONTS } from "../tokens";

export const HumanLinkLogo: React.FC<{
  light?: boolean;
  size?: number;
  uppercase?: boolean;
  showWordmark?: boolean;
}> = ({ light = false, size = 28, uppercase = false, showWordmark = true }) => {
  const iconSize = Math.round(size * 1.22);
  const color = light ? "#FFFFFF" : COLORS.brand;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: Math.round(size * 0.32),
        fontFamily: FONTS.display,
        fontSize: size,
        fontWeight: uppercase ? 700 : 500,
        letterSpacing: uppercase ? "0.02em" : "-0.02em",
        color: uppercase ? (light ? "#FFFFFF" : COLORS.ink) : color,
        lineHeight: 1,
      }}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 34 34"
        fill="none"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 29 15 17 9 6M15 17l12 12M15 17 28 5" />
        <circle cx="9" cy="6" r="2" fill={color} />
        <circle cx="28" cy="5" r="2" fill={color} />
        <circle cx="27" cy="29" r="2" fill={color} />
        <circle cx="5" cy="29" r="2" fill={color} />
      </svg>
      {showWordmark && <span>{uppercase ? "HUMANLINK" : "humanlink"}</span>}
    </div>
  );
};

/**
 * Deterministic Remotion port of apps/web/src/components/NetworkSphere.tsx
 * (Fibonacci sphere with rotating dot-and-line mesh driven by frame).
 */
export const NetworkSphere: React.FC<{
  frame: number;
  width?: number;
  height?: number;
  dark?: boolean;
  opacity?: number;
}> = ({ frame, width = 760, height = 560, dark = false, opacity = 1 }) => {
  const pts = useMemo(() => {
    const N = 110;
    return Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const t = i * 2.399963;
      return [Math.cos(t) * r, y, Math.sin(t) * r] as const;
    });
  }, []);

  const angle = frame * 0.006;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const R = Math.min(width, height) * 0.45;
  const cx = width / 2;
  const cy = height / 2;
  const rgb = dark ? "255,255,255" : "232,55,95";

  const projected = pts.map(([x, y, z]) => {
    const X = x * cos + z * sin;
    const Z = -x * sin + z * cos;
    return { x: cx + X * R, y: cy + y * R, z: Z };
  });

  const maxDist = R * 0.3;
  const lines: Array<{ x1: number; y1: number; x2: number; y2: number; a: number }> = [];
  for (let i = 0; i < projected.length; i++) {
    for (let k = i + 1; k < projected.length; k++) {
      const dx = projected[i].x - projected[k].x;
      const dy = projected[i].y - projected[k].y;
      const d = Math.hypot(dx, dy);
      if (d < maxDist) {
        lines.push({
          x1: projected[i].x,
          y1: projected[i].y,
          x2: projected[k].x,
          y2: projected[k].y,
          a: (1 - d / maxDist) * (dark ? 0.22 : 0.16),
        });
      }
    }
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ pointerEvents: "none", opacity }}
    >
      {lines.map((l, idx) => (
        <line
          key={idx}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          stroke={`rgba(${rgb},${l.a.toFixed(3)})`}
          strokeWidth={0.85}
        />
      ))}
      {projected.map((p, idx) => (
        <circle
          key={idx}
          cx={p.x}
          cy={p.y}
          r={2.1}
          fill={`rgba(${rgb},${(0.24 + (p.z + 1) * 0.26).toFixed(3)})`}
        />
      ))}
    </svg>
  );
};
