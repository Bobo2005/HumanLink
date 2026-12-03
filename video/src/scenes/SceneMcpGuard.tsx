import React from "react";
import { Easing, interpolate, spring, useVideoConfig } from "remotion";
import { AppHeader } from "../components/Overlays";
import { COLORS, EXAMPLE_DATA, FONTS } from "../tokens";

/**
 * Scene 04 (MCP Guard, 0:58-1:26, 840f): Block & Adapt Flow over MCP
 * Timeline inside scene (localFrame 0..840):
 *  - 0..90: Live Payment receipts + MCP call drawer opens
 *  - 90..185: Call #1 pay_with_guard -> unverified vendor (2.0 CCD)
 *  - 185 (global 1925): BLOCKED -> ERR_UNVERIFIED_COUNTERPARTY + red receipt slides in
 *  - 300..430: Agent reads structured error, obtains EU / EEA Region Concordium ZKP
 *  - 430 (global 2170): ZKP badge verified, retries for verified vendor ccd-agent-vendor-01 (1.2 CCD)
 *  - 540 (global 2280): APPROVED · Paid -> green receipt slides in ($0 fees · sponsored, Privacy verified)
 */
export const SceneMcpGuard: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  const { fps } = useVideoConfig();

  const camScale = interpolate(
    localFrame,
    [0, 60, 760, 840],
    [1.0, vertical ? 1.02 : 1.055, vertical ? 1.02 : 1.055, 1.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );

  const showCall1 = localFrame >= 65;
  const call1Blocked = localFrame >= 185;
  const showAdapt = localFrame >= 315;
  const zkpVerified = localFrame >= 430;
  const call2Approved = localFrame >= 540;

  const blockedSlide = spring({
    frame: Math.max(0, localFrame - 185),
    fps,
    config: { damping: 16, stiffness: 150 },
  });

  const approvedSlide = spring({
    frame: Math.max(0, localFrame - 540),
    fps,
    config: { damping: 16, stiffness: 150 },
  });

  const rBlocked = EXAMPLE_DATA.receiptBlocked;
  const rApproved = EXAMPLE_DATA.receiptApproved;
  const rOlder = EXAMPLE_DATA.receiptOlderApproved;

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          transform: `scale(${camScale})`,
          transformOrigin: "50% 44%",
        }}
      >
        <AppHeader activeTab="dashboard" compact={vertical} />

        <div
          style={{
            flex: 1,
            padding: vertical ? "20px 24px 160px" : "24px 48px",
            display: "grid",
            gridTemplateColumns: vertical ? "1fr" : "1.12fr 0.88fr",
            gap: 22,
            alignContent: "start",
          }}
        >
          {/* Left: Live Payment Receipts feed */}
          <div
            style={{
              borderRadius: 24,
              border: `1.5px solid ${COLORS.slate200}`,
              backgroundColor: COLORS.canvas,
              padding: vertical ? "20px 22px" : "24px 28px",
              boxShadow: "0 8px 24px rgba(17,23,34,0.05)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontFamily: FONTS.display, fontSize: 24, fontWeight: 400, color: COLORS.ink }}>
                Payment receipts
              </h3>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: FONTS.body,
                  fontSize: 13,
                  color: COLORS.ok,
                  fontWeight: 500,
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: COLORS.ok }} />
                Updates every 5 seconds
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {/* New APPROVED row slides in at frame 540 */}
              {call2Approved && (
                <div
                  style={{
                    borderRadius: 18,
                    border: `1.5px solid ${COLORS.ok}`,
                    backgroundColor: COLORS.okBg,
                    padding: "16px 18px",
                    opacity: approvedSlide,
                    transform: `translateY(${interpolate(approvedSlide, [0, 1], [-18, 0])}px)`,
                    boxShadow: "0 8px 22px rgba(18,161,80,0.14)",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <span
                      style={{
                        borderRadius: 999,
                        backgroundColor: COLORS.okSoft,
                        color: COLORS.ok,
                        padding: "4px 11px",
                        fontFamily: FONTS.body,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      APPROVED · Paid
                    </span>
                    <span style={{ fontFamily: FONTS.display, fontSize: 21, fontWeight: 500, color: COLORS.ink }}>
                      {rApproved.amountCcd} CCD
                    </span>
                    <span
                      style={{
                        borderRadius: 999,
                        backgroundColor: COLORS.night,
                        color: "#FFFFFF",
                        padding: "4px 10px",
                        fontFamily: FONTS.body,
                        fontSize: 11.5,
                        fontWeight: 600,
                      }}
                    >
                      $0 fees · sponsored
                    </span>
                    <span
                      style={{
                        borderRadius: 999,
                        backgroundColor: COLORS.slate100,
                        color: COLORS.ink,
                        padding: "4px 10px",
                        fontFamily: FONTS.body,
                        fontSize: 11.5,
                        fontWeight: 600,
                      }}
                    >
                      Privacy verified
                    </span>
                  </div>
                  <div style={{ marginTop: 7, fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.body }}>
                    Rule v1 · <span style={{ fontFamily: FONTS.mono }}>{rApproved.counterpartyBadgeId}</span> ·{" "}
                    {rApproved.timestamp}
                  </div>
                  <div style={{ marginTop: 6, fontFamily: FONTS.body, fontSize: 13, fontWeight: 600, color: COLORS.brand }}>
                    View on Concordium: {rApproved.txHash}
                  </div>
                </div>
              )}

              {/* New BLOCKED row slides in at frame 185 */}
              {call1Blocked && (
                <div
                  style={{
                    borderRadius: 18,
                    border: `1.5px solid ${COLORS.danger}`,
                    backgroundColor: COLORS.dangerBg,
                    padding: "16px 18px",
                    opacity: blockedSlide,
                    transform: `translateY(${interpolate(blockedSlide, [0, 1], [-18, 0])}px)`,
                    boxShadow: "0 8px 22px rgba(217,45,74,0.12)",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <span
                      style={{
                        borderRadius: 999,
                        backgroundColor: COLORS.dangerSoft,
                        color: COLORS.danger,
                        padding: "4px 11px",
                        fontFamily: FONTS.body,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      BLOCKED · Recorded on-chain
                    </span>
                    <span style={{ fontFamily: FONTS.display, fontSize: 21, fontWeight: 500, color: COLORS.ink }}>
                      {rBlocked.amountCcd} CCD
                    </span>
                    <span
                      style={{
                        borderRadius: 999,
                        backgroundColor: COLORS.night,
                        color: "#FFFFFF",
                        padding: "4px 10px",
                        fontFamily: FONTS.body,
                        fontSize: 11.5,
                        fontWeight: 600,
                      }}
                    >
                      $0 fees · sponsored
                    </span>
                  </div>
                  <div style={{ marginTop: 7, fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.body }}>
                    Rule v1 · <span style={{ fontFamily: FONTS.mono }}>{rBlocked.counterpartyBadgeId}</span> ·{" "}
                    {rBlocked.timestamp}
                  </div>
                  <div style={{ marginTop: 6, fontFamily: FONTS.mono, fontSize: 12, color: COLORS.danger, fontWeight: 600 }}>
                    {rBlocked.errorCode} · View on Concordium: {rBlocked.txHash}
                  </div>
                </div>
              )}

              {/* Existing baseline receipt */}
              <div
                style={{
                  borderRadius: 16,
                  border: `1px solid ${COLORS.slate200}`,
                  backgroundColor: COLORS.slate50,
                  padding: "14px 18px",
                  opacity: 0.85,
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      borderRadius: 999,
                      backgroundColor: COLORS.okSoft,
                      color: COLORS.ok,
                      padding: "4px 10px",
                      fontFamily: FONTS.body,
                      fontSize: 11.5,
                      fontWeight: 700,
                    }}
                  >
                    APPROVED · Paid
                  </span>
                  <span style={{ fontFamily: FONTS.display, fontSize: 19, color: COLORS.ink }}>
                    {rOlder.amountCcd} CCD
                  </span>
                  <span
                    style={{
                      borderRadius: 999,
                      backgroundColor: COLORS.night,
                      color: "#FFFFFF",
                      padding: "3px 9px",
                      fontFamily: FONTS.body,
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    $0 fees · sponsored
                  </span>
                </div>
                <div style={{ marginTop: 6, fontFamily: FONTS.body, fontSize: 13, color: COLORS.body }}>
                  Rule v1 · <span style={{ fontFamily: FONTS.mono }}>{rOlder.counterpartyBadgeId}</span> ·{" "}
                  {rOlder.timestamp}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Compact Live MCP Call Drawer */}
          <div
            style={{
              borderRadius: 24,
              backgroundColor: COLORS.night,
              border: "1.5px solid rgba(255,255,255,0.12)",
              padding: vertical ? "20px 22px" : "24px 26px",
              color: "#FFFFFF",
              boxShadow: "0 18px 40px rgba(17,23,34,0.3)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: COLORS.brand }} />
                <span style={{ fontFamily: FONTS.mono, fontSize: 13, fontWeight: 700, letterSpacing: "0.06em" }}>
                  MCP GUARD · LIVE STREAM
                </span>
              </div>
              <span style={{ fontFamily: FONTS.mono, fontSize: 12, color: "#94A3B8" }}>
                {EXAMPLE_DATA.agentId}
              </span>
            </div>

            {/* Attempt 1 */}
            {showCall1 && (
              <div
                style={{
                  borderRadius: 16,
                  backgroundColor: "rgba(255,255,255,0.04)",
                  border: `1px solid ${call1Blocked ? COLORS.danger : "rgba(255,255,255,0.12)"}`,
                  padding: "14px 16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: "#F9A8B8", fontWeight: 700 }}>
                    1. pay_with_guard()
                  </span>
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 11.5,
                      padding: "3px 9px",
                      borderRadius: 999,
                      backgroundColor: call1Blocked ? COLORS.danger : "rgba(255,255,255,0.1)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                    }}
                  >
                    {call1Blocked ? "BLOCKED" : "CHECKING..."}
                  </span>
                </div>
                <pre
                  style={{
                    margin: "8px 0 0",
                    fontFamily: FONTS.mono,
                    fontSize: 12.5,
                    lineHeight: 1.48,
                    color: "#CBD5E1",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {`recipient: "${EXAMPLE_DATA.vendorUnverified}"\namountCcd: 2.0`}
                </pre>
                {call1Blocked && (
                  <div
                    style={{
                      marginTop: 10,
                      borderRadius: 10,
                      backgroundColor: "rgba(217,45,74,0.18)",
                      padding: "8px 11px",
                      fontFamily: FONTS.mono,
                      fontSize: 12,
                      color: "#FCA5A5",
                    }}
                  >
                    ✗ ERR_UNVERIFIED_COUNTERPARTY · 0 CCD moved · logged on-chain
                  </div>
                )}
              </div>
            )}

            {/* Attempt 2: Adapt + ZKP + Retry */}
            {showAdapt && (
              <div
                style={{
                  borderRadius: 16,
                  backgroundColor: "rgba(255,255,255,0.04)",
                  border: `1px solid ${call2Approved ? COLORS.ok : zkpVerified ? COLORS.brand : "rgba(255,255,255,0.14)"}`,
                  padding: "14px 16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: "#86EFAC", fontWeight: 700 }}>
                    2. adapt + pay_with_guard()
                  </span>
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 11.5,
                      padding: "3px 9px",
                      borderRadius: 999,
                      backgroundColor: call2Approved
                        ? COLORS.ok
                        : zkpVerified
                        ? COLORS.brand
                        : "rgba(255,255,255,0.1)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                    }}
                  >
                    {call2Approved ? "APPROVED · PAID" : zkpVerified ? "ZKP VERIFIED" : "PROVING ZKP..."}
                  </span>
                </div>
                <pre
                  style={{
                    margin: "8px 0 0",
                    fontFamily: FONTS.mono,
                    fontSize: 12.5,
                    lineHeight: 1.48,
                    color: "#CBD5E1",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {`recipient: "${EXAMPLE_DATA.vendorVerified}"\namountCcd: 1.2\nzkpProof: "jurisdiction:EU_EEA" (0 PII)`}
                </pre>
                {call2Approved && (
                  <div
                    style={{
                      marginTop: 10,
                      borderRadius: 10,
                      backgroundColor: "rgba(18,161,80,0.18)",
                      padding: "8px 11px",
                      fontFamily: FONTS.mono,
                      fontSize: 12,
                      color: "#86EFAC",
                    }}
                  >
                    ✓ Settled 1.2 CCD · $0 gas sponsored · tx {rApproved.txHash}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
