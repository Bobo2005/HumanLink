import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../tokens";

export interface SubtitleWord {
  word: string;
  startSec: number;
  endSec: number;
}

export interface SubtitleChunk {
  sceneId: string;
  startSec: number;
  endSec: number;
  words: SubtitleWord[];
}

export interface SubtitleSegment {
  sceneId: string;
  audioStartSec: number;
  audioDurationSec: number;
  chunks: SubtitleChunk[];
}

export const CaptionCard: React.FC<{
  step: string;
  label: string;
  headline: string;
  support: string;
  align: "left" | "right";
  localFrame: number;
  durationFrames: number;
  vertical?: boolean;
}> = ({ step, label, headline, support, align, localFrame, durationFrames, vertical = false }) => {
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: localFrame - 6,
    fps,
    config: { damping: 16, stiffness: 140 },
  });
  const exit = interpolate(
    localFrame,
    [durationFrames - 14, durationFrames - 2],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const opacity = Math.min(enter, exit);
  const translateY = interpolate(enter, [0, 1], [18, 0]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: vertical ? 22 : 24,
        left: vertical ? 20 : align === "left" ? 26 : undefined,
        right: vertical ? 20 : align === "right" ? 26 : undefined,
        maxWidth: vertical ? undefined : 490,
        backgroundColor: "rgba(17, 23, 34, 0.94)",
        border: "1.5px solid rgba(255,255,255,0.14)",
        borderLeft: `4px solid ${COLORS.brand}`,
        borderRadius: 16,
        padding: vertical ? "16px 20px" : "16px 22px",
        boxShadow: "0 18px 46px rgba(0,0,0,0.42)",
        opacity,
        transform: `translateY(${translateY}px)`,
        zIndex: 40,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "3px 9px",
            borderRadius: 999,
            backgroundColor: COLORS.brand,
            color: "#FFFFFF",
            fontFamily: FONTS.mono,
            fontSize: vertical ? 13 : 12,
            fontWeight: 700,
            letterSpacing: "0.04em",
          }}
        >
          {step}
        </span>
        <span
          style={{
            fontFamily: FONTS.body,
            fontSize: vertical ? 13 : 12,
            fontWeight: 700,
            letterSpacing: "0.1em",
            color: "#F9A8B8",
            textTransform: "uppercase",
          }}
        >
          {label}
        </span>
      </div>
      <div
        style={{
          fontFamily: FONTS.display,
          fontSize: vertical ? 26 : 25,
          fontWeight: 600,
          color: "#FFFFFF",
          lineHeight: 1.18,
          letterSpacing: "-0.01em",
        }}
      >
        {headline}
      </div>
      <div
        style={{
          fontFamily: FONTS.body,
          fontSize: vertical ? 15.5 : 14.5,
          color: "#CBD5E1",
          marginTop: 5,
          lineHeight: 1.4,
        }}
      >
        {support}
      </div>
    </div>
  );
};

export const SubtitleBar: React.FC<{
  segments: SubtitleSegment[];
  frame: number;
  fps: number;
  vertical?: boolean;
}> = ({ segments, frame, fps, vertical = false }) => {
  const t = frame / fps;

  let activeChunk: SubtitleChunk | null = null;
  for (const seg of segments) {
    for (const chunk of seg.chunks) {
      if (t >= chunk.startSec - 0.08 && t <= chunk.endSec + 0.35) {
        activeChunk = chunk;
        break;
      }
    }
    if (activeChunk) break;
  }

  return (
    <div
      style={{
        width: "100%",
        height: vertical ? 116 : 64,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: vertical ? "0 36px" : "0 80px",
        textAlign: "center",
      }}
    >
      {activeChunk ? (
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: vertical ? 26 : 21,
            fontWeight: 500,
            lineHeight: 1.38,
            letterSpacing: "-0.005em",
            maxWidth: vertical ? 980 : 1560,
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const spoken = t >= w.startSec - 0.04;
            const current = t >= w.startSec - 0.04 && t <= w.endSec + 0.08;
            return (
              <span
                key={`${w.startSec}-${idx}`}
                style={{
                  color: current ? "#FFFFFF" : spoken ? "#E2E8F0" : "#64748B",
                  fontWeight: current ? 700 : spoken ? 500 : 400,
                  textShadow: current ? "0 0 18px rgba(232,55,95,0.45)" : "none",
                  marginRight: 6,
                  display: "inline-block",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

export const AnimatedCursor: React.FC<{
  x: number;
  y: number;
  clicking?: boolean;
  clickProgress?: number; // 0..1 when clicking
  visible?: boolean;
}> = ({ x, y, clicking = false, clickProgress = 0, visible = true }) => {
  if (!visible) return null;
  const pressScale = clicking ? 0.88 : 1;
  const rippleRadius = interpolate(clickProgress, [0, 1], [6, 36], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rippleOpacity = interpolate(clickProgress, [0, 0.2, 1], [0, 0.8, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        pointerEvents: "none",
        zIndex: 60,
      }}
    >
      {clickProgress > 0 && clickProgress < 1 && (
        <div
          style={{
            position: "absolute",
            left: -rippleRadius,
            top: -rippleRadius,
            width: rippleRadius * 2,
            height: rippleRadius * 2,
            borderRadius: "50%",
            border: `2.5px solid ${COLORS.brand}`,
            backgroundColor: "rgba(232,55,95,0.16)",
            opacity: rippleOpacity,
          }}
        />
      )}
      <svg
        width="28"
        height="32"
        viewBox="0 0 28 32"
        style={{
          transform: `scale(${pressScale})`,
          filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.35))",
        }}
      >
        <path
          d="M3 2L3 24L9.2 18.4L13.8 28L17.4 26.3L12.9 16.9L21.5 16.9L3 2Z"
          fill="#14161F"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

export const AppHeader: React.FC<{
  activeTab?: "explorer" | "dashboard" | "landing";
  compact?: boolean;
}> = ({ activeTab = "landing", compact = false }) => {
  return (
    <div
      style={{
        height: compact ? 60 : 72,
        borderBottom: `1px solid ${COLORS.slate200}`,
        padding: compact ? "0 24px" : "0 56px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: COLORS.canvas,
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          fontFamily: FONTS.display,
          fontSize: compact ? 22 : 26,
          fontWeight: 500,
          color: COLORS.brand,
        }}
      >
        <svg
          width={compact ? 26 : 32}
          height={compact ? 26 : 32}
          viewBox="0 0 34 34"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 29 15 17 9 6M15 17l12 12M15 17 28 5" />
          <circle cx="9" cy="6" r="2" fill="currentColor" />
          <circle cx="28" cy="5" r="2" fill="currentColor" />
          <circle cx="27" cy="29" r="2" fill="currentColor" />
          <circle cx="5" cy="29" r="2" fill="currentColor" />
        </svg>
        <span>humanlink</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: compact ? 18 : 28 }}>
        <span
          style={{
            fontFamily: FONTS.body,
            fontSize: compact ? 15 : 17,
            color: activeTab === "explorer" ? COLORS.brand : COLORS.ink,
            fontWeight: activeTab === "explorer" ? 600 : 400,
          }}
        >
          Explorer
        </span>
        <span
          style={{
            fontFamily: FONTS.body,
            fontSize: compact ? 15 : 17,
            color: activeTab === "dashboard" ? COLORS.brand : COLORS.ink,
            fontWeight: activeTab === "dashboard" ? 600 : 400,
          }}
        >
          Dashboard
        </span>
        {!compact && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: COLORS.brand,
              color: "#FFFFFF",
              padding: "10px 22px",
              fontFamily: FONTS.body,
              fontSize: 15,
              fontWeight: 500,
            }}
          >
            Get In Touch
          </span>
        )}
      </div>
    </div>
  );
};
