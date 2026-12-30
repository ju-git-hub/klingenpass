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

export function tanne() {
  return vereinen([
    { form: new THREE.CylinderGeometry(0.16, 0.24, 1.1, 5).translate(0, 0.45, 0), ton: 0x6b4528 },
    { form: new THREE.ConeGeometry(1.25, 1.7, 7).translate(0, 1.65, 0), ton: 0x35692f },
    { form: new THREE.ConeGeometry(1.0, 1.5, 7).rotateY(0.5).translate(0, 2.6, 0), ton: 0x3f7836 },
    { form: new THREE.ConeGeometry(0.7, 1.4, 7).rotateY(1).translate(0, 3.5, 0), ton: 0x4b873e },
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

export function felsblock(zufall) {
  return vereinen([{ form: verbeulen(new THREE.IcosahedronGeometry(1, 0), 0.5, zufall), ton: 0xffffff }]);
}

export function felspfeiler(zufall) {
  const form = new THREE.CylinderGeometry(0.72, 1.05, 1, 6, 2).translate(0, 0.5, 0);
  return vereinen([{ form: verbeulen(form, 0.3, zufall), ton: 0xffffff }]);
}

export function grasbueschel() {
  const halm = (x, z, h, kipp) => ({
    form: new THREE.ConeGeometry(0.07, h, 3).translate(0, h / 2, 0).rotateZ(kipp).translate(x, 0, z), ton: 0x6f9a3a,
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
