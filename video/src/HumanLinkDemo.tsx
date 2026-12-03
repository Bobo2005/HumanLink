import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { BrowserChrome } from "./components/BrowserChrome";
import { CaptionCard, SubtitleBar, SubtitleSegment } from "./components/Overlays";
import { SceneClosing } from "./scenes/SceneClosing";
import { SceneCover } from "./scenes/SceneCover";
import { SceneDashboard } from "./scenes/SceneDashboard";
import { SceneExplorer } from "./scenes/SceneExplorer";
import { SceneKillSwitch } from "./scenes/SceneKillSwitch";
import { SceneGate, SceneOverview } from "./scenes/SceneLanding";
import { SceneMcpGuard } from "./scenes/SceneMcpGuard";
import subtitlesData from "./subtitles.json";
import { FPS, SCENES, SFX_EVENTS, SfxKind } from "./timeline";
import { COLORS } from "./tokens";

loadOutfit("normal", { weights: ["300", "400", "500", "600", "700"], subsets: ["latin"] });
loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });

const SUBTITLES = subtitlesData as SubtitleSegment[];

const SFX_FILES: Record<SfxKind, { file: string; volume: number }> = {
  click: { file: "audio/sfx_click.wav", volume: 0.42 },
  type: { file: "audio/sfx_type.wav", volume: 0.28 },
  chime_save: { file: "audio/sfx_chime_save.wav", volume: 0.55 },
  thud_block: { file: "audio/sfx_thud_block.wav", volume: 0.58 },
  chime_ok: { file: "audio/sfx_chime_ok.wav", volume: 0.55 },
  whoosh: { file: "audio/sfx_whoosh.wav", volume: 0.25 },
};

export const HumanLinkDemo: React.FC<{ vertical?: boolean }> = ({ vertical = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Determine active scene
  const activeScene =
    SCENES.find((s) => frame >= s.startFrame && frame < s.startFrame + s.durationFrames) ??
    SCENES[SCENES.length - 1];

  const localFrame = frame - activeScene.startFrame;

  const renderSceneContent = () => {
    switch (activeScene.id) {
      case "overview":
        return <SceneOverview localFrame={localFrame} vertical={vertical} />;
      case "gate":
        return <SceneGate localFrame={localFrame} vertical={vertical} />;
      case "dashboard":
        return <SceneDashboard localFrame={localFrame} vertical={vertical} />;
      case "mcp":
        return <SceneMcpGuard localFrame={localFrame} vertical={vertical} />;
      case "killswitch":
        return <SceneKillSwitch localFrame={localFrame} vertical={vertical} />;
      case "explorer":
        return <SceneExplorer localFrame={localFrame} vertical={vertical} />;
      case "closing":
        return <SceneClosing localFrame={localFrame} vertical={vertical} />;
      default:
        return null;
    }
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.night,
        backgroundImage:
          "radial-gradient(circle at 18% 12%, rgba(232,55,95,0.14), transparent 42%), radial-gradient(circle at 84% 85%, rgba(18,161,80,0.08), transparent 40%), linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 48px 48px, 48px 48px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Master Soundtrack Music Bed (with speech-synced ducking) */}
      <Audio src={staticFile("audio/music.wav")} volume={0.85} />

      {/* Studio Voiceover Tracks */}
      {SUBTITLES.map((seg) => (
        <Sequence key={seg.sceneId} from={Math.round(seg.audioStartSec * FPS)}>
          <Audio src={staticFile(`audio/vo_${seg.sceneId}.mp3`)} volume={1.0} />
        </Sequence>
      ))}

      {/* Timeline-Locked Interface SFX */}
      {SFX_EVENTS.map((ev, idx) => {
        const cfg = SFX_FILES[ev.kind];
        return (
          <Sequence key={`${ev.kind}-${ev.frame}-${idx}`} from={ev.frame} durationInFrames={30}>
            <Audio src={staticFile(cfg.file)} volume={cfg.volume} />
          </Sequence>
        );
      })}

      {/* Main Stage */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          padding:
            activeScene.id === "cover"
              ? 0
              : vertical
              ? "36px 24px 8px"
              : "24px 44px 6px",
          position: "relative",
        }}
      >
        {activeScene.id === "cover" ? (
          <SceneCover localFrame={localFrame} vertical={vertical} />
        ) : (
          <div style={{ width: "100%", height: "100%", position: "relative" }}>
            <BrowserChrome
              url={activeScene.url}
              activeChapterIndex={activeScene.chapterIndex}
              vertical={vertical}
            >
              {renderSceneContent()}
              {activeScene.caption && (
                <CaptionCard
                  step={activeScene.caption.step}
                  label={activeScene.caption.label}
                  headline={activeScene.caption.headline}
                  support={activeScene.caption.support}
                  align={activeScene.caption.align}
                  localFrame={localFrame}
                  durationFrames={activeScene.durationFrames}
                  vertical={vertical}
                />
              )}
            </BrowserChrome>
          </div>
        )}
      </div>

      {/* Synced Word-by-Word Subtitle Bar in Dark Bottom Margin */}
      <SubtitleBar segments={SUBTITLES} frame={frame} fps={fps} vertical={vertical} />
    </AbsoluteFill>
  );
};
