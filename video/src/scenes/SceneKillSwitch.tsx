import React from "react";
import { Easing, interpolate, spring, useVideoConfig } from "remotion";
import { AnimatedCursor, AppHeader } from "../components/Overlays";
import { COLORS, EXAMPLE_DATA, FONTS } from "../tokens";

/**
 * Scene 05 (Kill Switch, 1:26-1:52, 780f): Live Policy Edit & Emergency Stop
 * Local frames:
 *  - 0..75: Push into Spending & safety rules
 *  - 75 (global 2655): Click Max spend input
 *  - 95..125: Type "1.5"
 *  - 170 (global 2750): Click "Save rules" -> Saved as rule v2 + new SHA-256 policyHash
 *  - 280..360: Pan up to green ACTIVE banner
 *  - 410 (global 2990): Click "Emergency kill switch" -> Banner snaps red PAUSED BY KILL SWITCH
 *  - 505 (global 3085): Incoming MCP toast flashes "Blocked: ERR_AGENT_PAUSED (v3)"
 *  - 645 (global 3225): Click "Resume agent" -> Snaps back to green ACTIVE
 */
export const SceneKillSwitch: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  const { fps } = useVideoConfig();

  // Camera: push into rules card (0..280), pan up to status banner (290..690), pull back (700..780)
  const camScale = interpolate(
    localFrame,
    [0, 50, 270, 350, 690, 780],
    [1.0, vertical ? 1.02 : 1.035, vertical ? 1.02 : 1.035, vertical ? 1.02 : 1.03, vertical ? 1.02 : 1.03, 1.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );

  const camY = interpolate(
    localFrame,
    [0, 50, 270, 350, 690, 780],
    [0, vertical ? -140 : -92, vertical ? -140 : -92, vertical ? 0 : 6, vertical ? 0 : 6, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );

  // Typing "1.5" into Max spend per payment (CCD)
  const typedSpend =
    localFrame < 85
      ? "5"
      : localFrame < 95
      ? ""
      : localFrame < 105
      ? "1"
      : localFrame < 115
      ? "1."
      : "1.5";

  const savedV2 = localFrame >= 175;
  const isPaused = localFrame >= 412 && localFrame < 648;
  const showBlockedToast = localFrame >= 505 && localFrame < 640;

  const savePop = spring({
    frame: Math.max(0, localFrame - 175),
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  const toastPop = spring({
    frame: Math.max(0, localFrame - 505),
    fps,
    config: { damping: 15, stiffness: 170 },
  });

  // Active policy state
  const currentPolicy = isPaused
    ? EXAMPLE_DATA.policyV3Paused
    : savedV2
    ? EXAMPLE_DATA.policyV2
    : EXAMPLE_DATA.policyV1;

  // Cursor path (in viewport coordinates)
  const cursorX = vertical
    ? interpolate(
        localFrame,
        [20, 75, 130, 170, 340, 410, 580, 645],
        [450, 320, 320, 180, 400, 250, 250, 250],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : interpolate(
        localFrame,
        [20, 75, 130, 170, 340, 410, 580, 645],
        [520, 380, 380, 230, 1180, 1460, 1460, 1460],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      );

  const cursorY = vertical
    ? interpolate(
        localFrame,
        [20, 75, 130, 170, 340, 410, 580, 645],
        [460, 430, 430, 680, 440, 370, 370, 370],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : interpolate(
        localFrame,
        [20, 75, 130, 170, 340, 410, 580, 645],
        [360, 380, 380, 595, 310, 252, 252, 252],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      );

  const clickFrames = [75, 170, 410, 645];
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
          transform: `translateY(${camY}px) scale(${camScale})`,
          transformOrigin: "50% 45%",
        }}
      >
        <AppHeader activeTab="dashboard" compact={vertical} />

        <div
          style={{
            flex: 1,
            padding: vertical ? "20px 26px" : "24px 72px",
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {/* Status Banner: Snaps green (#12A150) -> red (#D92D4A) -> green (#12A150) */}
          <div
            style={{
              borderRadius: 24,
              backgroundColor: isPaused ? COLORS.danger : COLORS.ok,
              padding: vertical ? "24px 26px" : "26px 38px",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: vertical ? "column" : "row",
              alignItems: vertical ? "flex-start" : "center",
              justifyContent: "space-between",
              gap: 16,
              boxShadow: isPaused
                ? "0 16px 40px rgba(217,45,74,0.34)"
                : "0 14px 32px rgba(18,161,80,0.22)",
            }}
          >
            <div>
              <div style={{ fontFamily: FONTS.body, fontSize: 13.5, color: "rgba(255,255,255,0.85)" }}>
                Agent status · {EXAMPLE_DATA.agentId}
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: vertical ? 40 : 48,
                  fontWeight: 500,
                  lineHeight: 1.06,
                  color: "#FFFFFF",
                }}
              >
                {isPaused ? "PAUSED BY KILL SWITCH" : "ACTIVE"}
              </div>
              <div style={{ fontFamily: FONTS.body, fontSize: 15.5, color: "rgba(255,255,255,0.92)", marginTop: 4 }}>
                {isPaused
                  ? "All payments are blocked until you resume."
                  : "Payments are allowed within your rules."}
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
                boxShadow: "0 8px 20px rgba(0,0,0,0.16)",
              }}
            >
              {isPaused ? "Resume agent" : "Emergency kill switch"}
            </div>
          </div>

          {/* Two-column Spending & safety rules + Active rules */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: vertical ? "1fr" : "1fr 1fr",
              gap: 20,
            }}
          >
            {/* Left: Spending & safety rules */}
            <div
              style={{
                borderRadius: 24,
                border: `1.5px solid ${localFrame < 270 ? COLORS.brand : COLORS.slate200}`,
                backgroundColor: COLORS.canvas,
                padding: vertical ? "22px 24px" : "24px 28px",
                boxShadow: localFrame < 270 ? "0 0 0 4px rgba(232,55,95,0.12)" : "none",
              }}
            >
              <h3 style={{ margin: "0 0 16px", fontFamily: FONTS.display, fontSize: 23, fontWeight: 400, color: COLORS.ink }}>
                Spending &amp; safety rules
              </h3>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 14, color: COLORS.ink, marginBottom: 6 }}>
                    Max spend per payment (CCD)
                  </div>
                  <div
                    style={{
                      borderRadius: 12,
                      border: `2px solid ${localFrame >= 75 && localFrame < 170 ? COLORS.brand : COLORS.slate300}`,
                      padding: "11px 15px",
                      fontFamily: FONTS.body,
                      fontSize: 17,
                      fontWeight: 600,
                      color: COLORS.ink,
                      display: "flex",
                      alignItems: "center",
                      backgroundColor: COLORS.canvas,
                    }}
                  >
                    <span>{typedSpend}</span>
                    {localFrame >= 75 && localFrame < 165 && localFrame % 20 < 12 && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 2,
                          height: 20,
                          backgroundColor: COLORS.brand,
                          marginLeft: 2,
                        }}
                      />
                    )}
                  </div>
                </div>

                <div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 14, color: COLORS.ink, marginBottom: 6 }}>
                    Privacy check
                  </div>
                  <div
                    style={{
                      borderRadius: 12,
                      border: `1px solid ${COLORS.slate300}`,
                      padding: "11px 15px",
                      fontFamily: FONTS.body,
                      fontSize: 15.5,
                      color: COLORS.ink,
                    }}
                  >
                    EU / EEA Region (Zero-Knowledge Proof)
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 19,
                      height: 19,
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
                  <span style={{ fontFamily: FONTS.body, fontSize: 15, color: COLORS.ink }}>
                    Only pay verified recipients
                  </span>
                </div>

                <div>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 999,
                      backgroundColor: localFrame >= 165 && localFrame <= 180 ? COLORS.brandDark : COLORS.brand,
                      color: "#FFFFFF",
                      padding: "11px 26px",
                      fontFamily: FONTS.body,
                      fontSize: 15.5,
                      fontWeight: 600,
                    }}
                  >
                    Save rules
                  </span>
                </div>

                {/* Soft pink confirmation card */}
                {savedV2 && (
                  <div
                    style={{
                      borderRadius: 16,
                      backgroundColor: COLORS.brandSoft,
                      border: `1px solid rgba(232,55,95,0.28)`,
                      padding: "14px 16px",
                      opacity: savePop,
                      transform: `scale(${interpolate(savePop, [0, 1], [0.95, 1])})`,
                    }}
                  >
                    <div style={{ fontFamily: FONTS.body, fontSize: 15, fontWeight: 700, color: COLORS.brand }}>
                      Saved as rule v2
                    </div>
                    <div
                      style={{
                        marginTop: 4,
                        fontFamily: FONTS.mono,
                        fontSize: 11.5,
                        color: COLORS.ink,
                        wordBreak: "break-all",
                      }}
                    >
                      {EXAMPLE_DATA.policyV2.policyHash}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Active rules live update */}
            <div
              style={{
                borderRadius: 24,
                border: `1.5px solid ${COLORS.slate200}`,
                backgroundColor: COLORS.canvas,
                padding: vertical ? "22px 24px" : "24px 28px",
              }}
            >
              <h3 style={{ margin: "0 0 16px", fontFamily: FONTS.display, fontSize: 23, fontWeight: 400, color: COLORS.ink }}>
                Active rules
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
                {[
                  ["Rule version", `v${currentPolicy.version}`],
                  ["Max spend", `${currentPolicy.maxAmountCcd} CCD`],
                  ["Privacy check", currentPolicy.privacyCheck],
                  ["Verified recipients only", "Yes"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.body }}>{k}</div>
                    <div
                      style={{
                        fontFamily: FONTS.display,
                        fontSize: 21,
                        fontWeight: 600,
                        color: k === "Rule version" && savedV2 ? COLORS.brand : COLORS.ink,
                        marginTop: 2,
                      }}
                    >
                      {v}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 16 }}>
                <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.body }}>Rule fingerprint</div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    color: COLORS.ink,
                    wordBreak: "break-all",
                    marginTop: 4,
                    backgroundColor: savedV2 ? COLORS.brandSoft : COLORS.slate50,
                    padding: "8px 10px",
                    borderRadius: 10,
                    border: `1px solid ${savedV2 ? "rgba(232,55,95,0.3)" : COLORS.slate200}`,
                  }}
                >
                  {currentPolicy.policyHash}
                </div>
              </div>
              <div style={{ marginTop: 16, fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.body }}>
                {currentPolicy.version} versions recorded. Last updated {currentPolicy.updatedAt}.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Incoming MCP Blocked Toast when kill switch is active */}
      {showBlockedToast && (
        <div
          style={{
            position: "absolute",
            top: vertical ? 310 : 272,
            right: vertical ? 24 : 56,
            borderRadius: 16,
            backgroundColor: COLORS.night,
            border: `2px solid ${COLORS.danger}`,
            padding: "14px 20px",
            color: "#FFFFFF",
            boxShadow: "0 18px 44px rgba(217,45,74,0.35)",
            opacity: toastPop,
            transform: `translateY(${interpolate(toastPop, [0, 1], [-16, 0])}px)`,
            zIndex: 45,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: COLORS.danger,
              }}
            />
            <span style={{ fontFamily: FONTS.mono, fontSize: 13.5, fontWeight: 700, color: "#FCA5A5" }}>
              Blocked: ERR_AGENT_PAUSED (v3)
            </span>
          </div>
          <div style={{ marginTop: 4, fontFamily: FONTS.body, fontSize: 13, color: "#CBD5E1" }}>
            Incoming MCP call stopped immediately · 0 CCD moved
          </div>
        </div>
      )}

      <AnimatedCursor
        x={cursorX}
        y={cursorY}
        clicking={clicking}
        clickProgress={clickProgress}
        visible={localFrame >= 18}
      />
    </div>
  );
};
