import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = path.join(__dirname, "..");
const OUT_DIR = path.join(VIDEO_DIR, "out", "review");
fs.mkdirSync(OUT_DIR, { recursive: true });

const STILLS = [
  { comp: "HumanLinkDemo16x9", frame: 0, name: "00_cover_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 400, name: "01_overview_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 890, name: "02_gate_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 1380, name: "03_dashboard_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 2340, name: "04_mcp_guard_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 2790, name: "05a_policy_v2_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 3110, name: "05b_killswitch_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 3920, name: "06a_explorer_verified_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 4140, name: "06b_explorer_audit_16x9.png" },
  { comp: "HumanLinkDemo16x9", frame: 4400, name: "07_closing_16x9.png" },
  { comp: "HumanLinkDemo9x16", frame: 0, name: "00_cover_9x16.png" },
  { comp: "HumanLinkDemo9x16", frame: 2340, name: "04_mcp_guard_9x16.png" },
  { comp: "HumanLinkDemo9x16", frame: 4400, name: "07_closing_9x16.png" },
];

for (const s of STILLS) {
  const outPath = path.join(OUT_DIR, s.name);
  console.log(`Rendering ${s.name} (frame ${s.frame})...`);
  execSync(
    `npx remotion still src/index.ts ${s.comp} "${outPath}" --frame=${s.frame} --image-format=png`,
    { cwd: VIDEO_DIR, stdio: "inherit" }
  );
}
console.log("All review stills rendered to", OUT_DIR);
