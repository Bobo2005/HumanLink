import React from "react";
import { CHAPTER_PILLS } from "../timeline";
import { COLORS, FONTS } from "../tokens";

interface BrowserChromeProps {
  url: string;
  activeChapterIndex: number; // 0..5
  vertical?: boolean;
  children: React.ReactNode;
}

export const BrowserChrome: React.FC<BrowserChromeProps> = ({
  url,
  activeChapterIndex,
  vertical = false,
  children,
}) => {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: vertical ? 22 : 18,
        overflow: "hidden",
        backgroundColor: COLORS.canvas,
        border: "1.5px solid rgba(255,255,255,0.14)",
        boxShadow: "0 28px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(232,55,95,0.12)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Top Browser Bar */}
      <div
        style={{
          backgroundColor: "#161D2B",
          borderBottom: "1px solid rgba(255,255,255,0.1)",
          padding: vertical ? "12px 16px" : "0 20px",
          minHeight: vertical ? 88 : 54,
          display: "flex",
          flexDirection: vertical ? "column" : "row",
          alignItems: vertical ? "stretch" : "center",
          justifyContent: "space-between",
          gap: vertical ? 10 : 16,
          flexShrink: 0,
        }}
      >
        {/* Left: Traffic Lights + URL bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            minWidth: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexShrink: 0 }}>
            <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#FF5F56" }} />
            <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#FFBD2E" }} />
            <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#27C93F" }} />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              backgroundColor: "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 9,
              padding: vertical ? "5px 12px" : "6px 14px",
              flex: vertical ? 1 : undefined,
              maxWidth: vertical ? "100%" : 420,
              overflow: "hidden",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#12A150" strokeWidth="2.5">
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: vertical ? 13 : 12.5,
                color: "#E2E8F0",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {url}
            </span>
          </div>
        </div>

        {/* Right: 6-Chapter Progress Pill Rail */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: vertical ? 5 : 6,
            flexWrap: vertical ? "wrap" : "nowrap",
            justifyContent: vertical ? "space-between" : "flex-end",
          }}
        >
          {CHAPTER_PILLS.map((pill, idx) => {
            const isActive = idx === activeChapterIndex;
            const isDone = idx < activeChapterIndex;
            return (
              <div
                key={pill.id}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: vertical ? "4px 8px" : "5px 11px",
                  borderRadius: 999,
                  backgroundColor: isActive
                    ? COLORS.brand
                    : isDone
                    ? "rgba(255,255,255,0.09)"
                    : "rgba(255,255,255,0.03)",
                  border: isActive
                    ? `1px solid ${COLORS.brand}`
                    : "1px solid rgba(255,255,255,0.12)",
                  color: isActive ? "#FFFFFF" : isDone ? "#E2E8F0" : "#7B879E",
                  fontFamily: FONTS.body,
                  fontSize: vertical ? 10.5 : 11,
                  fontWeight: isActive ? 700 : 600,
                  letterSpacing: "0.06em",
                  boxShadow: isActive ? "0 0 16px rgba(232,55,95,0.45)" : "none",
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    backgroundColor: isActive
                      ? "#FFFFFF"
                      : isDone
                      ? COLORS.ok
                      : "rgba(255,255,255,0.25)",
                  }}
                />
                <span>{pill.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Viewport Content */}
      <div
        style={{
          position: "relative",
          flex: 1,
          overflow: "hidden",
          backgroundColor: COLORS.canvas,
        }}
      >
        {children}
      </div>
    </div>
  );
};
