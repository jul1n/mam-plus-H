// Les règles du script (src/external_search.js), recopiées à l'identique, et les livres de l'étagère.
const MAM_SEARCH_URL = "https://www.myanonamouse.net/tor/browse.php";
export const normalizeText = (v) => String(v || "").replace(/\s+/g, " ").trim();
export function cleanShelfAuthor(name) {
  if (!name) return "";
  let cleaned = name.replace(/[*†‡§#]/g, "").trim();
  if (cleaned.includes(",")) {
    const parts = cleaned.split(",").map((p) => p.trim());
    if (parts.length === 2) cleaned = `${parts[1]} ${parts[0]}`;
  }
  return cleaned;
}
export const cleanShelfTitle = (t) => t.replace(/\(.*?\)/g, "").trim();
export function buildMamSearchUrl(query) {
  const url = new URL(MAM_SEARCH_URL);
  url.searchParams.set("tor[searchType]", "all");
  url.searchParams.set("tor[searchIn]", "torrents");
  url.searchParams.set("tor[text]", normalizeText(query));
  return url.toString();
}
// checkSingleBookOnShelf : titres reçus -> étiquette. `null` = pas de session MAM.
export function lireReponse(titres) {
  if (titres === null) return { etat: "inconnu", texte: "MAM: Inconnu" };
  if (!titres.length) return { etat: "aucun", texte: "Aucun" };
  const t = titres.map((x) => x.toLowerCase()), a = (...m) => t.some((x) => m.some((y) => x.includes(y)));
  const formats = [a("epub") && "EPUB", a("m4b", "m4a") && "M4B", a("pdf") && "PDF", a("mp3") && "MP3"].filter(Boolean);
  return { etat: "trouve", texte: formats.length ? formats.join(" & ") : `MAM (${titres.length})` };
}

// brutTitre / brutAuteur : la façon dont une étagère Goodreads peut les écrire. `recus` : titres inventés.
export const LIVRES = [
  { id: "quijote", nom: "Don Quijote de la Mancha", brutTitre: "Don Quijote de la Mancha", brutAuteur: "Cervantes Saavedra, Miguel de", recus: ["Don Quijote [PDF]", "Don Quijote [EPUB]"],
    reliure: "Reliure à décor gothique, Simier, XIXe siècle", cliche: "British Library, CC0", l: 0.665, h: 1.42, e: 0.34, dos: "#1d1c1a", or: "#d9b65c", papier: "#e9dcc0", pages: ["a", "b", null],
    page: "Page de titre de la première édition, Madrid, 1605, puis une planche de Gustave Doré (1863).", extrait: "El ingenioso hidalgo Don Quixote de la Mancha, compuesto por Miguel de Ceruantes Saauedra.", langue: "es" },
  { id: "fables", nom: "Fables", brutTitre: "Fables", brutAuteur: "La Fontaine, Jean de", recus: ["Fables de La Fontaine (PDF)"],
    reliure: "Maroquin vert semé de fleurons, XIXe siècle", cliche: "British Library, CC0", l: 0.64, h: 1.34, e: 0.3, dos: "#23321f", or: "#dcc27a", papier: "#f3ecda", blanc: true, pages: ["a", "b", "c"],
    page: "Gravures d’après J. J. Grandville, le dessinateur de cette édition.", extrait: "Le Lièvre et les Grenouilles, La Poule aux œufs d’or, Le Corbeau voulant imiter l’aigle.", langue: "fr" },
  { id: "invasion", nom: "L’Invasion de la mer", brutTitre: "L’Invasion de la mer", brutAuteur: "Verne, Jules", recus: ["L'invasion de la mer", "Invasion of the Sea"],
    reliure: "Cartonnage Hetzel, Engel relieur, 1905", cliche: "BnF, domaine public", l: 0.66, h: 1.72, e: 0.27, dos: "#8d2418", or: "#e3c27c", papier: "#f4ead2", vraiDos: true, pages: ["a", null, "c"],
    page: "Page de titre et première page de l’édition Hetzel de 1905.", extrait: "« Que sais-tu ?.. — Je sais ce que j’ai entendu dans le port...", langue: "fr" },
  { id: "antifer", nom: "Mirifiques Aventures de Maître Antifer", brutTitre: "Mirifiques Aventures de Maître Antifer (Voyages extraordinaires)", brutAuteur: "Verne, Jules", recus: ["Maître Antifer - Jules Verne [EPUB]", "Mirifiques aventures de Maître Antifer [M4B]"],
    reliure: "Cartonnage Hetzel, Engel relieur", cliche: "Wikimedia Commons, CC BY-SA 2.5", l: 0.64, h: 1.72, e: 0.31, dos: "#861826", or: "#ecd08a", papier: "#ded8ca", pages: ["a", "b", "c"],
    page: "Les trois premières pages de l’édition Hetzel de 1894, illustrée par George Roux.", extrait: "Ce matin-là, — 9 septembre 1831, — le capitaine quitta sa cabine à six heures et monta sur la dunette.", langue: "fr" },
  { id: "tour", nom: "Le Tour du monde en quatre-vingts jours", brutTitre: "Le Tour du monde en quatre-vingts jours (Voyages extraordinaires)", brutAuteur: "Verne, Jules", recus: ["Le tour du monde en 80 jours [MP3]", "Le Tour du monde en quatre-vingts jours [EPUB]"],
    reliure: "Cartonnage Hetzel, Engel relieur, 1873", cliche: "Wikimedia Commons, domaine public", l: 0.64, h: 1.72, e: 0.25, dos: "#8a3529", or: "#e8c680", papier: "#f1e3c8", pages: ["a", "b", "c"],
    page: "Les trois premières pages d’une édition Hetzel illustrée, avec Phileas Fogg par Neuville.", extrait: "En l’année 1872, la maison portant le numéro 7 de Saville-row, Burlington Gardens, — maison dans laquelle Shéridan mourut en 1814, — était habitée par Phileas Fogg, esq.", langue: "fr" },
  { id: "drapeau", nom: "Face au drapeau", brutTitre: "Face au drapeau", brutAuteur: "Verne, Jules", recus: [],
    reliure: "Cartonnage Hetzel aux feuilles d’acanthe, Engel relieur", cliche: "Wikimedia Commons, CC BY-SA 3.0", l: 0.635, h: 1.68, e: 0.22, dos: "#80121b", or: "#e6d9b0", papier: "#c9c1ad", pages: ["a", null, "c"],
    page: "À l’intérieur, deux feuillets du manuscrit de Jules Verne, au crayon, 1894 (BnF).", extrait: "Mise au net ayant servi pour l’impression. Manuscrit autographe.", langue: "fr" },
  { id: "dracula", nom: "Dracula", brutTitre: "Dracula", brutAuteur: "Stoker, Bram", recus: ["Dracula [EPUB]", "Dracula (unabridged) M4B", "Dracula MP3"],
    reliure: "Toile jaune de l’édition originale, 1897", cliche: "British Library, domaine public", l: 0.643, h: 1.36, e: 0.3, dos: "#c08c12", or: "#9a2c14", papier: "#eadfba", pages: ["a", "b", "c"],
    page: "Les trois premières pages, dans une édition Modern Library.", extrait: "3 May. Bistritz.—Left Munich at 8:35 P. M., on 1st May, arriving at Vienna early next morning", langue: "en" },
  { id: "moliere", nom: "Œuvres de Molière", brutTitre: "Œuvres de Molière", brutAuteur: "Molière*", recus: ["Molière, oeuvres", "Molière, théâtre", "Molière, comédies"],
    reliure: "Toile bleue d’éditeur, plaque dorée signée Kronheim, XIXe siècle", cliche: "British Library, CC0", l: 0.7, h: 1.5, e: 0.36, dos: "#20264a", or: "#d8bd74", papier: "#f4efe2", blanc: true, pages: ["a", null, null],
    page: "« Les Amants magnifiques », page 424 du tome 2, Paris, 1835-1836.", extrait: "Le roi, qui ne veut que des choses extraordinaires dans tout ce qu’il entreprend, s’est proposé de donner à sa cour un divertissement", langue: "fr" },
].map((l) => ({ ...l, titre: cleanShelfTitle(l.brutTitre), auteur: cleanShelfAuthor(l.brutAuteur) }));
