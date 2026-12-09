#!/usr/bin/env node
// Voix off IA avec ElevenLabs (SDK officiel @elevenlabs/elevenlabs-js), prête pour HyperFrames.
// Aide : node scripts/voix-off.mjs aide   (ou npm run voix -- aide)

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// --- Réseau : derrière un proxy HTTPS (ex. sessions cloud), le fetch de Node l'ignore
// sauf avec NODE_USE_ENV_PROXY=1. On se relance une fois avec cette option.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ["--disable-warning=UNDICI-EHPA", ...process.argv.slice(1)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1" },
  });
  process.exit(r.status ?? 1);
}

const { ElevenLabsClient } = await import("@elevenlabs/elevenlabs-js");
const { arrondi, slug, limiteCaracteres, decouper, motsDepuisAlignement, numeroter, srtDepuisMots } = await import("./lib/voix-off-core.mjs");

// ---------------------------------------------------------------- utilitaires
const CONFIG = JSON.parse(fs.readFileSync(path.join(RACINE, "voix-off/config.json"), "utf8"));
const erreur = (msg) => { console.error(`✖ ${msg}`); process.exit(1); };
const info = (msg) => console.error(msg); // les infos vont sur stderr, le JSON utile sur stdout
const borne = (v, min, max) => Math.min(max, Math.max(min, v));

function cleApi() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  const envFile = path.join(RACINE, ".env");
  if (fs.existsSync(envFile)) {
    process.loadEnvFile(envFile);
    if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  }
  // Session cloud Claude Code : la clé est injectée par le proxy réseau, jamais visible ici.
  if (process.env.CLAUDE_CODE_REMOTE === "true") return "proxy-injected";
  erreur("Clé ElevenLabs introuvable. Copiez .env.example en .env et renseignez ELEVENLABS_API_KEY.");
}

let _client;
const client = () => (_client ??= new ElevenLabsClient({ apiKey: cleApi() }));

function messageApi(e) {
  const d = e?.body?.detail;
  const txt = typeof d === "string" ? d : d?.message ?? e?.message ?? String(e);
  return e?.statusCode ? `ElevenLabs ${e.statusCode} : ${txt}` : txt;
}

function parseArgs(argv) {
  const opts = {}, pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") { pos.push(...argv.slice(i + 1)); break; }
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=", 2);
      if (v !== undefined) opts[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) opts[k] = argv[++i];
      else opts[k] = true;
    } else pos.push(a);
  }
  return { opts, pos };
}


function ffprobeDuree(fichier) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", fichier], { encoding: "utf8" });
  const d = parseFloat(r.stdout);
  return Number.isFinite(d) ? d : null;
}

function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { encoding: "utf8" });
  if (r.error) erreur("ffmpeg est introuvable : installez-le (https://ffmpeg.org) pour les textes longs et la sortie .wav.");
  if (r.status !== 0) erreur(`ffmpeg a échoué : ${r.stderr}`);
}

// ---------------------------------------------------------------- réglages
function resoudreVoix(nomOuId) {
  const cle = String(nomOuId).toLowerCase();
  const alias = CONFIG.voix_catalogue[cle];
  if (alias) return { id: alias.id, nom: cle, description: alias.description };
  if (/^[A-Za-z0-9]{20}$/.test(nomOuId)) return { id: nomOuId, nom: nomOuId, description: "voix personnalisée" };
  erreur(`Voix inconnue : « ${nomOuId} ». Voir : npm run voix -- voix   (ou passez un voice_id ElevenLabs de 20 caractères)`);
}

function reglages(o) {
  const nomStyle = o.style ?? CONFIG.style;
  const base = CONFIG.styles[nomStyle];
  if (!base) erreur(`Style inconnu : « ${nomStyle} ». Styles : ${Object.keys(CONFIG.styles).join(", ")}`);
  const num = (k, def) => (o[k] !== undefined ? Number(o[k]) : def);
  const modele = o.modele ?? process.env.ELEVENLABS_DEFAULT_MODEL ?? CONFIG.modele;
  const voix = resoudreVoix(o.voix ?? process.env.ELEVENLABS_DEFAULT_VOICE ?? CONFIG.voix);
  let stabilite = borne(num("stabilite", base.stabilite), 0, 1);
  // eleven_v3 n'accepte que 3 niveaux : 0 = créatif, 0.5 = naturel, 1 = robuste
  if (modele.startsWith("eleven_v3")) stabilite = stabilite < 0.25 ? 0 : stabilite < 0.75 ? 0.5 : 1;
  const r = {
    modele,
    voix,
    style: nomStyle,
    langue: o.langue ?? CONFIG.langue,
    format: o.format ?? CONFIG.formatAudio,
    voiceSettings: {
      stability: stabilite,
      similarityBoost: borne(num("similarite", base.similarite), 0, 1),
      style: borne(num("expressivite", base.expressivite), 0, 1),
      speed: borne(num("vitesse", base.vitesse), 0.7, 1.2),
      useSpeakerBoost: true,
    },
  };
  if (o.graine !== undefined) r.seed = parseInt(o.graine, 10);
  r.tailleMorceau = o["taille-morceau"] ? Number(o["taille-morceau"]) : limiteCaracteres(modele);
  return r;
}

// ---------------------------------------------------------------- génération
function dossierSortie(o) {
  if (o.projet) return path.resolve(o.projet, "assets/voice");
  return path.resolve(RACINE, o.sortie ?? CONFIG.dossierSortie);
}

function nomLibre(dossier, base, ecraser) {
  if (ecraser || !fs.existsSync(path.join(dossier, `${base}.mp3`))) return base;
  for (let i = 2; ; i++) if (!fs.existsSync(path.join(dossier, `${base}-${i}.mp3`))) return `${base}-${i}`;
}

function empreinte(texte, r) {
  return createHash("sha256").update(JSON.stringify([texte, r.modele, r.voix.id, r.voiceSettings, r.langue, r.seed ?? null, r.tailleMorceau])).digest("hex").slice(0, 16);
}

async function synthetiser(texte, r) {
  const morceaux = decouper(texte, r.tailleMorceau);
  const v3 = r.modele.startsWith("eleven_v3");
  const parts = [];
  for (let i = 0; i < morceaux.length; i++) {
    if (morceaux.length > 1) info(`  morceau ${i + 1}/${morceaux.length} (${morceaux[i].length} car.)`);
    const requete = {
      text: morceaux[i],
      modelId: r.modele,
      outputFormat: r.format,
      voiceSettings: r.voiceSettings,
      ...(r.langue ? { languageCode: r.langue } : {}),
      ...(r.seed !== undefined ? { seed: r.seed } : {}),
      // Continuité de l'intonation entre morceaux (non pris en charge par eleven_v3)
      ...(!v3 && i > 0 ? { previousText: morceaux[i - 1].slice(-500) } : {}),
      ...(!v3 && i < morceaux.length - 1 ? { nextText: morceaux[i + 1].slice(0, 500) } : {}),
    };
    let res;
    try { res = await client().textToSpeech.convertWithTimestamps(r.voix.id, requete); }
    catch (e) { erreur(messageApi(e)); }
    parts.push({ texte: morceaux[i], audio: Buffer.from(res.audioBase64, "base64"), aln: res.alignment ?? res.normalizedAlignment });
  }
  return parts;
}

async function generer(texte, o, { silencieux = false } = {}) {
  texte = texte.replace(/\r\n/g, "\n").trim();
  if (!texte) erreur("Texte vide.");
  const r = reglages(o);
  const dossier = dossierSortie(o);
  const base = slug(o.nom ?? texte.split(/\s+/).slice(0, 6).join(" "));
  const hash = empreinte(texte, r);

  // Cache : même texte + mêmes réglages déjà générés -> on réutilise (aucun crédit dépensé).
  const metaExistante = path.join(dossier, `${base}.json`);
  if (!o.forcer && fs.existsSync(metaExistante)) {
    const m = JSON.parse(fs.readFileSync(metaExistante, "utf8"));
    if (m.empreinte === hash && fs.existsSync(path.join(dossier, m.fichiers.audio))) {
      if (!silencieux) info(`↺ Déjà généré à l'identique : ${path.relative(process.cwd(), metaExistante)} (aucun crédit utilisé)`);
      return { ...m, _dossier: dossier, _reutilise: true };
    }
  }

  if (o.essai) {
    const res = { essai: true, caracteres: texte.length, morceaux: decouper(texte, r.tailleMorceau).length, dossier, nom: base, reglages: r };
    console.log(JSON.stringify(res, null, 2));
    return res;
  }

  if (!silencieux) info(`🎙  ${r.voix.nom} · ${r.modele} · style ${r.style} · ${texte.length} caractères…`);
  const parts = await synthetiser(texte, r);

  fs.mkdirSync(dossier, { recursive: true });
  const nom = nomLibre(dossier, base, o.ecraser || fs.existsSync(metaExistante));
  const mp3 = path.join(dossier, `${nom}.mp3`);
  let mots = [];

  if (parts.length === 1) {
    fs.writeFileSync(mp3, parts[0].audio);
    mots = motsDepuisAlignement(parts[0].texte, parts[0].aln);
  } else {
    // Assemblage des morceaux + décalage des minutages par la durée réelle de chaque morceau.
    const tmp = fs.mkdtempSync(path.join(dossier, ".tmp-"));
    let decalage = 0;
    const liste = parts.map((p, i) => {
      const f = path.join(tmp, `p${i}.mp3`);
      fs.writeFileSync(f, p.audio);
      mots.push(...motsDepuisAlignement(p.texte, p.aln, decalage));
      decalage += ffprobeDuree(f) ?? p.aln.characterEndTimesSeconds.at(-1);
      return `file '${f.replace(/'/g, "'\\''")}'`;
    });
    fs.writeFileSync(path.join(tmp, "liste.txt"), liste.join("\n"));
    ffmpeg(["-f", "concat", "-safe", "0", "-i", path.join(tmp, "liste.txt"), "-c", "copy", mp3]);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  mots = numeroter(mots);

  const fichiers = { audio: `${nom}.mp3`, mots: `${nom}.words.json`, srt: `${nom}.srt` };
  if (o.wav) { // WAV 44,1 kHz mono, ce qu'attendent ffprobe / Whisper côté HyperFrames
    ffmpeg(["-i", mp3, "-ar", "44100", "-ac", "1", path.join(dossier, `${nom}.wav`)]);
    fichiers.wav = `${nom}.wav`;
  }
  fs.writeFileSync(path.join(dossier, fichiers.mots), JSON.stringify(mots, null, 2) + "\n");
  fs.writeFileSync(path.join(dossier, fichiers.srt), srtDepuisMots(mots));

  const duree = ffprobeDuree(mp3) ?? mots.at(-1)?.end ?? 0;
  const meta = {
    nom,
    texte,
    duree: arrondi(duree),
    caracteres: texte.length,
    voix: { nom: r.voix.nom, id: r.voix.id },
    modele: r.modele,
    style: r.style,
    langue: r.langue,
    reglages: r.voiceSettings,
    ...(r.seed !== undefined ? { graine: r.seed } : {}),
    fichiers,
    empreinte: hash,
    cree_le: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dossier, `${nom}.json`), JSON.stringify(meta, null, 2) + "\n");
  if (!silencieux) info(`✔ ${path.relative(process.cwd(), mp3)}  (${duree.toFixed(2)} s, ${mots.length} mots minutés)`);
  return { ...meta, _dossier: dossier };
}

// ---------------------------------------------------------------- lot / intégration HyperFrames
// Un « script de voix off » JSON -> une piste par réplique + un manifeste prêt pour HyperFrames
// (positions data-start calculées, balises <audio> à coller dans index.html).
async function lot(fichier, o) {
  const script = JSON.parse(fs.readFileSync(fichier, "utf8"));
  const lignes = script.lignes ?? script.lines;
  if (!Array.isArray(lignes) || !lignes.length) erreur("Le script doit contenir un tableau « lignes ».");
  const commun = { ...script, ...o };
  delete commun.lignes;
  if (script.projet && !o.projet) commun.projet = path.resolve(path.dirname(fichier), script.projet);

  const total = lignes.reduce((n, l) => n + (l.texte ?? l.text).length, 0);
  info(`📜 ${lignes.length} répliques, ${total} caractères au total.`);

  let t = Number(script.debut ?? 0.3); // petite respiration avant la 1re réplique
  const pistes = [];
  for (const [i, l] of lignes.entries()) {
    const id = l.id ?? `vo${i + 1}`;
    const res = await generer(l.texte ?? l.text, { ...commun, ...l, nom: l.nom ?? id }, {});
    if (res.essai) continue;
    const debut = l.debut !== undefined ? Number(l.debut) : t;
    pistes.push({
      id,
      texte: res.texte,
      audio: `assets/voice/${res.fichiers.audio}`,
      mots: `assets/voice/${res.fichiers.mots}`,
      debut: arrondi(debut),
      duree: res.duree,
      fin: arrondi(debut + res.duree),
      voix: res.voix.nom,
    });
    t = debut + res.duree + Number(l.pause_apres ?? script.pause ?? 0.4);
  }
  if (o.essai) return;

  const dossier = dossierSortie(commun);
  const manifeste = {
    genere_par: "scripts/voix-off.mjs",
    duree_totale: arrondi(pistes.at(-1)?.fin ?? 0),
    pistes,
    html: pistes.map((p, i) =>
      `<audio id="${p.id}" class="clip" src="${p.audio}" data-start="${p.debut}" data-duration="${p.duree}" data-track-index="${10 + (i % 2)}" data-volume="1"></audio>`),
  };
  // Timeline globale des mots (minutage absolu dans la vidéo) pour une seule piste de sous-titres.
  const motsGlobaux = [];
  for (const p of pistes) {
    const m = JSON.parse(fs.readFileSync(path.join(dossier, path.basename(p.mots)), "utf8"));
    for (const w of m) motsGlobaux.push({ text: w.text, start: arrondi(w.start + p.debut), end: arrondi(w.end + p.debut), piste: p.id });
  }
  fs.writeFileSync(path.join(dossier, "voix-off.json"), JSON.stringify(manifeste, null, 2) + "\n");
  fs.writeFileSync(path.join(dossier, "voix-off.words.json"), JSON.stringify(numeroter(motsGlobaux), null, 2) + "\n");
  fs.writeFileSync(path.join(dossier, "voix-off.srt"), srtDepuisMots(motsGlobaux));
  info(`\n✔ Manifeste : ${path.relative(process.cwd(), path.join(dossier, "voix-off.json"))} — durée totale ${manifeste.duree_totale} s`);
  info("  Balises à placer dans index.html :\n  " + manifeste.html.join("\n  "));
}

// ---------------------------------------------------------------- commandes d'information
async function listerVoix(o) {
  if (o.bibliotheque || o.recherche) {
    let r;
    try {
      r = await client().voices.getShared({ pageSize: Number(o.nombre ?? 25), language: o.langue ?? "fr", search: o.recherche, gender: o.genre, sort: "usage_character_count_1y" });
    } catch (e) { erreur(messageApi(e)); }
    console.log(`Bibliothèque ElevenLabs (langue ${o.langue ?? "fr"}) — utilisable directement avec --voix <voice_id> :\n`);
    for (const v of r.voices) console.log(`  ${v.voiceId}  ${v.name.slice(0, 45).padEnd(45)} ${v.gender ?? ""} ${v.accent ?? ""} · ${v.useCase ?? ""}`);
    return;
  }
  console.log("Voix du catalogue (voix-off/config.json) — utilisez --voix <nom> :\n");
  for (const [nom, v] of Object.entries(CONFIG.voix_catalogue)) console.log(`  ${nom.padEnd(10)} ${v.langue}  ${v.description}`);
  console.log("\nStyles (--style) :\n");
  for (const [nom, s] of Object.entries(CONFIG.styles))
    console.log(`  ${nom.padEnd(13)} ${s.description}  (stabilité ${s.stabilite}, expressivité ${s.expressivite}, vitesse ${s.vitesse})`);
  console.log("\nPlus de voix françaises : npm run voix -- voix --bibliotheque [--recherche narrateur] [--genre female]");
}

async function quota() {
  try {
    const s = await client().user.subscription.get();
    const restant = s.characterLimit - s.characterCount;
    console.log(`Forfait ${s.tier} : ${s.characterCount} / ${s.characterLimit} caractères utilisés, ${restant} restants.`);
    if (s.nextCharacterCountResetUnix) console.log(`Remise à zéro : ${new Date(s.nextCharacterCountResetUnix * 1000).toLocaleDateString("fr-FR")}`);
  } catch (e) { erreur(messageApi(e)); }
}

async function modeles() {
  try {
    const ms = await client().models.list();
    for (const m of ms.filter((m) => m.canDoTextToSpeech)) {
      const fr = m.languages?.some((l) => l.languageId === "fr") ? "fr ✓" : "fr ✗";
      console.log(`  ${m.modelId.padEnd(26)} ${fr}  ${CONFIG.modeles[m.modelId] ?? m.name}`);
    }
  } catch (e) { erreur(messageApi(e)); }
}

const AIDE = `
Voix off ElevenLabs pour HyperFrames

  npm run voix -- generer "Votre texte" [options]     Texte -> voix off
  npm run voix -- generer chemin/texte.txt [options]  Texte depuis un fichier
  npm run voix -- lot voix-off/exemples/script.json    Plusieurs répliques + manifeste HyperFrames
  npm run voix -- voix [--bibliotheque] [--recherche X] Voix disponibles et styles
  npm run voix -- modeles                              Modèles et prise en charge du français
  npm run voix -- quota                                Caractères restants

Options de génération
  --voix <nom|voice_id>   nicolas, jeanne, adrien, audrey… (défaut : ${CONFIG.voix})
  --modele <id>           eleven_multilingual_v2 | eleven_v3 | eleven_v4 | eleven_flash_v2_5 (défaut : ${CONFIG.modele})
  --style <nom>           ${Object.keys(CONFIG.styles).join(" | ")} (défaut : ${CONFIG.style})
  --vitesse <0.7-1.2>     rythme de lecture
  --stabilite <0-1>       bas = intonation variée, haut = régulier (v3 : 0 / 0.5 / 1)
  --expressivite <0-1>    exagération du style de la voix
  --similarite <0-1>      fidélité au timbre d'origine
  --langue <code>         fr par défaut (en, es…)
  --graine <n>            rendu reproductible
  --nom <nom>             nom des fichiers
  --projet <dossier>      écrit dans <dossier>/assets/voice (projet HyperFrames)
  --wav                   ajoute une version .wav 44,1 kHz mono
  --forcer                régénère même si un rendu identique existe
  --essai                 affiche les réglages sans appeler l'API (gratuit)

Intonation dans le texte
  multilingual_v2 / flash : pauses <break time="0.8s" />
  eleven_v3 / v4          : balises [whispers] [excited] [sighs] [laughs] [pause]…

Sorties (par défaut ${CONFIG.dossierSortie}/) : .mp3, .words.json (minutage HyperFrames), .srt, .json (réglages)
`;

// ---------------------------------------------------------------- entrée
const [cmd, ...reste] = process.argv.slice(2);
const { opts, pos } = parseArgs(reste);

switch (cmd) {
  case "generer":
  case "gen": {
    let texte = pos.join(" ") || opts.texte;
    if (!texte) erreur('Indiquez un texte : npm run voix -- generer "Bonjour"');
    if (pos.length === 1 && /\.(txt|md)$/i.test(texte) && fs.existsSync(texte)) {
      opts.nom ??= path.basename(texte).replace(/\.\w+$/, "");
      texte = fs.readFileSync(texte, "utf8");
    }
    const res = await generer(texte, opts);
    if (!res.essai) console.log(JSON.stringify({ audio: path.join(res._dossier, res.fichiers.audio), mots: path.join(res._dossier, res.fichiers.mots), duree: res.duree }, null, 2));
    break;
  }
  case "lot":
    if (!pos[0]) erreur("Indiquez un fichier de script JSON.");
    await lot(pos[0], opts);
    break;
  case "voix": await listerVoix(opts); break;
  case "modeles": await modeles(); break;
  case "quota": await quota(); break;
  default: console.log(AIDE);
}
