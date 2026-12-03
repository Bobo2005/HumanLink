export const FPS = 30;
export const TOTAL_DURATION_SEC = 156; // 2:36
export const TOTAL_FRAMES = TOTAL_DURATION_SEC * FPS; // 4,680

export type ChapterId =
  | "cover"
  | "overview"
  | "gate"
  | "dashboard"
  | "mcp"
  | "killswitch"
  | "explorer"
  | "closing";

export interface SceneSpec {
  id: ChapterId;
  startSec: number;
  endSec: number;
  startFrame: number;
  durationFrames: number;
  url: string;
  chapterIndex: number; // -1 for cover, 0..5 for 6 chapters, 5 for closing
  caption?: {
    step: string;
    label: string;
    headline: string;
    support: string;
    align: "left" | "right";
  };
  voiceover: string;
}

export const CHAPTER_PILLS = [
  { id: "overview", label: "OVERVIEW", num: "01" },
  { id: "gate", label: "4-STEP GATE", num: "02" },
  { id: "dashboard", label: "DASHBOARD", num: "03" },
  { id: "mcp", label: "MCP GUARD", num: "04" },
  { id: "killswitch", label: "KILL SWITCH", num: "05" },
  { id: "explorer", label: "EXPLORER", num: "06" },
] as const;

export const SCENES: SceneSpec[] = [
  {
    id: "cover",
    startSec: 0,
    endSec: 8,
    startFrame: 0,
    durationFrames: 240,
    url: "human-link-eight.vercel.app",
    chapterIndex: -1,
    voiceover:
      "HumanLink. Runtime spending rules, zero-knowledge compliance, and on-chain receipts for autonomous AI agents on Concordium.",
  },
  {
    id: "overview",
    startSec: 8,
    endSec: 22,
    startFrame: 240,
    durationFrames: 420,
    url: "human-link-eight.vercel.app",
    chapterIndex: 0,
    caption: {
      step: "01",
      label: "RUNTIME ACCOUNTABILITY",
      headline: "Agents that pay within limits.",
      support: "Verified on Concordium. Enforced before funds move.",
      align: "right",
    },
    voiceover:
      "AI agents can already pay APIs and vendors on their own. Without runtime guardrails, a single prompt slip can pay an unverified endpoint with no stop button and no audit trail. HumanLink fixes that before a single token moves.",
  },
  {
    id: "gate",
    startSec: 22,
    endSec: 38,
    startFrame: 660,
    durationFrames: 480,
    url: "human-link-eight.vercel.app/#how-it-works",
    chapterIndex: 1,
    caption: {
      step: "02",
      label: "4-STEP FAIL-CLOSED GATE",
      headline: "Every payment checked in 4 steps.",
      support: "Kill switch, verified recipient, ZKP privacy check, and spend cap.",
      align: "left",
    },
    voiceover:
      "Every payment passes a four-step, fail-closed gate. First, the kill switch. Second, a verified recipient check in Concordium's CIS-8004 registry. Third, a built-in zero-knowledge privacy check. And fourth, your live spending limit.",
  },
  {
    id: "dashboard",
    startSec: 38,
    endSec: 58,
    startFrame: 1140,
    durationFrames: 600,
    url: "human-link-eight.vercel.app/dashboard?agent=ccd-agent-001",
    chapterIndex: 2,
    caption: {
      step: "03",
      label: "OWNER DASHBOARD",
      headline: "Verified identity, live rules.",
      support: "CIS-8004 badge, versioned policy hash, and $0 sponsored gas.",
      align: "right",
    },
    voiceover:
      "Open the Owner Dashboard for agent ccd-agent-001. The owner verifies once on Concordium, giving the agent a live Verified on Concordium badge in CIS-8004. Every active rule is hashed into its public Agent Card, and every transaction settles with zero network fees.",
  },
  {
    id: "mcp",
    startSec: 58,
    endSec: 86,
    startFrame: 1740,
    durationFrames: 840,
    url: "human-link-eight.vercel.app/dashboard?agent=ccd-agent-001",
    chapterIndex: 3,
    caption: {
      step: "04",
      label: "BLOCK & ADAPT OVER MCP",
      headline: "Blocks bad calls. Settles good ones.",
      support: "Unverified payees are stopped; ZKP-verified payees settle at $0 gas.",
      align: "left",
    },
    voiceover:
      "Watch the guard work in real time over MCP. When the agent tries to pay an unverified vendor, HumanLink blocks the call before funds leave and logs a compact blocked receipt on-chain. The agent reads the structured error, switches to a verified vendor with a zero-knowledge EU region proof—revealing zero personal data—and settles cleanly with sponsored gas.",
  },
  {
    id: "killswitch",
    startSec: 86,
    endSec: 112,
    startFrame: 2580,
    durationFrames: 780,
    url: "human-link-eight.vercel.app/dashboard?agent=ccd-agent-001",
    chapterIndex: 4,
    caption: {
      step: "05",
      label: "REAL-TIME OWNER CONTROL",
      headline: "Edit rules. Freeze in one click.",
      support: "Every change bumps the cryptographic policy version immediately.",
      align: "right",
    },
    voiceover:
      "Owners stay in control mid-flight. Lower the max spend to one point five CCD and hit Save rules—HumanLink immediately bumps the policy to version two with a new cryptographic hash. Need an instant stop? Hit the Emergency kill switch. The banner turns red, the very next agent call is blocked on the spot, and one click brings it back online.",
  },
  {
    id: "explorer",
    startSec: 112,
    endSec: 142,
    startFrame: 3360,
    durationFrames: 900,
    url: "human-link-eight.vercel.app/explorer?agent=ccd-agent-001",
    chapterIndex: 5,
    caption: {
      step: "06",
      label: "PUBLIC PROOF & AUDIT",
      headline: "Verify any receipt on-chain.",
      support: "Live Concordium proof plus one-click EU AI Act audit export.",
      align: "left",
    },
    voiceover:
      "Anyone—a vendor, a partner, or a regulator—can inspect an agent in the Public Receipt Explorer. Search ccd-agent-001 to view its full rule history and every approved or blocked receipt. Click Verify receipt to match the policy hash directly against Concordium Testnet, open the transaction on CCDExplorer, or download a one-click EU AI Act Article 12 audit report with zero personal data.",
  },
  {
    id: "closing",
    startSec: 142,
    endSec: 156,
    startFrame: 4260,
    durationFrames: 420,
    url: "human-link-eight.vercel.app/explorer?agent=ccd-agent-001",
    chapterIndex: 5,
    voiceover:
      "Every rule versioned. Every payment gated. Every receipt verifiable on Concordium. Try it live at human-link-eight.vercel.app. HumanLink—verify, guard, prove.",
  },
];

export type SfxKind =
  | "click"
  | "type"
  | "chime_save"
  | "thud_block"
  | "chime_ok"
  | "whoosh";

export interface SfxEvent {
  frame: number;
  kind: SfxKind;
}

/**
 * Shared interface SFX timeline — synchronized directly to visual animations
 * so clicks, keystrokes, blocks, saves, and confirmations can never drift.
 */
export const SFX_EVENTS: SfxEvent[] = [
  // Scene transitions (subtle whoosh)
  { frame: 240, kind: "whoosh" },
  { frame: 660, kind: "whoosh" },
  { frame: 1140, kind: "whoosh" },
  { frame: 1740, kind: "whoosh" },
  { frame: 2580, kind: "whoosh" },
  { frame: 3360, kind: "whoosh" },
  { frame: 4260, kind: "whoosh" },

  // Scene 01 Overview: click "See How It Works"
  { frame: 585, kind: "click" },

  // Scene 02 4-Step Gate: highlight steps 1..4
  { frame: 780, kind: "click" },
  { frame: 870, kind: "click" },
  { frame: 960, kind: "click" },
  { frame: 1050, kind: "click" },

  // Scene 03 Dashboard: badge pop + active rules focus
  { frame: 1320, kind: "chime_ok" },

  // Scene 04 MCP Guard:
  // Call 1 blocked (frame 1740 + 185 = 1925)
  { frame: 1925, kind: "thud_block" },
  // ZKP verified (frame 1740 + 430 = 2170)
  { frame: 2170, kind: "click" },
  // Call 2 approved & paid (frame 1740 + 540 = 2280)
  { frame: 2280, kind: "chime_ok" },

  // Scene 05 Kill Switch:
  // Click input (2580 + 75 = 2655)
  { frame: 2655, kind: "click" },
  // Type "1.5" (2675, 2685, 2695)
  { frame: 2675, kind: "type" },
  { frame: 2685, kind: "type" },
  { frame: 2695, kind: "type" },
  // Click "Save rules" (2580 + 170 = 2750) -> Saved as rule v2 chime (2765)
  { frame: 2750, kind: "click" },
  { frame: 2765, kind: "chime_save" },
  // Click "Emergency kill switch" (2580 + 410 = 2990) -> Thud (2995)
  { frame: 2990, kind: "click" },
  { frame: 2995, kind: "thud_block" },
  // Incoming MCP blocked toast (2580 + 505 = 3085)
  { frame: 3085, kind: "thud_block" },
  // Click "Resume agent" (2580 + 645 = 3225) -> Chime ok (3235)
  { frame: 3225, kind: "click" },
  { frame: 3235, kind: "chime_ok" },

  // Scene 06 Explorer:
  // Click search input (3360 + 55 = 3415)
  { frame: 3415, kind: "click" },
  // Typing "ccd-agent-001" ticks
  { frame: 3430, kind: "type" },
  { frame: 3440, kind: "type" },
  { frame: 3450, kind: "type" },
  { frame: 3460, kind: "type" },
  { frame: 3470, kind: "type" },
  { frame: 3480, kind: "type" },
  // Click Search (3360 + 165 = 3525)
  { frame: 3525, kind: "click" },
  // Click Verify receipt (3360 + 470 = 3830) -> Verified on Concordium chime (3865)
  { frame: 3830, kind: "click" },
  { frame: 3865, kind: "chime_ok" },
  // Click Download Audit Report (3360 + 720 = 4080) -> Chime save (4095)
  { frame: 4080, kind: "click" },
  { frame: 4095, kind: "chime_save" },

  // Scene 07 Closing modal pop
  { frame: 4290, kind: "chime_save" },
];
