// Fonctions pures (sans réseau) de la voix off : découpage, minutage des mots, SRT.

export const arrondi = (v) => Math.round(v * 1000) / 1000;

export const slug = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/<[^>]*>|\[[^\]]*\]/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "voix";

// ---------------------------------------------------------------- découpage des textes longs
export function limiteCaracteres(modele) {
  if (modele.startsWith("eleven_v3")) return 3000; // max API 5 000 : marge de sécurité
  return 2500; // plus court = qualité plus régulière ; le contexte est passé entre morceaux
}

export function decouper(texte, max) {
  if (texte.length <= max) return [texte];
  const phrases = texte.match(/[^.!?…\n]+(?:[.!?…]+["»”)]*\s*|\n+|$)/g) ?? [texte];
  const morceaux = [];
  let courant = "";
  for (const p of phrases) {
    if (courant && (courant + p).length > max) { morceaux.push(courant.trim()); courant = ""; }
    if (p.length > max) { // phrase géante : coupe sur les espaces
      for (const mot of p.split(/(\s+)/)) {
        if ((courant + mot).length > max) { morceaux.push(courant.trim()); courant = ""; }
        courant += mot;
      }
    } else courant += p;
  }
  if (courant.trim()) morceaux.push(courant.trim());
  return morceaux;
}

// ---------------------------------------------------------------- minutage des mots (format HyperFrames)
// Transforme l'alignement caractère par caractère d'ElevenLabs en [{id,text,start,end}],
// le format attendu par les sous-titres HyperFrames (identique à `hyperframes transcribe`).
export function motsDepuisAlignement(texte, aln, decalage = 0) {
  if (!aln?.characters?.length) return [];
  const chars = aln.characters, debut = aln.characterStartTimesSeconds, fin = aln.characterEndTimesSeconds;
  // Les balises (<break …/>, [whispers]…) ne sont pas prononcées : on les ignore.
  const ignorer = new Array(chars.length).fill(false);
  const joint = chars.join("");
  for (const m of joint.matchAll(/<[^>]*>|\[[^\]]*\]/g)) for (let i = m.index; i < m.index + m[0].length; i++) ignorer[i] = true;

  const mots = [];
  let cur = null;
  const pousser = () => { if (cur && cur.text.trim()) mots.push(cur); cur = null; };
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (ignorer[i] || /\s/.test(c)) { pousser(); continue; }
    if (!cur) cur = { text: "", start: debut[i], end: fin[i] };
    cur.text += c;
    cur.end = fin[i];
  }
  pousser();

  // Ponctuation isolée (typographie française : « mot ? », « : », « — ») -> rattachée au mot voisin.
  const fusion = [];
  let ouvrant = null; // « “ ( isolés : rattachés au mot SUIVANT
  for (const m of mots) {
    if (/^[«“(\[¿¡]+$/u.test(m.text)) { ouvrant = m; continue; }
    if (ouvrant) {
      m.text = ouvrant.text + (ouvrant.text === "«" ? "\u00a0" : "") + m.text;
      m.start = ouvrant.start;
      ouvrant = null;
    }
    if (/^[\p{P}\p{S}]+$/u.test(m.text) && fusion.length) {
      const prev = fusion.at(-1);
      prev.text += "\u00a0" + m.text;
      prev.end = m.end;
    } else fusion.push(m);
  }
  if (ouvrant) fusion.push(ouvrant);
  return fusion.map((m) => ({ text: m.text, start: arrondi(m.start + decalage), end: arrondi(m.end + decalage) }));
}

export function numeroter(mots) {
  return mots.map((m, i) => ({ id: `w${i}`, ...m }));
}

export function srtDepuisMots(mots, maxMots = 7) {
  const ts = (s) => {
    const ms = Math.round(s * 1000), h = Math.floor(ms / 3.6e6), m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1000) % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
  };
  const groupes = [];
  let g = [];
  mots.forEach((m, i) => {
    g.push(m);
    const suivant = mots[i + 1];
    const pause = suivant ? suivant.start - m.end : 1;
    if (g.length >= maxMots || /[.!?…;:]$/.test(m.text) || pause >= 0.15) { groupes.push(g); g = []; }
  });
  if (g.length) groupes.push(g);
  return groupes.map((g, i) => `${i + 1}\n${ts(g[0].start)} --> ${ts(g.at(-1).end)}\n${g.map((m) => m.text).join(" ")}\n`).join("\n");
}

