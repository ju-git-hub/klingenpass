// Krieger und Räuber: Figuren nach den Vorlagen in 03_Daten\Entwurf und ihre Darstellung im Tal.
// Figuren schauen Richtung +z. Die Beine sind eigene Teile, damit sie beim Gehen schwingen.
import * as THREE from './three.module.min.js';
import { KRIEGER } from './werte.js';
import { BRUECKE } from './karte.js';
import { Bausatz } from './haeuser.js';

const BLAU = 0x2f6fb5, BLAU_HELL = 0x3f7fc2, HOSE = 0x2b4468, LEDER = 0x7d5234, LEDER_DUNKEL = 0x5a3b26;
const STAHL = 0xb4babf, STAHL_DUNKEL = 0x8b9196, HAUT = 0xe2ae88, HOLZ = 0x9a6a3e, HOLZ_DUNKEL = 0x6f4726;
const GOLD = 0xd6a53c, HELL = 0xd9cdb4, FELL_BRAUN = 0xb06c3c, MAEHNE = 0x43352b, AUGE = 0x2a211c;
const ROT = 0xa83232, ROT_DUNKEL = 0x7d2424, WESTE = 0x7a563c, TUCH = 0x4a4441, BART = 0x4a3326, HOSE_BRAUN = 0x54453a, FELL_DUNKEL = 0x5d4a3e;

const BLAUE = { rock: BLAU, saum: GOLD, brust: BLAU_HELL, kragen: BLAU }, ROTE = { rock: ROT, saum: ROT_DUNKEL, brust: WESTE, kragen: WESTE };

// --- Figuren --------------------------------------------------------------

/** Oberkörper mit Kopf, y = 0 ist die Hüfte. */
function oberkoerper(aermel, kleid = BLAUE) {
  const s = new Bausatz(), ring = (oben, unten, h, y, ton) => s.form(new THREE.CylinderGeometry(oben, unten, h, 8).translate(0, y, 0), ton);
  ring(0.26, 0.38, 0.36, 0, kleid.rock); ring(0.385, 0.39, 0.06, -0.17, kleid.saum); ring(0.32, 0.26, 0.5, 0.42, kleid.brust);
  ring(0.285, 0.285, 0.09, 0.19, LEDER); ring(0.2, 0.33, 0.14, 0.7, kleid.kragen);
  s.kasten(0.13, 0.12, 0.06, 0, 0.13, 0.27, STAHL).strebe([-0.24, 0.62, 0.22], [0.2, 0.24, 0.27], 0.07, LEDER);
  for (const x of [-1, 1]) {
    s.strebe([x * 0.36, 0.6, 0], [x * 0.45, 0.32, 0.03], 0.18, aermel).strebe([x * 0.45, 0.32, 0.03], [x * 0.46, 0.08, 0.14], 0.17, LEDER);
    s.kasten(0.15, 0.15, 0.15, x * 0.46, -0.06, 0.16, HAUT);
    s.kasten(0.06, 0.09, 0.04, x * 0.1, 0.92, 0.23, AUGE);
  }
  return s.form(new THREE.IcosahedronGeometry(0.27, 1).translate(0, 0.95, 0), HAUT);
}

function helm(s) {
  s.form(new THREE.SphereGeometry(0.33, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.02, 0), STAHL);
  s.form(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 8).translate(0, 1.04, 0), STAHL_DUNKEL);
  s.kasten(0.08, 0.24, 0.06, 0, 0.84, 0.3, STAHL_DUNKEL).kasten(0.07, 0.08, 0.34, 0, 1.3, 0, STAHL_DUNKEL).kasten(0.5, 0.3, 0.08, 0, 0.74, -0.28, STAHL);
  for (const x of [-1, 1]) s.kasten(0.07, 0.28, 0.34, x * 0.3, 0.76, -0.08, STAHL);
  return s;
}

const schultern = (s, ton) => {
  for (const x of [-1, 1]) s.form(new THREE.IcosahedronGeometry(0.19, 0).translate(x * 0.38, 0.62, 0), ton);
  return s;
};

/** Räuber: rotes Hemd, Lederweste, Kopftuch und Bart. */
function raeuberkoerper() {
  const s = oberkoerper(ROT, ROTE);
  s.kasten(0.16, 0.42, 0.06, 0, 0.24, 0.26, ROT); // Hemd unter der offenen Weste
  s.form(new THREE.SphereGeometry(0.31, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.99, 0), TUCH);
  s.form(new THREE.CylinderGeometry(0.315, 0.3, 0.08, 8).translate(0, 1, 0), TUCH).strebe([0, 1, -0.28], [0.16, 0.8, -0.46], 0.09, TUCH).strebe([0, 1, -0.28], [-0.12, 0.76, -0.42], 0.08, TUCH);
  s.form(new THREE.IcosahedronGeometry(0.2, 0).scale(1.1, 0.95, 0.75).translate(0, 0.76, 0.17), BART);
  return s;
}

function axtraeuber() {
  const s = raeuberkoerper();
  s.strebe([-0.46, -0.42, 0], [-0.46, 0.92, 0.5], 0.08, HOLZ);
  return s.kasten(0.08, 0.2, 0.3, -0.46, 0.7, 0.5, STAHL_DUNKEL).kasten(0.05, 0.42, 0.18, -0.46, 0.6, 0.72, STAHL);
}

/** Räuberhauptmann: Hörnerhelm, Pelzkragen, Umhang und eine Axt mit zwei Schneiden. */
function hauptmann() {
  const s = raeuberkoerper();
  s.form(new THREE.SphereGeometry(0.35, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.01, 0), STAHL_DUNKEL).form(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 8).translate(0, 1.04, 0), GOLD);
  for (const x of [-1, 1]) {
    s.strebe([x * 0.3, 1.12, 0], [x * 0.56, 1.2, 0], 0.15, HELL).strebe([x * 0.54, 1.16, 0], [x * 0.64, 1.52, 0.06], 0.1, HELL);
    s.form(new THREE.IcosahedronGeometry(0.26, 0).translate(x * 0.36, 0.64, -0.02), FELL_DUNKEL);
  }
  s.form(new THREE.IcosahedronGeometry(0.3, 0).scale(1.3, 0.7, 0.8).translate(0, 0.68, -0.2), FELL_DUNKEL).kasten(0.7, 1.1, 0.07, 0, -0.45, -0.36, ROT_DUNKEL).kasten(0.2, 0.18, 0.08, 0, 0.1, 0.29, GOLD);
  s.strebe([-0.46, -0.5, -0.05], [-0.46, 1.15, 0.6], 0.09, HOLZ_DUNKEL).kasten(0.1, 0.24, 0.24, -0.46, 0.86, 0.52, GOLD);
  for (const [y, z] of [[0.72, 0.82], [1, 0.22]]) s.kasten(0.06, 0.56, 0.26, -0.46, y - 0.16, z, STAHL);
  return s;
}

/** Dieb: Kapuze und Messer. Mit Beute trägt er einen grossen Sack auf dem Rücken. */
function dieb(sack) {
  const s = oberkoerper(TUCH, { rock: HOSE_BRAUN, saum: LEDER_DUNKEL, brust: TUCH, kragen: ROT_DUNKEL });
  s.form(new THREE.IcosahedronGeometry(0.35, 1).translate(0, 0.99, -0.1), ROT_DUNKEL).form(new THREE.ConeGeometry(0.18, 0.28, 6).rotateX(-1.5).translate(0, 1.12, -0.46), ROT_DUNKEL);
  s.kasten(0.42, 0.16, 0.08, 0, 0.8, 0.24, ROT_DUNKEL); // Tuch vor dem Mund
  s.strebe([-0.46, -0.04, 0.2], [-0.46, 0.04, 0.6], 0.07, STAHL);
  if (sack) s.form(new THREE.IcosahedronGeometry(0.52, 1).scale(1, 1.1, 0.85).translate(0.05, 0.5, -0.62), HELL).form(new THREE.ConeGeometry(0.2, 0.3, 6).translate(0.05, 1.16, -0.62), HELL).strebe([0.05, 1.04, -0.6], [0.4, 0.62, 0.16], 0.08, LEDER);
  return s;
}

function raeuberschuetze() {
  return bogen(koecher(raeuberkoerper()));
}

function schwertkaempfer() {
  const s = schultern(helm(oberkoerper(STAHL_DUNKEL)), STAHL);
  s.strebe([-0.46, 0.02, 0.12], [-0.5, -0.12, 0.95], 0.09, STAHL).strebe([-0.46, 0.04, 0], [-0.46, 0.01, 0.2], 0.07, LEDER_DUNKEL).kasten(0.3, 0.07, 0.07, -0.46, -0.02, 0.26, GOLD);
  // Schild an der linken Seite
  const schild = new Bausatz(), platte = (r, d, ton) => schild.form(new THREE.CylinderGeometry(r, r, d, 6).rotateX(Math.PI / 2).scale(0.85, 1.12, 1), ton);
  platte(0.42, 0.07, STAHL); platte(0.35, 0.1, HOLZ);
  schild.kasten(0.12, 0.72, 0.12, 0, -0.36, 0, BLAU).kasten(0.58, 0.12, 0.12, 0, -0.06, 0, BLAU).form(new THREE.IcosahedronGeometry(0.12, 0).translate(0, 0, 0.06), STAHL);
  return s.dazu(schild, { x: 0.56, y: 0.16, z: 0.26, drehung: 0.45 });
}

function bogenschuetze() {
  const s = oberkoerper(HELL);
  s.form(new THREE.IcosahedronGeometry(0.37, 1).translate(0, 0.99, -0.14), BLAU).form(new THREE.ConeGeometry(0.2, 0.32, 6).rotateX(-1.5).translate(0, 1.16, -0.5), BLAU);
  s.kasten(0.56, 1, 0.06, 0, -0.35, -0.33, BLAU).strebe([0.24, 0.62, 0.22], [-0.2, 0.24, 0.27], 0.07, LEDER);
  return bogen(koecher(s));
}

function koecher(s) {
  s.strebe([0.1, 0.2, -0.42], [-0.28, 0.8, -0.44], 0.2, LEDER_DUNKEL);
  for (const x of [-0.06, 0.04, 0.13]) s.strebe([-0.24 + x, 0.75, -0.44], [-0.4 + x, 1.08, -0.45], 0.03, HOLZ).kasten(0.09, 0.14, 0.05, -0.4 + x, 1, -0.45, HELL);
  return s;
}

/** In der linken Hand. */
function bogen(s) {
  const b = [[0, 0.85, -0.12], [0, 0.55, 0.14], [0, 0, 0.2], [0, -0.55, 0.14], [0, -0.85, -0.12]].map(([x, y, z]) => [x + 0.48, y + 0.02, z + 0.1]);
  for (let i = 0; i < 4; i++) s.strebe(b[i], b[i + 1], 0.08, i % 3 ? HOLZ_DUNKEL : HOLZ);
  return s.strebe(b[0], b[4], 0.025, HELL);
}

function reiter(raeuber) {
  const s = new Bausatz(), FELL = raeuber ? FELL_DUNKEL : FELL_BRAUN, DECKE = raeuber ? ROT : BLAU, SAUM = raeuber ? ROT_DUNKEL : GOLD, BEIN = raeuber ? HOSE_BRAUN : HOSE;
  s.form(new THREE.CylinderGeometry(0.42, 0.45, 1.2, 8).rotateX(Math.PI / 2).translate(0, 1.3, 0), FELL);
  s.form(new THREE.IcosahedronGeometry(0.47, 1).translate(0, 1.3, 0.55), FELL).form(new THREE.IcosahedronGeometry(0.49, 1).translate(0, 1.32, -0.6), FELL);
  s.strebe([0, 1.35, 0.65], [0, 2.1, 1.1], 0.38, FELL).strebe([0, 2.12, 0.98], [0, 1.76, 1.5], 0.3, FELL).strebe([0, 1.82, 1.42], [0, 1.68, 1.62], 0.25, 0x8d6a56);
  s.strebe([0, 1.6, 0.42], [0, 2.32, 0.88], 0.15, MAEHNE).strebe([0, 2.32, 0.88], [0, 2.2, 1.2], 0.13, MAEHNE);
  s.strebe([0, 1.6, -0.95], [0, 1.4, -1.22], 0.17, MAEHNE).strebe([0, 1.45, -1.2], [0, 0.7, -1.3], 0.2, MAEHNE);
  for (const x of [-1, 1]) {
    s.form(new THREE.ConeGeometry(0.07, 0.22, 4).translate(x * 0.1, 2.36, 1.02), FELL).kasten(0.03, 0.07, 0.08, x * 0.155, 1.98, 1.16, AUGE);
    s.strebe([x * 0.18, 1.78, 1.4], [x * 0.32, 1.85, 0.2], 0.04, LEDER_DUNKEL);
    s.kasten(0.05, 0.62, 0.8, x * 0.46, 0.98, -0.1, DECKE).kasten(0.06, 0.07, 0.82, x * 0.46, 0.97, -0.1, SAUM);
    s.strebe([x * 0.26, 1.78, 0], [x * 0.54, 1.42, 0.2], 0.22, BEIN).strebe([x * 0.54, 1.42, 0.2], [x * 0.55, 0.98, 0.1], 0.19, LEDER).kasten(0.17, 0.12, 0.34, x * 0.55, 0.88, 0.17, LEDER);
  }
  s.kasten(0.94, 0.08, 0.84, 0, 1.68, -0.1, DECKE).kasten(0.5, 0.12, 0.6, 0, 1.74, -0.08, LEDER);
  if (raeuber) return s.dazu(axtraeuber(), { y: 1.92, z: -0.05 });
  s.dazu(schultern(helm(oberkoerper(BLAU)), LEDER), { y: 1.92, z: -0.05 });
  // Lanze mit Wimpel
  return s.fahne(-0.48, 1.35, 0.12, 2.75).form(new THREE.ConeGeometry(0.1, 0.42, 5).translate(-0.48, 4.28, 0.12), STAHL);
}

function menschenbein(hose = HOSE) {
  return new Bausatz().kasten(0.21, 0.4, 0.23, 0, -0.32, 0, hose).kasten(0.25, 0.1, 0.27, 0, -0.34, 0, LEDER).kasten(0.21, 0.3, 0.23, 0, -0.62, 0, LEDER).kasten(0.22, 0.13, 0.36, 0, -0.65, 0.07, LEDER_DUNKEL);
}
function pferdebein(fell = FELL_BRAUN, unten = 0x8d6a56) {
  return new Bausatz().kasten(0.24, 0.5, 0.28, 0, -0.45, 0, fell).kasten(0.16, 0.45, 0.18, 0, -0.85, 0, unten).kasten(0.21, 0.16, 0.24, 0, -1, 0.02, MAEHNE);
}

const zweiBeine = [[-0.14, 0], [0.14, 0]], vierBeine = [[-0.25, 0.6], [0.25, -0.6], [0.25, 0.6], [-0.25, -0.6]];
const FIGUREN = {
  schwert: { bau: schwertkaempfer, bein: () => menschenbein(), huefte: 0.65, beine: zweiBeine, rumpf: 0.65 },
  bogen: { bau: bogenschuetze, bein: () => menschenbein(), huefte: 0.65, beine: zweiBeine, rumpf: 0.65 },
  reiter: { bau: () => reiter(false), bein: () => pferdebein(), huefte: 1, beine: vierBeine, rumpf: 0 },
};
// Räuber tragen die gleichen Arten wie die Krieger, mit r_ davor
Object.assign(FIGUREN, {
  r_schwert: { ...FIGUREN.schwert, bau: axtraeuber, bein: () => menschenbein(HOSE_BRAUN) },
  r_bogen: { ...FIGUREN.bogen, bau: raeuberschuetze, bein: () => menschenbein(HOSE_BRAUN) },
  r_dieb: { ...FIGUREN.schwert, bau: () => dieb(false), bein: () => menschenbein(HOSE_BRAUN) },
  r_beute: { ...FIGUREN.schwert, bau: () => dieb(true), bein: () => menschenbein(HOSE_BRAUN) },
  r_hauptmann: { ...FIGUREN.schwert, bau: hauptmann, bein: () => menschenbein(HOSE_BRAUN) },
  r_reiter: { ...FIGUREN.reiter, bau: () => reiter(true), bein: () => pferdebein(FELL_DUNKEL, 0x3a2e27) },
});
export const RAEUBERFIGUREN = Object.keys(FIGUREN).filter((name) => name.startsWith('r_'));

/** Ein Dieb mit Beute sieht anders aus. */
const figurVon = (k) => (k.beute?.menge ? 'beute' : k.art);

const HIEBZEIT = 0.35, FALLZEIT = 0.7; // Sekunden

/** Ganze Figur in einem Stück, für die Bilder in den Menüs. */
export function figurForm(art) {
  const { bau, bein, huefte, beine, rumpf } = FIGUREN[art], s = new Bausatz().dazu(bau(), { y: rumpf });
  for (const [x, z] of beine) s.dazu(bein(), { x, y: huefte, z });
  return s.fertig();
}

// --- Darstellung ----------------------------------------------------------

/** Auf der gewölbten Brücke stehen die Figuren höher. */
function bodenhoehe(x, z) {
  const t = (x - BRUECKE.x) / BRUECKE.laenge + 0.5;
  return t > 0 && t < 1 && Math.abs(z - BRUECKE.z) < BRUECKE.breite / 2 ? 0.2 + 0.55 * Math.sin(Math.PI * t) : 0;
}

export function baueHeer(szene) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const truppen = {}, haltung = new Map(); // Blickrichtung und Schritt nach Id
  let gefallene = []; // kippen noch um, bevor sie verschwinden
  const hier = new THREE.Matrix4(), dreh = new THREE.Matrix4(), bein = new THREE.Matrix4(), farbe = new THREE.Color();
  const punkt = new THREE.Vector3();

  // Runde Flecken als Schatten. Echte Schatten müssten bei jeder Bewegung neu gerechnet werden.
  const fleckForm = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const fahnenForm = new Bausatz().fahne(0, 0, 0, 3.4).kasten(0.5, 0.14, 0.5, 0, 0, 0, HOLZ_DUNKEL).fertig();

  for (const art of Object.keys(FIGUREN)) {
    const { bau, bein: b, rumpf } = FIGUREN[art];
    const fahne = new THREE.Mesh(fahnenForm, material);
    fahne.visible = false;
    szene.add(fahne);
    truppen[art] = { rumpfForm: new Bausatz().dazu(bau(), { y: rumpf }).fertig(), beinForm: b().fertig(), fahne, platz: 0 };
  }

  function netz(form, stoff, anzahl) {
    const n = new THREE.InstancedMesh(form, stoff, anzahl);
    n.frustumCulled = false;
    n.receiveShadow = stoff === material;
    szene.add(n);
    return n;
  }

  /** Sorgt für genug Platz in den Netzen, in Schritten von 16 Figuren. */
  function sorgeFuer(truppe, art, anzahl) {
    if (anzahl <= truppe.platz) return;
    for (const n of [truppe.rumpf, truppe.beine, truppe.flecken]) if (n) { szene.remove(n); n.dispose(); }
    truppe.flecken?.material.dispose();
    truppe.platz = Math.ceil(anzahl / 16) * 16;
    truppe.rumpf = netz(truppe.rumpfForm, material, truppe.platz);
    truppe.beine = netz(truppe.beinForm, material, truppe.platz * FIGUREN[art].beine.length);
    truppe.flecken = netz(fleckForm, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false }), truppe.platz);
  }

  return {
    /** Jedes Bild aufrufen. gewaehlt: Kriegerart, deren Truppe hervorgehoben wird. */
    zeige(spiel, dt, gewaehlt, ereignisse = []) {
      const lebend = new Set();
      for (const e of ereignisse) {
        const h = haltung.get(e.id);
        if (e.was === 'hieb' && h) Object.assign(h, { hieb: 1, nach: e.nach });
        if (e.was === 'gefallen') gefallene.push({ ...e, fall: 0 });
      }
      for (const g of gefallene) g.fall += dt / FALLZEIT;
      gefallene = gefallene.filter((g) => g.fall < 1);
      for (const name of Object.keys(FIGUREN)) {
        const raeuber = name.startsWith('r_'), art = raeuber ? name.slice(2) : name;
        const truppe = truppen[name], figur = FIGUREN[name], seite = raeuber ? spiel.raeuber : spiel.krieger;
        const liste = [...seite.filter((k) => figurVon(k) === art), ...gefallene.filter((g) => g.art === art && g.raeuber === raeuber)];
        const stelle = raeuber ? null : spiel.sammelpunkte[art];
        truppe.fahne.visible = !!stelle && spiel.krieger.some((k) => k.art === art);
        if (stelle) truppe.fahne.position.set(stelle.x, bodenhoehe(stelle.x, stelle.z), stelle.z);
        sorgeFuer(truppe, name, liste.length);
        if (!truppe.platz) continue;
        const gross = { reiter: 0.95, hauptmann: 1.9 }[art] ?? 1.15, schwung = art === 'reiter' ? 1.9 : 2.6;
        farbe.setHex(name === gewaehlt ? 0xdcebff : 0x16200c);
        liste.forEach((k, i) => {
          lebend.add(k.id);
          let h = haltung.get(k.id);
          if (!h) haltung.set(k.id, h = { x: k.x, z: k.z, winkel: 0, schritt: 0, ausschlag: 0, hieb: 0, nach: null });
          const dx = k.x - h.x, dz = k.z - h.z, lauf = Math.hypot(dx, dz);
          // Wer zuschlägt, schaut den Gegner an, sonst geht der Blick in Laufrichtung
          if (h.hieb > 0) h.hieb = Math.max(0, h.hieb - dt / HIEBZEIT);
          if (lauf > 0.0001 || h.hieb > 0) {
            const soll = h.hieb > 0 ? Math.atan2(h.nach.x - k.x, h.nach.z - k.z) : Math.atan2(dx, dz), diff = Math.atan2(Math.sin(soll - h.winkel), Math.cos(soll - h.winkel));
            h.winkel += diff * Math.min(1, dt * 10);
            h.schritt += lauf * schwung;
          }
          h.ausschlag += ((lauf > 0.0001 ? 0.6 : 0) - h.ausschlag) * Math.min(1, dt * 10);
          h.x = k.x; h.z = k.z;
          const boden = bodenhoehe(k.x, k.z), hub = Math.abs(Math.sin(h.schritt)) * h.ausschlag * 0.12;
          hier.makeRotationY(h.winkel).scale(punkt.setScalar(gross)).setPosition(k.x, boden + hub, k.z);
          if (k.fall) hier.multiply(dreh.makeRotationX(-Math.PI / 2 * Math.min(1, k.fall * 1.6)));
          else if (h.hieb > 0) hier.multiply(dreh.makeRotationX(Math.sin(h.hieb * Math.PI) * (art === 'reiter' ? 0.16 : 0.4)));
          truppe.rumpf.setMatrixAt(i, hier);
          figur.beine.forEach(([x, z], n) => {
            bein.makeTranslation(x, figur.huefte, z).multiply(dreh.makeRotationX(Math.sin(h.schritt + Math.PI * (figur.beine.length === 2 ? n : n >> 1)) * h.ausschlag));
            truppe.beine.setMatrixAt(i * figur.beine.length + n, bein.premultiply(hier));
          });
          const r = { reiter: 0.95, hauptmann: 1 }[art] ?? 0.6;
          truppe.flecken.setMatrixAt(i, dreh.makeScale(r, 1, art === 'reiter' ? 1.3 : r).premultiply(hier.makeRotationY(h.winkel).setPosition(k.x, boden + 0.06, k.z)));
          truppe.flecken.setColorAt(i, farbe);
        });
        truppe.rumpf.count = truppe.flecken.count = liste.length;
        truppe.beine.count = liste.length * figur.beine.length;
        for (const n of [truppe.rumpf, truppe.beine, truppe.flecken]) n.instanceMatrix.needsUpdate = true;
        if (truppe.flecken.instanceColor) truppe.flecken.instanceColor.needsUpdate = true;
      }
      for (const id of haltung.keys()) if (!lebend.has(id)) haltung.delete(id);
    },

    /** Art der Truppe, deren Krieger oder Fahne unter dem Zeiger ist, oder null. stelle: -1 bis 1 */
    treffer(spiel, stelle, kamera, breite, hoehe, pixel) {
      let beste = null, kurz = pixel;
      const pruefe = (art, x, y, z) => {
        punkt.set(x, y, z).project(kamera);
        const d = Math.hypot((punkt.x - stelle.x) * breite / 2, (punkt.y - stelle.y) * hoehe / 2);
        if (d < kurz) { kurz = d; beste = art; }
      };
      for (const k of spiel.krieger) pruefe(k.art, k.x, k.art === 'reiter' ? 1.8 : 1.1, k.z);
      for (const [art, { fahne }] of Object.entries(truppen)) if (fahne.visible) pruefe(art, fahne.position.x, 2.6, fahne.position.z);
      return beste;
    },
  };
}
