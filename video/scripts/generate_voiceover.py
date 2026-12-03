import asyncio
import json
import os
import edge_tts

VOICE = "en-US-AndrewNeural"
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "public", "audio")
SUBS_PATH = os.path.join(os.path.dirname(__file__), "..", "src", "subtitles.json")

SCENES = [
    {
        "id": "cover",
        "startSec": 0.4,
        "maxDuration": 7.1,
        "text": "HumanLink. Runtime spending rules, zero-knowledge compliance, and on-chain receipts for autonomous AI agents on Concordium.",
    },
    {
        "id": "overview",
        "startSec": 8.4,
        "maxDuration": 13.0,
        "text": "AI agents can already pay APIs and vendors on their own. Without runtime guardrails, a single prompt slip can pay an unverified endpoint with no stop button and no audit trail. HumanLink fixes that before a single token moves.",
    },
    {
        "id": "gate",
        "startSec": 22.4,
        "maxDuration": 15.0,
        "text": "Every payment passes a four-step, fail-closed gate. First, the kill switch. Second, a verified recipient check in Concordium's CIS-8004 registry. Third, a built-in zero-knowledge privacy check. And fourth, your live spending limit.",
    },
    {
        "id": "dashboard",
        "startSec": 38.4,
        "maxDuration": 19.0,
        "text": "Open the Owner Dashboard for agent ccd-agent-001. The owner verifies once on Concordium, giving the agent a live Verified on Concordium badge in CIS-8004. Every active rule is hashed into its public Agent Card, and every transaction settles with zero network fees.",
    },
    {
        "id": "mcp",
        "startSec": 58.4,
        "maxDuration": 27.0,
        "text": "Watch the guard work in real time over MCP. When the agent tries to pay an unverified vendor, HumanLink blocks the call before funds leave and logs a compact blocked receipt on-chain. The agent reads the structured error, switches to a verified vendor with a zero-knowledge EU region proof—revealing zero personal data—and settles cleanly with sponsored gas.",
    },
    {
        "id": "killswitch",
        "startSec": 86.4,
        "maxDuration": 25.0,
        "text": "Owners stay in control mid-flight. Lower the max spend to one point five CCD and hit Save rules—HumanLink immediately bumps the policy to version two with a new cryptographic hash. Need an instant stop? Hit the Emergency kill switch. The banner turns red, the very next agent call is blocked on the spot, and one click brings it back online.",
    },
    {
        "id": "explorer",
        "startSec": 112.4,
        "maxDuration": 29.0,
        "text": "Anyone—a vendor, a partner, or a regulator—can inspect an agent in the Public Receipt Explorer. Search ccd-agent-001 to view its full rule history and every approved or blocked receipt. Click Verify receipt to match the policy hash directly against Concordium Testnet, open the transaction on CCDExplorer, or download a one-click EU AI Act Article 12 audit report with zero personal data.",
    },
    {
        "id": "closing",
        "startSec": 142.4,
        "maxDuration": 12.2,
        "text": "Every rule versioned. Every payment gated. Every receipt verifiable on Concordium. Try it live at human-link-eight.vercel.app. HumanLink—verify, guard, prove.",
    },
]


async def synth_scene(scene: dict, rate: str = "+0%"):
    out_mp3 = os.path.join(OUT_DIR, f"vo_{scene['id']}.mp3")
    communicate = edge_tts.Communicate(
        scene["text"],
        VOICE,
        rate=rate,
        boundary="WordBoundary",
    )
    words = []
    with open(out_mp3, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                offset_sec = chunk["offset"] / 10_000_000.0
                dur_sec = chunk["duration"] / 10_000_000.0
                words.append(
                    {
                        "word": chunk["text"],
                        "startSec": round(scene["startSec"] + offset_sec, 3),
                        "endSec": round(scene["startSec"] + offset_sec + dur_sec, 3),
                    }
                )
    duration = (words[-1]["endSec"] - scene["startSec"]) if words else 0.0
    return words, duration


async def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    all_segments = []

    for scene in SCENES:
        words, dur = await synth_scene(scene, rate="-2%")
        # If speech exceeds maxDuration, gently speed up so it never clips next scene
        if dur > scene["maxDuration"]:
            pct = min(22, int(((dur / scene["maxDuration"]) - 1.0) * 100) + 4)
            print(f"[{scene['id']}] {dur:.2f}s > {scene['maxDuration']}s, retrying at +{pct}%")
            words, dur = await synth_scene(scene, rate=f"+{pct}%")
        print(f"[{scene['id']}] {dur:.2f}s (budget {scene['maxDuration']}s) · {len(words)} words")

        # Group words into readable subtitle chunks (~12-16 words per line or sentence breaks)
        chunks = []
        current = []
        for w in words:
            current.append(w)
            ends_sentence = w["word"].endswith((".", "?", "!"))
            if len(current) >= 13 or (ends_sentence and len(current) >= 5):
                chunks.append(
                    {
                        "sceneId": scene["id"],
                        "startSec": current[0]["startSec"],
                        "endSec": current[-1]["endSec"],
                        "words": current,
                    }
                )
                current = []
        if current:
            chunks.append(
                {
                    "sceneId": scene["id"],
                    "startSec": current[0]["startSec"],
                    "endSec": current[-1]["endSec"],
                    "words": current,
                }
            )

        all_segments.append(
            {
                "sceneId": scene["id"],
                "audioStartSec": scene["startSec"],
                "audioDurationSec": round(dur, 3),
                "chunks": chunks,
            }
        )

    with open(SUBS_PATH, "w", encoding="utf-8") as f:
        json.dump(all_segments, f, indent=2)
    print(f"Saved subtitles to {SUBS_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
