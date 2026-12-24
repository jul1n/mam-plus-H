// L'étagère en 3D. L'image n'est recalculée que lorsqu'une chose bouge.
import * as THREE from "./vendor/three.module.min.js";

const SERIF = 'Georgia, "Times New Roman", serif', SANS = "system-ui, sans-serif";
const PAS = 1.12, PLANCHE = 0.12, ETAGE = 2.55, FOCALE = 26;
const PAPIERS = { clair: { bois: "#e2c9a0", mur: "#f1ead9", etiquette: "#fffdf7", encre: "#1d2b25", ombre: 0.2, ciel: 2.1 },
  sombre: { bois: "#6d5338", mur: "#22302a", etiquette: "#f3eee0", encre: "#1d2b25", ombre: 0.42, ciel: 1.25 } };
const TEINTES = { attente: "#1d2b25", encours: "#6b4a00", trouve: "#1f6245", aucun: "#a03434" };

const toile = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")]; };

function lignes(x, texte, large) {
  const out = [""];
  for (const mot of texte.split(" ")) {
    const essai = `${out.at(-1)} ${mot}`.trim();
    if (x.measureText(essai).width > large && out.at(-1)) out.push(mot); else out[out.length - 1] = essai;
  }
  return out;
}

function couverture({ titre, nom, fond, encre, motif }) {
  const [c, x] = toile(420, 600);
  x.fillStyle = fond; x.fillRect(0, 0, 420, 600);
  x.strokeStyle = x.fillStyle = encre; x.lineWidth = 3;
  x.save(); x.translate(210, 415);
  if (motif === "ile") { x.beginPath(); x.moveTo(-130, 60); x.lineTo(-40, -60); x.lineTo(10, 0); x.lineTo(60, -90); x.lineTo(135, 60); x.closePath(); x.fill(); for (let i = 0; i < 3; i++) x.strokeRect(-150 + i * 22, 78 + i * 16, 300 - i * 44, 1); }
  if (motif === "mer") for (let r = 0; r < 5; r++) { x.beginPath(); for (let a = -150; a <= 150; a += 4) x.lineTo(a, -70 + r * 38 + Math.sin(a / 24 + r) * 11); x.stroke(); }
  if (motif === "fleur") for (let i = 0; i < 8; i++) { x.save(); x.rotate((i * Math.PI) / 4); x.beginPath(); x.ellipse(0, -62, 22, 54, 0, 0, 7); x.stroke(); x.restore(); }
  if (motif === "paves") for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) x.strokeRect(-150 + k * 50 + (r % 2) * 14, -80 + r * 36, 42, 28);
  if (motif === "lignes") for (let r = 0; r < 7; r++) x.fillRect(-140, -80 + r * 28, r === 6 ? 150 : 280, 3);
  if (motif === "duo") { x.fillRect(-110, -95, 95, 190); x.strokeRect(15, -95, 95, 190); }
  x.restore();
  x.textAlign = "center"; x.font = `46px ${SERIF}`;
  const t = lignes(x, titre, 340);
  t.forEach((l, i) => x.fillText(l, 210, 105 + i * 54));
  x.font = `26px ${SANS}`; x.fillText(nom, 210, 125 + t.length * 54);
  return c;
}

function dosDeLivre({ titre, fond, encre }, epais) {
  const [c, x] = toile(Math.round(300 * epais), 600);
  x.fillStyle = fond; x.fillRect(0, 0, c.width, 600);
  x.fillStyle = encre; x.fillRect(0, 34, c.width, 5); x.fillRect(0, 560, c.width, 5);
  x.translate(c.width / 2, 300); x.rotate(Math.PI / 2);
  let taille = 52; do { x.font = `${taille--}px ${SERIF}`; } while (x.measureText(titre).width > 480);
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(titre, 0, 2);
  return c;
}

export function creerScene(hote, livres, { reduit, surChoix }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  rendu.domElement.setAttribute("aria-hidden", "true");
  const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOCALE, 1, 0.1, 100);
  const ciel = new THREE.HemisphereLight(0xffffff, 0xe9dcc2, 2.1), lampe = new THREE.DirectionalLight(0xfff4de, 1.9);
  lampe.position.set(-4, 8, 9); lampe.castShadow = true; lampe.shadow.mapSize.set(1024, 1024); lampe.shadow.bias = -0.0006; lampe.shadow.normalBias = 0.02;
  Object.assign(lampe.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  monde.add(ciel, lampe);
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ opacity: 0.2 }));
  mur.position.z = -0.72; mur.receiveShadow = true; monde.add(mur);
  const bois = new THREE.MeshLambertMaterial(), pages = new THREE.MeshLambertMaterial({ color: "#f6efdc" });
  const planches = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, PLANCHE, 1.5), bois); m.castShadow = m.receiveShadow = true; monde.add(m); return m; });

  let papier = PAPIERS.clair, choisi = -1, survol = -1, colonnes = 6, visible = true, image = 0, avant = 0;
  const objets = livres.map((livre, i) => {
    const { epais: e, haut: h } = livre, l = h * 0.7;
    const uni = new THREE.MeshLambertMaterial({ color: livre.fond });
    const m = new THREE.Mesh(new THREE.BoxGeometry(e, h, l), [new THREE.MeshLambertMaterial({ map: texture(couverture(livre)) }), uni, pages, pages, new THREE.MeshLambertMaterial({ map: texture(dosDeLivre(livre, e)) }), pages]);
    m.castShadow = m.receiveShadow = true; m.userData.i = i;
    const [c, x] = toile(384, 128), t = texture(c);
    const fiche = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.333), new THREE.MeshBasicMaterial({ map: t }));
    fiche.userData.i = i;
    monde.add(m, fiche);
    return { m, fiche, x, t, h, l, etat: "attente", texte: "À vérifier", base: new THREE.Vector3(), tour: 0, z: 0, y: 0, ry: 0, rz: 0 };
  });

  function etiquette(o) {
    const { x } = o;
    x.fillStyle = papier.etiquette; x.fillRect(0, 0, 384, 128);
    x.fillStyle = TEINTES[o.etat]; x.fillRect(0, 0, 384, 12);
    x.textAlign = "center"; x.textBaseline = "middle";
    let taille = 58; do { x.font = `600 ${taille--}px ${SANS}`; } while (x.measureText(o.texte).width > 350);
    x.fillText(o.texte, 192, 72); o.t.needsUpdate = true;
  }

  function disposer() {
    const { clientWidth: l, clientHeight: h } = hote;
    if (!l || !h) return;
    const ratio = l / h;
    colonnes = ratio < 1.35 ? 3 : 6;
    const etages = livres.length / colonnes, large = colonnes * PAS + 0.35;
    objets.forEach((o, i) => {
      const r = Math.floor(i / colonnes);
      o.base.set(((i % colonnes) - (colonnes - 1) / 2) * PAS, -r * ETAGE, 0);
      o.fiche.position.set(o.base.x, o.base.y - 0.2, 0.79);
    });
    planches.forEach((p, r) => { p.visible = r < etages; p.scale.x = large; p.position.set(0, -r * ETAGE - PLANCHE / 2, 0); });
    const haut = etages === 2 ? ETAGE + 2.75 : 2.72, tan = Math.tan((FOCALE * Math.PI) / 360);
    const d = Math.max((haut / 2) / tan, ((large + 0.5) / 2) / (tan * ratio)) + 1.25;
    camera.userData = { d, y: etages === 2 ? -0.42 : 0.86 };
    camera.aspect = ratio; camera.updateProjectionMatrix();
    rendu.setSize(l, h, false);
    demander();
  }

  const regard = { x: 0, y: 0, vx: 0, vy: 0 };
  function dessiner(t) {
    image = 0;
    const k = reduit ? 1 : 1 - Math.exp(-Math.min(0.05, (t - avant) / 1000 || 0.016) * 7);
    avant = t;
    let bouge = false;
    const vers = (o, cle, but) => { const e = but - o[cle]; if (Math.abs(e) < 0.0008) o[cle] = but; else { o[cle] += e * k; bouge = true; } };
    objets.forEach((o, i) => {
      const actif = i === choisi, bord = Math.sign(o.base.x) * (Math.abs(o.base.x) > PAS * (colonnes / 2 - 1) ? 1 : 0);
      vers(o, "z", actif ? 1.15 : i === survol ? 0.32 : 0);
      vers(o, "y", actif ? 0.34 : 0);
      vers(o, "ry", actif ? -1.22 : 0);
      vers(o, "rz", actif ? -bord * 0.35 : 0); // un livre du bord se rapproche du milieu
      vers(o, "tour", 0);
      o.m.position.set(o.base.x + o.rz, o.h / 2 + o.base.y + o.y, o.z + 0.12);
      o.m.rotation.y = o.ry;
      o.fiche.rotation.x = o.tour;
    });
    vers(regard, "vx", regard.x); vers(regard, "vy", regard.y);
    const { d, y } = camera.userData;
    camera.position.set(regard.vx * 0.9, y + 0.55 - regard.vy * 0.45, d);
    camera.lookAt(regard.vx * 0.1, y, 0);
    rendu.render(monde, camera);
    if (bouge) demander();
  }
  const demander = () => { if (!image && visible && !document.hidden) image = requestAnimationFrame(dessiner); };

  /* ---- Souris et doigt ---- */
  const rayon = new THREE.Raycaster(), point = new THREE.Vector2(), cibles = objets.flatMap((o) => [o.m, o.fiche]);
  function viser(e) {
    const r = hote.getBoundingClientRect();
    point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    rayon.setFromCamera(point, camera);
    return rayon.intersectObjects(cibles)[0]?.object.userData.i ?? -1;
  }
  const el = rendu.domElement;
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    survol = viser(e); el.style.cursor = survol < 0 ? "" : "pointer";
    if (!reduit) { regard.x = point.x; regard.y = -point.y; }
    demander();
  });
  el.addEventListener("pointerleave", () => { survol = -1; regard.x = regard.y = 0; demander(); });
  el.addEventListener("click", (e) => { const i = viser(e); if (i >= 0) surChoix(i); });

  const tailles = new ResizeObserver(disposer), vue = new IntersectionObserver(([e]) => { visible = e.isIntersecting; demander(); });
  tailles.observe(hote); vue.observe(hote);
  document.addEventListener("visibilitychange", demander);

  const scene = {
    choisir(i) { choisi = i; demander(); },
    repondre(i, etat, texte) { const o = objets[i]; if (o.texte === texte && o.etat === etat) return; o.etat = etat; o.texte = texte; if (!reduit) o.tour = Math.PI / 2; etiquette(o); demander(); },
    theme(sombre) {
      papier = sombre ? PAPIERS.sombre : PAPIERS.clair;
      bois.color.set(papier.bois); mur.material.opacity = papier.ombre; ciel.intensity = papier.ciel;
      objets.forEach(etiquette); demander();
    },
  };
  hote.append(el);
  disposer();
  return scene;
}
