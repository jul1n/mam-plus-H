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
const SHELF = [
  ["Le Comte de Monte-Cristo", "Dumas, Alexandre", ["EPUB", "M4B"]],
  ["Vingt mille lieues sous les mers", "Verne, Jules", ["EPUB"]],
  ["Madame Bovary", "Flaubert, Gustave", []],
  ["Les Misérables", "Hugo, Victor", ["EPUB", "MP3"]],
  ["Un carnet de notes inédit", "Martin, Claire", null],
  ["Le Rouge et le Noir", "Stendhal", ["PDF"]],
];
const tbody = $("#shelf");
for (const [title, author] of SHELF) {
  const tr = document.createElement("tr");
  tr.innerHTML = "<td></td><td></td><td class='status'></td>";
  tr.children[0].textContent = title;
  tr.children[1].textContent = author;
  tbody.append(tr);
}
$("#check-all").addEventListener("click", async () => {
  const btn = $("#check-all");
  btn.disabled = true;
  const rows = [...tbody.rows];
  for (const r of rows) { const s = r.querySelector(".status"); s.className = "status pending"; s.textContent = "[Vérification…]"; }
  for (const [i, r] of rows.entries()) {
    btn.textContent = `Vérification : ${i + 1} / ${rows.length}`;
    await new Promise((ok) => setTimeout(ok, 450));
    const [title, author, formats] = SHELF[i];
    const cell = r.querySelector(".status");
    cell.className = "status";
    if (formats === null) {
      cell.innerHTML = "<span class='none'>[🔴 Aucun]</span>";
      continue;
    }
    const a = document.createElement("a");
    a.className = "found";
    a.href = buildMamSearchUrl(`${title} ${cleanShelfAuthor(author)}`);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = formats.length ? `[🟢 ${formats.join(" & ")}]` : `[🟢 MAM (${fakeCount(title)})]`;
    a.title = `Recherche : ${title} ${cleanShelfAuthor(author)}`;
    cell.replaceChildren(a);
  }
  btn.textContent = "Vérification terminée !";
});

// ---------------------------------------------------------------- Onglets
const tabs = [...document.querySelectorAll('[role="tab"]')];
function select(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  }
  tab.focus();
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => select(tab));
  tab.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") select(tabs[(i + 1) % tabs.length]);
    if (e.key === "ArrowLeft") select(tabs[(i - 1 + tabs.length) % tabs.length]);
  });
});

// Version publiée, lue dans l'en-tête du script
fetch("https://raw.githubusercontent.com/jul1n/mam-plus-H/master/release/mam-plus-H.user.js", { headers: { Range: "bytes=0-600" } })
  .then((r) => r.text())
  .then((t) => { const m = t.match(/@version\s+(\S+)/); if (m) $("#version").textContent = m[1]; })
  .catch(() => {});
