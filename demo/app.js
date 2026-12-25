// La page : textes, boutons et défilement. Les règles viennent de livres.js, la 3D de cabinet.js.
import { LIVRES, buildMamSearchUrl, normalizeText, lireReponse } from "./livres.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const racine = document.documentElement, sobre = matchMedia("(prefers-reduced-motion: reduce)").matches;
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), N = LIVRES.length;
let cabinet = null, choisi = 3, virtuel = 0, s = 0, session = true, auto = null, minuterie = 0, dernierY = 0;
const reponse = (l) => lireReponse(session ? l.recus : null);
const requete = (l) => normalizeText(`${l.titre} ${l.auteur}`);
const ecrire = (el, t) => { if (el.textContent !== t) el.textContent = t; };

/* ---- Le livre choisi ---- */
function montrerReponse() {
  const l = LIVRES[choisi], r = reponse(l), a = $("#reponse");
  a.className = `reponse ${r.etat}`; a.textContent = r.texte;
  if (r.etat === "trouve") a.href = buildMamSearchUrl(requete(l)); else a.removeAttribute("href");
}
function detailler(annoncer) {
  const l = LIVRES[choisi], r = reponse(l);
  $("#nom").textContent = `${l.nom}, ${l.auteur}.`; $("#reliure").textContent = `${l.reliure}.`;
  $("#lu-titre").textContent = l.brutTitre; $("#lu-auteur").textContent = l.brutAuteur;
  $("#extrait").textContent = l.extrait; $("#extrait").lang = l.langue; $("#page").textContent = l.page;
  $("#avant").textContent = `${l.brutTitre} ${l.brutAuteur}`; $("#apres").textContent = requete(l);
  montrerReponse(); remplirFiche(l);
  if (annoncer) $("#annonce").textContent = `${l.nom}, ${l.auteur}. ${l.reliure}. Réponse d’exemple : ${r.texte}.`;
}
function choisir(i, depuisScene = false) {
  choisi = (i + N) % N;
  if (!depuisScene) cabinet?.choisir(choisi);
  detailler(!depuisScene);
}
function prendre(v) {
  virtuel = v; cabinet?.prendre(v); gestes();
  if (v) $("#annonce").textContent = v === 2 ? `${LIVRES[choisi].page}` : `Vous tenez ${LIVRES[choisi].nom}.`;
}
function gestes() { // les boutons suivent ce que l'on tient
  const e = Math.max(s, virtuel), ouvert = e > 1.6 && e < 2.6, libre = s < 0.12;
  racine.classList.toggle("en-main", (virtuel > 0 && libre) || (calme() && s > 0));
  const p = $("#prendre"); p.hidden = !libre; ecrire(p, virtuel ? "Ranger" : "Prendre ce livre");
  const o = $("#ouvrir"); o.hidden = !(libre && virtuel); ecrire(o, virtuel === 2 ? "Fermer" : "Ouvrir");
  $("#retourner").hidden = !(virtuel === 1 && libre) && !(s > 0.6 && s < 1.3);
  $("#tourner").hidden = !ouvert || !LIVRES[choisi].pages[2];
}
$("#prendre").addEventListener("click", () => prendre(virtuel ? 0 : 1));
$("#ouvrir").addEventListener("click", () => prendre(virtuel === 2 ? 1 : 2));
$("#retourner").addEventListener("click", () => cabinet?.retourner());
$("#tourner").addEventListener("click", () => cabinet?.feuilleter());
$("#precedent").addEventListener("click", () => { choisir(choisi - 1); gestes(); });
$("#suivant").addEventListener("click", () => { choisir(choisi + 1); gestes(); });
$("#scene-a").addEventListener("keydown", (e) => {
  const f = { ArrowLeft: () => choisir(choisi - 1), ArrowRight: () => choisir(choisi + 1), Enter: () => (s < 0.12 && virtuel < 2 ? prendre(virtuel + 1) : cabinet?.feuilleter()), r: () => cabinet?.retourner(), R: () => cabinet?.retourner(), Escape: () => prendre(0) }[e.key];
  if (!f || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); f(); gestes();
});
function surClic(i) { // un clic dans la 3D
  if (mode === "b") return void (i >= 0 && ($("#ligne").textContent = `${requete(LIVRES[i])} : ${reponse(LIVRES[i]).texte}`));
  if (Math.max(s, virtuel) > 0.5) {
    if (i < 0) { if (s < 0.12) prendre(0); return; }
    if (s < 0.12 && virtuel === 1) prendre(2); else if (Math.max(s, virtuel) > 1.6 && Math.max(s, virtuel) < 2.6 && LIVRES[choisi].pages[2]) cabinet.feuilleter(); else cabinet.retourner();
  } else if (i === choisi) prendre(1); else if (i >= 0) choisir(i);
}

/* ---- Défilement : la même scène, étape par étape ---- */
let mode = "a", etapeCalme = 0, voulu = null;
const calme = () => !racine.classList.contains("anime");
function suivre() {
  const h = innerHeight, A = $("#cabinet").getBoundingClientRect(), B = $("#rayon").getBoundingClientRect();
  const nouveau = B.top < h && B.bottom > 0 ? "b" : "a";
  if (nouveau !== mode) { mode = nouveau; cabinet?.monter($(mode === "a" ? "#scene-a" : "#scene-b")); }
  const boite = mode === "a" ? A : B; cabinet?.voir(boite.bottom > 0 && boite.top < h);
  if (mode === "a") {
    s = calme() ? etapeCalme : borne(-A.top / $(".etape.gauche").offsetHeight, 0, 4);
    if (s > 0.12 && virtuel) { virtuel = s > virtuel ? 0 : virtuel; if (!virtuel) cabinet?.prendre(0); }
    if (s > 1.3) cabinet?.aplat();
    cabinet?.verifier(null); cabinet?.defiler(s); gestes();
  } else {
    if (auto !== null && Math.abs(scrollY - dernierY) > 60) arreter();
    const course = B.height - h, v = auto ?? (calme() ? (voulu ?? 0) : borne((-B.top / course - 0.06) / 0.82, 0, 1) * N);
    cabinet?.verifier(v); ligne(v);
  }
}
function ligne(v) {
  const c = Math.min(N - 1, Math.floor(v)), l = LIVRES[c];
  ecrire($("#ligne"), v <= 0 ? "Un clic lance la vérification. Le script laisse six dixièmes de seconde entre deux livres." : v >= N ? "Vérification terminée ! Touchez une étiquette pour revoir la recherche." : `${requete(l)} : ${v - c > 0.5 ? reponse(l).texte : "Vérification..."}`);
  ecrire($("#check-all"), v <= 0 ? "Vérifier tous les livres" : v >= N ? "Vérifier de nouveau" : `Vérification : ${c + 1} / ${N}`);
}
function arreter() { clearInterval(minuterie); auto = null; }
$("#check-all").addEventListener("click", () => { // au rythme du script : 600 ms par livre
  arreter(); dernierY = scrollY; auto = 0.01; suivre();
  const debut = performance.now();
  minuterie = setInterval(() => {
    auto = Math.min(N, (performance.now() - debut) / 600 + 0.01);
    if (auto >= N) { clearInterval(minuterie); if (calme()) { voulu = N; auto = null; } $("#annonce").textContent = `Vérification terminée : ${LIVRES.filter((l) => reponse(l).etat === "trouve").length} livres trouvés sur ${N}.`; }
    suivre();
  }, 100);
});
let prevu = 0;
const planifier = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; suivre(); }); };
addEventListener("scroll", planifier, { passive: true }); addEventListener("resize", planifier);
for (const b of $$(".voir")) b.addEventListener("click", () => {
  etapeCalme = etapeCalme === +b.dataset.etape ? 0 : +b.dataset.etape;
  for (const c of $$(".voir")) { const on = +c.dataset.etape === etapeCalme; c.setAttribute("aria-pressed", on); }
  virtuel = 0; cabinet?.prendre(0); $("#plateau").scrollIntoView(); suivre();
});

/* ---- Session MAM : un seul réglage, plusieurs interrupteurs ---- */
function changerSession(v) {
  session = v; for (const c of $$(".session")) c.checked = v;
  cabinet?.repondre(LIVRES.map(reponse)); montrerReponse(); boutonsMam(); relever(); suivre();
}
for (const c of $$(".session")) c.addEventListener("change", () => changerSession(c.checked));

/* ---- La fiche d'un livre ---- */
const SITES = {
  goodreads: { url: "www.goodreads.com/book/show/…", where: "Sur Goodreads : entre « Je veux le lire » et le bouton d’achat, au style des boutons de la page.", a: "Je veux le lire", b: "Acheter" },
  amazon: { url: "www.amazon.fr/dp/…", where: "Sur Amazon : à la suite de la ligne de l’auteur, sous le titre du produit.", a: "Ajouter au panier", b: "Acheter maintenant" },
  babelio: { url: "www.babelio.com/livres/…", where: "Sur Babelio : après les boutons de la fiche du livre.", a: "Ajouter à mes livres", b: "Critiques" },
  storygraph: { url: "app.thestorygraph.com/books/…", where: "Sur StoryGraph : après les boutons de la fiche du livre.", a: "to-read", b: "Buy" },
};
const compte = (q) => { let h = 0; for (const c of normalizeText(q).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0 ? 0 : 1 + (h % 23); }; // chiffres d'exemple, stables
function boutonsMam() {
  const titre = normalizeText($("#title").value), auteur = normalizeText($("#author").value), plein = $("#btn-full"), seul = $("#btn-title");
  const nom = (base, q) => { if (!session) return base; const n = compte(q); return `${base} (${n ? `${n} trouvés` : "aucun résultat"})`; };
  $("#injected").hidden = !titre; // sans titre, le script n'ajoute rien
  plein.hidden = !auteur; seul.classList.toggle("second", Boolean(auteur));
  plein.href = buildMamSearchUrl(`${titre} ${auteur}`); seul.href = buildMamSearchUrl(titre);
  plein.textContent = nom("🔎 Rechercher sur MAM (Titre + Auteur)", `${titre} ${auteur}`); seul.textContent = nom("🔎 Rechercher sur MAM (Titre seul)", titre);
  $("#url").textContent = !titre ? "aucune, faute de titre" : auteur ? plein.href : seul.href;
}
function remplirFiche(l) {
  $("#title").value = l.titre; $("#author").value = l.auteur; $("#couverture").src = `livres/${l.id}.webp`;
  $$("#vignettes button").forEach((b, i) => b.setAttribute("aria-pressed", LIVRES[i] === l)); boutonsMam();
}
function placer() { // la pile de boutons se glisse à sa vraie place, avec une transition
  const site = $('input[name="site"]:checked').value, c = SITES[site], boite = $("#injected"), avant = boite.getBoundingClientRect();
  $("#mock-url").textContent = c.url; $("#where").textContent = c.where; $("#fake-1").textContent = c.a; $("#fake-2").textContent = c.b;
  $("#corps").dataset.site = site;
  if (site === "amazon") $(".champs").after(boite); else if (site === "goodreads") $("#fake-1").after(boite); else $("#fake-2").after(boite);
  const apres = boite.getBoundingClientRect();
  if (!sobre && avant.height) boite.animate([{ transform: `translate(${avant.left - apres.left}px,${avant.top - apres.top}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" });
}
$$('input[name="site"]').forEach((r) => r.addEventListener("change", placer));
for (const id of ["#title", "#author"]) $(id).addEventListener("input", boutonsMam);
$("#vignettes").append(...LIVRES.map((l, i) => {
  const b = document.createElement("button"), im = new Image(); b.type = "button"; b.setAttribute("aria-label", l.nom);
  im.src = `livres/${l.id}.webp`; im.alt = ""; im.width = 48; im.height = 72; b.append(im); b.addEventListener("click", () => choisir(i)); return b;
}));

/* ---- Relevé et lecture d'une réponse ---- */
function relever() {
  $("#releve").replaceChildren(...LIVRES.map((l) => {
    const tr = document.createElement("tr"), r = reponse(l);
    for (const t of [`${l.brutTitre}, ${l.brutAuteur}`, requete(l), r.texte]) { const td = document.createElement("td"); td.textContent = t; tr.append(td); }
    tr.lastChild.className = r.etat; return tr;
  }));
}
const lireRecus = () => { const r = lireReponse($$(".recu").map((x) => x.value.trim()).filter(Boolean)), o = $("#etiquette"); o.textContent = r.texte; o.className = `reponse ${r.etat}`; };
for (const x of $$(".recu")) x.addEventListener("input", lireRecus);

/* ---- Thème, clair au départ ---- */
const theme = $("#theme");
function appliquerTheme(sombre) {
  if (sombre) racine.dataset.theme = "sombre"; else delete racine.dataset.theme;
  theme.textContent = sombre ? "Thème clair" : "Thème sombre";
  $('meta[name="theme-color"]').content = sombre ? "#1d2a24" : "#dfe6dc"; cabinet?.theme(sombre);
}
theme.hidden = false;
theme.addEventListener("click", () => { const n = !racine.dataset.theme; appliquerTheme(n); try { localStorage.setItem("mamh-theme", n ? "sombre" : "clair"); } catch { /* choix non retenu */ } });

/* ---- Départ : le texte d'abord, la 3D ensuite ---- */
appliquerTheme(Boolean(racine.dataset.theme)); relever(); lireRecus(); detailler(false);
async function charger3D() {
  try {
    const { creerCabinet } = await import("./cabinet.js");
    cabinet = creerCabinet(LIVRES, { reduit: sobre, depart: choisi, surChoix: (i) => { choisir(i, true); gestes(); }, surClic });
    racine.classList.add("trois-d"); $("#scene-a").tabIndex = 0; $("#dock").hidden = false;
    if (calme()) for (const b of $$(".voir")) { b.hidden = false; b.setAttribute("aria-pressed", "false"); }
    cabinet.repondre(LIVRES.map(reponse)); appliquerTheme(Boolean(racine.dataset.theme));
    cabinet.monter($(mode === "a" ? "#scene-a" : "#scene-b"));
  } catch (e) {
    console.info("Images fixes à la place de la 3D :", e.message); cabinet = null; racine.classList.remove("anime");
  }
  suivre();
}
if ("requestIdleCallback" in window) requestIdleCallback(charger3D, { timeout: 800 }); else setTimeout(charger3D, 150);
