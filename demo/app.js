// Démonstration de MAM+ H : reprend la construction d'adresse du script
// (src/external_search.js, buildMamSearchUrl) et l'ordre des boutons.
const MAM_SEARCH_URL = "https://www.myanonamouse.net/tor/browse.php";
const normalize = (v) => String(v || "").replace(/\s+/g, " ").trim();
function buildMamSearchUrl(query) {
  const url = new URL(MAM_SEARCH_URL);
  url.searchParams.set("tor[searchType]", "all");
  url.searchParams.set("tor[searchIn]", "torrents");
  url.searchParams.set("tor[text]", normalize(query));
  return url.toString();
}
// « Dumas, Alexandre » -> « Alexandre Dumas » (cleanShelfAuthor)
function cleanShelfAuthor(name) {
  let cleaned = String(name || "").replace(/[*†‡§#]/g, "").trim();
  if (cleaned.includes(",")) {
    const parts = cleaned.split(",").map((p) => p.trim());
    if (parts.length === 2) cleaned = `${parts[1]} ${parts[0]}`;
  }
  return cleaned;
}

const $ = (s) => document.querySelector(s);
const SITES = {
  goodreads: { url: "www.goodreads.com/book/show/…", where: "Sur Goodreads : entre « Je veux le lire » et le bouton d’achat, au style des boutons de la page.", row: false, a: "Je veux le lire", b: "Acheter" },
  amazon: { url: "www.amazon.fr/dp/…", where: "Sur Amazon : juste sous le titre du produit.", row: true, a: "Ajouter au panier", b: "Acheter maintenant" },
  babelio: { url: "www.babelio.com/livres/…", where: "Sur Babelio : sous le titre et l’auteur de la fiche.", row: true, a: "Ajouter à mes livres", b: "Critiques" },
  storygraph: { url: "app.thestorygraph.com/books/…", where: "Sur StoryGraph : sous le titre du livre.", row: false, a: "to-read", b: "Buy" },
};
// Comptes fictifs, stables pour un même texte, pour illustrer l'affichage connecté
const fakeCount = (q) => {
  let h = 0;
  for (const c of normalize(q).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 5 === 0 ? 0 : 1 + (h % 23);
};

function renderBook() {
  const site = document.querySelector('input[name="site"]:checked').value;
  const cfg = SITES[site];
  const title = normalize($("#title").value), author = normalize($("#author").value);
  const logged = $("#logged").checked;
  $("#mock-url").textContent = cfg.url;
  $("#where").textContent = cfg.where;
  $("#cover-title").textContent = title || "Sans titre";
  $("#site-actions").classList.toggle("row", cfg.row);
  $("#fake-1").textContent = cfg.a;
  $("#fake-2").textContent = cfg.b;

  const full = $("#btn-full"), only = $("#btn-title");
  const label = (base, q) => (logged ? `${base} (${fakeCount(q) ? fakeCount(q) + " trouvés" : "aucun résultat"})` : base);
  // Sans auteur, le script ne montre que la recherche par titre, en bouton principal
  full.hidden = !author;
  full.href = buildMamSearchUrl(`${title} ${author}`);
  full.textContent = label("🔎 Rechercher sur MAM (Titre + Auteur)", `${title} ${author}`);
  only.href = buildMamSearchUrl(title);
  only.textContent = label("🔎 Rechercher sur MAM (Titre seul)", title);
  only.classList.toggle("second", Boolean(author));
  $("#url").textContent = author ? full.href : only.href;
}
for (const el of document.querySelectorAll('input[name="site"], #title, #author, #logged')) el.addEventListener("input", renderBook);
for (const el of document.querySelectorAll('input[name="site"]')) el.addEventListener("change", () => {
  const box = $("#injected");
  box.classList.remove("flash"); void box.offsetWidth; box.classList.add("flash");
});
renderBook();

// ---------------------------------------------------------------- Étagère
// `formats` : [] = trouvé sans format reconnu, null = aucun résultat, comme dans le script
const LIVRES = [
  { titre: "Le Comte de Monte-Cristo", auteur: "Dumas, Alexandre", formats: ["EPUB", "M4B"], fond: "#a03434", encre: "#fbeed3", motif: "ile", epais: 0.6, haut: 1.78 },
  { titre: "Vingt mille lieues sous les mers", auteur: "Verne, Jules", formats: ["EPUB"], fond: "#1f4e6b", encre: "#dff0f2", motif: "mer", epais: 0.56, haut: 1.66 },
  { titre: "Madame Bovary", auteur: "Flaubert, Gustave", formats: [], fond: "#e4b04a", encre: "#3a2508", motif: "fleur", epais: 0.42, haut: 1.55 },
  { titre: "Les Misérables", auteur: "Hugo, Victor", formats: ["EPUB", "MP3"], fond: "#2f3f38", encre: "#f0dfb8", motif: "paves", epais: 0.68, haut: 1.84 },
  { titre: "Un carnet de notes inédit", auteur: "Martin, Claire", formats: null, fond: "#cfd9c4", encre: "#26382c", motif: "lignes", epais: 0.34, haut: 1.46 },
  { titre: "Le Rouge et le Noir", auteur: "Stendhal", formats: ["PDF"], fond: "#c9562f", encre: "#1a120e", motif: "duo", epais: 0.48, haut: 1.62 },
].map((l) => ({ ...l, nom: cleanShelfAuthor(l.auteur), etat: "attente" }));
const reponse = (l) => (l.formats === null ? "Aucun" : l.formats.length ? l.formats.join(" & ") : `MAM (${fakeCount(l.titre)})`);

const sobre = matchMedia("(prefers-reduced-motion: reduce)").matches;
let scene = null, choisi = -1, enCours = false;

function detailler() {
  const l = LIVRES[choisi];
  if (!l) return;
  $("#lu").textContent = `${l.titre}, ${l.auteur}`;
  $("#cherche").textContent = `${l.titre} ${l.nom}`;
  const r = $("#reponse");
  r.className = l.etat;
  if (l.etat === "trouve") {
    const a = document.createElement("a");
    a.href = buildMamSearchUrl(`${l.titre} ${l.nom}`);
    a.target = "_blank"; a.rel = "noopener noreferrer";
    a.textContent = `${reponse(l)}, ouvrir la recherche`;
    r.replaceChildren(a);
  } else r.textContent = { attente: "À vérifier", encours: "Vérification…", aucun: "Aucun résultat" }[l.etat];
}
function marquer(i, etat) {
  LIVRES[i].etat = etat;
  scene?.repondre(i, etat, { attente: "À vérifier", encours: "…" }[etat] || reponse(LIVRES[i]));
  if (i === choisi) detailler();
}
const verifier = (i) => marquer(i, LIVRES[i].formats === null ? "aucun" : "trouve");
function choisir(i, annoncer = true) {
  choisi = (i + LIVRES.length) % LIVRES.length;
  if (!enCours && LIVRES[choisi].etat === "attente") verifier(choisi);
  scene?.choisir(choisi);
  detailler();
  if (annoncer) { const l = LIVRES[choisi]; $("#annonce").textContent = `${l.titre}, ${l.nom} : ${l.etat === "trouve" ? reponse(l) : $("#reponse").textContent}`; }
}
$("#precedent").addEventListener("click", () => choisir(choisi < 0 ? LIVRES.length - 1 : choisi - 1));
$("#suivant").addEventListener("click", () => choisir(choisi + 1));
$("#check-all").addEventListener("click", async () => {
  if (enCours) return;
  enCours = true;
  const btn = $("#check-all");
  btn.setAttribute("aria-disabled", "true");
  choisi = -1; scene?.choisir(-1);
  LIVRES.forEach((_, i) => marquer(i, "attente"));
  for (const i of LIVRES.keys()) {
    btn.textContent = `Vérification : ${i + 1} / ${LIVRES.length}`;
    if (choisi < 0 || choisi === i - 1) { choisi = i; detailler(); }
    marquer(i, "encours");
    await new Promise((ok) => setTimeout(ok, 420));
    verifier(i);
  }
  enCours = false;
  btn.removeAttribute("aria-disabled");
  btn.textContent = "Vérifier de nouveau";
  const n = LIVRES.filter((l) => l.formats).length;
  $("#annonce").textContent = `Vérification terminée : ${n} livres trouvés sur ${LIVRES.length}.`;
});
$("#pupitre").hidden = false;

// ---------------------------------------------------------------- Thème, clair au départ
const racine = document.documentElement, theme = $("#theme");
function appliquerTheme(sombre) {
  if (sombre) racine.dataset.theme = "sombre"; else delete racine.dataset.theme;
  theme.textContent = sombre ? "Thème clair" : "Thème sombre";
  document.querySelector('meta[name="theme-color"]').content = sombre ? "#17211c" : "#f7f2e6";
  scene?.theme(sombre);
}
theme.hidden = false;
theme.addEventListener("click", () => {
  const sombre = !racine.dataset.theme;
  appliquerTheme(sombre);
  try { localStorage.setItem("mamh-theme", sombre ? "sombre" : "clair"); } catch { /* choix non retenu */ }
});
appliquerTheme(Boolean(racine.dataset.theme));

// ---------------------------------------------------------------- 3D, après le texte
async function charger3D() {
  try {
    const { creerScene } = await import("./scene.js");
    scene = creerScene($("#scene"), LIVRES, { reduit: sobre, surChoix: choisir });
    appliquerTheme(Boolean(racine.dataset.theme));
    LIVRES.forEach((l, i) => { if (l.etat !== "attente") marquer(i, l.etat); });
    if (choisi < 0) choisir(1, false); else scene.choisir(choisi);
    $("#scene").classList.add("prete");
  } catch (e) {
    console.info("Image fixe à la place de la 3D :", e.message);
    if (choisi < 0) choisir(1, false);
  }
}
if ("requestIdleCallback" in window) requestIdleCallback(charger3D, { timeout: 1200 }); else setTimeout(charger3D, 200);
