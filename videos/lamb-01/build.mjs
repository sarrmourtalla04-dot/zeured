// Générateur de la composition Lamb 01 (HyperFrames, 1080×1920).
// node videos/lamb-01/build.mjs  -> écrit index.html + compositions/*.html
// Tous les temps sont en secondes VIDÉO (narration + OFF). Chaque scène les convertit en temps local.
import fs from "node:fs";
import path from "node:path";

const DIR = import.meta.dirname;
const OFF = 2.0; // ouverture cinématique avant la voix
const W = 1080, H = 1920;
const voice = JSON.parse(fs.readFileSync(path.join(DIR, "assets/voice/voix-off.json"), "utf8"));
const words = JSON.parse(fs.readFileSync(path.join(DIR, "assets/voice/voix-off.words.json"), "utf8"))
  .map((w) => ({ ...w, start: +(w.start + OFF).toFixed(3), end: +(w.end + OFF).toFixed(3) }));
const r3 = (v) => Math.round(v * 1000) / 1000;
const GRADES = { deep: `data-color-grading='{"preset":"deep-contrast","intensity":0.65}'`, archive: `data-color-grading='{"preset":"mono-fade","intensity":0.9}'`, none: "" };
const gr = (s) => s.replace(/class="([^"]*)g-(deep|archive|none)([^"]*)"/g, (m, a, g, b) => `class="${a}g-${g}${b}" ${GRADES[g]}`);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// ------------------------------------------------------------------ scène
class Scene {
  constructor(id, start, end, chapter) {
    Object.assign(this, { id, start, end, chapter, html: [], js: [], z: 1, css: [] });
  }
  L(t) { return r3(t - this.start); }
  clip(id, a, b, lane, inner, { cls = "", attrs = "" } = {}) {
    const z = this.z++;
    this.html.push(`<div id="${id}" class="clip ${cls}" data-start="${this.L(a)}" data-duration="${r3(b - a)}" data-track-index="${lane}" style="z-index:${z}" ${attrs}>${inner}</div>`);
  }
  tw(code) { this.js.push(code); }
  write() {
    const dur = r3(this.end - this.start);
    const out = `<template>
<style>
#root{position:absolute;inset:0;overflow:hidden;background:#070707;font-family:Inter,sans-serif;color:#F5F2EA}
#root .clip{position:absolute;inset:0}
#root .full{position:absolute;inset:0;overflow:hidden}
#root .cam{position:absolute;inset:0;transform-origin:50% 50%}
#root .ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#root .dim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,7,7,.55) 0%,rgba(7,7,7,.15) 30%,rgba(7,7,7,.25) 55%,rgba(7,7,7,.92) 100%)}
#root .credit{position:absolute;left:120px;top:1040px;font:600 28px/1 Inter,sans-serif;color:rgba(245,242,234,.78);letter-spacing:.02em;text-shadow:0 2px 8px rgba(0,0,0,.9)}
#root .t{position:absolute;left:120px;width:768px;color:#F5F2EA}
#root .big{font-family:"League Gothic",sans-serif;text-transform:uppercase;line-height:.88;letter-spacing:.005em}
#root .mono{font-family:"Space Mono",monospace;letter-spacing:.04em}
#root .gold{color:#E8B10E}
#root .w{display:inline-block}
#root .tag{position:absolute;left:120px;top:300px;font:700 28px/1 "Space Mono",monospace;color:#E8B10E;letter-spacing:.12em}
#root .tag i{display:inline-block;width:64px;height:3px;background:#E8B10E;vertical-align:middle;margin-right:18px}
#root .card{position:absolute;background:#F5F2EA;padding:14px 14px 18px;box-shadow:0 30px 60px rgba(0,0,0,.6)}
#root .card img{display:block;width:100%;height:100%;object-fit:cover}
#root .lbl{position:absolute;font:800 30px/1.1 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;background:#E8B10E;color:#070707;padding:10px 16px}
${this.css.join("\n")}
</style>
<div id="root" data-composition-id="${this.id}" data-width="${W}" data-height="${H}">
${this.html.join("\n")}
</div>
<script>
const tl = gsap.timeline({ paused: true });
${this.js.join("\n")}
window.__timelines["${this.id}"] = tl;
</script>
</template>
`;
    fs.writeFileSync(path.join(DIR, `compositions/${this.id}.html`), gr(out));
    return { id: this.id, start: this.start, dur };
  }
}

// ------------------------------------------------------------------ briques
// Photo plein cadre avec mouvement de caméra (Ken Burns), entrée au choix.
function photo(sc, o) {
  const { id, src, a, b, pos = "50% 50%", s0 = 1.12, s1 = 1.0, x0 = 0, x1 = 0, y0 = 0, y1 = 0, dim = true, credit, enter = "cut", grade = "deep", lane = 1 } = o;
  sc.clip(id, a, b, lane, `<div class="full" data-layout-allow-overflow><div class="cam" id="${id}-cam"><img id="${id}-img" class="ph g-${grade}" src="${src}" style="object-position:${pos}"></div>${dim ? `<div class="dim"></div>` : ""}${credit ? `<div class="credit" id="${id}-cr">Photo : ${esc(credit)}</div>` : ""}</div>`);
  const L = sc.L(a), d = r3(b - a);
  sc.tw(`tl.fromTo("#${id}-cam",{scale:${s0},x:${x0},y:${y0}},{scale:${s1},x:${x1},y:${y1},duration:${d},ease:"sine.inOut"},${L});`);
  if (enter === "wipe") sc.tw(`tl.fromTo("#${id}-cam",{clipPath:"inset(100% 0% 0% 0%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:0.5,ease:"expo.out"},${L});`);
  if (enter === "wipeL") sc.tw(`tl.fromTo("#${id}-cam",{clipPath:"inset(0% 0% 0% 100%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:0.45,ease:"expo.out"},${L});`);
  if (enter === "fade") sc.tw(`tl.fromTo("#${id}-cam",{opacity:0},{opacity:1,duration:0.4,ease:"power2.out"},${L});`);
  if (enter === "punch") sc.tw(`tl.fromTo("#${id}-img",{scale:1.35},{scale:1,duration:0.45,ease:"expo.out"},${L});`);
  if (credit) sc.tw(`tl.fromTo("#${id}-cr",{opacity:0},{opacity:1,duration:0.3},${r3(L + 0.3)});`);
}

// Fond texturé (noir ou or) qui dérive lentement.
function fond(sc, id, a, b, src = "assets/img/fond.jpg", lane = 1) {
  sc.clip(id, a, b, lane, `<div class="full" data-layout-allow-overflow><img id="${id}-img" class="ph g-none" src="${src}"></div>`);
  sc.tw(`tl.fromTo("#${id}-img",{scale:1.08},{scale:1,duration:${r3(b - a)},ease:"none"},${sc.L(a)});`);
}

// Tirage photo (style « document posé sur la table »).
function tirage(sc, o) {
  const { id, src, a, b, left = 110, top = 420, w = 860, h = 560, rot = -2, pos = "50% 50%", credit, lane = 2, push = 1.06 } = o;
  sc.clip(id, a, b, lane, `<div class="card" id="${id}-c" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px" data-layout-allow-overflow><div style="position:relative;width:100%;height:100%;overflow:hidden"><img id="${id}-img" class="g-${o.grade ?? "deep"}" src="${src}" style="object-position:${pos}"></div>${credit ? `<div style="position:absolute;left:14px;bottom:-46px;font:600 28px/1 Inter,sans-serif;color:rgba(245,242,234,.8)">Photo : ${esc(credit)}</div>` : ""}</div>`);
  const L = sc.L(a);
  sc.tw(`tl.fromTo("#${id}-c",{y:160,rotation:${rot + 7},opacity:0},{y:0,rotation:${rot},opacity:1,duration:0.7,ease:"expo.out"},${L});`);
  sc.tw(`tl.fromTo("#${id}-img",{scale:1},{scale:${push},duration:${r3(b - a)},ease:"sine.inOut"},${L});`);
}

// Texte. mode : words (mot par mot, calé sur la voix), line, slam, letters, grey.
function texte(sc, o) {
  const { id, a, b, top, size = 120, cls = "big", mode = "words", at = [], html, parts, align = "left", lane = 3, width = 768, left = 120, exit = true, color, lh } = o;
  const st = `top:${top}px;left:${left}px;width:${width}px;font-size:${size}px;text-align:${align};${color ? `color:${color};` : ""}${lh ? `line-height:${lh};` : ""}`;
  let inner;
  if (parts) inner = parts.map((p, i) => `<span class="w" id="${id}-w${i}">${p}</span>`).join(" ");
  else inner = html;
  sc.clip(id, a, b, lane, `<div class="t ${cls}" id="${id}-in" style="${st}">${inner}</div>`);
  const L = sc.L(a);
  if (parts && mode === "words") parts.forEach((_, i) => {
    const t = at[i] !== undefined ? sc.L(at[i]) : r3(L + i * 0.09);
    sc.tw(`tl.fromTo("#${id}-w${i}",{opacity:0,filter:"blur(6px)"},{opacity:1,filter:"blur(0px)",duration:0.14,ease:"power2.out"},${t});`);
  });
  if (parts && mode === "grey") parts.forEach((_, i) => {
    const t = at[i] !== undefined ? sc.L(at[i]) : r3(L + i * 0.09);
    sc.tw(`tl.fromTo("#${id}-w${i}",{opacity:0.22},{opacity:1,duration:0.1,ease:"none"},${t});`);
  });
  if (parts && mode === "slam") parts.forEach((_, i) => {
    const t = at[i] !== undefined ? sc.L(at[i]) : r3(L + i * 0.12);
    sc.tw(`tl.fromTo("#${id}-w${i}",{opacity:0,scale:1.7},{opacity:1,scale:1,duration:0.32,ease:"expo.out"},${t});`);
  });
  if (!parts && mode === "line") sc.tw(`tl.fromTo("#${id}-in",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2,ease:"power2.out"},${L});`);
  if (!parts && mode === "slam") sc.tw(`tl.fromTo("#${id}-in",{opacity:0,scale:1.5},{opacity:1,scale:1,duration:0.35,ease:"expo.out"},${L});`);
  if (!parts && mode === "rise") sc.tw(`tl.fromTo("#${id}-in",{opacity:0,y:40},{opacity:1,y:0,duration:0.5,ease:"expo.out"},${L});`);
  if (exit) sc.tw(`tl.to("#${id}-in",{opacity:0,filter:"blur(8px)",duration:0.18,ease:"power2.in"},${r3(sc.L(b) - 0.2)});`);
}

function tag(sc, id, a, b, label) {
  sc.clip(id, a, b, 4, `<div class="tag" id="${id}-in"><i id="${id}-bar"></i>${label}</div>`);
  sc.tw(`tl.fromTo("#${id}-bar",{scaleX:0,transformOrigin:"0 50%"},{scaleX:1,duration:0.5,ease:"expo.out"},${sc.L(a)});`);
  sc.tw(`tl.fromTo("#${id}-in",{opacity:0},{opacity:1,duration:0.25},${sc.L(a)});`);
}

// Étiquette jaune (annotation graphique) avec trait de liaison optionnel.
function etiquette(sc, { id, a, b, text, left, top, lane = 4, size = 30 }) {
  sc.clip(id, a, b, lane, `<div class="lbl" id="${id}-in" style="left:${left}px;top:${top}px;font-size:${size}px">${text}</div>`);
  sc.tw(`tl.fromTo("#${id}-in",{clipPath:"inset(0% 100% 0% 0%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:0.35,ease:"expo.out"},${sc.L(a)});`);
}

// Flash blanc (photographes, impacts).
function flash(sc, id, a, n = 1, lane = 5) {
  sc.clip(id, a, a + 0.25 * n + 0.1, lane, `<div class="full" id="${id}-in" style="background:#fff;opacity:0"></div>`);
  for (let i = 0; i < n; i++) {
    const t = r3(sc.L(a) + i * 0.25);
    sc.tw(`tl.fromTo("#${id}-in",{opacity:0.85},{opacity:0,duration:0.18,ease:"power2.out"${i ? ",immediateRender:false" : ""}},${t});`);
  }
}

const W_ = (txt, occurrence = 0, after = 0) => { // temps vidéo d'un mot (n-ième occurrence après « after »)
  const m = words.filter((w) => w.start >= after && w.text.toLowerCase().replace(/[^\p{L}\d'-]/gu, "") === txt.toLowerCase().replace(/[^\p{L}\d'-]/gu, ""));
  if (!m[occurrence]) throw new Error(`mot introuvable : ${txt} après ${after}`);
  return m[occurrence].start;
};

// ================================================================== SÉQUENCE 1 — L'ACCROCHE (0 → 18.6)
{
  const sc = new Scene("s1", 0, 18.6);
  // Ouverture : fond or + lutteurs détourés + titre massif (frame 0 = accroche)
  fond(sc, "s1-or", 0, 2.75, "assets/img/fond-or.jpg");
  sc.clip("s1-hero", 0, 2.75, 2, `<div class="full" data-layout-allow-overflow><img id="s1-hero-img" src="assets/cutouts/c087.png" style="position:absolute;left:-120px;top:760px;width:1320px"></div>`);
  sc.tw(`tl.fromTo("#s1-hero-img",{scale:1.0,x:0},{scale:1.08,x:-30,duration:2.75,ease:"sine.out"},0);`);
  texte(sc, { id: "s1-titre", a: 0, b: 2.75, top: 310, size: 172, color: "#070707", mode: "none", html: `QUAND LE<br>SPECTACLE<br>DÉPASSE<br>LE SPORT`, exit: true });
  sc.tw(`tl.fromTo("#s1-titre-in",{scale:1.04},{scale:1,duration:2.75,ease:"none"},0);`);
  sc.clip("s1-sur", 0, 2.75, 4, `<div class="t mono" id="s1-sur-in" style="top:250px;font-size:30px;color:#070707;font-weight:700">LA LUTTE SÉNÉGALAISE</div>`);
  // « Au Sénégal, la lutte n'est pas qu'un sport »
  photo(sc, { id: "s1-p1", src: "assets/img/c002.jpg", a: 2.75, b: 4.85, pos: "45% 50%", s0: 1.25, s1: 1.1, x0: 60, x1: -40, enter: "punch" });
  texte(sc, { id: "s1-t1", a: 2.75, b: 4.85, top: 640, size: 150, parts: ["PAS", "QU'UN", `<span class="gold">SPORT.</span>`], at: [W_("pas"), W_("qu'un"), W_("sport")] });
  tag(sc, "s1-tag", 2.75, 4.85, "SÉNÉGAL · LAMB");
  // PASSION / CULTURE / INDUSTRIE — coupes sur chaque mot
  const p = W_("passion"), c = W_("culture"), i = W_("industrie");
  photo(sc, { id: "s1-p2", src: "assets/img/c006.jpg", a: 4.85, b: c - 0.05, pos: "50% 50%", s0: 1.3, s1: 1.18, x0: -40, x1: 40, enter: "cut" });
  photo(sc, { id: "s1-p3", src: "assets/img/c058.jpg", a: c - 0.05, b: i - 0.05, pos: "40% 40%", s0: 1.35, s1: 1.2, enter: "wipeL" });
  photo(sc, { id: "s1-p4", src: "assets/img/c091.jpg", a: i - 0.05, b: 8.0, pos: "50% 40%", s0: 1.35, s1: 1.2, x0: 30, x1: -30, enter: "wipeL" });
  texte(sc, { id: "s1-t2", a: 4.85, b: 8.0, top: 420, size: 190, mode: "slam", parts: [`PASSION`, `CULTURE`, `<span class="gold">INDUSTRIE</span>`], at: [p, c, i], lh: 0.95 });
  // « des milliers de supporters et brasse des sommes considérables » — photo de presse en tirage
  fond(sc, "s1-f2", 8.0, 12.15);
  tirage(sc, { id: "s1-arene", src: "assets/img/p-arene-foule.jpg", a: 8.0, b: 12.15, top: 360, left: 90, w: 900, h: 600, rot: -1.5, credit: "AP / Misper Apawu (via Sport News Africa)", push: 1.12 });
  etiquette(sc, { id: "s1-e1", a: W_("supporters") - 0.2, b: 12.15, text: "DES MILLIERS DE SUPPORTERS", left: 140, top: 800 });
  etiquette(sc, { id: "s1-e2", a: W_("sommes"), b: 12.15, text: "DES SOMMES CONSIDÉRABLES", left: 140, top: 862 });
  // La question : SPECTACLE vs COMBAT
  fond(sc, "s1-f3", 12.15, 18.6);
  texte(sc, { id: "s1-q0", a: 12.28, b: 14.75, top: 470, size: 70, cls: "", mode: "grey", parts: ["Une", "question", "revient", "avec", "insistance"], at: [W_("une", 0, 12), W_("question"), W_("revient"), W_("avec"), W_("insistance")], color: "#F5F2EA", lh: 1.1 });
  sc.css.push(`#s1-q0-in{font-weight:800}`);
  sc.clip("s1-balance", 14.75, 18.6, 3, `<div class="full">
    <div id="s1-sp" class="t big" style="top:420px;font-size:200px;text-align:center;transform-origin:50% 50%">SPECTACLE</div>
    <div id="s1-vs" class="t mono gold" style="top:660px;font-size:44px;text-align:center">— OU —</div>
    <div id="s1-cb" class="t big" style="top:760px;font-size:200px;text-align:center;transform-origin:50% 50%">COMBAT</div>
    <div id="s1-qm" class="t big gold" style="top:730px;left:650px;width:200px;font-size:220px;text-align:left">?</div></div>`);
  const sp = W_("spectacle"), pr = W_("prendre"), cb = W_("combat", 0, 16);
  sc.tw(`tl.fromTo("#s1-sp",{opacity:0,y:40},{opacity:1,y:0,duration:0.45,ease:"expo.out"},${sc.L(sp)});`);
  sc.tw(`tl.fromTo("#s1-vs",{opacity:0},{opacity:1,duration:0.3},${sc.L(sp + 0.3)});`);
  sc.tw(`tl.fromTo("#s1-cb",{opacity:0,y:40},{opacity:1,y:0,duration:0.45,ease:"expo.out"},${sc.L(sp + 0.45)});`);
  sc.tw(`tl.to("#s1-sp",{scale:1.25,color:"#E8B10E",duration:0.9,ease:"power3.inOut"},${sc.L(pr)});`);
  sc.tw(`tl.to("#s1-cb",{scale:0.55,opacity:0.35,duration:0.9,ease:"power3.inOut"},${sc.L(pr)});`);
  sc.tw(`tl.fromTo("#s1-qm",{opacity:0,scale:1.6},{opacity:1,scale:1,duration:0.35,ease:"expo.out"},${sc.L(cb)});`);
  sc.tw(`tl.to("#s1-balance > div",{opacity:0,y:-30,duration:0.2,ease:"power3.in",stagger:0.03},${sc.L(18.6) - 0.25});`);
  var S1 = sc.write();
}

// ================================================================== SÉQUENCE 2 — LES FAITS (18.6 → 47.8)
{
  const sc = new Scene("s2", 18.6, 47.8);
  fond(sc, "s2-f1", 18.6, 47.8);
  tag(sc, "s2-tag", 18.6, W_("premier") - 0.05, "CHAPITRE 1 · LES FAITS");
  // Frise chronologique verticale : 06 DÉC → 03 JAN
  const dim = W_("dimanche"), d6 = W_("6"), d26 = W_("2026."), ld = W_("dernière"), cr = W_("royal"), j3 = W_("3"), j27 = W_("2027.");
  sc.clip("s2-frise", 18.6, 29.0, 2, `<div class="full" id="s2-frise-in">
    <div id="s2-ligne" style="position:absolute;left:180px;top:470px;width:6px;height:560px;background:#E8B10E;transform-origin:50% 0"></div>
    <div id="s2-n1" style="position:absolute;left:160px;top:450px;width:46px;height:46px;border-radius:50%;background:#E8B10E"></div>
    <div id="s2-d1" class="mono" style="position:absolute;left:240px;top:430px;font-size:34px;color:#E8B10E;font-weight:700">DIMANCHE</div>
    <div id="s2-d1b" class="big" style="position:absolute;left:240px;top:470px;font-size:150px;line-height:1">06.12.2026</div>
    <div id="s2-d1c" style="position:absolute;left:240px;top:620px;font:800 34px/1.2 Inter;text-transform:uppercase">1<sup>er</sup> face-à-face</div>
    <div id="s2-n2" style="position:absolute;left:160px;top:1010px;width:46px;height:46px;border-radius:50%;border:6px solid #E8B10E;background:#070707"></div>
    <div id="s2-d2" class="mono" style="position:absolute;left:240px;top:830px;font-size:34px;color:#E8B10E;font-weight:700">COMBAT ROYAL · PRÉVU</div>
    <div id="s2-d2b" class="big" style="position:absolute;left:240px;top:870px;font-size:150px;line-height:1">03.01.2027</div>
    <div id="s2-dl" class="mono" style="position:absolute;left:220px;top:700px;font-size:28px;color:rgba(245,242,234,.7)">DERNIÈRE LIGNE DROITE ↓</div></div>`);
  sc.tw(`tl.fromTo("#s2-n1",{scale:0},{scale:1,duration:0.4,ease:"back.out(1.6)"},${sc.L(dim)});`);
  sc.tw(`tl.fromTo("#s2-d1",{opacity:0},{opacity:1,duration:0.2},${sc.L(dim)});`);
  sc.tw(`tl.fromTo("#s2-d1b",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2},${sc.L(d6)});`);
  sc.tw(`tl.fromTo("#s2-d1c",{opacity:0},{opacity:1,duration:0.3},${sc.L(d26 + 0.4)});`);
  sc.tw(`tl.fromTo("#s2-ligne",{scaleY:0},{scaleY:1,duration:1.2,ease:"power2.inOut"},${sc.L(ld)});`);
  sc.tw(`tl.fromTo("#s2-dl",{opacity:0},{opacity:1,duration:0.3},${sc.L(ld)});`);
  sc.tw(`tl.fromTo("#s2-n2",{scale:0},{scale:1,duration:0.4,ease:"back.out(1.6)"},${sc.L(cr - 0.3)});`);
  sc.tw(`tl.fromTo("#s2-d2",{opacity:0},{opacity:1,duration:0.25},${sc.L(cr - 0.3)});`);
  sc.tw(`tl.fromTo("#s2-d2b",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2},${sc.L(j3)});`);
  // Duel : portraits détourés (21.6 → 24.2) par-dessus la frise
  const pf = W_("premier"), si = W_("siteu"), sa = W_("sa");
  sc.clip("s2-duel", pf, ld - 0.05, 3, `<div class="full" data-layout-allow-overflow>
    <img id="s2-or" class="ph g-none" src="assets/img/fond-or.jpg">
    <img id="s2-siteu" src="assets/cutouts/p-siteu-2.png" style="position:absolute;left:-40px;top:560px;height:760px">
    <img id="s2-sath" src="assets/cutouts/p-sa-thies-2.png" style="position:absolute;left:470px;top:560px;height:760px">
    <div id="s2-n-si" class="big" style="position:absolute;left:120px;top:330px;font-size:150px;color:#070707">SITEU</div>
    <div id="s2-n-sa" class="big" style="position:absolute;left:120px;top:460px;width:768px;text-align:right;font-size:150px;color:#070707">SA THIÈS</div>
    <div id="s2-vs" class="big" style="position:absolute;left:440px;top:800px;font-size:180px;color:#F5F2EA">VS</div>
    <div style="position:absolute;left:120px;top:300px;width:768px;text-align:right;font:600 28px/1 Inter;color:#070707">Photos : Senego</div></div>`);
  sc.tw(`tl.fromTo("#s2-or",{opacity:0},{opacity:1,duration:0.25},${sc.L(pf)});`);
  sc.tw(`tl.fromTo("#s2-siteu",{x:-420,opacity:0},{x:0,opacity:1,duration:0.6,ease:"expo.out"},${sc.L(si - 0.15)});`);
  sc.tw(`tl.fromTo("#s2-n-si",{opacity:0,x:-60},{opacity:1,x:0,duration:0.4,ease:"expo.out"},${sc.L(si)});`);
  sc.tw(`tl.fromTo("#s2-sath",{x:420,opacity:0},{x:0,opacity:1,duration:0.6,ease:"expo.out"},${sc.L(sa - 0.15)});`);
  sc.tw(`tl.fromTo("#s2-n-sa",{opacity:0,x:60},{opacity:1,x:0,duration:0.4,ease:"expo.out"},${sc.L(sa)});`);
  sc.tw(`tl.fromTo("#s2-vs",{opacity:0,scale:2},{opacity:1,scale:1,duration:0.3,ease:"expo.out"},${sc.L(sa + 0.25)});`);
  sc.tw(`tl.to("#s2-frise-in",{opacity:0,duration:0.2},${sc.L(pf)});`);
  sc.tw(`tl.to("#s2-frise-in",{opacity:1,duration:0.2},${sc.L(ld - 0.05)});`);
  // La confrontation verbale (photo PressAfrik en tirage)
  const mais = W_("mais", 0, 28), deg = W_("dégénère"), mains = W_("mains"), dev = W_("devant"), cer = W_("cérémonie"), forc = W_("forces");
  tirage(sc, { id: "s2-ff", src: "assets/img/p-face-a-face.jpg", a: 29.0, b: deg, top: 420, left: 60, w: 960, h: 620, rot: 1.5, pos: "58% 40%", credit: "PressAfrik", push: 1.15 });
  etiquette(sc, { id: "s2-e1", a: W_("confrontation") + 0.1, b: deg, text: "CONFRONTATION VERBALE", left: 120, top: 330 });
  // Dégénère : captures TV (glitch + archive)
  fond(sc, "s2-tvf", deg, cer - 0.05);
  tirage(sc, { id: "s2-tv1", src: "assets/img/p-bagarre-tv1.jpg", a: deg, b: dev - 0.05, top: 420, left: 90, w: 900, h: 620, rot: -1, credit: "wiwsport (via Senego)", grade: "archive", push: 1.1 });
  flash(sc, "s2-fl1", deg, 1);
  etiquette(sc, { id: "s2-e2", a: mains - 0.35, b: dev - 0.05, text: "ILS EN VIENNENT AUX MAINS", left: 120, top: 330 });
  sc.clip("s2-cercle", mains - 0.3, dev - 0.05, 5, `<svg class="full" viewBox="0 0 1080 1920"><ellipse id="s2-ell" cx="520" cy="640" rx="250" ry="230" fill="none" stroke="#E8B10E" stroke-width="10" stroke-dasharray="2200" stroke-dashoffset="2200"/></svg>`);
  sc.tw(`tl.fromTo("#s2-ell",{strokeDashoffset:2200},{strokeDashoffset:0,duration:0.6,ease:"power2.inOut"},${sc.L(mains - 0.3)});`);
  tirage(sc, { id: "s2-tv2", src: "assets/img/p-bagarre-tv2.jpg", a: dev - 0.05, b: cer - 0.05, top: 430, left: 90, w: 900, h: 560, rot: 1.5, credit: "wiwsport", grade: "archive", push: 1.12 });
  etiquette(sc, { id: "s2-e3", a: dev, b: cer - 0.05, text: "SOUS LES YEUX DU PUBLIC", left: 120, top: 330 });
  // Cérémonie interrompue / forces de l'ordre
  photo(sc, { id: "s2-tv3", src: "assets/img/p-bagarre-tv1.jpg", a: cer - 0.05, b: 39.8, pos: "60% 50%", s0: 1.3, s1: 1.4, grade: "archive", dim: true });
  sc.clip("s2-noir", cer - 0.05, 39.8, 3, `<div class="full" style="background:rgba(7,7,7,.72)"></div>`);
  sc.clip("s2-int", cer - 0.05, 39.8, 4, `<div class="full">
    <div id="s2-int-t" class="t big" style="top:470px;font-size:150px">CÉRÉMONIE<br>INTERROMPUE</div>
    <div id="s2-int-l" style="position:absolute;left:110px;top:528px;width:0;height:14px;background:#E8B10E"></div>
    <div id="s2-fo" class="t big gold" style="top:800px;font-size:118px">FORCES DE L'ORDRE<br><span style="color:#F5F2EA;font-size:84px">INTERVIENNENT</span></div></div>`);
  sc.tw(`tl.fromTo("#s2-int-t",{opacity:0,scale:1.3},{opacity:1,scale:1,duration:0.35,ease:"expo.out"},${sc.L(cer - 0.05)});`);
  sc.tw(`tl.fromTo("#s2-int-l",{width:0},{width:860,duration:0.45,ease:"power3.inOut"},${sc.L(W_("interrompue"))});`);
  sc.tw(`tl.fromTo("#s2-fo",{opacity:0,y:40},{opacity:1,y:0,duration:0.45,ease:"expo.out"},${sc.L(forc)});`);
  // Deux versions : écran partagé, sans désigner de responsable
  const camps = W_("camps"), ver = W_("version"), resp = W_("responsabilités"), inst = W_("instances");
  sc.clip("s2-split", 39.8, 47.8, 2, `<div class="full">
    <div id="s2-hA" style="position:absolute;left:0;top:0;width:1080px;height:680px;overflow:hidden;background:#111">
      <img src="assets/cutouts/p-sa-thies-2.png" style="position:absolute;right:-40px;top:250px;height:430px;opacity:.9">
      <div class="mono gold" style="position:absolute;left:120px;top:330px;font-size:30px;font-weight:700">SELON LE CAMP DE SA THIÈS</div>
      <div style="position:absolute;left:120px;top:390px;width:560px;font:800 52px/1.12 Inter;text-transform:uppercase">Siteu aurait poussé le premier</div></div>
    <div id="s2-hB" style="position:absolute;left:0;top:680px;width:1080px;height:1240px;overflow:hidden;background:#0b0b0b">
      <img src="assets/cutouts/p-siteu-2.png" style="position:absolute;right:-30px;top:20px;height:520px;opacity:.9">
      <div class="mono gold" style="position:absolute;left:120px;top:90px;font-size:30px;font-weight:700">SELON LE CAMP DE SITEU</div>
      <div style="position:absolute;left:120px;top:150px;width:560px;font:800 52px/1.12 Inter;text-transform:uppercase">Sa Thiès aurait porté les premiers coups</div></div>
    <div id="s2-neq" class="big gold" style="position:absolute;left:760px;top:600px;font-size:130px;line-height:1">≠</div>
    <div id="s2-sep" style="position:absolute;left:0;top:677px;width:1080px;height:6px;background:#E8B10E;transform-origin:0 50%"></div></div>`);
  sc.tw(`tl.fromTo("#s2-hA",{x:-1080},{x:0,duration:0.55,ease:"expo.out"},${sc.L(camps - 0.3)});`);
  sc.tw(`tl.fromTo("#s2-hB",{x:1080},{x:0,duration:0.55,ease:"expo.out"},${sc.L(camps - 0.1)});`);
  sc.tw(`tl.fromTo("#s2-sep",{scaleX:0},{scaleX:1,duration:0.5,ease:"power3.inOut"},${sc.L(camps)});`);
  sc.tw(`tl.fromTo("#s2-neq",{opacity:0,scale:1.8},{opacity:1,scale:1,duration:0.35,ease:"expo.out"},${sc.L(ver)});`);
  sc.clip("s2-resp", resp - 0.1, 47.8, 4, `<div class="full"><div id="s2-resp-bg" class="full" style="background:rgba(7,7,7,.82)"></div>
    <svg id="s2-bal" viewBox="0 0 200 160" style="position:absolute;left:390px;top:330px;width:300px"><g fill="none" stroke="#E8B10E" stroke-width="6" stroke-linecap="round"><line x1="100" y1="10" x2="100" y2="150"/><line x1="40" y1="150" x2="160" y2="150"/><line id="s2-fleau" x1="25" y1="40" x2="175" y2="40"/><path d="M25 40 L5 95 H45 Z"/><path d="M175 40 L155 95 H195 Z"/></g></svg>
    <div id="s2-resp-t" class="t big" style="top:600px;font-size:130px;text-align:center">RESPONSABILITÉS<br><span class="gold">À ÉTABLIR</span></div>
    <div id="s2-resp-s" class="t" style="top:900px;font:700 36px/1.25 Inter;text-align:center;color:rgba(245,242,234,.85)">Examen par les instances<br>de la Fédération</div></div>`);
  sc.tw(`tl.fromTo("#s2-resp-bg",{opacity:0},{opacity:1,duration:0.3},${sc.L(resp - 0.1)});`);
  sc.tw(`tl.to("#s2-hA,#s2-hB,#s2-neq,#s2-sep",{opacity:0,duration:0.3},${sc.L(resp - 0.1)});`);
  sc.tw(`tl.fromTo("#s2-bal",{opacity:0,y:30},{opacity:1,y:0,duration:0.5,ease:"expo.out"},${sc.L(resp)});`);
  sc.tw(`tl.fromTo("#s2-fleau",{rotation:-8,transformOrigin:"50% 50%"},{rotation:8,duration:1.2,ease:"sine.inOut"},${sc.L(resp)});`);
  sc.tw(`tl.to("#s2-fleau",{rotation:0,duration:0.8,ease:"sine.out"},${sc.L(resp + 1.2)});`);
  sc.tw(`tl.fromTo("#s2-resp-t",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2},${sc.L(resp + 0.2)});`);
  sc.tw(`tl.fromTo("#s2-resp-s",{opacity:0},{opacity:1,duration:0.3},${sc.L(resp + 1.0)});`);
  var S2 = sc.write();
}

// ================================================================== SÉQUENCE 3 — LA RÉACTION (47.8 → 66.4)
{
  const sc = new Scene("s3", 47.8, 66.4);
  fond(sc, "s3-f1", 47.8, 66.4);
  tag(sc, "s3-tag", 47.8, 55.5, "CHAPITRE 2 · LA RÉACTION");
  const len = W_("lendemain"), fed = W_("fédération"), sus = W_("suspend"), nouv = W_("nouvel"), tout = W_("toutes"), ff = W_("face-à-face", 0, 54);
  // Document animé : circulaire (reconstitution graphique)
  sc.clip("s3-doc", 47.8, 55.55, 2, `<div class="full" data-layout-allow-overflow><div id="s3-cam" class="cam">
    <div id="s3-papier" style="position:absolute;left:120px;top:400px;width:760px;height:1000px;background:#F1ECE0;box-shadow:0 40px 80px rgba(0,0,0,.7);transform:rotate(-2deg);color:#1a1a1a;padding:56px 60px">
      <div style="font:800 30px/1.2 Inter;letter-spacing:.06em">FÉDÉRATION SÉNÉGALAISE DE LUTTE</div>
      <div style="height:4px;background:#1a1a1a;margin:18px 0 22px"></div>
      <div style="font:700 28px/1.3 'Space Mono',monospace">CIRCULAIRE N° 010/FSL/PDT/26-27</div>
      <div style="font:400 28px/1.3 'Space Mono',monospace;margin-top:8px">Dakar, le 7 décembre 2026</div>
      <div style="margin-top:40px">${Array.from({ length: 3 }, (_, k) => `<div style="height:16px;background:#cfc8b8;margin:16px 0;width:${[92, 86, 70][k]}%"></div>`).join("")}</div>
      <div id="s3-hl-box" style="position:relative;margin-top:26px;font:800 40px/1.25 Inter;text-transform:uppercase">
        <div id="s3-hl" style="position:absolute;left:-12px;top:-6px;width:0;height:110%;background:#E8B10E"></div>
        <span style="position:relative">Suspension, jusqu'à nouvel ordre, de toutes les cérémonies de face-à-face</span></div>
      <div style="margin-top:40px">${Array.from({ length: 4 }, (_, k) => `<div style="height:16px;background:#cfc8b8;margin:16px 0;width:${[95, 88, 90, 60][k]}%"></div>`).join("")}</div>
    </div>
    <div id="s3-tampon" data-layout-allow-occlusion style="position:absolute;left:300px;top:1000px;z-index:3;padding:14px 26px;border:8px solid #E8B10E;color:#E8B10E;font:400 110px/1 'League Gothic';letter-spacing:.04em;transform:rotate(-12deg)">SUSPENDU</div>
  </div><div id="s3-rec" class="mono" style="position:absolute;left:120px;top:350px;font-size:28px;color:rgba(245,242,234,.6)">RECONSTITUTION GRAPHIQUE</div></div>`);
  sc.tw(`tl.fromTo("#s3-papier",{y:900,rotation:6},{y:0,rotation:-2,duration:0.8,ease:"expo.out"},${sc.L(len - 0.4)});`);
  sc.tw(`tl.fromTo("#s3-tampon",{opacity:0,scale:2.4},{opacity:1,scale:1,duration:0.22,ease:"power4.in"},${sc.L(sus - 0.15)});`);
  sc.tw(`tl.fromTo("#s3-hl",{width:0},{width:"104%",duration:0.9,ease:"power2.inOut"},${sc.L(nouv - 0.2)});`);
  sc.tw(`tl.to("#s3-rec",{opacity:0,duration:0.25},${sc.L(tout - 0.5)});`);
  sc.tw(`tl.fromTo("#s3-cam",{scale:1,y:0},{scale:1.22,y:-120,duration:2.2,ease:"power2.inOut"},${sc.L(tout - 0.4)});`);
  // Pas une première : frise des saisons
  const prem = W_("première"), sim = W_("similaire"), prec = W_("précédente,"), deb = W_("débordements.");
  sc.clip("s3-saisons", 55.55, 62.3, 2, `<div class="full">
    <div id="s3-pp" class="t big" style="top:330px;font-size:150px">PAS UNE<br><span class="gold">PREMIÈRE</span></div>
    <div id="s3-axe" style="position:absolute;left:150px;top:820px;width:780px;height:6px;background:rgba(245,242,234,.35);transform-origin:0 50%"></div>
    <div id="s3-sa" style="position:absolute;left:150px;top:760px;width:300px"><div style="width:34px;height:34px;border-radius:50%;background:#F5F2EA;margin:43px 0 0 -14px"></div>
      <div class="mono" style="font-size:30px;font-weight:700;margin-top:30px">SAISON<br>PRÉCÉDENTE</div><div style="font:800 32px/1.2 Inter;color:#E8B10E;margin-top:12px">MESURE<br>SIMILAIRE</div></div>
    <div id="s3-sb" style="position:absolute;left:640px;top:760px;width:300px"><div style="width:34px;height:34px;border-radius:50%;background:#E8B10E;margin:43px 0 0 -14px"></div>
      <div class="mono" style="font-size:30px;font-weight:700;margin-top:30px">CETTE<br>SAISON</div><div style="font:800 32px/1.2 Inter;color:#E8B10E;margin-top:12px">07.12.2026</div></div>
    <svg class="full" viewBox="0 0 1080 1920"><path id="s3-arc" d="M150 800 Q 400 600 640 800" fill="none" stroke="#E8B10E" stroke-width="6" stroke-dasharray="700" stroke-dashoffset="700"/></svg>
    <div id="s3-but" class="t" style="top:1120px;font:700 38px/1.2 Inter;color:rgba(245,242,234,.9)">Objectif : prévenir les débordements</div></div>`);
  sc.tw(`tl.fromTo("#s3-pp",{opacity:0,scale:1.3},{opacity:1,scale:1,duration:0.35,ease:"expo.out"},${sc.L(prem - 0.25)});`);
  sc.tw(`tl.fromTo("#s3-axe",{scaleX:0},{scaleX:1,duration:0.6,ease:"power3.inOut"},${sc.L(sim - 0.3)});`);
  sc.tw(`tl.fromTo("#s3-sb",{opacity:0,y:30},{opacity:1,y:0,duration:0.4,ease:"expo.out"},${sc.L(sim - 0.1)});`);
  sc.tw(`tl.fromTo("#s3-sa",{opacity:0,y:30},{opacity:1,y:0,duration:0.4,ease:"expo.out"},${sc.L(W_("saison") - 0.1)});`);
  sc.tw(`tl.fromTo("#s3-arc",{strokeDashoffset:700},{strokeDashoffset:0,duration:0.7,ease:"power2.inOut"},${sc.L(prec)});`);
  sc.tw(`tl.fromTo("#s3-but",{opacity:0},{opacity:1,duration:0.3},${sc.L(W_("prévenir"))});`);
  // Convocations
  const sit = W_("siteu", 0, 60), conv = W_("convoqués");
  sc.clip("s3-conv", 62.3, 66.4, 3, `<div class="full">
    <div id="s3-c1" style="position:absolute;left:110px;top:380px;width:420px;height:600px;background:#141414;border:3px solid #E8B10E;overflow:hidden">
      <img src="assets/cutouts/p-siteu-2.png" style="position:absolute;left:-60px;bottom:-10px;height:520px">
      <div class="big" style="position:absolute;left:24px;top:18px;font-size:82px">SITEU</div></div>
    <div id="s3-c2" style="position:absolute;left:550px;top:380px;width:420px;height:600px;background:#141414;border:3px solid #E8B10E;overflow:hidden">
      <img src="assets/cutouts/p-sa-thies-2.png" style="position:absolute;left:-40px;bottom:-10px;height:520px">
      <div class="big" style="position:absolute;left:24px;top:18px;font-size:82px">SA THIÈS</div></div>
    <div id="s3-k1" class="lbl" style="left:130px;top:900px;transform:rotate(-4deg)">CONVOQUÉ</div>
    <div id="s3-k2" class="lbl" style="left:570px;top:900px;transform:rotate(3deg)">CONVOQUÉ</div>
    <div id="s3-cd" class="t" style="top:1020px;font:700 34px/1.25 Inter;color:rgba(245,242,234,.85)">devant la Fédération, pour s'expliquer</div>
    <div style="position:absolute;left:120px;top:1080px;font:600 28px/1 Inter;color:rgba(245,242,234,.7)">Photos : Senego</div></div>`);
  sc.tw(`tl.fromTo("#s3-c1",{opacity:0,y:80},{opacity:1,y:0,duration:0.5,ease:"expo.out"},${sc.L(sit - 0.2)});`);
  sc.tw(`tl.fromTo("#s3-c2",{opacity:0,y:80},{opacity:1,y:0,duration:0.5,ease:"expo.out"},${sc.L(W_("thiès", 0, 62) - 0.2)});`);
  sc.tw(`tl.fromTo("#s3-k1",{opacity:0,scale:2},{opacity:1,scale:1,duration:0.2,ease:"power4.in"},${sc.L(conv)});`);
  sc.tw(`tl.fromTo("#s3-k2",{opacity:0,scale:2},{opacity:1,scale:1,duration:0.2,ease:"power4.in"},${sc.L(conv + 0.18)});`);
  sc.tw(`tl.fromTo("#s3-cd",{opacity:0},{opacity:1,duration:0.3},${sc.L(W_("s'expliquer.") - 0.2)});`);
  var S3 = sc.write();
}

// ================================================================== SÉQUENCE 4 — LE VÉRITABLE PROBLÈME (66.4 → 102.8)
{
  const sc = new Scene("s4", 66.4, 102.8);
  tag(sc, "s4-tag", 66.4, 73.6, "CHAPITRE 3 · LE VRAI PROBLÈME");
  photo(sc, { id: "s4-p1", src: "assets/img/c099.jpg", a: 66.4, b: W_("les", 0, 69.5) - 0.05, pos: "50% 45%", s0: 1.0, s1: 1.15, enter: "fade" });
  texte(sc, { id: "s4-t1", a: W_("question", 0, 68), b: W_("les", 0, 69.5) - 0.05, top: 620, size: 140, parts: ["UNE", "QUESTION", "PLUS", `<span class="gold">PROFONDE</span>`], at: [W_("une", 0, 68), W_("question", 0, 68), W_("plus", 0, 68), W_("profonde.")] });
  // Événements médiatiques : flashs
  const ev = W_("événements"), med = W_("médiatiques.");
  photo(sc, { id: "s4-p2", src: "assets/img/c046.jpg", a: W_("les", 0, 69.5) - 0.05, b: 73.7, pos: "50% 35%", s0: 1.3, s1: 1.15, x0: -40, x1: 20, enter: "punch" });
  flash(sc, "s4-fl", ev - 0.1, 4);
  texte(sc, { id: "s4-t2", a: W_("face-à-face", 0, 70), b: 73.7, top: 560, size: 150, parts: ["DE", "VÉRITABLES", "ÉVÉNEMENTS", `<span class="gold">MÉDIATIQUES</span>`], at: [W_("de", 0, 71), W_("véritables"), ev, med] });
  // Provocations / déclarations choc / rivalités
  const pv = W_("provocations,"), dc = W_("déclarations"), rv = W_("rivalités");
  photo(sc, { id: "s4-p3", src: "assets/img/p-face-a-face.jpg", a: 73.7, b: dc - 0.05, pos: "60% 40%", s0: 1.0, s1: 1.1, credit: "PressAfrik", enter: "wipeL" });
  photo(sc, { id: "s4-p4", src: "assets/img/c046.jpg", a: dc - 0.05, b: rv - 0.05, pos: "30% 30%", s0: 1.4, s1: 1.3, enter: "wipeL" });
  photo(sc, { id: "s4-p5", src: "assets/img/c087.jpg", a: rv - 0.05, b: 76.45, pos: "50% 50%", s0: 1.3, s1: 1.18, enter: "wipeL" });
  texte(sc, { id: "s4-t3", a: 73.7, b: 76.45, top: 500, size: 150, mode: "slam", parts: ["PROVOCATIONS", "DÉCLARATIONS<br>CHOC", `<span class="gold">RIVALITÉS</span>`], at: [pv, dc, rv], lh: 0.92 });
  // Boucle infographique : caméras → réseaux sociaux → promotion
  const cam = W_("caméras,"), res = W_("réseaux"), promo = W_("promotion", 0, 79), tc = W_("tout");
  fond(sc, "s4-f1", 76.45, 86.25);
  const node = (id, x, y, icon, label) => `<div id="${id}" style="position:absolute;left:${x}px;top:${y}px;width:300px;text-align:center">
      <div style="width:150px;height:150px;margin:0 auto;border-radius:50%;border:6px solid #E8B10E;display:flex;align-items:center;justify-content:center;background:#0d0d0d">${icon}</div>
      <div style="font:800 34px/1.15 Inter;text-transform:uppercase;margin-top:16px">${label}</div></div>`;
  const icCam = `<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#E8B10E" stroke-width="2"><rect x="2" y="7" width="15" height="12" rx="2"/><path d="M17 11l5-3v10l-5-3z"/></svg>`;
  const icTel = `<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#E8B10E" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="18" r="1"/><path d="M9 7h6M9 10h6M9 13h4"/></svg>`;
  const icTic = `<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#E8B10E" stroke-width="2"><path d="M3 8V6a1 1 0 011-1h16a1 1 0 011 1v2a2 2 0 000 4v2a1 1 0 01-1 1H4a1 1 0 01-1-1v-2a2 2 0 000-4z"/><path d="M14 5v10" stroke-dasharray="2 2"/></svg>`;
  sc.clip("s4-boucle", 76.45, 81.1, 2, `<div class="full">
    <div class="t big" id="s4-tout" style="top:300px;font-size:96px">TOUT CELA…</div>
    ${node("s4-n1", 390, 440, icCam, "Attire les<br>caméras")}
    ${node("s4-n2", 120, 790, icTel, "Enflamme les<br>réseaux sociaux")}
    ${node("s4-n3", 640, 790, icTic, "Fait la<br>promotion")}
    <svg class="full" viewBox="0 0 1080 1920"><g fill="none" stroke="#E8B10E" stroke-width="5" stroke-linecap="round">
      <path id="s4-a1" d="M460 620 Q 330 690 300 780" stroke-dasharray="260" stroke-dashoffset="260"/>
      <path id="s4-a2" d="M440 870 L 630 870" stroke-dasharray="200" stroke-dashoffset="200"/>
      <path id="s4-a3" d="M780 780 Q 750 690 620 620" stroke-dasharray="260" stroke-dashoffset="260"/></g></svg></div>`);
  sc.tw(`tl.fromTo("#s4-tout",{opacity:0},{opacity:1,duration:0.25},${sc.L(tc)});`);
  sc.tw(`tl.fromTo("#s4-n1",{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.4,ease:"back.out(1.7)"},${sc.L(cam - 0.4)});`);
  sc.tw(`tl.fromTo("#s4-a1",{strokeDashoffset:260},{strokeDashoffset:0,duration:0.4},${sc.L(cam + 0.1)});`);
  sc.tw(`tl.fromTo("#s4-n2",{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.4,ease:"back.out(1.7)"},${sc.L(res - 0.4)});`);
  sc.tw(`tl.fromTo("#s4-a2",{strokeDashoffset:200},{strokeDashoffset:0,duration:0.4},${sc.L(res + 0.3)});`);
  sc.tw(`tl.fromTo("#s4-n3",{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.4,ease:"back.out(1.7)"},${sc.L(promo - 0.4)});`);
  sc.tw(`tl.fromTo("#s4-a3",{strokeDashoffset:260},{strokeDashoffset:0,duration:0.4},${sc.L(promo + 0.1)});`);
  // Réalité commerciale : affiche + deux flèches montantes (sans chiffres)
  const com = W_("commerciale"), aff = W_("affiche"), parl = W_("parler,"), pub = W_("public.");
  sc.clip("s4-affiche", 81.1, 86.25, 2, `<div class="full">
    <div class="t big" id="s4-rc" style="top:300px;font-size:96px">RÉALITÉ <span class="gold">COMMERCIALE</span></div>
    <div id="s4-poster" style="position:absolute;left:150px;top:450px;width:420px;height:600px;background:#E8B10E;color:#070707;overflow:hidden">
      <img src="assets/cutouts/c087.png" style="position:absolute;left:-90px;top:170px;width:620px;opacity:.95">
      <div class="big" style="position:absolute;left:20px;top:18px;font-size:92px;line-height:.85">GRAND<br>COMBAT</div>
      <div class="mono" style="position:absolute;left:20px;bottom:18px;font-size:28px;font-weight:700">AFFICHE</div></div>
    <div id="s4-g1" style="position:absolute;left:620px;top:480px;width:300px"><div style="font:800 34px/1.1 Inter;text-transform:uppercase">On en parle</div>
      <svg viewBox="0 0 100 120" style="width:120px;margin-top:10px"><path id="s4-up1" d="M50 115 V 15 M20 45 L50 15 L80 45" fill="none" stroke="#E8B10E" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="220" stroke-dashoffset="220"/></svg></div>
    <div id="s4-g2" style="position:absolute;left:620px;top:780px;width:300px"><div style="font:800 34px/1.1 Inter;text-transform:uppercase">Le public suit</div>
      <svg viewBox="0 0 100 120" style="width:120px;margin-top:10px"><path id="s4-up2" d="M50 115 V 15 M20 45 L50 15 L80 45" fill="none" stroke="#E8B10E" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="220" stroke-dashoffset="220"/></svg></div></div>`);
  sc.tw(`tl.fromTo("#s4-rc",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2},${sc.L(W_("réalité") - 0.1)});`);
  sc.tw(`tl.fromTo("#s4-poster",{opacity:0,y:120,rotation:6},{opacity:1,y:0,rotation:-3,duration:0.6,ease:"expo.out"},${sc.L(aff - 0.3)});`);
  sc.tw(`tl.fromTo("#s4-g1",{opacity:0},{opacity:1,duration:0.25},${sc.L(W_("plus", 0, 83) - 0.1)});`);
  sc.tw(`tl.fromTo("#s4-up1",{strokeDashoffset:220},{strokeDashoffset:0,duration:0.5,ease:"power2.out"},${sc.L(parl - 0.3)});`);
  sc.tw(`tl.fromTo("#s4-g2",{opacity:0},{opacity:1,duration:0.25},${sc.L(W_("plus", 0, 84.4) - 0.1)});`);
  sc.tw(`tl.fromTo("#s4-up2",{strokeDashoffset:220},{strokeDashoffset:0,duration:0.5,ease:"power2.out"},${sc.L(pub - 0.4)});`);
  // La frontière : écran partagé + ligne or qui se fissure
  const fr = W_("frontière"), riv = W_("rivalité"), ban = W_("banaliser"), viol = W_("violence."), deb = W_("débordent,"), seul = W_("seulement");
  sc.clip("s4-front", 86.25, 96.3, 2, `<div class="full" data-layout-allow-overflow>
    <div style="position:absolute;left:0;top:0;width:1080px;height:960px;overflow:hidden"><img id="s4-ha" class="g-deep" src="assets/img/c087.jpg" style="position:absolute;left:-420px;top:0;height:960px"></div>
    <div style="position:absolute;left:0;top:960px;width:1080px;height:960px;overflow:hidden"><img id="s4-hb" class="g-archive" src="assets/img/p-bagarre-tv2.jpg" style="position:absolute;left:-560px;top:0;height:960px"></div>
    <div class="full" style="background:linear-gradient(180deg,rgba(7,7,7,.35),rgba(7,7,7,.2) 45%,rgba(7,7,7,.2) 55%,rgba(7,7,7,.55))"></div>
    <div id="s4-la" class="lbl" style="left:120px;top:330px">RIVALITÉ SPORTIVE</div>
    <div id="s4-lb" class="lbl" style="left:120px;top:1010px;background:#F5F2EA">VIOLENCE BANALISÉE</div>
    <div style="position:absolute;left:120px;top:1066px;font:600 28px/1 Inter;color:rgba(245,242,234,.8)">Photos : P.-Y. Beaudouin (CC BY-SA) · wiwsport</div>
    <svg class="full" viewBox="0 0 1080 1920"><path id="s4-ligne" d="M0 960 H1080" stroke="#E8B10E" stroke-width="12" fill="none" stroke-dasharray="1080" stroke-dashoffset="1080"/>
      <path id="s4-crack" d="M0 960 L180 948 L260 985 L390 940 L470 990 L560 935 L690 992 L780 944 L880 980 L1080 955" stroke="#F5F2EA" stroke-width="6" fill="none" stroke-dasharray="1300" stroke-dashoffset="1300"/></svg>
    <div id="s4-fr" class="big gold" style="position:absolute;left:120px;top:850px;font-size:96px;line-height:1;text-shadow:0 4px 20px #000">LA FRONTIÈRE</div>
    <div id="s4-pas" class="full" style="background:rgba(7,7,7,.92)"><div class="t big" style="top:540px;font-size:140px">PAS SEULEMENT<br><span class="gold">LES LUTTEURS</span></div></div></div>`);
  sc.tw(`tl.fromTo("#s4-ha",{scale:1},{scale:1.08,duration:10,ease:"none"},0);`.replace(",0);", `,${sc.L(86.25)});`));
  sc.tw(`tl.fromTo("#s4-hb",{scale:1.08},{scale:1,duration:10,ease:"none"},${sc.L(86.25)});`);
  sc.tw(`tl.fromTo("#s4-ligne",{strokeDashoffset:1080},{strokeDashoffset:0,duration:0.6,ease:"power3.inOut"},${sc.L(fr - 0.3)});`);
  sc.tw(`tl.fromTo("#s4-fr",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2},${sc.L(fr)});`);
  sc.tw(`tl.fromTo("#s4-la",{clipPath:"inset(0% 100% 0% 0%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:0.35,ease:"expo.out"},${sc.L(riv)});`);
  sc.tw(`tl.fromTo("#s4-lb",{clipPath:"inset(0% 100% 0% 0%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:0.35,ease:"expo.out"},${sc.L(ban)});`);
  sc.tw(`tl.fromTo("#s4-crack",{strokeDashoffset:1300},{strokeDashoffset:0,duration:0.5,ease:"power4.out"},${sc.L(viol)});`);
  sc.tw(`tl.to("#s4-ligne",{opacity:0,duration:0.2},${sc.L(viol + 0.1)});`);
  sc.tw(`tl.fromTo("#s4-pas",{opacity:0},{opacity:1,duration:0.35},${sc.L(seul - 0.3)});`);
  // Onde de choc : supporters, organisateurs, sponsors, image de la discipline
  const sup = W_("supporters", 0, 95), org = W_("organisateurs", 0, 95), spo = W_("sponsors,"), img = W_("l'image"), prix = W_("prix.");
  photo(sc, { id: "s4-p6", src: "assets/img/p-arene-foule.jpg", a: 96.3, b: 102.8, pos: "50% 60%", s0: 1.0, s1: 1.1, grade: "deep", credit: "AP / Misper Apawu (via Sport News Africa)" });
  sc.clip("s4-onde", 96.3, 102.8, 3, `<div class="full"><div class="full" style="background:rgba(7,7,7,.7)"></div>
    <svg class="full" viewBox="0 0 1080 1920"><g fill="none" stroke="#E8B10E"><circle id="s4-r1" cx="540" cy="700" r="120" stroke-width="6"/><circle id="s4-r2" cx="540" cy="700" r="120" stroke-width="3"/><circle id="s4-r3" cx="540" cy="700" r="120" stroke-width="2"/></g></svg>
    <div id="s4-inc" class="big" style="position:absolute;left:390px;top:650px;width:300px;text-align:center;font-size:84px;line-height:1">INCIDENT</div>
    <div id="s4-o1" class="lbl" style="left:130px;top:360px">SUPPORTERS</div>
    <div id="s4-o2" class="lbl" style="left:560px;top:450px">ORGANISATEURS</div>
    <div id="s4-o3" class="lbl" style="left:150px;top:830px">SPONSORS</div>
    <div id="s4-o4" class="lbl" style="left:120px;top:930px;font-size:36px;background:#F5F2EA">L'IMAGE DE TOUTE LA DISCIPLINE</div></div>`);
  sc.tw(`tl.fromTo("#s4-inc",{opacity:0,scale:1.4},{opacity:1,scale:1,duration:0.3,ease:"expo.out"},${sc.L(96.3)});`);
  [["s4-r1", sup], ["s4-r2", org], ["s4-r3", spo]].forEach(([r, t]) => sc.tw(`tl.fromTo("#${r}",{attr:{r:120},opacity:1},{attr:{r:520},opacity:0.15,duration:1.6,ease:"power2.out"},${sc.L(t - 0.2)});`));
  [["s4-o1", sup], ["s4-o2", org], ["s4-o3", spo], ["s4-o4", img]].forEach(([o, t]) => sc.tw(`tl.fromTo("#${o}",{opacity:0,scale:0.7},{opacity:1,scale:1,duration:0.35,ease:"back.out(1.8)"},${sc.L(t)});`));
  sc.tw(`tl.to("#s4-onde",{opacity:0,duration:0.25,ease:"power2.in"},${sc.L(102.8) - 0.3});`);
  var S4 = sc.write();
}

// ================================================================== SÉQUENCE 5 — CONCLUSION (102.8 → 125.0)
{
  const sc = new Scene("s5", 102.8, 125.0);
  tag(sc, "s5-tag", 102.8, 109.8, "CONCLUSION");
  photo(sc, { id: "s5-p1", src: "assets/img/c040.jpg", a: 102.8, b: W_("elle", 0, 106) - 0.05, pos: "45% 40%", s0: 1.35, s1: 1.15, x0: 50, x1: -50, enter: "fade" });
  texte(sc, { id: "s5-t1", a: W_("caractère") - 0.2, b: W_("elle", 0, 106) - 0.05, top: 600, size: 150, parts: ["GARDER", `<span class="gold">LE SPECTACLE</span>`], at: [W_("caractère") - 0.2, W_("spectaculaire.")] });
  photo(sc, { id: "s5-p2", src: "assets/img/c088.jpg", a: W_("elle", 0, 106) - 0.05, b: W_("le", 0, 109.5) - 0.05, pos: "55% 35%", s0: 1.2, s1: 1.32, enter: "wipe" });
  texte(sc, { id: "s5-t2", a: W_("préserver"), b: W_("le", 0, 109.5) - 0.05, top: 600, size: 140, parts: ["PRÉSERVER", `<span class="gold">SA GRANDEUR</span>`], at: [W_("préserver"), W_("grandeur")] });
  // Les 4 valeurs : coupes sèches sur chaque mot
  const v = [[W_("combat", 0, 109), "LE COMBAT", "c101", "50% 50%"], [W_("technique,"), "LA TECHNIQUE", "c004", "45% 50%"], [W_("courage"), "LE COURAGE", "c099", "50% 40%"], [W_("tradition."), "LA TRADITION", "c063", "50% 35%"]];
  v.forEach(([t, mot, img, pos], k) => {
    const b = k < 3 ? v[k + 1][0] - 0.05 : W_("alors,") - 0.15;
    photo(sc, { id: `s5-v${k}`, src: `assets/img/${img}.jpg`, a: t - 0.12, b, pos, s0: 1.3, s1: 1.18, enter: "punch" });
    texte(sc, { id: `s5-vt${k}`, a: t - 0.12, b, top: 620, size: 200, mode: "slam", html: `<span class="gold">${mot}</span>`, exit: false });
  });
  // La question au public
  const al = W_("alors,"), ind = W_("indispensables"), rev = W_("revoir"), deb = W_("débat"), lamb = W_("lamb,");
  fond(sc, "s5-f", al - 0.15, 125.0);
  sc.clip("s5-q", al - 0.15, W_("le", 0, 121) - 0.1, 3, `<div class="full">
    <div id="s5-st" class="t big" style="top:300px;font-size:110px">ET SELON <span class="gold">TOI ?</span></div>
    <div id="s5-qa" style="position:absolute;left:120px;top:480px;width:768px;padding:30px 34px;border:4px solid #E8B10E;background:#0e0e0e">
      <div class="mono gold" style="font-size:34px;font-weight:700">A</div><div style="font:800 46px/1.15 Inter;text-transform:uppercase;margin-top:8px">Les face-à-face sont indispensables à la promotion du Lamb</div></div>
    <div id="s5-qb" style="position:absolute;left:120px;top:800px;width:768px;padding:30px 34px;border:4px solid #F5F2EA;background:#0e0e0e">
      <div class="mono" style="font-size:34px;font-weight:700">B</div><div style="font:800 46px/1.15 Inter;text-transform:uppercase;margin-top:8px">Il faut revoir complètement leur organisation</div></div></div>`);
  sc.tw(`tl.fromTo("#s5-st",{opacity:0,filter:"blur(8px)"},{opacity:1,filter:"blur(0px)",duration:0.2},${sc.L(al)});`);
  sc.tw(`tl.fromTo("#s5-qa",{opacity:0,x:-120},{opacity:1,x:0,duration:0.5,ease:"expo.out"},${sc.L(ind - 0.4)});`);
  sc.tw(`tl.fromTo("#s5-qb",{opacity:0,x:120},{opacity:1,x:0,duration:0.5,ease:"expo.out"},${sc.L(rev - 0.4)});`);
  sc.clip("s5-fin", W_("le", 0, 121) - 0.1, 125.0, 3, `<div class="full">
    <div id="s5-fin-t" class="t big" style="top:480px;font-size:165px;line-height:.86">LE DÉBAT<br><span class="gold">EST OUVERT.</span></div>
    <div id="s5-fin-s" class="t mono" style="top:960px;font-size:32px;font-weight:700;color:rgba(245,242,234,.85)">↓ DONNE TON AVIS EN COMMENTAIRE</div></div>`);
  sc.tw(`tl.fromTo("#s5-fin-t",{opacity:0,scale:1.25},{opacity:1,scale:1,duration:0.45,ease:"expo.out"},${sc.L(W_("le", 0, 121) - 0.1)});`);
  sc.tw(`tl.fromTo("#s5-fin-s",{opacity:0},{opacity:1,duration:0.3},${sc.L(deb + 0.6)});`);
  var S5 = sc.write();
}

// ================================================================== GÉNÉRIQUE (125.0 → 134.0)
const credits = JSON.parse(fs.readFileSync(path.join(DIR, "assets/img/credits.json"), "utf8"));
{
  const sc = new Scene("outro", 125.0, 134.0);
  fond(sc, "o-f", 125.0, 134.0);
  const commons = [...new Set(credits.filter((c) => c.type === "commons").map((c) => `${c.auteur} (${c.licence})`))];
  const presse = ["PressAfrik", "Senego", "wiwsport", "AP / Misper Apawu (via Sport News Africa)", "wiwsport (capture vidéo, via Senego)"];
  const sources = ["Senego", "PressAfrik", "Sport News Africa", "Seneweb", "Xibaaru", "Leral", "Xalaat TV", "Afrik.com", "wiwsport"];
  const bloc = (titre, lignes) => `<div style="margin-bottom:46px"><div class="mono gold" style="font-size:30px;font-weight:700;letter-spacing:.12em;margin-bottom:14px">${titre}</div>${lignes.map((l) => `<div style="font:600 32px/1.35 Inter">${esc(l)}</div>`).join("")}</div>`;
  sc.clip("o-roll", 125.0, 134.0, 2, `<div class="full" data-layout-allow-overflow><div id="o-in" style="position:absolute;left:120px;top:0;width:660px" data-layout-ignore>
    <div class="big" style="font-size:120px;line-height:.9;margin-bottom:20px">LAMB <span class="gold">01</span></div>
    <div style="font:800 38px/1.2 Inter;text-transform:uppercase;margin-bottom:60px">La lutte sénégalaise :<br>quand le spectacle dépasse le sport</div>
    ${bloc("NARRATION", ["Voix de synthèse ElevenLabs (voix « Nicolas »)"])}
    ${bloc("MUSIQUE & BRUITAGES", ["Générés avec ElevenLabs"])}
    ${bloc("PHOTOS DE PRESSE", presse)}
    ${bloc("PHOTOS WIKIMEDIA COMMONS", commons)}
    ${bloc("SOURCES", sources)}
    ${bloc("VÉRIFICATION", ["Faits vérifiés le 9 décembre 2026. Aucune responsabilité n'est établie à ce jour."])}
  </div></div>`);
  sc.tw(`tl.fromTo("#o-in",{y:1250},{y:-1550,duration:9,ease:"none"},0);`);
  var SO = sc.write();
}

// ================================================================== SOUS-TITRES
{
  const sc = new Scene("captions", 0, 125.0);
  const groups = []; let g = [];
  words.forEach((w, i) => {
    g.push(w);
    const n = words[i + 1];
    const chars = g.map((x) => x.text).join(" ").length;
    if (!n || g.length >= 4 || chars > 22 || /[.!?,;:]$/.test(w.text) || n.start - w.end >= 0.15) { groups.push(g); g = []; }
  });
  groups.forEach((g, k) => {
    const nx = groups[k + 1] ? groups[k + 1][0].start - 0.06 : 1e9;
    const a = Math.max(g[0].start - 0.05, 0.1), b = r3(Math.min(g.at(-1).end + 0.12, nx));
    const id = `cap-${k}`;
    sc.clip(id, a, b, 1, `<div class="cap" id="${id}-in">${g.map((w, j) => `<span class="cw" id="${id}-w${j}">${esc(w.text)}</span>`).join(" ")}</div>`);
    g.forEach((w, j) => sc.tw(`tl.fromTo("#${id}-w${j}",{color:"#F5F2EA"},{color:"#E8B10E",duration:0.05},${sc.L(w.start)});`));
    g.forEach((w, j) => sc.tw(`tl.to("#${id}-w${j}",{color:"#F5F2EA",duration:0.06},${sc.L(Math.max(w.start + 0.06, Math.min(w.end + 0.02, b - 0.2)))});`));
    sc.tw(`tl.fromTo("#${id}-in",{opacity:0},{opacity:1,duration:0.08},${sc.L(a)});`);
    sc.tw(`tl.to("#${id}-in",{opacity:0,duration:0.1,ease:"power2.in"},${r3(sc.L(b) - 0.1)});`);
  });
  sc.css.push(`#root{background:transparent}
#root .cap{position:absolute;left:450px;transform:translateX(-50%);width:max-content;max-width:660px;bottom:672px;text-align:center;font:800 50px/1.18 Inter,sans-serif;color:#F5F2EA;background:rgba(7,7,7,.62);border-radius:14px;padding:8px 22px 10px;text-shadow:0 2px 0 rgba(0,0,0,.8);overflow:visible}`);
  var SC = sc.write();
}

// ================================================================== INDEX (scènes + audio)
const sceneHost = (s, lane) => `<div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}.html" data-start="${s.start}" data-duration="${s.dur}" data-track-index="${lane}" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:${lane === 2 ? 20 : 1}"></div>`;
const TOTAL = 134.0;
const voix = voice.pistes.map((p) => `<audio id="vo-${p.id}" class="clip" src="${p.audio}" data-start="${r3(p.debut + OFF)}" data-duration="${p.duree}" data-track-index="10" data-volume="1"></audio>`);
const sfx = [
  ["impact", 0.0, 0.9], ["whoosh", 2.65, 0.5], ["sabar", 4.75, 0.55], ["impact", 12.2, 0.45], ["riser", 14.6, 0.5], ["whoosh", 18.45, 0.6],
  ["papier", 19.0, 0.5], ["whoosh", 21.5, 0.5], ["impact", 23.6, 0.6], ["whoosh", 28.9, 0.4], ["glitch", 30.5, 0.7], ["foule", 31.0, 0.35],
  ["impact", 37.75, 0.5], ["whoosh", 39.6, 0.5], ["whoosh", 47.6, 0.5], ["papier", 48.0, 0.6], ["tampon", 50.65, 0.9], ["whoosh", 55.4, 0.45],
  ["tampon", 64.3, 0.7], ["tampon", 64.48, 0.6], ["whoosh", 66.3, 0.5], ["flashs", 72.0, 0.6], ["whoosh", 73.65, 0.35], ["whoosh", 74.5, 0.35],
  ["whoosh", 75.55, 0.35], ["sabar", 76.4, 0.45], ["impact", 86.2, 0.5], ["fissure", 92.6, 0.8], ["impact", 96.2, 0.6],
  ["sabar", 102.7, 0.45], ["impact", 109.95, 0.45], ["impact", 110.59, 0.45], ["impact", 111.28, 0.45], ["impact", 112.04, 0.5],
  ["whoosh", 113.15, 0.5], ["impact", 121.35, 0.8],
];
const dur = { impact: 3.03, whoosh: 1.23, sabar: 3.03, riser: 4.05, papier: 1.52, glitch: 1.23, foule: 5.04, tampon: 1.23, flashs: 2.51, fissure: 2.51 };
const sfxTags = sfx.map(([n, t, v], k) => `<audio id="sfx-${k}" class="clip" src="assets/audio/sfx-${n}.mp3" data-start="${t}" data-duration="${dur[n]}" data-track-index="${12 + (k % 2)}" data-volume="${v}"></audio>`);
const musique = `<audio id="musique" class="clip" src="assets/audio/musique.mp3" data-start="0" data-duration="132.1" data-track-index="11" data-volume="0.2" data-fade-out="3"></audio>`;
const index = `<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#070707}
#bg{position:absolute;inset:0;background:#070707}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
<div id="bg"></div>
${[S1, S2, S3, S4, S5, SO].map((s) => sceneHost(s, 1)).join("\n")}
${sceneHost(SC, 2).replace('data-track-kind="graphics"', 'data-track-kind="captions"')}
${musique}
${voix.join("\n")}
${sfxTags.join("\n")}
</div>
<script>
window.__timelines["main"] = gsap.timeline({ paused: true });
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(DIR, "index.html"), index);
console.log("OK : 6 scènes + sous-titres,", voix.length, "voix,", sfx.length, "bruitages, durée", TOTAL, "s");
