import React from "react";
import { Easing, interpolate, spring, useVideoConfig } from "remotion";
import { AnimatedCursor, AppHeader } from "../components/Overlays";
import { COLORS, EXAMPLE_DATA, FONTS } from "../tokens";

/**
 * Scene 06 (Explorer, 1:52-2:22, 900f): Public Receipt Explorer `/explorer`
 * Exact copy from apps/web/src/pages/Explorer.tsx & components/ui.tsx
 * Local frames:
 *  - 0..55: Search bar view ("Check any agent before you trust it")
 *  - 55 (global 3415): Click input
 *  - 65..140: Type "ccd-agent-001"
 *  - 165 (global 3525): Click "Search" -> Results appear
 *  - 210..390: Smooth scroll past Rule change history (v2, v1) to Payment receipts
 *  - 470 (global 3830): Click "Verify receipt" -> Verifying... -> green inline banner (frame 505 / global 3865)
 *  - 570..650: Highlight "View on Concordium"
 *  - 720 (global 4080): Click "Download Audit Report" -> JSON preview badge pops (EU_AI_ACT_ARTICLE_12 · 0 raw PII)
 */
export const SceneExplorer: React.FC<{ localFrame: number; vertical?: boolean }> = ({
  localFrame,
  vertical = false,
}) => {
  const { fps } = useVideoConfig();

  const fullQuery = EXAMPLE_DATA.agentId;
  const typedLen = Math.floor(
    interpolate(localFrame, [65, 140], [0, fullQuery.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const queryText = localFrame < 65 ? "" : fullQuery.slice(0, typedLen);

  const hasResults = localFrame >= 170;
  const verifying = localFrame >= 472 && localFrame < 505;
  const verified = localFrame >= 505;
  const highlightConcordium = localFrame >= 575 && localFrame < 670;
  const showAuditModal = localFrame >= 725;

  // Smooth scroll down to Rule change history + Payment receipts, then back up slightly for Download Audit Report
  const scrollOffset = hasResults
    ? interpolate(
        localFrame,
        [170, 235, 360, 440, 660, 710],
        [0, vertical ? -200 : -180, vertical ? -200 : -180, vertical ? -450 : -385, vertical ? -450 : -385, vertical ? -160 : -140],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : 0;

  const camScale = interpolate(
    localFrame,
    [410, 465, 640, 690],
    [1.0, vertical ? 1.02 : 1.03, vertical ? 1.02 : 1.03, 1.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
  );

  const verifyPop = spring({
    frame: Math.max(0, localFrame - 505),
    fps,
    config: { damping: 15, stiffness: 160 },
  });

  const auditPop = spring({
    frame: Math.max(0, localFrame - 725),
    fps,
    config: { damping: 15, stiffness: 160 },
  });

  // Cursor path
  const cursorX = vertical
    ? interpolate(
        localFrame,
        [20, 55, 145, 165, 420, 470, 660, 720],
        [520, 380, 380, 810, 620, 560, 620, 760],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : interpolate(
        localFrame,
        [20, 55, 145, 165, 420, 470, 660, 720],
        [860, 720, 720, 1295, 1180, 1135, 1300, 1480],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      );

  const cursorY = vertical
    ? interpolate(
        localFrame,
        [20, 55, 145, 165, 420, 470, 660, 720],
        [420, 338, 338, 338, 690, 720, 430, 342],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      )
    : interpolate(
        localFrame,
        [20, 55, 145, 165, 420, 470, 660, 720],
        [360, 294, 294, 294, 515, 520, 350, 268],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }
      );

  const clickFrames = [55, 165, 470, 720];
  let clickProgress = 0;
  let clicking = false;
  for (const cf of clickFrames) {
    if (localFrame >= cf && localFrame <= cf + 26) {
      clickProgress = (localFrame - cf) / 26;
      clicking = localFrame <= cf + 8;
    }
  }

  const p2 = EXAMPLE_DATA.policyV2;
  const p1 = EXAMPLE_DATA.policyV1;
  const rOk = EXAMPLE_DATA.receiptApproved;
  const rBlk = EXAMPLE_DATA.receiptBlocked;

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          transform: `scale(${camScale})`,
          transformOrigin: "52% 56%",
        }}
      >
        <AppHeader activeTab="explorer" compact={vertical} />

        <div
          style={{
            flex: 1,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <div
            style={{
              padding: vertical ? "28px 26px 260px" : "28px 64px 200px",
              display: "flex",
              flexDirection: "column",
              gap: 20,
              transform: `translateY(${scrollOffset}px)`,
            }}
          >
            {/* Hero search header */}
            <div style={{ textAlign: "center", maxWidth: 880, margin: "0 auto", width: "100%" }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: FONTS.display,
                  fontSize: vertical ? 44 : 50,
                  fontWeight: 400,
                  color: COLORS.ink,
                  letterSpacing: "-0.02em",
                }}
              >
                Check any agent before you trust it
              </h1>
              <p style={{ margin: "10px 0 0", fontFamily: FONTS.body, fontSize: vertical ? 17 : 17.5, color: COLORS.body }}>
                Enter an agent ID or badge to check its status, spending rules, and payment receipts.
              </p>

              <div
                style={{
                  marginTop: 22,
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    borderRadius: 12,
                    border: `2px solid ${localFrame >= 55 && localFrame < 165 ? COLORS.brand : COLORS.slate300}`,
                    backgroundColor: COLORS.canvas,
                    padding: "13px 18px",
                    textAlign: "left",
                    fontFamily: queryText ? FONTS.mono : FONTS.body,
                    fontSize: 16.5,
                    color: queryText ? COLORS.ink : COLORS.slate400,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <span>{queryText || "Enter an agent ID or badge"}</span>
                  {localFrame >= 55 && localFrame < 160 && localFrame % 18 < 10 && (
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
                <div
                  style={{
                    borderRadius: 999,
                    backgroundColor: COLORS.brand,
                    color: "#FFFFFF",
                    padding: "13px 30px",
                    fontFamily: FONTS.body,
                    fontSize: 16,
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  Search
                </div>
              </div>
            </div>

            {/* Search results */}
            {hasResults && (
              <>
                {/* Agent summary card + Download Audit Report button */}
                <div
                  style={{
                    borderRadius: 24,
                    border: `1.5px solid ${COLORS.slate200}`,
                    backgroundColor: COLORS.canvas,
                    padding: vertical ? "20px 22px" : "22px 28px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      marginBottom: 14,
                    }}
                  >
                    <h3 style={{ margin: 0, fontFamily: FONTS.display, fontSize: 26, fontWeight: 500, color: COLORS.ink }}>
                      {EXAMPLE_DATA.agentId}
                    </h3>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        borderRadius: 999,
                        backgroundColor: COLORS.brand,
                        color: "#FFFFFF",
                        padding: "10px 22px",
                        fontFamily: FONTS.body,
                        fontSize: 14.5,
                        fontWeight: 600,
                        boxShadow: showAuditModal ? "0 0 0 4px rgba(232,55,95,0.22)" : "none",
                      }}
                    >
                      Download Audit Report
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
                        padding: "6px 14px",
                        fontFamily: FONTS.body,
                        fontSize: 13.5,
                        fontWeight: 600,
                      }}
                    >
                      <span style={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: COLORS.brand }} />
                      Verified on Concordium
                    </span>
                    <code style={{ fontFamily: FONTS.mono, fontSize: 14, color: COLORS.body }}>
                      {EXAMPLE_DATA.badgeId}
                    </code>
                    <span
                      style={{
                        borderRadius: 999,
                        backgroundColor: COLORS.okSoft,
                        color: COLORS.ok,
                        padding: "5px 12px",
                        fontFamily: FONTS.body,
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      ACTIVE
                    </span>
                  </div>
                </div>

                {/* Rule change history (v2, v1) */}
                <div
                  style={{
                    borderRadius: 24,
                    border: `1.5px solid ${COLORS.slate200}`,
                    backgroundColor: COLORS.canvas,
                    padding: vertical ? "20px 22px" : "22px 28px",
                  }}
                >
                  <h3 style={{ margin: "0 0 14px", fontFamily: FONTS.display, fontSize: 22, fontWeight: 400, color: COLORS.ink }}>
                    Rule change history
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {[p2, p1].map((p) => (
                      <div
                        key={p.version}
                        style={{
                          paddingBottom: 12,
                          borderBottom: `1px solid ${COLORS.slate100}`,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontFamily: FONTS.display, fontSize: 20, fontWeight: 600, color: COLORS.ink }}>
                            v{p.version}
                          </span>
                          <span style={{ fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.body }}>
                            {p.updatedAt}
                          </span>
                        </div>
                        <div style={{ marginTop: 4, fontFamily: FONTS.body, fontSize: 14, color: COLORS.body }}>
                          Active · max {p.maxAmountCcd} CCD · {p.privacyCheck} · verified recipients only
                        </div>
                        <div style={{ marginTop: 4, fontFamily: FONTS.mono, fontSize: 11.5, color: COLORS.ink }}>
                          {p.policyHash}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment receipts with Verify receipt + inline green verification banner */}
                <div
                  style={{
                    borderRadius: 24,
                    border: `1.5px solid ${verified ? COLORS.ok : COLORS.slate200}`,
                    backgroundColor: COLORS.canvas,
                    padding: vertical ? "20px 22px" : "22px 28px",
                    boxShadow: verified ? "0 0 0 4px rgba(18,161,80,0.14)" : "none",
                  }}
                >
                  <h3 style={{ margin: "0 0 14px", fontFamily: FONTS.display, fontSize: 22, fontWeight: 400, color: COLORS.ink }}>
                    Payment receipts
                  </h3>

                  {/* Receipt 1: APPROVED */}
                  <div style={{ paddingBottom: 16, borderBottom: `1px solid ${COLORS.slate100}` }}>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                      }}
                    >
                      <div>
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
                          <span style={{ fontFamily: FONTS.display, fontSize: 20, fontWeight: 500, color: COLORS.ink }}>
                            {rOk.amountCcd} CCD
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
                        <div style={{ marginTop: 6, fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.body }}>
                          Rule v2 · {rOk.counterpartyBadgeId} · {rOk.timestamp}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span
                          style={{
                            borderRadius: 999,
                            border: `1.5px solid ${verified ? COLORS.ok : COLORS.brand}`,
                            backgroundColor: verified ? COLORS.okBg : COLORS.canvas,
                            color: verified ? COLORS.ok : COLORS.ink,
                            padding: "6px 14px",
                            fontFamily: FONTS.body,
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          {verifying ? "Verifying…" : verified ? "✓ Verified" : "Verify receipt"}
                        </span>
                        <span
                          style={{
                            fontFamily: FONTS.body,
                            fontSize: 13.5,
                            fontWeight: 600,
                            color: COLORS.brand,
                            padding: highlightConcordium ? "4px 10px" : 0,
                            borderRadius: 999,
                            backgroundColor: highlightConcordium ? COLORS.brandSoft : "transparent",
                            textDecoration: highlightConcordium ? "underline" : "none",
                          }}
                        >
                          View on Concordium: {rOk.txHash}
                        </span>
                      </div>
                    </div>

                    {/* Green inline verification banner */}
                    {verified && (
                      <div
                        style={{
                          marginTop: 12,
                          borderRadius: 12,
                          backgroundColor: COLORS.okBg,
                          border: `1px solid rgba(18,161,80,0.35)`,
                          padding: "10px 14px",
                          fontFamily: FONTS.body,
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: COLORS.ok,
                          opacity: verifyPop,
                          transform: `translateY(${interpolate(verifyPop, [0, 1], [-8, 0])}px)`,
                        }}
                      >
                        Verified on Concordium · Matches rule v2 and finalized block {rOk.blockHash}.
                      </div>
                    )}
                  </div>

                  {/* Receipt 2: BLOCKED */}
                  <div style={{ paddingTop: 14 }}>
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
                      <span style={{ fontFamily: FONTS.display, fontSize: 19, color: COLORS.ink }}>
                        {rBlk.amountCcd} CCD
                      </span>
                      <span style={{ fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.body }}>
                        Rule v1 · {rBlk.counterpartyBadgeId}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* EU AI Act Article 12 JSON Audit Export Preview Badge */}
      {showAuditModal && (
        <div
          style={{
            position: "absolute",
            right: vertical ? 24 : 44,
            bottom: vertical ? 190 : 32,
            width: vertical ? "calc(100% - 48px)" : 470,
            borderRadius: 20,
            backgroundColor: COLORS.night,
            border: `1.5px solid ${COLORS.brand}`,
            padding: "18px 22px",
            color: "#FFFFFF",
            boxShadow: "0 22px 54px rgba(0,0,0,0.45)",
            opacity: auditPop,
            transform: `translateY(${interpolate(auditPop, [0, 1], [16, 0])}px)`,
            zIndex: 45,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <span
              style={{
                borderRadius: 999,
                backgroundColor: COLORS.brand,
                color: "#FFFFFF",
                padding: "4px 12px",
                fontFamily: FONTS.mono,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              EU_AI_ACT_ARTICLE_12 · 0 raw PII
            </span>
            <span style={{ fontFamily: FONTS.mono, fontSize: 12, color: "#86EFAC" }}>
              audit-ccd-agent-001.json
            </span>
          </div>
          <pre
            style={{
              margin: 0,
              fontFamily: FONTS.mono,
              fontSize: 12,
              lineHeight: 1.5,
              color: "#CBD5E1",
              whiteSpace: "pre-wrap",
            }}
          >
            {`{
  "standard": "EU_AI_ACT_ARTICLE_12",
  "agentId": "ccd-agent-001",
  "policyVersions": ["v1", "v2"],
  "receiptsVerifiedOnChain": 2,
  "rawPiiStored": 0
}`}
          </pre>
        </div>
      )}

      <AnimatedCursor
        x={cursorX}
        y={cursorY}
        clicking={clicking}
        clickProgress={clickProgress}
        visible={localFrame >= 15}
      />
    </div>
  );
};
