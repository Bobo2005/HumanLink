import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { HumanLinkLogo } from "../components/BrandMark";
import { COLORS, EXAMPLE_DATA, FONTS } from "../tokens";

export const SceneCover: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  const { fps } = useVideoConfig();

  // Frame 0 must already be a finished cover image! Subtle breathing/polish only.
  const shimmerX = interpolate(localFrame, [0, 240], [-30, 130]);
  const pillGlow = 0.25 + 0.15 * Math.sin((localFrame / fps) * Math.PI * 1.67);

  const pillars = [
    {
      num: "1. VERIFY",
      body: "CIS-8004 identity & zero-knowledge region/age proofs.",
    },
    {
      num: "2. ENFORCE",
      body: "4-step fail-closed payment gate & instant kill switch.",
    },
    {
      num: "3. PROVE",
      body: "Tamper-proof on-chain receipts & EU AI Act audit export.",
    },
  ];

  const specs = [EXAMPLE_DATA.cisRegistry, "BUILT-IN ZKP", "$0 SPONSORED GAS"];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: vertical ? "48px 40px" : "44px 96px",
        position: "relative",
      }}
    >
      {/* Crisp white centered cover card with top tape/clip accent */}
      <div
        style={{
          position: "relative",
          width: vertical ? "100%" : 1440,
          backgroundColor: COLORS.canvas,
          borderRadius: 28,
          padding: vertical ? "52px 38px 44px" : "60px 68px 50px",
          boxShadow:
            "0 36px 90px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.12)",
          display: "flex",
          flexDirection: "column",
          gap: vertical ? 32 : 34,
        }}
      >
        {/* Top tape / clip accent */}
        <div
          style={{
            position: "absolute",
            top: -18,
            left: "50%",
            transform: "translateX(-50%)",
            width: vertical ? 124 : 152,
            height: 34,
            borderRadius: 8,
            background: "linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%)",
            border: "1.5px solid rgba(20,22,31,0.12)",
            boxShadow: "0 6px 16px rgba(0,0,0,0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 44,
              height: 4,
              borderRadius: 99,
              backgroundColor: COLORS.brand,
              opacity: 0.75,
            }}
          />
        </div>

        {/* Header Row: Logo + HUMANLINK + CONCORDIUM TESTNET pill */}
        <div
          style={{
            display: "flex",
            flexDirection: vertical ? "column" : "row",
            alignItems: vertical ? "flex-start" : "center",
            justifyContent: "space-between",
            gap: vertical ? 18 : 24,
          }}
        >
          <HumanLinkLogo size={vertical ? 54 : 68} uppercase />

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: vertical ? "10px 18px" : "12px 22px",
              borderRadius: 999,
              backgroundColor: COLORS.brandSoft,
              border: `1.5px solid ${COLORS.brand}`,
              boxShadow: `0 0 24px rgba(232,55,95,${pillGlow.toFixed(2)})`,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: COLORS.brand,
              }}
            />
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: vertical ? 15 : 16,
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: COLORS.brandDark,
              }}
            >
              CONCORDIUM TESTNET
            </span>
          </div>
        </div>

        {/* One-line subtitle */}
        <p
          style={{
            margin: 0,
            fontFamily: FONTS.body,
            fontSize: vertical ? 24 : 26,
            lineHeight: 1.42,
            color: COLORS.body,
            maxWidth: vertical ? "100%" : 1060,
          }}
        >
          Runtime spending rules, zero-knowledge compliance, and on-chain receipts for autonomous AI agents on Concordium.
        </p>

        {/* 3 Numbered Summary Tiles */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: vertical ? "1fr" : "repeat(3, 1fr)",
            gap: vertical ? 16 : 22,
          }}
        >
          {pillars.map((p, idx) => {
            const pulse = spring({
              frame: Math.max(0, localFrame - (30 + idx * 45)),
              fps,
              config: { damping: 16, stiffness: 120 },
            });
            const highlight = localFrame >= 30 + idx * 45 && localFrame <= 90 + idx * 45;
            return (
              <div
                key={p.num}
                style={{
                  borderRadius: 20,
                  border: `1.5px solid ${highlight ? COLORS.brand : COLORS.slate200}`,
                  backgroundColor: highlight ? COLORS.brandSoft : COLORS.slate50,
                  padding: vertical ? "22px 24px" : "26px 28px",
                  boxShadow: highlight
                    ? "0 10px 26px rgba(232,55,95,0.12)"
                    : "0 2px 6px rgba(17,23,34,0.04)",
                  transform: `translateY(${interpolate(pulse, [0, 1], [0, highlight ? -3 : 0])}px)`,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: vertical ? 16 : 15,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: COLORS.brand,
                    marginBottom: 10,
                  }}
                >
                  {p.num}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: vertical ? 20 : 18.5,
                    lineHeight: 1.4,
                    color: COLORS.ink,
                    fontWeight: 500,
                  }}
                >
                  {p.body}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Row: Spec Pills + subtle tag */}
        <div
          style={{
            display: "flex",
            flexDirection: vertical ? "column" : "row",
            alignItems: vertical ? "flex-start" : "center",
            justifyContent: "space-between",
            gap: vertical ? 16 : 20,
            paddingTop: 10,
            borderTop: `1px solid ${COLORS.slate200}`,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {specs.map((spec) => (
              <span
                key={spec}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "8px 15px",
                  borderRadius: 999,
                  backgroundColor: COLORS.night,
                  color: "#FFFFFF",
                  fontFamily: FONTS.mono,
                  fontSize: vertical ? 13.5 : 13.5,
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                }}
              >
                {spec}
              </span>
            ))}
          </div>

          <span
            style={{
              fontFamily: FONTS.display,
              fontStyle: "italic",
              fontSize: vertical ? 22 : 23,
              fontWeight: 500,
              color: COLORS.brand,
              letterSpacing: "0.01em",
              opacity: 0.92,
              backgroundImage: `linear-gradient(90deg, ${COLORS.brand} 0%, ${COLORS.brandDark} ${shimmerX}%, ${COLORS.brand} 100%)`,
              WebkitBackgroundClip: "text",
            }}
          >
            a walkthrough of the live app
          </span>
        </div>
      </div>
    </div>
  );
};
