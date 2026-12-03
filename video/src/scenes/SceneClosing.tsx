import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { HumanLinkLogo } from "../components/BrandMark";
import { COLORS, EXAMPLE_DATA, FONTS } from "../tokens";
import { SceneExplorer } from "./SceneExplorer";

/**
 * Scene 07 (Closing, 2:22-2:36, 420f): Centered "TEST IT YOURSELF" overlay card over dimmed /explorer
 */
export const SceneClosing: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  const { fps } = useVideoConfig();

  const modalEnter = spring({
    frame: Math.max(0, localFrame - 6),
    fps,
    config: { damping: 16, stiffness: 130 },
  });

  const steps = [
    "Open human-link-eight.vercel.app",
    "Explore the 4-step fail-closed payment gate",
    "Open /dashboard to edit spending rules & test the kill switch",
    "Search ccd-agent-001 in /explorer & click Verify receipt",
    "Download the EU AI Act Article 12 JSON audit report",
  ];

  const ctaPulse = 1 + 0.025 * Math.sin((localFrame / fps) * Math.PI * 1.67);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      {/* Dimmed /explorer background */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          filter: "blur(3px) brightness(0.45)",
          transform: "scale(1.02)",
          pointerEvents: "none",
        }}
      >
        <SceneExplorer localFrame={620} vertical={vertical} />
      </div>

      {/* Centered crisp white modal card */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: vertical ? "28px 24px" : "24px 56px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: vertical ? 920 : 1260,
            backgroundColor: COLORS.canvas,
            borderRadius: 28,
            padding: vertical ? "32px 28px 26px" : "38px 44px 30px",
            boxShadow: "0 34px 90px rgba(0,0,0,0.58), 0 0 0 1px rgba(255,255,255,0.2)",
            opacity: modalEnter,
            transform: `scale(${interpolate(modalEnter, [0, 1], [0.95, 1])}) translateY(${interpolate(modalEnter, [0, 1], [16, 0])}px)`,
            display: "flex",
            flexDirection: "column",
            gap: vertical ? 24 : 26,
          }}
        >
          {/* Header */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 14 }}>
            <h2
              style={{
                margin: 0,
                fontFamily: FONTS.display,
                fontSize: vertical ? 38 : 42,
                fontWeight: 700,
                letterSpacing: "-0.01em",
                color: COLORS.ink,
              }}
            >
              TEST IT YOURSELF
            </h2>
            <span
              style={{
                fontFamily: FONTS.display,
                fontStyle: "italic",
                fontSize: vertical ? 20 : 21,
                color: COLORS.brand,
              }}
            >
              no wallet needed to inspect
            </span>
          </div>

          {/* Two columns */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: vertical ? "1fr" : "1.05fr 0.95fr",
              gap: vertical ? 22 : 30,
              alignItems: "stretch",
            }}
          >
            {/* Left: 5 numbered steps */}
            <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
              {steps.map((text, idx) => (
                <div
                  key={text}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "10px 14px",
                    borderRadius: 14,
                    backgroundColor: COLORS.slate50,
                    border: `1px solid ${COLORS.slate200}`,
                  }}
                >
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      backgroundColor: COLORS.brand,
                      color: "#FFFFFF",
                      fontFamily: FONTS.mono,
                      fontSize: 14,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span
                    style={{
                      fontFamily: FONTS.body,
                      fontSize: vertical ? 17 : 16.5,
                      fontWeight: 500,
                      color: COLORS.ink,
                      lineHeight: 1.35,
                    }}
                  >
                    {text}
                  </span>
                </div>
              ))}
            </div>

            {/* Right: Live URLs + Dark Terminal Card */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div
                style={{
                  borderRadius: 18,
                  border: `1.5px solid ${COLORS.slate200}`,
                  backgroundColor: COLORS.slate50,
                  padding: "18px 20px",
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: COLORS.body,
                    marginBottom: 10,
                  }}
                >
                  LIVE APP &amp; EXPLORER
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: vertical ? 16 : 15.5,
                    fontWeight: 700,
                    color: COLORS.brand,
                  }}
                >
                  {EXAMPLE_DATA.appUrl}
                </div>
                <div
                  style={{
                    marginTop: 5,
                    fontFamily: FONTS.mono,
                    fontSize: vertical ? 15 : 14.5,
                    fontWeight: 600,
                    color: COLORS.ink,
                  }}
                >
                  {EXAMPLE_DATA.explorerUrl}
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  borderRadius: 18,
                  backgroundColor: COLORS.night,
                  padding: "18px 22px",
                  color: "#FFFFFF",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  gap: 9,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#F9A8B8",
                  }}
                >
                  RUN LOCALLY
                </div>
                {[
                  "$ npm install && npm run build",
                  "$ npm run dev:api / dev:mcp / dev:web",
                  "$ npm run demo:after",
                ].map((cmd) => (
                  <div
                    key={cmd}
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: vertical ? 15 : 14.5,
                      color: "#E2E8F0",
                      lineHeight: 1.4,
                    }}
                  >
                    <span style={{ color: COLORS.ok, marginRight: 6 }}>{cmd.slice(0, 1)}</span>
                    {cmd.slice(2)}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer bar */}
          <div
            style={{
              paddingTop: 18,
              borderTop: `1px solid ${COLORS.slate200}`,
              display: "flex",
              flexDirection: vertical ? "column" : "row",
              alignItems: vertical ? "flex-start" : "center",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <HumanLinkLogo size={26} />
              <span
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 20,
                  fontWeight: 500,
                  color: COLORS.ink,
                }}
              >
                — Verify. Guard. Prove.
              </span>
            </div>

            <div
              style={{
                borderRadius: 999,
                backgroundColor: COLORS.brand,
                color: "#FFFFFF",
                padding: "12px 24px",
                fontFamily: FONTS.mono,
                fontSize: vertical ? 15 : 14.5,
                fontWeight: 700,
                boxShadow: "0 10px 26px rgba(232,55,95,0.36)",
                transform: `scale(${ctaPulse})`,
              }}
            >
              Launch app -&gt; {EXAMPLE_DATA.appUrl}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
