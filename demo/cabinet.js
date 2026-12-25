// Le cabinet en 3D : vrais plats de reliure, vraies pages. L'image n'est recalculée que lorsqu'une chose bouge.
import * as THREE from "./vendor/three.module.min.js";

const SERIF = '"Bodoni MT", Didot, "Palatino Linotype", Georgia, serif', SANS = "system-ui, sans-serif";
const TON = {
  clair: { mur: "#dfe6dc", trait: "#d0dace", bois: "#d8b284", ciel: 2.0, soleil: 1.9, lampe: 5 },
  sombre: { mur: "#1d2a24", trait: "#16201b", bois: "#7a5636", ciel: 0.75, soleil: 1.3, lampe: 7 },
};
const TEINTE = { attente: "#3c4a42", encours: "#6b4a00", trouve: "#1f6245", aucun: "#a03434", inconnu: "#56605b" };
const FOCALE = 28, T = 0.03, OUVERT = 2.86, TOUR = 2 * Math.PI;
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (x, a, b) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const toile = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")]; };

function lignes(x, texte, large) {
  const out = [""];
  for (const mot of texte.split(" ")) {
    const essai = `${out.at(-1)} ${mot}`.trim();
    if (x.measureText(essai).width > large && out.at(-1)) out.push(mot); else out[out.length - 1] = essai;
  }
  return out;
}
function grain(x, l, h, n) { // usure légère de la toile
  for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.12)"; x.fillRect(Math.random() * l, Math.random() * h, 1 + Math.random() * 2, 1); }
}

export function creerCabinet(livres, { reduit, depart, surChoix, surClic }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const el = rendu.domElement; el.setAttribute("aria-hidden", "true");
  const tex = (src) => { const t = new THREE.CanvasTexture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.62, ...o });

  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOCALE, 1, 0.1, 60);
  const ciel = new THREE.HemisphereLight(0xffffff, 0xe6d8bf, 2), soleil = new THREE.DirectionalLight(0xfff3dc, 1.9), lampe = new THREE.PointLight(0xffdfa8, 5, 9, 1.6);
  soleil.position.set(-3.5, 6, 7); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 1024); soleil.shadow.bias = -0.0008; soleil.shadow.normalBias = 0.025;
  Object.assign(soleil.shadow.camera, { left: -7, right: 7, top: 4.5, bottom: -4.5, near: 1, far: 22 });
  monde.add(ciel, soleil, lampe);

  /* ---- Meuble : lambris et tablette ---- */
  const [cMur, xMur] = toile(256, 8), tMur = tex(cMur); tMur.wrapS = tMur.wrapT = THREE.RepeatWrapping; tMur.repeat.set(26, 1);
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), mat({ map: tMur, roughness: 0.95 })); mur.position.z = -0.85; mur.receiveShadow = true;
  const [cBois, xBois] = toile(1024, 128); xBois.fillStyle = "#fff"; xBois.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 90; i++) {
    xBois.strokeStyle = `rgba(90,50,15,${0.05 + Math.random() * 0.16})`; xBois.lineWidth = 0.5 + Math.random() * 1.6;
    const y = Math.random() * 128, a = Math.random() * 5; xBois.beginPath();
    for (let k = 0; k <= 1024; k += 32) xBois.lineTo(k, y + Math.sin((k / 1024) * TOUR * (1 + (i % 2)) + i) * a);
    xBois.stroke();
  }
  const tBois = tex(cBois); tBois.wrapS = THREE.RepeatWrapping; tBois.repeat.x = 6;
  const bois = mat({ map: tBois, roughness: 0.5 });
  const planche = (h, p, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(40, h, p), bois); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; monde.add(m); };
  planche(0.13, 1.75, -0.065, 0); planche(0.3, 0.06, -0.2, 0.86); monde.add(mur);
  const voile = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); voile.position.z = 1.3; monde.add(voile);

  /* ---- Un livre : deux plats, un dos bombé, un bloc de pages, un feuillet qui tourne ---- */
  const charge = new THREE.TextureLoader();
  const image = (nom) => { const t = charge.load(`livres/${nom}.webp`, () => demander()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const tranche = (() => {
    const [c, x] = toile(64, 64); x.fillStyle = "#efe4c9"; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(110,80,40,${0.08 + Math.random() * 0.2})`; x.fillRect(i, 0, 1, 64); }
    return tex(c);
  })();

  function dosCompose(v) {
    const [c, x] = toile(Math.round(600 * v.e / v.h), 600), w = c.width;
    x.fillStyle = v.dos; x.fillRect(0, 0, w, 600); grain(x, w, 600, 900);
    x.fillStyle = v.or; for (const y of [22, 30, 110, 118, 482, 490, 570, 578]) x.fillRect(8, y, w - 16, y % 4 ? 2 : 4);
    x.save(); x.translate(w / 2, 300); x.rotate(-Math.PI / 2); x.textAlign = "center"; x.textBaseline = "middle";
    let k = 40; do x.font = `600 ${k--}px ${SERIF}`; while (x.measureText(v.nom).width > 336 && k > 22);
    const li = lignes(x, v.nom, 336); li.forEach((t, i) => x.fillText(t, 0, (i - (li.length - 1) / 2) * k * 1.15)); x.restore();
    const a = v.auteur.split(" ").at(-1); let j = 20; x.textAlign = "center"; do x.font = `600 ${--j}px ${SERIF}`; while (x.measureText(a).width > w - 12 && j > 9);
    x.fillText(a, w / 2, 72);
    return tex(c);
  }
  function platArriere(v) { // non photographié : toile unie, avec l'étiquette d'où vient le plat avant
    const [c, x] = toile(420, Math.round(420 / v.l)), h = c.height;
    x.fillStyle = v.dos; x.fillRect(0, 0, 420, h); grain(x, 420, h, 5000);
    x.strokeStyle = v.or; x.lineWidth = 2; x.strokeRect(16, 16, 388, h - 32);
    x.fillStyle = "#fbf6e8"; x.fillRect(70, h * 0.32, 280, 215); x.fillStyle = "#26302b"; x.textAlign = "center";
    let y = h * 0.32 + 38; x.font = `600 22px ${SERIF}`;
    for (const t of lignes(x, v.reliure, 250)) { x.fillText(t, 210, y); y += 26; }
    y += 10; x.font = `16px ${SANS}`; for (const t of lignes(x, `Photographie du plat : ${v.cliche}`, 240)) { x.fillText(t, 210, y); y += 21; }
    return tex(c);
  }
  const objets = livres.map((v, i) => {
    const w = v.h * v.l, { h, e } = v, g = new THREE.Group();
    const toileM = mat({ color: v.dos, roughness: 0.8 }), papier = mat({ color: v.papier, roughness: 0.95 });
    const plat = mat({ map: image(v.id), roughness: 0.5 }), revers = mat({ map: v.vraiDos ? image("invasion-dos-plat") : platArriere(v), roughness: 0.7 });
    const boite = (a, b, c, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.castShadow = o.receiveShadow = true; o.userData.i = i; return o; };
    const arriere = boite(w, h, T, [toileM, toileM, toileM, toileM, papier, revers]); arriere.position.z = -e / 2 + T / 2;
    const charniere = new THREE.Group(); charniere.position.set(-w / 2, 0, e / 2 - T / 2);
    const avant = boite(w, h, T, [toileM, toileM, toileM, toileM, plat, papier]); avant.position.x = w / 2; charniere.add(avant);
    const pw = w - 0.045, ph = h - 0.055, tr = mat({ map: tranche, roughness: 0.9 });
    const fond = papier.clone(), bloc = boite(pw, ph, e - 2 * T, [tr, toileM, tr, tr, fond, papier]); bloc.position.x = -0.02;
    const gd = new THREE.PlaneGeometry(e, h, 10, 1), pd = gd.attributes.position; // dos légèrement bombé
    for (let k = 0; k < pd.count; k++) pd.setZ(k, 0.045 * (1 - (2 * pd.getX(k) / e) ** 2)); gd.computeVertexNormals();
    const dos = new THREE.Mesh(gd, mat({ map: v.vraiDos ? image("invasion-dos") : dosCompose(v), side: THREE.DoubleSide }));
    dos.rotation.y = -Math.PI / 2; dos.position.x = -w / 2; dos.castShadow = true; dos.userData.i = i;
    const gf = new THREE.PlaneGeometry(pw, ph, 14, 1); gf.translate(pw / 2, 0, 0); // feuillet : recto et verso sur la même forme
    const recto = papier.clone(), verso = papier.clone(); verso.side = THREE.BackSide;
    const feuillet = new THREE.Group(); feuillet.position.set(-w / 2 + 0.005, 0, e / 2 - T + 0.004);
    for (const m of [recto, verso]) { const f = new THREE.Mesh(gf, m); f.userData.i = i; f.castShadow = true; feuillet.add(f); }
    g.add(arriere, charniere, bloc, dos, feuillet); monde.add(g);
    const [c, x] = toile(400, 116), t = tex(c), etiq = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.232), new THREE.MeshBasicMaterial({ map: t }));
    etiq.position.set(0, -0.2, 0.9); etiq.visible = false; etiq.userData.i = i; monde.add(etiq);
    return { v, w, h, pw, ph, g, charniere, feuillet, gf, recto, verso, fond, etiq, x, t, chargees: false, main: 0, ouv: 0, feu: 0, tour: 0, texte: "", etat: "", x0: 0, z0: 0, ry0: 1, y0: 0, neuf: true };
  });

  function chargerPages(o) {
    if (o.chargees) return; o.chargees = true;
    const cible = [o.recto, o.verso, o.fond];
    o.v.pages.forEach((lettre, n) => {
      if (!lettre) return;
      const im = new Image();
      im.onload = () => {
        const [c, x] = toile(620, Math.round(620 * o.ph / o.pw)); x.fillStyle = o.v.papier; x.fillRect(0, 0, c.width, c.height);
        const marge = o.v.blanc ? 0.86 : 1, k = Math.min(c.width * marge / im.width, c.height * marge / im.height), l = im.width * k, h = im.height * k;
        if (o.v.blanc) x.globalCompositeOperation = "multiply";
        x.drawImage(im, (c.width - l) / 2, (c.height - h) / 2, l, h);
        const t = tex(c); if (n === 1) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; }
        cible[n].map = t; cible[n].color.set("#fff"); cible[n].needsUpdate = true; demander();
      };
      im.src = `livres/${o.v.id}-${lettre}.webp`;
    });
  }

  /* ---- La fiche glissée dans le livre, qui porte la recherche puis la réponse ---- */
  const [cF, xF] = toile(1000, 600), tF = tex(cF), fiche = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.78), mat({ map: tF, roughness: 0.9, side: THREE.DoubleSide }));
  fiche.castShadow = true; fiche.visible = false; monde.add(fiche);
  const fi = { m: 0, p: 0, cle: "" };
  function ecrireFiche(v, rep, montre) {
    const cle = v.id + rep.texte + montre; if (cle === fi.cle) return; fi.cle = cle;
    const x = xF; x.fillStyle = "#fffdf5"; x.fillRect(0, 0, 1000, 600); x.strokeStyle = "#b9c7bd"; x.lineWidth = 2;
    for (let y = 150; y < 380; y += 58) { x.beginPath(); x.moveTo(50, y); x.lineTo(950, y); x.stroke(); }
    x.fillStyle = "#a03434"; x.fillRect(110, 0, 3, 600);
    x.fillStyle = "#4a5750"; x.font = `30px ${SANS}`; x.textAlign = "left"; x.fillText("Cherché sur MAM", 140, 74);
    x.fillStyle = "#16241d"; let k = 58, li; do { x.font = `${k -= 2}px ${SERIF}`; li = lignes(x, `${v.titre} ${v.auteur}`, 800); } while (li.length > 3);
    li.forEach((t, i) => x.fillText(t, 140, 138 + i * 58));
    const r = montre ? rep : { etat: "encours", texte: "Vérification..." };
    x.fillStyle = TEINTE[r.etat]; x.fillRect(140, 400, 810, 140); x.fillStyle = "#fff"; k = 84; do x.font = `600 ${k -= 2}px ${SANS}`; while (x.measureText(r.texte).width > 720);
    x.textBaseline = "middle"; x.fillText(r.texte, 180, 474); x.textBaseline = "alphabetic"; tF.needsUpdate = true;
  }

  /* ---- État ---- */
  let eclat = 5, hote = null, visible = true, trame = 0, avant = 0, aspect = 1;
  let s = 0, virtuel = 0, q = null, reponses = livres.map(() => ({ etat: "inconnu", texte: "" })), feuilleMain = null, geste = null, survol = -1;
  let p = reduit ? depart : livres.length + 1.5, but = depart, elan = 0, actif = depart, tourUser = 0, tourBut = 0, inclUser = 0;
  const N = livres.length, cam = { neuf: true }, regard = { x: 0, y: 0, vx: 0, vy: 0 }, taille = new THREE.Vector2();
  const TAN = Math.tan(FOCALE * Math.PI / 360), recul = (h, l) => Math.max(h / 2, l / 2 / aspect) / TAN;
  const etape = () => Math.max(s, virtuel);

  function cadre(sv, o) { // où se place la caméra à chaque étape
    const haut = aspect < 0.9, w = o.w, c = 0.3 + o.h / 2;
    if (q !== null) return haut
      ? { x: borne((q - 4) * 0.9, -3.15, 3.15), y: 1.3, z: 0.3, d: recul(4.8, 1.9), fx: 0, fy: 0 }
      : { x: 0, y: 1.12, z: 0.3, d: recul(3.5, 7.9), fx: 0, fy: -0.04 };
    const F = (haut ? [[0, 1.5, 0.3, 5.3, 1.7, 0, 0], [0, c, 2.4, 3.4, 1.7, 0, 0.16], [w * 0.46, c, 2.4, 2.6, 1.32, 0, 0.17], [0, 1.45, 2.4, 4, 1.7, 0, 0.15], [0, 1.62, 2.8, 1.6, 1.45, 0, 0.17]]
      : [[0, 1.32, 0.3, 3.7, 4.2, 0, 0], [0, c, 2.4, 2.5, 3, 0.16, 0], [0, c, 2.4, 2.05, 3.7, -0.16, 0], [0, 1.42, 2.4, 3.1, 3.4, 0.16, 0], [0, 1.62, 2.8, 1.5, 2.6, -0.16, 0]])
      .map(([x, y, z, h, l, fx, fy]) => ({ x, y, z, d: recul(h, l), fx, fy }));
    if (s < 0.1 && virtuel) for (const f of [F[1], F[2]]) { f.fx = 0; f.fy = 0.03; f.d *= 1.12; }
    const n = Math.min(3, Math.floor(sv)), t = doux(sv - n, 0.12, n === 1 ? 0.75 : 0.85), r = {};
    for (const k in F[n]) r[k] = mix(F[n][k], F[n + 1][k], t);
    return r;
  }
  function etiqueter(o, etat, texte) {
    if (o.texte === texte && o.etat === etat) return;
    o.texte = texte; o.etat = etat; if (!reduit) o.tour = Math.PI * 0.6;
    const { x } = o; x.fillStyle = "#fffdf5"; x.fillRect(0, 0, 400, 116); x.fillStyle = TEINTE[etat]; x.fillRect(0, 0, 400, 12);
    x.textAlign = "center"; x.textBaseline = "middle"; let k = 58; do x.font = `600 ${k -= 2}px ${SANS}`; while (x.measureText(texte).width > 366);
    x.fillText(texte, 200, 66); o.t.needsUpdate = true;
  }
  function courber(o, f) { // le feuillet se cintre au milieu de sa course
    const pos = o.gf.attributes.position, c = Math.sin(borne(f) * Math.PI) * 0.2;
    if (Math.abs((o.cintre ?? -1) - c) < 0.0005) return; o.cintre = c;
    for (let k = 0; k < pos.count; k++) pos.setZ(k, c * Math.sin((pos.getX(k) / o.pw) * Math.PI));
    pos.needsUpdate = true; o.gf.computeVertexNormals();
  }

  function dessiner(t) {
    trame = 0;
    const dt = borne((t - avant) / 1000, 0.004, 0.05); avant = t;
    const k = reduit ? 1 : 1 - Math.exp(-dt * 8.5), k2 = reduit ? 1 : 1 - Math.exp(-dt * 4.2);
    let bouge = false;
    const vers = (o, cle, b, kk = k) => { const e = b - o[cle]; if (Math.abs(e) < 0.0006) o[cle] = b; else { o[cle] += e * kk; bouge = true; } };
    const fouille = geste?.type === "rayon";
    if (!fouille) { // élan du doigt, puis calage sur le livre le plus proche
      if (Math.abs(elan) > 0.3) { p = borne(p + elan * dt, -0.4, N - 0.6); elan *= Math.exp(-dt * 4); but = borne(Math.round(p), 0, N - 1); bouge = true; }
      else { elan = 0; const e = but - p; if (Math.abs(e) < 0.001) p = but; else { p += e * k2; bouge = true; } }
    }
    if (geste?.type !== "main") {
      const e = tourBut - tourUser; if (Math.abs(e) < 0.001) tourUser = tourBut; else { tourUser += e * k; bouge = true; }
      if (Math.abs(inclUser) > 0.001) { inclUser *= 1 - k; bouge = true; } else inclUser = 0;
    }
    if (fouille || elan) { const i = borne(Math.round(p), 0, N - 1); if (i !== actif) { actif = i; surChoix(i); } }

    const sv = etape(), o0 = objets[actif], pris = q !== null ? 0 : doux(sv, 0.12, 0.8);
    const ouvre = doux(sv, 1.1, 1.72) * (1 - doux(sv, 2.5, 2.95)), feuille = feuilleMain ?? doux(sv, 2.08, 2.42);
    const sort = q !== null ? 0 : doux(sv, 2.8, 3.1), pose = doux(sv, 3.15, 3.8);
    if (q === null && sv > 0.6) chargerPages(o0);

    objets.forEach((o, i) => {
      const u = i - p, a = borne(1 - Math.abs(u)), moi = i === actif;
      let x, z, ry, y = 0;
      if (q !== null) {
        const c = Math.min(N - 1, Math.floor(q)), encours = q > 0 && q < N, f = i === c && encours, fini = i < c || (i === c && q - c > 0.5);
        x = (i - 3.5) * 0.9 + (encours ? Math.sign(i - c) * 0.1 : 0); z = f ? 0.42 : 0; ry = f ? 0.22 : 0.98;
        etiqueter(o, fini ? reponses[i].etat : f ? "encours" : "attente", fini ? reponses[i].texte : f ? "Vérification..." : "Check MAM");
      } else {
        const survole = i === survol && !pris;
        x = u * 0.82 + Math.sign(u) * borne(Math.abs(u)) * 0.24; z = a * 0.5 + (survole && !moi ? 0.16 : 0); ry = mix(0.98, 0.16, a * a * (3 - 2 * a)); y = survole ? 0.03 : 0;
      }
      if (o.neuf || fouille) Object.assign(o, { x0: x, z0: z, ry0: ry, y0: y, neuf: false });
      else { vers(o, "x0", x, Math.max(k, 0.3)); vers(o, "z0", z); vers(o, "ry0", ry); vers(o, "y0", y); }
      vers(o, "main", moi ? pris : 0); vers(o, "ouv", moi ? ouvre : 0); vers(o, "feu", moi ? feuille : 0); vers(o, "tour", 0);
      const m = o.main, ang = o.ouv * OUVERT;
      o.g.position.set(mix(o.x0, o.w * 0.5 * o.ouv, m), o.h / 2 + mix(o.y0, 0.3 - (moi ? pose * 0.62 : 0), m) + Math.sin(m * Math.PI) * 0.12, mix(o.z0, 2.4, m));
      o.g.rotation.set((-0.34 * o.ouv + (moi ? inclUser : 0)) * m, mix(o.ry0, mix(0.46, 0, o.ouv), m) + (moi ? tourUser * m : 0), 0);
      o.charniere.rotation.y = -ang;
      const af = Math.min(o.feu * OUVERT, ang) * 0.985; o.feuillet.rotation.y = -af; o.feuillet.visible = o.ouv > 0.004; if (o.feuillet.visible) courber(o, af / OUVERT);
      o.etiq.visible = q !== null; o.etiq.position.x = o.x0; o.etiq.rotation.x = o.tour;
    });

    voile.material.opacity = 0.8 * o0.main; voile.visible = o0.main > 0.01;
    vers(fi, "m", sort); vers(fi, "p", pose); // la fiche monte hors du livre, puis vient au premier plan
    fiche.visible = fi.m > 0.01 && q === null;
    if (fiche.visible) {
      ecrireFiche(o0.v, reponses[actif], sv > 3.62);
      fiche.position.set(0, mix(mix(0.3 + o0.h * 0.45, 0.5 + o0.h, fi.m), 1.62, fi.p), mix(2.4, 2.85, fi.p));
      fiche.scale.setScalar(mix(Math.min(1, (o0.w * 0.9) / 1.3), 1, fi.p)); fiche.rotation.set(-0.06 * fi.p, mix(o0.g.rotation.y, 0, fi.p), 0);
    }

    const c = cadre(sv, o0);
    if (cam.neuf) Object.assign(cam, c, { neuf: false }); else for (const n in c) vers(cam, n, c[n]);
    vers(regard, "vx", regard.x, k2); vers(regard, "vy", regard.y, k2);
    camera.position.set(cam.x + regard.vx * 0.05 * cam.d, cam.y + 0.055 * cam.d - regard.vy * 0.03 * cam.d, cam.z + cam.d);
    camera.lookAt(cam.x, cam.y, cam.z);
    rendu.getSize(taille); camera.setViewOffset(taille.x, taille.y, -cam.fx * taille.x, cam.fy * taille.y, taille.x, taille.y);
    lampe.position.set(cam.x + regard.vx * cam.d * TAN * aspect, cam.y - regard.vy * cam.d * TAN, cam.z + 1.9); lampe.intensity = eclat * (1 - 0.82 * o0.main);
    rendu.render(monde, camera);
    if (bouge || geste) demander();
  }
  const demander = () => { if (!trame && visible && hote && !document.hidden) trame = requestAnimationFrame(dessiner); };

  /* ---- Souris et doigt. Le défilement vertical reste au navigateur (touch-action: pan-y). ---- */
  const rayon = new THREE.Raycaster(), point = new THREE.Vector2();
  function viser(e) {
    const r = el.getBoundingClientRect(); point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    rayon.setFromCamera(point, camera);
    const pris = etape() > 0.5 && q === null;
    return rayon.intersectObjects(objets.flatMap((o, i) => (pris && i !== actif ? [] : o.etiq.visible ? [o.g, o.etiq] : [o.g])))[0]?.object.userData.i ?? -1;
  }
  el.addEventListener("pointerdown", (e) => {
    if (e.button || geste) return;
    geste = { id: e.pointerId, x: e.clientX, t: e.timeStamp, x0: e.clientX, y0: e.clientY, p, tour: tourUser, type: null, vit: 0 }; demander();
  });
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    if (e.pointerType !== "touch" && !reduit) { regard.x = ((e.clientX - r.left) / r.width) * 2 - 1; regard.y = ((e.clientY - r.top) / r.height) * 2 - 1; }
    if (!geste) { if (e.pointerType !== "touch") { survol = viser(e); el.style.cursor = survol < 0 ? "grab" : "pointer"; } return demander(); }
    if (geste.id !== e.pointerId) return;
    const dx = e.clientX - geste.x0;
    if (!geste.type && Math.abs(dx) > 6 && q === null) { geste.type = etape() > 0.5 ? "main" : "rayon"; el.setPointerCapture(e.pointerId); el.style.cursor = "grabbing"; survol = -1; }
    if (geste.type === "rayon") {
      const unite = (r.height / (2 * cam.d * TAN)) * 0.95; p = borne(geste.p - dx / unite, -0.45, N - 0.55); but = borne(Math.round(p), 0, N - 1);
      geste.vit = mix(geste.vit, -((e.clientX - geste.x) / unite) / Math.max(0.004, (e.timeStamp - geste.t) / 1000), 0.5);
    } else if (geste.type === "main") { tourUser = geste.tour + dx * 0.0095; inclUser = borne((e.clientY - geste.y0) * 0.003, -0.5, 0.5); }
    geste.x = e.clientX; geste.t = e.timeStamp; demander();
  });
  const lacher = (e) => {
    const g = geste; if (!g || g.id !== e.pointerId) return; geste = null; el.style.cursor = "grab";
    if (g.type === "rayon") { elan = e.timeStamp - g.t > 90 || reduit ? 0 : borne(g.vit, -14, 14); if (but !== actif) { actif = but; surChoix(actif); } }
    else if (g.type === "main") tourBut = Math.round((tourUser + Math.sign(tourUser - g.tour) * 0.6) / Math.PI) * Math.PI;
    else if (e.type === "pointerup" && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 7) surClic(viser(e));
    demander();
  };
  el.addEventListener("pointerup", lacher); el.addEventListener("pointercancel", lacher);
  el.addEventListener("pointerleave", () => { survol = -1; regard.x = regard.y = 0; demander(); });

  const tailles = new ResizeObserver(() => {
    const { clientWidth: l, clientHeight: h } = hote; if (!l || !h) return;
    aspect = l / h; camera.aspect = aspect; camera.updateProjectionMatrix(); rendu.setSize(l, h, false); cam.neuf = true; demander();
  });
  document.addEventListener("visibilitychange", demander);

  return {
    toile: el,
    monter(h) { if (h === hote) return; if (hote) tailles.unobserve(hote); hote = h; h.append(el); cam.neuf = true; objets.forEach((o) => { o.neuf = true; }); tailles.observe(h); demander(); },
    voir(v) { visible = v; demander(); },
    defiler(v) { if (v !== s) { s = v; demander(); } },
    verifier(v) { if (v !== q) { if ((v === null) !== (q === null)) cam.neuf = true; q = v; demander(); } },
    prendre(v) { virtuel = v; feuilleMain = null; if (v !== 1) tourBut = Math.round(tourUser / TOUR) * TOUR; demander(); },
    choisir(i) { actif = but = i; elan = 0; feuilleMain = null; tourBut = tourUser = 0; demander(); },
    retourner() { tourBut = (Math.round(tourBut / Math.PI) + 1) * Math.PI; demander(); },
    aplat() { const b = Math.round(tourBut / TOUR) * TOUR; if (b !== tourBut) { tourBut = b; demander(); } },
    feuilleter() { feuilleMain = (feuilleMain ?? (etape() > 2.25 ? 1 : 0)) ? 0 : 1; demander(); },
    repondre(r) { reponses = r; demander(); },
    theme(sombre) {
      const n = sombre ? TON.sombre : TON.clair;
      xMur.fillStyle = n.mur; xMur.fillRect(0, 0, 256, 8); xMur.fillStyle = n.trait; xMur.fillRect(0, 0, 4, 8); xMur.fillStyle = "rgba(255,255,255,.25)"; xMur.fillRect(4, 0, 2, 8); tMur.needsUpdate = true;
      bois.color.set(n.bois); voile.material.color.set(n.mur); monde.background = new THREE.Color(n.mur);
      ciel.intensity = n.ciel; soleil.intensity = n.soleil; eclat = n.lampe; demander();
    },
  };
}
