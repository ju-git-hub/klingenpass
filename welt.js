// Baut das sichtbare Tal aus karte.js auf.
import * as THREE from './three.module.min.js';
import { KARTE } from './werte.js';
import {
  BACH, WEG, ZUFAHRT, BRUECKE, abstandZu, feldMitte, flaechenMitte, hinterRand, hoehe, istBebaubar,
  passhoehe, randLinks, randRechts, rauschen, zufallsquelle,
} from './karte.js';
import { bruecke, felsblock, felspfeiler, grasbueschel, tanne, vielfach } from './modelle.js';

const HIMMEL = 0xdfe6e4;
// Licht am Tag und in der Nacht: Himmel, Sonne oder Mond, Umgebung
const LICHT = {
  tag: { himmel: HIMMEL, sonne: 0xffe3b8, staerke: 3.1, oben: 0xcfe0f0, unten: 0x7d7a4e, umgebung: 1.5 },
  nacht: { himmel: 0x1b2740, sonne: 0xb4c8ee, staerke: 1.75, oben: 0x93abd2, unten: 0x46506a, umgebung: 1.4 },
};
export const FELSTOENE = [0x9c968c, 0xa8a196, 0x8d8982, 0xb0a79a];

export function baueWelt(szene) {
  const zufall = zufallsquelle(KARTE.zufall);
  szene.background = new THREE.Color(HIMMEL);
  szene.fog = new THREE.Fog(HIMMEL, 120, 330);

  const boden = baueBoden(zufall);
  const licht = baueLicht();
  szene.add(boden, licht.sonne, licht.sonne.target, licht.umgebung);
  szene.add(band(WEG, 1.5, 0.05, 0x9d8566, zufall, 0.45), band(ZUFAHRT, 1.3, 0.06, 0x9d8566, zufall, 0.4));
  szene.add(band(BACH, 3.1, -0.42, 0x4f9fc4, zufall, 0));
  szene.add(bruecke(BRUECKE), ...baueFelsen(zufall), ...bauePflanzen(zufall));

  const schaum = baueSchaum(zufall);
  const raster = baueRaster();
  const auswahl = baueAuswahl();
  szene.add(schaum.netz, raster, auswahl.gruppe);

  return {
    boden,
    raster,
    zeigeAuswahl: auswahl.zeige,
    bewege: schaum.bewege,
    /** t: 0 ist Tag, 1 ist Nacht. Die Schatten bleiben, wo sie sind. */
    setzeNacht(t) {
      const { tag, nacht } = LICHT, misch = (ziel, art) => ziel.setHex(tag[art]).lerp(farbe.setHex(nacht[art]), t);
      misch(szene.background, 'himmel');
      misch(licht.sonne.color, 'sonne'); misch(licht.umgebung.color, 'oben'); misch(licht.umgebung.groundColor, 'unten');
      const abend = 4 * t * (1 - t); // dazwischen färbt sich alles warm
      licht.sonne.color.lerp(farbe.setHex(0xff8a4a), abend * 0.6);
      szene.background.lerp(farbe.setHex(0xe8a06a), abend * 0.45); szene.fog.color.copy(szene.background);
      licht.sonne.intensity = tag.staerke + (nacht.staerke - tag.staerke) * t;
      licht.umgebung.intensity = tag.umgebung + (nacht.umgebung - tag.umgebung) * t;
    },
  };
}
const farbe = new THREE.Color();

// --- Licht ----------------------------------------------------------------

function baueLicht() {
  const sonne = new THREE.DirectionalLight(LICHT.tag.sonne, LICHT.tag.staerke);
  sonne.position.set(-62, 74, 34);
  sonne.target.position.set(-6, 0, -8);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048);
  const k = sonne.shadow.camera;
  k.left = -72; k.right = 72; k.top = 62; k.bottom = -62; k.near = 10; k.far = 220;
  sonne.shadow.bias = -0.0006;
  sonne.shadow.normalBias = 0.08;
  sonne.shadow.radius = 3;
  return { sonne, umgebung: new THREE.HemisphereLight(LICHT.tag.oben, LICHT.tag.unten, LICHT.tag.umgebung) };
}

// --- Boden ----------------------------------------------------------------

/** Feines Netz im Tal, grobes für die Berge ringsum. */
function baueBoden(zufall) {
  const tal = { links: -56, rechts: 40, hinten: -206, vorne: 104 };
  const gruppe = new THREE.Group();
  gruppe.add(
    bodennetz(tal, 1.3, zufall),
    bodennetz({ links: -188, rechts: 172, hinten: -230, vorne: 112 }, 6, zufall, (x, z) => (
      x > tal.links + 1 && x + 6 < tal.rechts - 1 && z > tal.hinten + 1 && z + 6 < tal.vorne - 1)),
  );
  return gruppe;
}

function bodennetz({ links, rechts, hinten, vorne }, schritt, zufall, auslassen = () => false) {
  const linien = (von, bis) => Array.from({ length: Math.ceil((bis - von) / schritt) + 1 }, (_, i) => von + i * schritt);
  const xs = linien(links, rechts), zs = linien(hinten, vorne);
  const punkte = zs.map((z) => xs.map((x) => {
    const px = x + (zufall() - 0.5) * 0.64 * schritt, pz = z + (zufall() - 0.5) * 0.64 * schritt;
    return new THREE.Vector3(px, hoehe(px, pz), pz);
  }));
  const orte = [], farben = [];
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), farbe = new THREE.Color();
  const dreieck = (a, b, c) => {
    orte.push(...a, ...b, ...c);
    const steil = ac.subVectors(c, a).cross(ab.subVectors(b, a)).normalize().negate().y;
    const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
    bodenfarbe(farbe, x, y - passhoehe(z), z, steil, zufall());
    for (let i = 0; i < 3; i++) farben.push(farbe.r, farbe.g, farbe.b);
  };
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      if (auslassen(xs[i], zs[j])) continue;
      const a = punkte[j][i], b = punkte[j][i + 1], c = punkte[j + 1][i], d = punkte[j + 1][i + 1];
      if ((i + j) % 2) { dreieck(a, c, b); dreieck(b, c, d); } else { dreieck(a, c, d); dreieck(a, d, b); }
    }
  }
  const form = new THREE.BufferGeometry();
  form.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  form.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  form.computeVertexNormals();
  const netz = new THREE.Mesh(form, new THREE.MeshLambertMaterial({ vertexColors: true }));
  netz.receiveShadow = true;
  return netz;
}

function bodenfarbe(farbe, x, y, z, steil, streuung) {
  let ton;
  if (y > 25 + rauschen(x * 0.08, z * 0.08) * 12 && steil > 0.4) ton = 0xf1f4f7;
  else if (y < -0.12) ton = 0x9b7f58;
  else if (steil < 0.7 || y > 21) ton = FELSTOENE[Math.floor(streuung * 3)];
  else ton = rauschen(x * 0.07, z * 0.07) > 0.5 ? 0x86ab48 : 0x7da342;
  farbe.setHex(ton).multiplyScalar(0.97 + streuung * 0.06);
}

/** Flaches Band entlang einer Linie, für Weg und Bach. */
function band(linie, halbeBreite, y, ton, zufall, unruhe) {
  const orte = [], folge = [];
  linie.forEach(([x, z], i) => {
    const [ax, az] = linie[Math.max(0, i - 1)], [bx, bz] = linie[Math.min(linie.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    const links = halbeBreite + (zufall() - 0.5) * unruhe * 2, rechts = halbeBreite + (zufall() - 0.5) * unruhe * 2;
    orte.push(x + nx * links, y + passhoehe(z), z + nz * links, x - nx * rechts, y + passhoehe(z), z - nz * rechts);
    if (i) { const n = i * 2; folge.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  });
  const form = new THREE.BufferGeometry();
  form.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  form.setIndex(folge);
  form.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({
    color: ton, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const netz = new THREE.Mesh(form, material);
  netz.receiveShadow = true;
  return netz;
}

/** Helle Flecken, die mit dem Bach treiben. */
function baueSchaum(zufall) {
  const anzahl = 130, flecken = [];
  for (let i = 0; i < anzahl; i++) {
    flecken.push({ ort: zufall(), quer: (zufall() - 0.5) * 3.8, gross: 0.5 + zufall() * 0.9, tempo: 0.85 + zufall() * 0.3 });
  }
  const form = new THREE.CircleGeometry(0.32, 5).rotateX(-Math.PI / 2);
  const netz = new THREE.InstancedMesh(form, new THREE.MeshLambertMaterial({ color: 0xb9dfec }), anzahl);
  netz.frustumCulled = false;
  const ding = new THREE.Object3D();
  const bewege = (dt) => {
    flecken.forEach((f, i) => {
      f.ort = (f.ort + dt * 0.008 * f.tempo) % 1;
      const s = f.ort * (BACH.length - 1), n = Math.min(BACH.length - 2, Math.floor(s)), t = s - n;
      const [ax, az] = BACH[n], [bx, bz] = BACH[n + 1], l = Math.hypot(bx - ax, bz - az);
      const z = az + (bz - az) * t + ((bx - ax) / l) * f.quer;
      ding.position.set(ax + (bx - ax) * t - ((bz - az) / l) * f.quer, passhoehe(z) - 0.3, z);
      ding.rotation.y = Math.atan2(bx - ax, bz - az);
      ding.scale.set(f.gross * 0.6, 1, f.gross * 1.6);
      ding.updateMatrix();
      netz.setMatrixAt(i, ding.matrix);
    });
    netz.instanceMatrix.needsUpdate = true;
  };
  bewege(0);
  return { netz, bewege };
}

// --- Felsen und Pflanzen --------------------------------------------------

function baueFelsen(zufall) {
  const ton = () => FELSTOENE[Math.floor(zufall() * FELSTOENE.length)];
  const pfeiler = [[], []], bloecke = [[], []];
  const block = (x, z, gross) => bloecke[zufall() < 0.5 ? 0 : 1].push({
    x, z, y: hoehe(x, z) + gross * 0.25, breite: gross, hoehe: gross * (0.7 + zufall() * 0.4),
    tiefe: gross * (0.8 + zufall() * 0.4), drehung: zufall() * 6, ton: ton(),
  });
  for (let z = -160; z < 100; z += 1.9) {
    for (const seite of [-1, 1]) {
      const kante = seite > 0 ? randRechts(z) : randLinks(z);
      const x = kante + seite * (0.9 + zufall() * 1.1), dick = 1.5 + zufall() * 1.3;
      pfeiler[zufall() < 0.5 ? 0 : 1].push({
        x, z: z + (zufall() - 0.5), y: -0.4, breite: dick, tiefe: dick * (0.8 + zufall() * 0.4),
        hoehe: hoehe(kante + seite * 3.4, z) + 0.2 + zufall() * 1.6, drehung: zufall() * 6,
        kippZ: seite * -0.07, ton: ton(),
      });
      if (zufall() < 0.4) block(kante - seite * (0.4 + zufall() * 1.6), z, 0.4 + zufall() * 0.9);
    }
  }
  for (let i = 4; i < BACH.length - 4; i += 2) {
    if (zufall() < 0.45) continue;
    const [x, z] = BACH[i], seite = zufall() < 0.5 ? -1 : 1;
    if (Math.abs(z - BRUECKE.z) > 4) block(x + seite * (2.5 + zufall() * 0.9), z, 0.3 + zufall() * 0.5);
  }
  return [
    vielfach(felspfeiler(zufall), pfeiler[0]), vielfach(felspfeiler(zufall), pfeiler[1]),
    vielfach(felsblock(zufall), bloecke[0]), vielfach(felsblock(zufall), bloecke[1]),
  ];
}

function bauePflanzen(zufall) {
  const baeume = [], gras = [];
  const baum = (x, z) => {
    const gross = 0.95 + zufall() * 0.75, hell = 0.86 + zufall() * 0.28;
    baeume.push({
      x, z, y: hoehe(x, z) - 0.1, breite: gross, hoehe: gross * (0.95 + zufall() * 0.3), drehung: zufall() * 6,
      ton: new THREE.Color(hell, hell, hell * 0.95).getHex(),
    });
  };
  for (let versuch = 0; versuch < 12000 && baeume.length < KARTE.baeume; versuch++) {
    const x = -112 + zufall() * 200, z = -118 + zufall() * 190, d = hinterRand(x, z);
    if (d < 4 || d > 36 || rauschen(x * 0.06, z * 0.06 + 40) < 0.28) continue;
    if (baeume.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < 5)) continue;
    baum(x, z);
  }
  // Einzelne Bäume im Tal, nie auf Bauplätzen, Weg oder Bach
  for (let versuch = 0; versuch < 500; versuch++) {
    const x = -46 + zufall() * 78, z = -80 + zufall() * 140, d = hinterRand(x, z);
    if (d > -1.8 || abstandZu(BACH, x, z) < 4.2 || abstandZu(WEG, x, z) < 3.2 || abstandZu(ZUFAHRT, x, z) < 3.5) continue;
    if (x > KARTE.linksX - 2 && Math.abs(z) < 26) { if (gras.length < 220) gras.push(halm(x, z)); continue; }
    if (zufall() < 0.3 && !baeume.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < 6)) baum(x, z);
    else gras.push(halm(x, z));
  }
  function halm(x, z) { return { x, y: 0, z, breite: 0.8 + zufall() * 0.7, drehung: zufall() * 6 }; }
  return [vielfach(tanne(), baeume), vielfach(grasbueschel(), gras, { schatten: false })];
}

// --- Raster und Auswahl ---------------------------------------------------

function baueRaster() {
  const orte = [], h = KARTE.feld / 2, y = 0.07;
  for (let zeile = 0; zeile < KARTE.zeilen; zeile++) {
    for (let spalte = 0; spalte < KARTE.spalten; spalte++) {
      if (!istBebaubar(spalte, zeile)) continue;
      const { x, z } = feldMitte(spalte, zeile);
      orte.push(x - h, y, z - h, x + h, y, z - h, x - h, y, z - h, x - h, y, z + h);
      if (!istBebaubar(spalte + 1, zeile)) orte.push(x + h, y, z - h, x + h, y, z + h);
      if (!istBebaubar(spalte, zeile + 1)) orte.push(x - h, y, z + h, x + h, y, z + h);
    }
  }
  const form = new THREE.BufferGeometry();
  form.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  const netz = new THREE.LineSegments(form, new THREE.LineBasicMaterial({ color: 0xf3e6cc, transparent: true, opacity: 0.5 }));
  netz.visible = false;
  return netz;
}

/** Farbige Rahmen am Boden. Eine Fläche { spalte, zeile, groesse, erlaubt }, mehrere gleich grosse als Liste, oder null. */
function baueAuswahl() {
  const gruppe = new THREE.Group(), formen = new Map();
  const flach = (opacity) => new THREE.InstancedMesh(new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }), KARTE.spalten * KARTE.zeilen);
  const rand = flach(1), innen = flach(0.35);
  rand.frustumCulled = innen.frustumCulled = false;
  const stelle = new THREE.Matrix4();
  gruppe.add(rand, innen);
  gruppe.visible = false;

  const formVon = (groesse) => {
    if (!formen.has(groesse)) {
      const h = groesse * KARTE.feld / 2, loch = h - 0.16;
      const ecken = (w) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([x, y]) => new THREE.Vector2(x, y));
      const rahmen = new THREE.Shape(ecken(h));
      rahmen.holes.push(new THREE.Path(ecken(loch).reverse()));
      formen.set(groesse, [new THREE.ShapeGeometry(rahmen).rotateX(-Math.PI / 2), new THREE.PlaneGeometry(h * 2, h * 2).rotateX(-Math.PI / 2)]);
    }
    return formen.get(groesse);
  };
  const zeige = (flaechen) => {
    const liste = flaechen ? [flaechen].flat() : [];
    gruppe.visible = liste.length > 0;
    if (!liste.length) return;
    const { groesse = 1, erlaubt = true } = liste[0];
    [rand.geometry, innen.geometry] = formVon(groesse);
    for (const netz of [rand, innen]) {
      netz.material.color.setHex(erlaubt ? 0x2f6fb5 : 0xb02a2a);
      netz.count = liste.length;
      liste.forEach(({ spalte, zeile }, i) => {
        const { x, z } = flaechenMitte(spalte, zeile, groesse);
        netz.setMatrixAt(i, stelle.makeTranslation(x, 0.09, z));
      });
      netz.instanceMatrix.needsUpdate = true;
    }
  };
  return { gruppe, zeige };
}