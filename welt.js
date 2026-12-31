// Baut das sichtbare Tal aus karte.js auf.
import * as THREE from './three.module.min.js';
import { KARTE, LEVEL } from './werte.js';
import { UMGEBUNGEN } from './umgebungen.js';
import {
  BACH, WEG, ZUFAHRT, BRUECKE, abstandZu, feldMitte, flaechenMitte, hinterRand, hoehe, istBebaubar, istHindernis,
  passhoehe, randLinks, randRechts, rauschen, zufallsquelle,
} from './karte.js';
import {
  bedecke, bruecke, felsblock, felspfeiler, foehre, grasbueschel, kahlbaum, laubbaum, schichtpfeiler, tanne, vielfach,
} from './modelle.js';

// Leichte Unterschiede für Teile, deren Form schon Farbe hat
const HELL = [0xffffff, 0xf0f0f0, 0xe2e2e2, 0xf8f8f8];
const DUNKELGRUEN = [0x2f5233, 0x375d39, 0x416a41];
const BAEUME = {
  tanne: () => tanne(),
  tanneDunkel: () => tanne(DUNKELGRUEN),
  tanneSchnee: () => tanne(DUNKELGRUEN, 0xf4f8fc),
  laubOrange: (zufall) => laubbaum(zufall, [0xd9772b, 0xc4611f]),
  laubRot: (zufall) => laubbaum(zufall, [0xb8432b, 0x9c3424]),
  laubGelb: (zufall) => laubbaum(zufall, [0xe0a835, 0xca8f28]),
  kahl: () => kahlbaum(),
  foehre: (zufall) => foehre(zufall),
};

/** Baut die Landschaft eines Levels. entferne() räumt sie wieder weg. */
export function baueWelt(szene, level) {
  const zufall = zufallsquelle(KARTE.zufall), art = UMGEBUNGEN[LEVEL[level - 1].umgebung];
  szene.background = new THREE.Color(art.licht.tag.himmel);
  szene.fog = new THREE.Fog(art.licht.tag.himmel, 120, 330);

  const alles = new THREE.Group();
  const boden = baueBoden(zufall, art);
  const licht = baueLicht(art.licht);
  alles.add(boden, licht.sonne, licht.sonne.target, licht.umgebung);
  alles.add(band(WEG, 1.5, 0.05, art.weg, zufall, 0.45), band(ZUFAHRT, 1.3, 0.06, art.weg, zufall, 0.4));
  alles.add(band(BACH, 3.1, -0.42, art.bach, zufall, 0));
  alles.add(bruecke(BRUECKE), ...baueFelsen(zufall, art), ...bauePflanzen(zufall, art, level));

  const schaum = baueSchaum(zufall, art.schaum);
  const raster = baueRaster(level, art.raster);
  const auswahl = baueAuswahl();
  const wetter = art.wetter && baueWetter(zufall, art.wetter);
  alles.add(schaum.netz, raster, auswahl.gruppe, ...baueHindernisse(zufall, art, LEVEL[level - 1].hindernis));
  if (wetter) alles.add(wetter.netz);
  szene.add(alles);

  return {
    level,
    boden,
    raster,
    nebel: art.nebel,
    zeigeAuswahl: auswahl.zeige,
    bewege(dt) { schaum.bewege(dt); wetter?.bewege(dt); },
    entferne() {
      szene.remove(alles);
      alles.traverse((teil) => { teil.geometry?.dispose(); teil.material?.dispose(); if (teil.isInstancedMesh || teil.isLight) teil.dispose(); });
    },
    /** t: 0 ist Tag, 1 ist Nacht. Die Schatten bleiben, wo sie sind. */
    setzeNacht(t) {
      const { tag, nacht } = art.licht, misch = (ziel, art) => ziel.setHex(tag[art]).lerp(farbe.setHex(nacht[art]), t);
      misch(szene.background, 'himmel');
      misch(licht.sonne.color, 'sonne'); misch(licht.umgebung.color, 'oben'); misch(licht.umgebung.groundColor, 'unten');
      const abend = 4 * t * (1 - t); // dazwischen färbt sich alles warm
      licht.sonne.color.lerp(farbe.setHex(0xff8a4a), abend * 0.6);
      szene.background.lerp(farbe.setHex(0xe8a06a), abend * 0.45); szene.fog.color.copy(szene.background);
      licht.sonne.intensity = tag.staerke + (nacht.staerke - tag.staerke) * t;
      licht.umgebung.intensity = tag.umgebung + (nacht.umgebung - tag.umgebung) * t;
      wetter?.netz.material.color.setHex(art.wetter.ton).multiplyScalar(1 - 0.5 * t);
    },
  };
}
const farbe = new THREE.Color();

// --- Licht ----------------------------------------------------------------

function baueLicht({ tag }) {
  const sonne = new THREE.DirectionalLight(tag.sonne, tag.staerke);
  sonne.position.set(-62, 74, 34);
  sonne.target.position.set(-6, 0, -8);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048);
  const k = sonne.shadow.camera;
  k.left = -72; k.right = 72; k.top = 62; k.bottom = -62; k.near = 10; k.far = 220;
  sonne.shadow.bias = -0.0006;
  sonne.shadow.normalBias = 0.08;
  sonne.shadow.radius = 3;
  return { sonne, umgebung: new THREE.HemisphereLight(tag.oben, tag.unten, tag.umgebung) };
}

// --- Boden ----------------------------------------------------------------

/** Feines Netz im Tal, grobes für die Berge ringsum. */
function baueBoden(zufall, art) {
  const tal = { links: -56, rechts: 40, hinten: -206, vorne: 104 };
  const gruppe = new THREE.Group();
  gruppe.add(
    bodennetz(tal, 1.3, zufall, art),
    bodennetz({ links: -188, rechts: 172, hinten: -230, vorne: 112 }, 6, zufall, art, (x, z) => (
      x > tal.links + 1 && x + 6 < tal.rechts - 1 && z > tal.hinten + 1 && z + 6 < tal.vorne - 1)),
  );
  return gruppe;
}

function bodennetz({ links, rechts, hinten, vorne }, schritt, zufall, art, auslassen = () => false) {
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
    bodenfarbe(farbe, x, y - passhoehe(z), z, steil, zufall(), art);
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

function bodenfarbe(farbe, x, y, z, steil, streuung, { fels, schichten, felsAb, gipfel, ufer, wiese }) {
  let ton;
  if (gipfel && y > gipfel.ab + rauschen(x * 0.08, z * 0.08) * 12 && steil > 0.4) ton = gipfel.ton;
  else if (y < -0.12) ton = ufer;
  else if (steil < 0.7 || y > felsAb) ton = fels[schichten ? Math.floor(y / 1.7 + rauschen(x * 0.05, z * 0.05)) % fels.length : Math.floor(streuung * 3)];
  else ton = rauschen(x * 0.07, z * 0.07) > 0.5 ? wiese[0] : wiese[1];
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
function baueSchaum(zufall, ton) {
  const anzahl = 130, flecken = [];
  for (let i = 0; i < anzahl; i++) {
    flecken.push({ ort: zufall(), quer: (zufall() - 0.5) * 3.8, gross: 0.5 + zufall() * 0.9, tempo: 0.85 + zufall() * 0.3 });
  }
  const form = new THREE.CircleGeometry(0.32, 5).rotateX(-Math.PI / 2);
  const netz = new THREE.InstancedMesh(form, new THREE.MeshLambertMaterial({ color: ton }), anzahl);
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

/** Schnee oder Blätter in der Luft. Bei reduzierter Bewegung bleibt es unsichtbar, weil niemand bewege ruft. */
function baueWetter(zufall, { ton, anzahl, gross, fall, wind }) {
  const breit = 120, hoch = 34, orte = new Float32Array(anzahl * 3), eigen = Array.from({ length: anzahl }, () => 0.7 + zufall() * 0.6);
  for (let i = 0; i < anzahl; i++) orte.set([(zufall() - 0.5) * breit, zufall() * hoch, (zufall() - 0.5) * breit], i * 3);
  const form = new THREE.BufferGeometry(), ort = new THREE.BufferAttribute(orte, 3);
  form.setAttribute('position', ort);
  const netz = new THREE.Points(form, new THREE.PointsMaterial({ color: ton, size: gross }));
  netz.frustumCulled = netz.visible = false;
  let zeit = 0;
  return {
    netz,
    bewege(dt) {
      netz.visible = true;
      zeit += dt;
      for (let i = 0; i < anzahl; i++) {
        const x = orte[i * 3] + (wind + Math.sin(zeit * eigen[i] + i) * 0.8) * dt, y = orte[i * 3 + 1] - fall * eigen[i] * dt;
        orte[i * 3] = x > breit / 2 ? x - breit : x;
        orte[i * 3 + 1] = y < 0 ? y + hoch : y;
      }
      ort.needsUpdate = true;
    },
  };
}

// --- Felsen und Pflanzen --------------------------------------------------

/** Ein Felsblock in der Farbe der Landschaft. Nur im Alpental färben ihn die einzelnen Stellen. */
const blockform = (zufall, { fels, decke, schichten }, i) => (decke ? bedecke(felsblock(zufall, fels[i]), decke) : felsblock(zufall, schichten ? fels[i] : 0xffffff));
const felston = (zufall, { fels, decke, schichten }) => { const toene = decke || schichten ? HELL : fels; return toene[Math.floor(zufall() * toene.length)]; };

function baueFelsen(zufall, art) {
  const { fels, decke, schichten } = art, ton = () => felston(zufall, art);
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
  const pfeilerform = (i) => (schichten ? schichtpfeiler(zufall, fels) : decke ? bedecke(felspfeiler(zufall, fels[i]), decke) : felspfeiler(zufall));
  return [
    vielfach(pfeilerform(0), pfeiler[0]), vielfach(pfeilerform(1), pfeiler[1]),
    vielfach(blockform(zufall, art, 0), bloecke[0]), vielfach(blockform(zufall, art, 1), bloecke[1]),
  ];
}

/** Felsblöcke oder Tümpel auf der Bauwiese. */
function baueHindernisse(zufall, art, hindernis) {
  if (!hindernis) return [];
  if (hindernis.art === 'felsblock') {
    const bloecke = hindernis.orte.flatMap(([x, z, r]) => [[0, 0, 0.72], [0.62, 0.3, 0.4], [-0.55, 0.45, 0.36], [0.1, -0.68, 0.34]].map(([dx, dz, gross]) => ({
      x: x + dx * r, z: z + dz * r, y: gross * r * 0.3, breite: gross * r, hoehe: gross * r * 0.85, drehung: zufall() * 6, ton: felston(zufall, art),
    })));
    return [vielfach(blockform(zufall, art, 0), bloecke)];
  }
  const schilf = [];
  const flaeche = (mass, y, ton) => {
    const formen = hindernis.orte.map(([x, z, r]) => ({ x, z, y, breite: r * mass, drehung: x + z }));
    const form = new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), ort = form.attributes.position, wackeln = [1, 0.9, 0.98, 0.86, 0.95, 1, 0.88, 0.97, 0.9, 1, 0.92];
    for (let i = 1; i < ort.count; i++) { const w = wackeln[(i - 1) % 11]; ort.setXYZ(i, ort.getX(i) * w, 0, ort.getZ(i) * w); }
    const netz = vielfach(form, formen, { schatten: false });
    netz.material.color.setHex(ton);
    return netz;
  };
  for (const [x, z, r] of hindernis.orte) {
    for (let i = 0; i < 16; i++) {
      const w = zufall() * Math.PI * 2, d = r * (0.82 + zufall() * 0.2);
      schilf.push({ x: x + Math.cos(w) * d, z: z + Math.sin(w) * d, y: 0, breite: 1.1, hoehe: 1.8 + zufall() * 1.2, drehung: zufall() * 6 });
    }
  }
  return [flaeche(1, 0.03, art.ufer), flaeche(0.86, 0.06, art.bach), vielfach(grasbueschel(art.gras.ton), schilf, { schatten: false })];
}

function bauePflanzen(zufall, art, level) {
  const baeume = [], gras = [], laub = [], { arten, anzahl, einzeln } = art.baeume;
  const baum = (x, z) => {
    const gross = 0.95 + zufall() * 0.75, hell = 0.86 + zufall() * 0.28;
    baeume.push({
      x, z, y: hoehe(x, z) - 0.1, breite: gross, hoehe: gross * (0.95 + zufall() * 0.3), drehung: zufall() * 6,
      ton: new THREE.Color(hell, hell, hell * 0.95).getHex(),
    });
  };
  for (let versuch = 0; versuch < 12000 && baeume.length < anzahl; versuch++) {
    const x = -112 + zufall() * 200, z = -118 + zufall() * 190, d = hinterRand(x, z);
    if (d < 4 || d > 36 || rauschen(x * 0.06, z * 0.06 + 40) < 0.28) continue;
    if (baeume.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < 5)) continue;
    baum(x, z);
  }
  // Einzelne Bäume im Tal, nie auf Bauplätzen, Weg oder Bach
  for (let versuch = 0; versuch < 500; versuch++) {
    const x = -46 + zufall() * 78, z = -80 + zufall() * 140, d = hinterRand(x, z);
    if (d > -1.8 || abstandZu(BACH, x, z) < 4.2 || abstandZu(WEG, x, z) < 3.2 || abstandZu(ZUFAHRT, x, z) < 3.5 || istHindernis(x, z, level)) continue;
    if (x > KARTE.linksX - 2 && Math.abs(z) < 26) { if (gras.length < 220) gras.push(halm(x, z)); continue; }
    if (zufall() < einzeln && !baeume.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < 6)) baum(x, z);
    else gras.push(halm(x, z));
  }
  function halm(x, z) { return { x, y: 0, z, breite: 0.8 + zufall() * 0.7, hoehe: art.gras.hoehe, drehung: zufall() * 6 }; }
  for (let versuch = 0; art.laub && versuch < 2600; versuch++) {
    const x = -46 + zufall() * 78, z = -60 + zufall() * 110, ton = art.laub[Math.floor(zufall() * art.laub.length)];
    // Die Blätter liegen in Gruppen, nicht überall
    if (rauschen(x * 0.16, z * 0.16 + 70) < 0.62 || hinterRand(x, z) > -1 || abstandZu(BACH, x, z) < 3.8 || abstandZu(WEG, x, z) < 1.9) continue;
    laub.push({ x, z, y: 0.045, breite: 0.13 + zufall() * 0.12, drehung: zufall() * 6, ton });
  }
  // Jeder Baum bekommt nach den Anteilen eine Art
  const wahl = zufallsquelle(KARTE.zufall + 1), gruppen = arten.map(() => []);
  for (const b of baeume) {
    let rest = wahl(), i = 0;
    while (i < arten.length - 1 && rest >= arten[i].anteil) rest -= arten[i++].anteil;
    const gross = arten[i].gross ?? 1;
    gruppen[i].push({ ...b, breite: b.breite * gross, hoehe: b.hoehe * gross });
  }
  const netze = arten.map(({ form }, i) => vielfach(BAEUME[form](zufall), gruppen[i]));
  netze.push(vielfach(grasbueschel(art.gras.ton), gras, { schatten: false }));
  if (laub.length) netze.push(vielfach(new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2), laub, { schatten: false }));
  return netze;
}

// --- Raster und Auswahl ---------------------------------------------------

function baueRaster(level, ton = 0xf3e6cc) {
  const orte = [], h = KARTE.feld / 2, y = 0.07;
  for (let zeile = 0; zeile < KARTE.zeilen; zeile++) {
    for (let spalte = 0; spalte < KARTE.spalten; spalte++) {
      if (!istBebaubar(spalte, zeile, level)) continue;
      const { x, z } = feldMitte(spalte, zeile);
      orte.push(x - h, y, z - h, x + h, y, z - h, x - h, y, z - h, x - h, y, z + h);
      if (!istBebaubar(spalte + 1, zeile, level)) orte.push(x + h, y, z - h, x + h, y, z + h);
      if (!istBebaubar(spalte, zeile + 1, level)) orte.push(x - h, y, z + h, x + h, y, z + h);
    }
  }
  const form = new THREE.BufferGeometry();
  form.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  const netz = new THREE.LineSegments(form, new THREE.LineBasicMaterial({ color: ton, transparent: true, opacity: 0.5 }));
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