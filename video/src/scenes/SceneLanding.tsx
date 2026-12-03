import React from "react";
import { Easing, interpolate } from "remotion";
import { NetworkSphere } from "../components/BrandMark";
import { AnimatedCursor, AppHeader } from "../components/Overlays";
import { COLORS, FONTS } from "../tokens";

/**
 * Scene 01 (Overview, 0:08-0:22, 420f): Landing hero `/`
 * Exact copy from apps/web/src/pages/Landing.tsx
 */
export const SceneOverview: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  // Subtle camera push-in on hero
  const camScale = interpolate(localFrame, [0, 340, 420], [1.0, 1.045, 1.02], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // Cursor glides to "See How It Works" button and clicks around localFrame 345 (global 585)
  const cursorX = interpolate(
    localFrame,
    [40, 160, 290, 345],
    vertical ? [720, 620, 495, 495] : [1320, 1120, 912, 912],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );
  const cursorY = interpolate(
    localFrame,
    [40, 160, 290, 345],
    vertical ? [960, 820, 955, 955] : [580, 460, 628, 628],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );

  const isHover = localFrame >= 280;
  const isClicking = localFrame >= 345 && localFrame <= 355;
  const clickProgress = interpolate(localFrame, [345, 372], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          transform: `scale(${camScale})`,
          transformOrigin: "50% 45%",
        }}
      >
        <AppHeader activeTab="landing" compact={vertical} />

        <div
          style={{
            flex: 1,
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: vertical ? "0 36px 140px" : "0 60px 60px",
            textAlign: "center",
          }}
        >
          {/* Rotating Fibonacci NetworkSphere */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <NetworkSphere
              frame={localFrame + 120}
              width={vertical ? 820 : 880}
              height={vertical ? 760 : 660}
              opacity={0.95}
            />
          </div>

          <h1
            style={{
              position: "relative",
              margin: 0,
              fontFamily: FONTS.display,
              fontSize: vertical ? 72 : 82,
              fontWeight: 400,
              lineHeight: 1.08,
              letterSpacing: "-0.025em",
              color: COLORS.ink,
            }}
          >
            Agents that pay
            <br />
            within limits
            <br />
            set by humans
          </h1>

          <p
            style={{
              position: "relative",
              marginTop: vertical ? 34 : 30,
              marginBottom: 0,
              maxWidth: vertical ? 720 : 540,
              fontFamily: FONTS.body,
              fontSize: vertical ? 25 : 21,
              lineHeight: 1.55,
              color: COLORS.body,
            }}
          >
            Verify once on Concordium. Every payment is checked against a live policy, with an instant kill switch and a private audit trail.
          </p>

          <div
            style={{
              position: "relative",
              marginTop: vertical ? 42 : 34,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: isHover ? COLORS.brandDark : COLORS.brand,
              color: "#FFFFFF",
              padding: vertical ? "18px 40px" : "15px 34px",
              fontFamily: FONTS.body,
              fontSize: vertical ? 22 : 19,
              fontWeight: 500,
              boxShadow: isHover
                ? "0 12px 30px rgba(232,55,95,0.42)"
                : "0 6px 18px rgba(232,55,95,0.28)",
              transform: `scale(${isClicking ? 0.96 : 1})`,
            }}
          >
            See How It Works
          </div>
        </div>
      </div>

      <AnimatedCursor
        x={cursorX}
        y={cursorY}
        clicking={isClicking}
        clickProgress={clickProgress}
        visible={localFrame >= 35}
      />
    </div>
  );
};

/**
 * Scene 02 (4-Step Gate, 0:22-0:38, 480f): Landing scrolled to 4-step card
 * Exact copy from apps/web/src/pages/Landing.tsx
 */
export const SceneGate: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  // Smooth scroll from hero down to the 4-step section, then push into the #111722 card
  const scrollY = interpolate(localFrame, [0, 58], [160, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const camScale = interpolate(localFrame, [55, 110, 420, 480], [1.0, vertical ? 1.03 : 1.11, vertical ? 1.03 : 1.11, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const camY = interpolate(localFrame, [55, 110, 420, 480], [0, vertical ? -20 : -56, vertical ? -20 : -56, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // Active step highlights 0..3 at frames 120, 210, 300, 390 (global 780, 870, 960, 1050)
  const activeStep =
    localFrame < 115
      ? -1
      : localFrame < 205
      ? 0
      : localFrame < 295
      ? 1
      : localFrame < 385
      ? 2
      : 3;

  const steps = [
    ["Kill switch", "Paused agents are stopped immediately.", "Blocked instantly"],
    ["Verified recipient", "Only verified businesses and agents can get paid.", "Unverified recipients blocked"],
    ["Privacy check", "Proves region or age without sharing personal info.", "Zero-knowledge verified"],
    ["Spending limit", "Payments over your limit are automatically refused.", "Over-limit refused"],
  ] as const;

  // Cursor hops across the 4 cards
  const cursorX = vertical
    ? interpolate(
        localFrame,
        [80, 120, 200, 210, 290, 300, 380, 390],
        [280, 280, 280, 720, 720, 280, 280, 720],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : interpolate(
        localFrame,
        [80, 120, 195, 210, 285, 300, 375, 390],
        [360, 410, 410, 730, 730, 1050, 1050, 1370],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      );

  const cursorY = vertical
    ? interpolate(
        localFrame,
        [80, 120, 200, 210, 290, 300, 380, 390],
        [700, 740, 740, 740, 740, 1010, 1010, 1010],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : 525;

  const clickFrames = [120, 210, 300, 390];
  let clickProgress = 0;
  let clicking = false;
  for (const cf of clickFrames) {
    if (localFrame >= cf && localFrame <= cf + 26) {
      clickProgress = (localFrame - cf) / 26;
      clicking = localFrame <= cf + 8;
    }
  }

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          transform: `translateY(${scrollY + camY}px) scale(${camScale})`,
          transformOrigin: "50% 58%",
        }}
      >
        <AppHeader activeTab="landing" compact={vertical} />

        <div
          style={{
            flex: 1,
            padding: vertical ? "36px 28px 180px" : "28px 64px 40px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: FONTS.display,
              fontSize: vertical ? 54 : 58,
              fontWeight: 400,
              lineHeight: 1.08,
              letterSpacing: "-0.025em",
              color: COLORS.ink,
            }}
          >
            Agents move fast.
            <br />
            Guardrails haven’t.
          </h2>
          <p
            style={{
              marginTop: 14,
              marginBottom: 0,
              maxWidth: vertical ? 820 : 860,
              fontFamily: FONTS.body,
              fontSize: vertical ? 20 : 18,
              lineHeight: 1.5,
              color: COLORS.body,
            }}
          >
            AI agents already pay for tools and services on their own, yet nothing proves who stands behind them. Instructions can be ignored, there is no emergency stop, and there is no clear audit trail for regulators.
          </p>

          {/* #111722 4-step card */}
          <div
            style={{
              width: "100%",
              maxWidth: vertical ? "100%" : 1360,
              marginTop: vertical ? 32 : 28,
              borderRadius: 22,
              backgroundColor: COLORS.night,
              padding: vertical ? "30px 26px" : "34px 40px",
              textAlign: "left",
              color: "#FFFFFF",
              boxShadow: "0 20px 50px rgba(17,23,34,0.28)",
            }}
          >
            <p
              style={{
                margin: 0,
                fontFamily: FONTS.display,
                fontSize: vertical ? 24 : 24,
                fontWeight: 500,
                color: "#FFFFFF",
              }}
            >
              Every payment is checked in 4 steps before it goes through
            </p>

            <div
              style={{
                marginTop: 22,
                display: "grid",
                gridTemplateColumns: vertical ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
                gap: 16,
              }}
            >
              {steps.map(([title, desc, badge], i) => {
                const isActive = activeStep === i;
                const isPassed = activeStep > i;
                return (
                  <div
                    key={title}
                    style={{
                      borderRadius: 18,
                      border: `1.5px solid ${
                        isActive
                          ? COLORS.brand
                          : isPassed
                          ? "rgba(18,161,80,0.55)"
                          : "rgba(255,255,255,0.16)"
                      }`,
                      backgroundColor: isActive
                        ? "rgba(232,55,95,0.14)"
                        : isPassed
                        ? "rgba(18,161,80,0.08)"
                        : "rgba(255,255,255,0.03)",
                      padding: vertical ? "20px 18px" : "22px 20px",
                      boxShadow: isActive ? "0 0 28px rgba(232,55,95,0.28)" : "none",
                      transform: isActive ? "translateY(-4px)" : "translateY(0)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 13,
                          color: isActive ? "#F9A8B8" : "rgba(255,255,255,0.6)",
                          fontWeight: 600,
                        }}
                      >
                        Step {i + 1}
                      </span>
                      {isPassed && (
                        <span
                          style={{
                            fontFamily: FONTS.mono,
                            fontSize: 12,
                            color: COLORS.ok,
                            fontWeight: 700,
                          }}
                        >
                          CHECKED
                        </span>
                      )}
                    </div>
                    <h3
                      style={{
                        margin: "10px 0 0",
                        fontFamily: FONTS.display,
                        fontSize: vertical ? 24 : 23,
                        fontWeight: 500,
                        color: "#FFFFFF",
                      }}
                    >
                      {title}
                    </h3>
                    <p
                      style={{
                        margin: "8px 0 0",
                        fontFamily: FONTS.body,
                        fontSize: vertical ? 15.5 : 14.5,
                        lineHeight: 1.45,
                        color: "rgba(255,255,255,0.78)",
                      }}
                    >
                      {desc}
                    </p>
                    <span
                      style={{
                        display: "block",
                        marginTop: 14,
                        fontFamily: FONTS.body,
                        fontSize: 13,
                        fontWeight: 600,
                        color: COLORS.brand,
                      }}
                    >
                      {badge}
                    </span>
                  </div>
                );
              })}
            </div>

            <p
              style={{
                margin: "22px 0 0",
                fontFamily: FONTS.body,
                fontSize: vertical ? 16 : 15.5,
                color: "rgba(255,255,255,0.78)",
              }}
            >
              Approved payments settle on Concordium with $0 network fees and save a permanent, tamper-proof receipt on-chain.
            </p>
          </div>
        </div>
      </div>

      <AnimatedCursor
        x={cursorX}
        y={cursorY}
        clicking={clicking}
        clickProgress={clickProgress}
        visible={localFrame >= 75}
      />
    </div>
  );
};
