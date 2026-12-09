// Musique + bruitages Lamb 01 (ElevenLabs Music + Sound Effects). Relancer : node videos/lamb-01/audio-gen.mjs
import { spawnSync } from "node:child_process";
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) {
  process.exit(spawnSync(process.execPath, ["--disable-warning=UNDICI-EHPA", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } }).status ?? 1);
}
import fs from "node:fs";
import path from "node:path";
const { ElevenLabsClient } = await import("@elevenlabs/elevenlabs-js");
if (!process.env.ELEVENLABS_API_KEY) { try { process.loadEnvFile(path.resolve(import.meta.dirname, "../../.env")); } catch {} }
const c = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY ?? (process.env.CLAUDE_CODE_REMOTE === "true" ? "proxy-injected" : undefined) });
const OUT = path.resolve(import.meta.dirname, "assets/audio");
fs.mkdirSync(OUT, { recursive: true });
const toBuf = async (s) => { const ch = []; for await (const x of s) ch.push(Buffer.from(x)); return Buffer.concat(ch); };
const only = process.argv[2];

const SFX = {
  "impact":     ["Massive cinematic trailer impact boom with deep sub bass and short metallic tail", 3],
  "whoosh":     ["Fast cinematic whoosh transition, airy swish passing by", 1.2],
  "sabar":      ["Senegalese sabar drum flurry, sharp stick hits on goatskin drum, energetic roll ending on accent", 3],
  "foule":      ["Large stadium crowd roaring and cheering at a wrestling arena in Africa, excited, with whistles", 5],
  "tampon":     ["Heavy rubber stamp slammed on paper on a wooden desk, single hit", 1.2],
  "papier":     ["Sheet of paper sliding quickly onto a table, crisp paper rustle", 1.5],
  "glitch":     ["Short digital TV glitch, static burst and signal distortion", 1.2],
  "flashs":     ["Burst of press camera shutters and flashes clicking rapidly, paparazzi", 2.5],
  "riser":      ["Tense cinematic riser building up suspense, ending abruptly", 4],
  "fissure":    ["Cracking sound of ground or glass slowly fracturing, tense, cinematic", 2.5],
};

for (const [nom, [text, d]] of Object.entries(SFX)) {
  if (only && only !== nom) continue;
  const f = path.join(OUT, `sfx-${nom}.mp3`);
  if (fs.existsSync(f)) { console.log("déjà là", nom); continue; }
  const s = await c.textToSoundEffects.convert({ text, durationSeconds: d, promptInfluence: 0.6 });
  fs.writeFileSync(f, await toBuf(s)); console.log("✔ sfx", nom);
}

if (!only || only === "musique") {
  const f = path.join(OUT, "musique.mp3");
  if (!fs.existsSync(f)) {
    const sec = (sectionName, durationMs, positiveLocalStyles, negativeLocalStyles = []) => ({ sectionName, durationMs, positiveLocalStyles, negativeLocalStyles, lines: [] });
    const compositionPlan = {
      positiveGlobalStyles: ["cinematic documentary score", "West African percussion", "Senegalese sabar and djembe drums", "deep sub bass", "dark and premium", "instrumental", "modern sports documentary"],
      negativeGlobalStyles: ["vocals", "singing", "lyrics", "cheesy", "comedy", "EDM drop"],
      sections: [
        sec("Hook", 18100, ["opens with a single huge low drum hit", "then mysterious pulse", "sparse sabar hits", "low drone", "building curiosity"], ["full drums"]),
        sec("The facts", 29200, ["tension rising", "ticking percussion", "staccato strings", "suspense", "investigative"], ["happy"]),
        sec("The reaction", 18600, ["measured pulse", "serious", "institutional", "lower intensity", "piano motif over drone"]),
        sec("The real problem", 36300, ["driving rhythm", "full sabar ensemble", "building energy", "epic yet controlled", "thought-provoking"]),
        sec("Conclusion", 20600, ["emotional resolution", "warm strings", "proud", "tradition and dignity", "gradual lift"]),
        sec("End credits", 9200, ["final drum statement", "fade out", "resolved"]),
      ],
    };
    const s = await c.music.compose({ compositionPlan, respectSectionsDurations: true });
    fs.writeFileSync(f, await toBuf(s)); console.log("✔ musique");
  } else console.log("déjà là musique");
}
