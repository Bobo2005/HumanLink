import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, "..", "public", "audio");
const SUBS_PATH = path.join(__dirname, "..", "src", "subtitles.json");
const SAMPLE_RATE = 44100;

fs.mkdirSync(OUT_DIR, { recursive: true });

function writeWav(filePath, left, right) {
  const numSamples = left.length;
  const numChannels = right ? 2 : 1;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    offset += 2;
    if (right) {
      const r = Math.max(-1, Math.min(1, right[i]));
      buffer.writeInt16LE(Math.round(r * 32767), offset);
      offset += 2;
    }
  }
  fs.writeFileSync(filePath, buffer);
}

// Deterministic pseudo-random for soft lo-fi hi-hats and air whoosh
let seed = 1337;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function generateSfx() {
  // 1. Soft UI click (60ms)
  {
    const n = Math.floor(SAMPLE_RATE * 0.06);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 140);
      buf[i] =
        (Math.sin(2 * Math.PI * 1400 * t) * 0.45 +
          Math.sin(2 * Math.PI * 2800 * t) * 0.2) *
        env *
        0.5;
    }
    writeWav(path.join(OUT_DIR, "sfx_click.wav"), buf);
  }

  // 2. Typing tick (45ms)
  {
    const n = Math.floor(SAMPLE_RATE * 0.045);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 180);
      buf[i] =
        (Math.sin(2 * Math.PI * 950 * t) * 0.35 + (rand() * 2 - 1) * 0.25) *
        env *
        0.4;
    }
    writeWav(path.join(OUT_DIR, "sfx_type.wav"), buf);
  }

  // 3. Policy save chime (C5 -> G5 warm marimba/bell, 550ms)
  {
    const n = Math.floor(SAMPLE_RATE * 0.55);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const n1 =
        Math.sin(2 * Math.PI * 523.25 * t) * Math.exp(-t * 8) * 0.45 +
        Math.sin(2 * Math.PI * 1046.5 * t) * Math.exp(-t * 14) * 0.15;
      const t2 = Math.max(0, t - 0.11);
      const n2 =
        t >= 0.11
          ? Math.sin(2 * Math.PI * 783.99 * t2) * Math.exp(-t2 * 7) * 0.45 +
            Math.sin(2 * Math.PI * 1567.98 * t2) * Math.exp(-t2 * 13) * 0.14
          : 0;
      buf[i] = (n1 + n2) * 0.65;
    }
    writeWav(path.join(OUT_DIR, "sfx_chime_save.wav"), buf);
  }

  // 4. Low muted thud for BLOCKED / KILL SWITCH (320ms)
  {
    const n = Math.floor(SAMPLE_RATE * 0.32);
    const buf = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const freq = 125 * Math.exp(-t * 5.5) + 42;
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const env = Math.exp(-t * 14) * Math.min(1, t / 0.005);
      buf[i] = Math.sin(phase) * env * 0.72;
    }
    writeWav(path.join(OUT_DIR, "sfx_thud_block.wav"), buf);
  }

  // 5. Crisp confirmation chime for APPROVED / Verified (E5 -> G#5 -> B5, 650ms)
  {
    const n = Math.floor(SAMPLE_RATE * 0.65);
    const buf = new Float32Array(n);
    const notes = [
      [0.0, 659.25],
      [0.08, 830.61],
      [0.16, 987.77],
    ];
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      let v = 0;
      for (const [start, freq] of notes) {
        if (t >= start) {
          const dt = t - start;
          v +=
            (Math.sin(2 * Math.PI * freq * dt) * 0.35 +
              Math.sin(2 * Math.PI * freq * 2 * dt) * 0.1) *
            Math.exp(-dt * 6.5);
        }
      }
      buf[i] = v * 0.65;
    }
    writeWav(path.join(OUT_DIR, "sfx_chime_ok.wav"), buf);
  }

  // 6. Soft filtered transition whoosh (300ms)
  {
    const n = Math.floor(SAMPLE_RATE * 0.3);
    const buf = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const noise = rand() * 2 - 1;
      lp = lp * 0.92 + noise * 0.08;
      const env = Math.sin((Math.PI * i) / n) ** 1.6;
      buf[i] = lp * env * 0.45;
    }
    writeWav(path.join(OUT_DIR, "sfx_whoosh.wav"), buf);
  }
}

function generateMusicBed() {
  const durationSec = 156;
  const totalSamples = durationSec * SAMPLE_RATE;
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  // Read speech intervals from subtitles.json for smooth ducking
  const speechWindows = [];
  if (fs.existsSync(SUBS_PATH)) {
    const subs = JSON.parse(fs.readFileSync(SUBS_PATH, "utf-8"));
    for (const seg of subs) {
      speechWindows.push([
        seg.audioStartSec - 0.15,
        seg.audioStartSec + seg.audioDurationSec + 0.2,
      ]);
    }
  }

  // Chapter start times (seconds) so every chapter lands on a fresh bar downbeat
  const chapterStarts = [0, 8, 22, 38, 58, 86, 112, 142];

  // 100 BPM: 1 beat = 0.6s, 1 bar (4 beats) = 2.4s
  const beatSec = 0.6;
  const barSec = beatSec * 4;

  // Warm modern lo-fi chord progression (Hz): Fmaj7 -> Em7 -> Dm7 -> Cmaj7
  const chords = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [164.81, 196.0, 246.94, 293.66], // Em7
    [146.83, 174.61, 220.0, 261.63], // Dm7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
  ];
  const bassNotes = [87.31, 82.41, 73.42, 65.41];

  let duckEnv = 1.0;
  let hhLp = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;

    // Find current chapter start so bar phase resets cleanly on every chapter cut
    let chStart = 0;
    let chIdx = 0;
    for (let c = chapterStarts.length - 1; c >= 0; c--) {
      if (t >= chapterStarts[c]) {
        chStart = chapterStarts[c];
        chIdx = c;
        break;
      }
    }
    const localT = t - chStart;
    const barIndex = Math.floor(localT / barSec);
    const inBar = localT - barIndex * barSec;
    const beatIndex = Math.floor(inBar / beatSec);
    const inBeat = inBar - beatIndex * beatSec;

    const chord = chords[(barIndex + chIdx) % chords.length];
    const bassFreq = bassNotes[(barIndex + chIdx) % bassNotes.length];

    // Warm electric-piano / Rhodes pad with gentle tremolo & bar envelope
    const padEnv =
      Math.min(1, inBar / 0.08) * (0.65 + 0.35 * Math.exp(-inBar * 0.9));
    let padL = 0;
    let padR = 0;
    for (let k = 0; k < chord.length; k++) {
      const f = chord[k];
      const detune = k % 2 === 0 ? 1.0015 : 0.9985;
      const wL =
        Math.sin(2 * Math.PI * f * t) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.12 * Math.exp(-inBar * 2.2);
      const wR =
        Math.sin(2 * Math.PI * f * detune * t) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * detune * t) * 0.12 * Math.exp(-inBar * 2.2);
      padL += wL;
      padR += wR;
    }
    padL = (padL / 4) * padEnv * 0.24;
    padR = (padR / 4) * padEnv * 0.24;

    // Gentle arpeggiated pluck on eighth notes (0.3s)
    const eighthT = localT % (beatSec / 2);
    const eighthIdx = Math.floor(localT / (beatSec / 2));
    const arpFreq = chord[eighthIdx % chord.length] * 2;
    const arpEnv = Math.exp(-eighthT * 11) * (chIdx === 0 || chIdx === 7 ? 0.5 : 0.75);
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.065;

    // Warm sub-bass pulse on beat 0 and beat 2
    let bass = 0;
    if (beatIndex === 0 || beatIndex === 2) {
      const bEnv = Math.exp(-inBeat * 4.5) * Math.min(1, inBeat / 0.01);
      bass = Math.sin(2 * Math.PI * bassFreq * t) * bEnv * 0.22;
    }

    // Soft lo-fi kick on beat 0 and beat 2 (skip on cover first 2s for clean intro)
    let kick = 0;
    if ((beatIndex === 0 || beatIndex === 2) && t > 1.2 && t < 153.5) {
      if (inBeat < 0.16) {
        const kFreq = 115 * Math.exp(-inBeat * 28) + 46;
        const kEnv = Math.exp(-inBeat * 22);
        kick = Math.sin(2 * Math.PI * kFreq * inBeat) * kEnv * 0.26;
      }
    }

    // Soft brushed rim/snare on beat 1 and beat 3
    let snare = 0;
    if ((beatIndex === 1 || beatIndex === 3) && t > 2.4 && t < 153.5) {
      if (inBeat < 0.09) {
        const nVal = rand() * 2 - 1;
        hhLp = hhLp * 0.7 + nVal * 0.3;
        snare = hhLp * Math.exp(-inBeat * 42) * 0.11;
      }
    }

    // Subtle closed hi-hat on off-beats
    let hat = 0;
    if (eighthT < 0.03 && eighthIdx % 2 === 1 && t > 2.4 && t < 153.5) {
      const nVal = rand() * 2 - 1;
      hat = (nVal - hhLp) * Math.exp(-eighthT * 120) * 0.035;
    }

    // Smooth ducking envelope during voiceover speech
    let speaking = false;
    for (let w = 0; w < speechWindows.length; w++) {
      if (t >= speechWindows[w][0] && t <= speechWindows[w][1]) {
        speaking = true;
        break;
      }
    }
    const targetDuck = speaking ? 0.38 : 0.85;
    duckEnv += (targetDuck - duckEnv) * 0.0004;

    // Master fade in (0.6s) and fade out (2.5s)
    const masterFade =
      Math.min(1, t / 0.6) * Math.min(1, Math.max(0, (durationSec - t) / 2.5));

    const gain = duckEnv * masterFade * 0.85;
    left[i] = (padL + arp * 0.8 + bass + kick + snare + hat) * gain;
    right[i] = (padR + arp * 1.2 + bass + kick + snare + hat) * gain;
  }

  writeWav(path.join(OUT_DIR, "music.wav"), left, right);
}

generateSfx();
generateMusicBed();
console.log("Generated music.wav and all 6 interface SFX in public/audio/");
