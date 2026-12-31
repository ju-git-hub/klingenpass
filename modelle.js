// Einzelne 3D-Teile: Tanne, Felsen, Balken.
import * as THREE from './three.module.min.js';

/** Fügt Formen zu einer zusammen, jede mit eigener Farbe. */
export function vereinen(teile) {
  const orte = [], farben = [];
  const farbe = new THREE.Color();
  for (const { form, ton } of teile) {
    const f = form.index ? form.toNonIndexed() : form;
    farbe.setHex(ton);
    for (const wert of f.attributes.position.array) orte.push(wert);
    for (let i = 0; i < f.attributes.position.count; i++) farben.push(farbe.r, farbe.g, farbe.b);
  }
  const ganz = new THREE.BufferGeometry();
  ganz.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  ganz.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  ganz.computeVertexNormals(); // ohne gemeinsame Ecken ergibt das kantige Flächen
  return ganz;
}

/** schnee: Farbe der Schneedecke auf den Ästen, ohne Angabe keine */
export function tanne(toene = [0x35692f, 0x3f7836, 0x4b873e], schnee) {
  const teile = [{ form: new THREE.CylinderGeometry(0.16, 0.24, 1.1, 5).translate(0, 0.45, 0), ton: 0x6b4528 }];
  [[1.25, 1.7, 1.65], [1.0, 1.5, 2.6], [0.7, 1.4, 3.5]].forEach(([r, h, y], i) => {
    const kegel = (mass, hoch) => new THREE.ConeGeometry(r * mass, h * mass, 7).rotateY(i * 0.5).translate(0, y + h * (1 - mass) / 2 + hoch, 0);
    teile.push({ form: kegel(1, 0), ton: toene[i] });
    if (schnee) teile.push({ form: kegel(0.8, 0.07), ton: schnee });
  });
  return vereinen(teile);
}

/** Baum mit runder Krone aus mehreren Ballen. toene: hell und dunkel */
export function laubbaum(zufall, [hell, dunkel]) {
  const ballen = (r, x, y, z, ton, fein = 0) => ({ form: verbeulen(new THREE.IcosahedronGeometry(r, fein), r * 0.22, zufall).translate(x, y, z), ton });
  return vereinen([
    { form: new THREE.CylinderGeometry(0.13, 0.22, 1.9, 5).translate(0, 0.85, 0), ton: 0x5d412a },
    ballen(1.05, 0, 2.7, 0, hell, 1),
    ballen(0.78, 0.75, 2.2, 0.25, dunkel), ballen(0.75, -0.7, 2.25, 0.3, hell), ballen(0.72, 0.05, 2.15, -0.75, dunkel),
  ]);
}

/** Baum ohne Blätter. */
export function kahlbaum() {
  const ast = (hoch, dreh, kipp, lang, dick) => ({
    form: new THREE.CylinderGeometry(dick * 0.35, dick, lang, 4).translate(0, lang / 2, 0).rotateZ(kipp).rotateY(dreh).translate(0, hoch, 0), ton: 0x4f4338,
  });
  return vereinen([
    { form: new THREE.CylinderGeometry(0.1, 0.26, 2.6, 5).translate(0, 1.2, 0), ton: 0x463a30 },
    ast(2.4, 0.4, 0.25, 1.5, 0.1), ast(2.3, 3.3, 0.5, 1.4, 0.1), ast(1.7, 1.7, 0.95, 1.5, 0.11), ast(1.5, 4.4, 1, 1.3, 0.1),
    ast(2, 5.4, 0.8, 1.2, 0.09), ast(1.2, 2.8, 1.1, 0.9, 0.08),
  ]);
}

/** Gedrungene Föhre mit flachen Kronen. */
export function foehre(zufall) {
  const krone = (r, x, y, z, ton) => ({ form: verbeulen(new THREE.IcosahedronGeometry(r, 0), r * 0.3, zufall).scale(1, 0.5, 1).translate(x, y, z), ton });
  const stamm = (lang, kipp, x, y) => ({ form: new THREE.CylinderGeometry(0.1, 0.18, lang, 5).translate(0, lang / 2, 0).rotateZ(kipp).translate(x, y, 0), ton: 0x6d4a32 });
  return vereinen([
    stamm(1.5, 0.22, 0, 0), stamm(1.3, -0.5, -0.3, 1.3), stamm(0.9, 0.9, -0.2, 1.1),
    krone(1, 0.4, 2.6, 0, 0x55753a), krone(0.75, -1, 1.9, 0.2, 0x4b6a34), krone(0.6, 0, 2, -0.6, 0x5f7f40),
  ]);
}

/** Verschiebt Ecken leicht. Gleiche Ecken wandern gemeinsam, damit keine Risse entstehen. */
export function verbeulen(form, mass, zufall) {
  const ort = form.attributes.position, gemerkt = new Map();
  for (let i = 0; i < ort.count; i++) {
    const name = [ort.getX(i), ort.getY(i), ort.getZ(i)].map((w) => w.toFixed(3)).join();
    if (!gemerkt.has(name)) gemerkt.set(name, [0, 0, 0].map(() => (zufall() - 0.5) * mass));
    const [x, y, z] = gemerkt.get(name);
    ort.setXYZ(i, ort.getX(i) + x, ort.getY(i) + y, ort.getZ(i) + z);
  }
  return form;
}

export function felsblock(zufall, ton = 0xffffff) {
  return vereinen([{ form: verbeulen(new THREE.IcosahedronGeometry(1, 0), 0.5, zufall), ton }]);
}

export function felspfeiler(zufall, ton = 0xffffff) {
  const form = new THREE.CylinderGeometry(0.72, 1.05, 1, 6, 2).translate(0, 0.5, 0);
  return vereinen([{ form: verbeulen(form, 0.3, zufall), ton }]);
}

/** Pfeiler aus Gesteinsschichten, eine Farbe pro Schicht. */
export function schichtpfeiler(zufall, toene) {
  const n = 6;
  return vereinen(Array.from({ length: n }, (_, i) => {
    const r = 1.06 - i * 0.05 + (zufall() - 0.5) * 0.14;
    return { form: verbeulen(new THREE.CylinderGeometry(r - 0.04, r, 1.04 / n, 6), 0.07, zufall).translate(0, (i + 0.5) / n, 0), ton: toene[i % toene.length] };
  }));
}

/** Färbt alles, was nach oben schaut, zum Beispiel mit Schnee. */
export function bedecke(form, ton) {
  const { normal, color } = form.attributes, farbe = new THREE.Color(ton);
  for (let i = 0; i < normal.count; i++) if (normal.getY(i) > 0.6) color.setXYZ(i, farbe.r, farbe.g, farbe.b);
  return form;
}

export function grasbueschel(ton = 0x6f9a3a) {
  const halm = (x, z, h, kipp) => ({
    form: new THREE.ConeGeometry(0.07, h, 3).translate(0, h / 2, 0).rotateZ(kipp).translate(x, 0, z), ton,
  });
  return vereinen([halm(0, 0, 0.6, 0), halm(0.14, 0.05, 0.45, -0.35), halm(-0.13, 0.08, 0.42, 0.35)]);
}

/**
 * Zeichnet eine Form an vielen Stellen in einem Durchgang.
 * stellen: [{ x, y, z, drehung, breite, hoehe, tiefe, ton, kippX, kippZ }]
 */
export function vielfach(form, stellen, { schatten = true } = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: !!form.attributes.color });
  const netz = new THREE.InstancedMesh(form, material, stellen.length);
  const ding = new THREE.Object3D(), farbe = new THREE.Color();
  ding.rotation.order = 'YXZ';
  stellen.forEach((s, i) => {
    ding.position.set(s.x, s.y, s.z);
    ding.rotation.set(s.kippX ?? 0, s.drehung ?? 0, s.kippZ ?? 0);
    ding.scale.set(s.breite ?? 1, s.hoehe ?? 1, s.tiefe ?? s.breite ?? 1);
    ding.updateMatrix();
    netz.setMatrixAt(i, ding.matrix);
    netz.setColorAt(i, farbe.setHex(s.ton ?? 0xffffff));
  });
  netz.castShadow = schatten;
  netz.receiveShadow = true;
  netz.computeBoundingSphere();
  return netz;
}

/** Holzbrücke entlang der x-Achse, leicht gewölbt. */
export function bruecke({ x, z, laenge, breite }) {
  const balken = [];
  const bogen = (t) => 0.12 + 0.55 * Math.sin(Math.PI * t);
  const bretter = 15;
  for (let i = 0; i < bretter; i++) {
    const t = (i + 0.5) / bretter;
    balken.push({
      x: x + (t - 0.5) * laenge, y: bogen(t), z, breite: laenge / bretter - 0.06, hoehe: 0.16, tiefe: breite,
      kippZ: Math.atan((bogen(t + 0.01) - bogen(t - 0.01)) / (0.02 * laenge)), ton: i % 3 ? 0x9a6a3e : 0x86582f,
    });
  }
  for (const seite of [-1, 1]) {
    const rand = z + seite * (breite / 2 - 0.12);
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      balken.push({ x: x + (t - 0.5) * laenge * 0.96, y: bogen(t) + 0.45, z: rand, breite: 0.2, hoehe: 1.1, tiefe: 0.2, ton: 0x6f4726 });
      if (i === 4) continue;
      const a = bogen(t), b = bogen(t + 0.25), stueck = laenge * 0.24;
      balken.push({
        x: x + (t + 0.125 - 0.5) * laenge * 0.96, y: (a + b) / 2 + 0.88, z: rand,
        breite: Math.hypot(stueck, b - a) + 0.1, hoehe: 0.13, tiefe: 0.13, kippZ: Math.atan2(b - a, stueck), ton: 0x86582f,
      });
    }
  }
  return vielfach(new THREE.BoxGeometry(1, 1, 1), balken);
}
