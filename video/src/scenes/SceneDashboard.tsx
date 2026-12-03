import React from "react";
import { Easing, interpolate } from "remotion";
import { AppHeader } from "../components/Overlays";
import { COLORS, EXAMPLE_DATA, FONTS } from "../tokens";

/**
 * Scene 03 (Dashboard, 0:38-0:58, 600f): Owner Dashboard `/dashboard?agent=ccd-agent-001`
 * Exact copy from apps/web/src/pages/Dashboard.tsx & components/ui.tsx
 */
export const SceneDashboard: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  // Purposeful camera moves:
  // 0-120: overview of top banner
  // 120-320: subtle push into Identity & Verified on Concordium badge
  // 320-520: focus on Active rules v1 & policy hash
  // 520-600: pull back cleanly
  const camScale = interpolate(
    localFrame,
    [0, 90, 150, 310, 360, 520, 600],
    [1.0, 1.0, vertical ? 1.02 : 1.03, vertical ? 1.02 : 1.03, vertical ? 1.02 : 1.035, vertical ? 1.02 : 1.035, 1.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );
  const camY = interpolate(
    localFrame,
    [0, 90, 150, 310, 360, 520, 600],
    [0, 0, vertical ? -16 : -14, vertical ? -16 : -14, vertical ? -120 : -72, vertical ? -120 : -72, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );

  const highlightIdentity = localFrame >= 150 && localFrame < 340;
  const highlightRules = localFrame >= 355 && localFrame < 545;

  const p1 = EXAMPLE_DATA.policyV1;

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          transform: `translateY(${camY}px) scale(${camScale})`,
          transformOrigin: "50% 42%",
        }}
      >
        <AppHeader activeTab="dashboard" compact={vertical} />

        <div
          style={{
            flex: 1,
            padding: vertical ? "24px 26px" : "24px 72px",
            display: "flex",
            flexDirection: "column",
            gap: vertical ? 18 : 18,
          }}
        >
          {/* Page title & wallet bar */}
          <div
            style={{
              display: "flex",
              flexDirection: vertical ? "column" : "row",
              alignItems: vertical ? "flex-start" : "flex-end",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div>
              <h1
                style={{
                  margin: 0,
                  fontFamily: FONTS.display,
                  fontSize: vertical ? 38 : 42,
                  fontWeight: 400,
                  color: COLORS.ink,
                  letterSpacing: "-0.02em",
                }}
              >
                Owner dashboard
              </h1>
              <p
                style={{
                  margin: "6px 0 0",
                  fontFamily: FONTS.body,
                  fontSize: vertical ? 16 : 16.5,
                  color: COLORS.body,
                }}
              >
                Manage spending limits and safety controls for{" "}
                <code style={{ fontFamily: FONTS.mono, color: COLORS.ink, fontWeight: 600 }}>
                  {EXAMPLE_DATA.agentId}
                </code>{" "}
                in real time.
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 999,
                  border: `1px solid ${COLORS.slate200}`,
                  backgroundColor: COLORS.canvas,
                  padding: "7px 14px",
                  fontSize: 13,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: COLORS.ok }} />
                <span style={{ fontFamily: FONTS.mono, color: COLORS.ink }}>{EXAMPLE_DATA.ownerWallet}</span>
                <span
                  style={{
                    borderRadius: 999,
                    backgroundColor: COLORS.brandSoft,
                    color: COLORS.brand,
                    padding: "2px 9px",
                    fontWeight: 600,
                    fontSize: 12,
                  }}
                >
                  Owner
                </span>
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 999,
                  border: `1px solid ${COLORS.slate200}`,
                  backgroundColor: COLORS.canvas,
                  padding: "7px 14px",
                  fontSize: 13,
                }}
              >
                <span style={{ fontFamily: FONTS.body, fontSize: 11, fontWeight: 600, color: COLORS.body }}>
                  AGENT
                </span>
                <span style={{ fontFamily: FONTS.mono, color: COLORS.ink, fontWeight: 600 }}>
                  {EXAMPLE_DATA.agentId}
                </span>
              </div>
            </div>
          </div>

          {/* Green ACTIVE status banner */}
          <div
            style={{
              borderRadius: 24,
              backgroundColor: COLORS.ok,
              padding: vertical ? "24px 26px" : "24px 36px",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: vertical ? "column" : "row",
              alignItems: vertical ? "flex-start" : "center",
              justifyContent: "space-between",
              gap: 16,
              boxShadow: "0 14px 32px rgba(18,161,80,0.22)",
            }}
          >
            <div>
              <div style={{ fontFamily: FONTS.body, fontSize: 13.5, color: "rgba(255,255,255,0.85)" }}>
                Agent status
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: vertical ? 44 : 48,
                  fontWeight: 500,
                  lineHeight: 1.06,
                  color: "#FFFFFF",
                }}
              >
                ACTIVE
              </div>
              <div style={{ fontFamily: FONTS.body, fontSize: 15.5, color: "rgba(255,255,255,0.92)", marginTop: 4 }}>
                Payments are allowed within your rules.
              </div>
            </div>

            <div
              style={{
                borderRadius: 999,
                backgroundColor: "#FFFFFF",
                color: COLORS.ink,
                padding: vertical ? "14px 26px" : "16px 30px",
                fontFamily: FONTS.body,
                fontSize: vertical ? 17 : 18,
                fontWeight: 600,
                boxShadow: "0 8px 20px rgba(0,0,0,0.14)",
              }}
            >
              Emergency kill switch
            </div>
          </div>

          {/* Identity Section */}
          <div
            style={{
              borderRadius: 24,
              border: `1.5px solid ${highlightIdentity ? COLORS.brand : COLORS.slate200}`,
              backgroundColor: COLORS.canvas,
              padding: vertical ? "20px 22px" : "22px 28px",
              boxShadow: highlightIdentity
                ? "0 0 0 4px rgba(232,55,95,0.14), 0 12px 30px rgba(232,55,95,0.1)"
                : "none",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontFamily: FONTS.display, fontSize: 22, fontWeight: 400, color: COLORS.ink }}>
                Identity
              </h3>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  borderRadius: 999,
                  backgroundColor: COLORS.night,
                  color: "#FFFFFF",
                  padding: "6px 13px",
                  fontFamily: FONTS.body,
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                $0 fees · sponsored
              </span>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 999,
                  backgroundColor: COLORS.brandSoft,
                  color: COLORS.brand,
                  padding: "8px 16px",
                  fontFamily: FONTS.body,
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: COLORS.brand }} />
                Verified on Concordium
              </span>
              <code style={{ fontFamily: FONTS.mono, fontSize: 14.5, color: COLORS.body }}>
                {EXAMPLE_DATA.badgeId}
              </code>
              <span style={{ fontFamily: FONTS.body, fontSize: 14, fontWeight: 600, color: COLORS.brand }}>
                View registry
              </span>
            </div>

            <p style={{ margin: "12px 0 0", fontFamily: FONTS.body, fontSize: 15, color: COLORS.body }}>
              Payments settle on Concordium with{" "}
              <strong style={{ color: COLORS.ink }}>$0 network fees</strong> — every transaction is sponsored for you.{" "}
              <span style={{ color: COLORS.brand, fontWeight: 600 }}>Public Agent Card</span>
            </p>
          </div>

          {/* Two-column Spending & Safety Rules + Active Rules */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: vertical ? "1fr" : "1fr 1fr",
              gap: 18,
            }}
          >
            {/* Left: Spending & safety rules */}
            <div
              style={{
                borderRadius: 24,
                border: `1.5px solid ${COLORS.slate200}`,
                backgroundColor: COLORS.canvas,
                padding: vertical ? "20px 22px" : "22px 26px",
              }}
            >
              <h3 style={{ margin: "0 0 14px", fontFamily: FONTS.display, fontSize: 22, fontWeight: 400, color: COLORS.ink }}>
                Spending &amp; safety rules
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.ink, marginBottom: 5 }}>
                    Max spend per payment (CCD)
                  </div>
                  <div
                    style={{
                      borderRadius: 12,
                      border: `1px solid ${COLORS.slate300}`,
                      padding: "10px 14px",
                      fontFamily: FONTS.body,
                      fontSize: 15.5,
                      color: COLORS.ink,
                    }}
                  >
                    5
                  </div>
                </div>
                <div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.ink, marginBottom: 5 }}>
                    Privacy check
                  </div>
                  <div
                    style={{
                      borderRadius: 12,
                      border: `1px solid ${COLORS.slate300}`,
                      padding: "10px 14px",
                      fontFamily: FONTS.body,
                      fontSize: 15,
                      color: COLORS.ink,
                    }}
                  >
                    EU / EEA Region (Zero-Knowledge Proof)
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 2 }}>
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 5,
                      backgroundColor: COLORS.brand,
                      color: "#FFFFFF",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    ✓
                  </div>
                  <span style={{ fontFamily: FONTS.body, fontSize: 14.5, color: COLORS.ink }}>
                    Only pay verified recipients
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Active rules */}
            <div
              style={{
                borderRadius: 24,
                border: `1.5px solid ${highlightRules ? COLORS.brand : COLORS.slate200}`,
                backgroundColor: COLORS.canvas,
                padding: vertical ? "20px 22px" : "22px 26px",
                boxShadow: highlightRules
                  ? "0 0 0 4px rgba(232,55,95,0.14), 0 12px 30px rgba(232,55,95,0.1)"
                  : "none",
              }}
            >
              <h3 style={{ margin: "0 0 14px", fontFamily: FONTS.display, fontSize: 22, fontWeight: 400, color: COLORS.ink }}>
                Active rules
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 14 }}>
                {[
                  ["Rule version", `v${p1.version}`],
                  ["Max spend", `${p1.maxAmountCcd} CCD`],
                  ["Privacy check", p1.privacyCheck],
                  ["Verified recipients only", "Yes"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.body }}>{k}</div>
                    <div style={{ fontFamily: FONTS.display, fontSize: 19, fontWeight: 500, color: COLORS.ink, marginTop: 2 }}>
                      {v}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 14 }}>
                <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.body }}>Rule fingerprint</div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    color: COLORS.ink,
                    wordBreak: "break-all",
                    marginTop: 3,
                    backgroundColor: COLORS.slate50,
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: `1px solid ${COLORS.slate200}`,
                  }}
                >
                  {p1.policyHash}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
