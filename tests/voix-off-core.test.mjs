// Tests sans réseau ni crédits : npm run voix:test
import { test } from "node:test";
import assert from "node:assert/strict";
import { decouper, motsDepuisAlignement, numeroter, slug, srtDepuisMots } from "../scripts/lib/voix-off-core.mjs";

// Fabrique un alignement ElevenLabs factice : chaque caractère dure 50 ms.
function alignement(texte) {
  const characters = [...texte];
  return {
    characters,
    characterStartTimesSeconds: characters.map((_, i) => i * 0.05),
    characterEndTimesSeconds: characters.map((_, i) => (i + 1) * 0.05),
  };
}

test("mots simples avec minutage", () => {
  const m = motsDepuisAlignement("Bonjour le monde", alignement("Bonjour le monde"));
  assert.deepEqual(m.map((w) => w.text), ["Bonjour", "le", "monde"]);
  assert.equal(m[0].start, 0);
  assert.equal(m[0].end, 0.35);
  assert.equal(m[1].start, 0.4);
});

test("ponctuation française isolée rattachée au mot précédent", () => {
  const t = "Vraiment ? Oui : c'est « simple » !";
  const m = motsDepuisAlignement(t, alignement(t));
  assert.deepEqual(m.map((w) => w.text), ["Vraiment\u00a0?", "Oui\u00a0:", "c'est", "«\u00a0simple\u00a0»\u00a0!"], "sortie: " + JSON.stringify(m.map((w) => w.text)));
});

test("balises <break> et [whispers] ignorées", () => {
  const t = 'Un <break time="1.0s" /> deux [whispers] trois';
  const m = motsDepuisAlignement(t, alignement(t));
  assert.deepEqual(m.map((w) => w.text), ["Un", "deux", "trois"]);
});

test("décalage appliqué (morceaux assemblés)", () => {
  const m = motsDepuisAlignement("Salut", alignement("Salut"), 10);
  assert.equal(m[0].start, 10);
  assert.equal(m[0].end, 10.25);
});

test("format HyperFrames [{id,text,start,end}]", () => {
  const m = numeroter(motsDepuisAlignement("a b", alignement("a b")));
  assert.deepEqual(Object.keys(m[0]), ["id", "text", "start", "end"]);
  assert.deepEqual(m.map((w) => w.id), ["w0", "w1"]);
});

test("découpage des textes longs aux fins de phrase", () => {
  const phrase = "Ceci est une phrase de test assez longue. ";
  const texte = phrase.repeat(200);
  const morceaux = decouper(texte, 2500);
  assert.ok(morceaux.length > 1);
  for (const m of morceaux) {
    assert.ok(m.length <= 2500, `morceau trop long : ${m.length}`);
    assert.ok(m.endsWith("."), "coupé au milieu d'une phrase");
  }
  assert.equal(morceaux.join(" ").replace(/\s+/g, " "), texte.trim().replace(/\s+/g, " "));
});

test("texte court non découpé", () => {
  assert.deepEqual(decouper("Court.", 2500), ["Court."]);
});

test("nom de fichier sans accents ni balises", () => {
  assert.equal(slug("Élan [excited] Été à Paris !"), "elan-ete-a-paris");
});

test("SRT valide", () => {
  const m = motsDepuisAlignement("Un deux. Trois", alignement("Un deux. Trois"));
  const srt = srtDepuisMots(m);
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:00,400\nUn deux\.\n\n2\n/);
});
