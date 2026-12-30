// Gebäude in drei Stufen, nach den Vorlagen in 03_Daten\Entwurf nachgebaut.
// Jedes Gebäude ist eine einzige Form, Mitte bei 0/0, Vorderseite Richtung +z.
import * as THREE from './three.module.min.js';
import { vereinen, verbeulen } from './modelle.js';
import { zufallsquelle } from './karte.js';

const HOLZ = 0x9a6a3e, HOLZ_DUNKEL = 0x6f4726, HOLZ_HELL = 0xb98a55, STAMM = 0xa9753f;
const STEIN = 0xa39d93, STEIN_DUNKEL = 0x857f77, PUTZ = 0xd9cdb4;
const ZIEGEL = [0xb0523e, 0xb95c46, 0xa54a37], BLAU = 0x2f6fb5, GLAS = 0x33424c;
const GOLD = 0xd6a53c, EISEN = 0x8b9196, KORN = 0xd9ab3e, ERDE = 0x9b7f58, LAUB = 0x5d8f3a, BLUETE = 0xd0452f;

/** Sammelt Teile und fügt sie am Schluss zusammen. */
export class Bausatz {
  teile = [];

  form(form, ton) { this.teile.push({ form, ton }); return this; }

  /** Quader, y ist die Unterkante. */
  kasten(b, h, t, x, y, z, ton) { return this.form(new THREE.BoxGeometry(b, h, t).translate(x, y + h / 2, z), ton); }

  /** Liegender oder stehender Rundstab, x/y/z ist die Mitte. */
  stab(r, l, achse, x, y, z, ton, ecken = 6) {
    const f = new THREE.CylinderGeometry(r, r, l, ecken);
    if (achse === 'x') f.rotateZ(Math.PI / 2); else if (achse === 'z') f.rotateX(Math.PI / 2);
    return this.form(f.translate(x, y, z), ton);
  }

  /** Balken von einem Punkt zum anderen. */
  strebe(a, b, dick, ton) {
    const von = new THREE.Vector3(...a), bis = new THREE.Vector3(...b), weg = bis.clone().sub(von);
    const f = new THREE.BoxGeometry(dick, weg.length(), dick);
    f.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), weg.clone().normalize()));
    return this.form(f.translate(...von.add(bis).multiplyScalar(0.5)), ton);
  }

  dazu(anderer, { x = 0, y = 0, z = 0, drehung = 0 } = {}) {
    for (const teil of anderer.teile) this.teile.push({ ...teil, form: teil.form.rotateY(drehung).translate(x, y, z) });
    return this;
  }

  skaliere(faktor) { for (const { form } of this.teile) form.scale(faktor, faktor, faktor); return this; }

  /** Satteldach, First entlang x. b und t sind die Masse des Hauses darunter. */
  dach(b, t, y, h, { ueber = 0.4, reihen = 4, giebel = HOLZ } = {}) {
    const steigung = h / (t / 2), halb = t / 2 + ueber, unten = y - steigung * ueber, hoch = h + steigung * ueber;
    const winkel = Math.atan(steigung), lang = Math.hypot(halb, hoch), breit = b + 2 * ueber;
    const stuecke = Math.max(3, Math.round(breit / 0.95));
    const dreieck = new THREE.Shape([new THREE.Vector2(-t / 2, 0), new THREE.Vector2(t / 2, 0), new THREE.Vector2(0, h)]);
    this.form(new THREE.ExtrudeGeometry(dreieck, { depth: b, bevelEnabled: false }).translate(0, 0, -b / 2).rotateY(Math.PI / 2).translate(0, y, 0), giebel);
    for (const seite of [-1, 1]) {
      for (let r = 0; r < reihen; r++) {
        const f = (r + 0.5) / reihen;
        for (let s = 0; s < stuecke; s++) {
          this.form(new THREE.BoxGeometry(breit / stuecke, 0.13, (lang / reihen) * 1.18)
            .rotateX(seite * (winkel - 0.07)).translate((s + 0.5) / stuecke * breit - breit / 2, unten + hoch * f + 0.15, seite * halb * (1 - f)),
          ZIEGEL[(r * 2 + s * 5 + (seite > 0 ? 1 : 0)) % 3]);
        }
      }
      for (const x of [-breit / 2, breit / 2]) {
        this.form(new THREE.BoxGeometry(0.13, 0.24, lang + 0.1).rotateX(seite * winkel).translate(x, unten + hoch / 2 + 0.12, seite * halb / 2), HOLZ_HELL);
      }
    }
    return this.kasten(breit + 0.12, 0.2, 0.26, 0, unten + hoch + 0.1, 0, HOLZ_HELL);
  }

  /** Stockwerke übereinander, gibt die Höhe der Mauerkrone zurück. */
  stoecke(b, t, liste) {
    let y = 0;
    for (const [art, h] of liste) {
      if (art === 'stein') this.kasten(b + 0.16, h, t + 0.16, 0, y, 0, STEIN);
      if (art === 'putz') {
        this.kasten(b, h, t, 0, y, 0, PUTZ);
        for (const x of [-1, 1]) for (const z of [-1, 1]) this.kasten(0.34, h, 0.34, x * (b / 2 - 0.1), y, z * (t / 2 - 0.1), STEIN);
        this.kasten(b + 0.3, 0.14, t + 0.3, 0, y + h - 0.14, 0, HOLZ_DUNKEL);
      }
      if (art === 'holz') {
        this.kasten(b - 0.1, h, t - 0.1, 0, y, 0, HOLZ);
        const n = Math.round(h / 0.32), r = h / n / 2;
        for (let i = 0; i < n; i++) {
          const m = y + (i + 0.5) * h / n;
          for (const s of [-1, 1]) {
            this.stab(r, b + 0.36, 'x', 0, m, s * t / 2, i % 2 ? STAMM : HOLZ);
            this.stab(r, t + 0.36, 'z', s * b / 2, m, 0, i % 2 ? HOLZ : STAMM);
          }
        }
      }
      y += h;
    }
    return y;
  }

  /** Fenster auf der Vorderseite (z) oder an der Seite (x). */
  fenster(x, y, z, { seite = false, laeden = false, blumen = false } = {}) {
    const f = new Bausatz();
    f.kasten(0.6, 0.68, 0.12, 0, 0, 0, HOLZ_DUNKEL).kasten(0.42, 0.5, 0.16, 0, 0.09, 0, GLAS).kasten(0.05, 0.5, 0.18, 0, 0.09, 0, HOLZ_DUNKEL);
    if (laeden) f.kasten(0.22, 0.64, 0.1, -0.42, 0.02, 0, BLAU).kasten(0.22, 0.64, 0.1, 0.42, 0.02, 0, BLAU);
    if (blumen) f.kasten(0.7, 0.16, 0.24, 0, -0.18, 0.1, HOLZ).kasten(0.62, 0.12, 0.2, 0, -0.03, 0.1, LAUB).kasten(0.16, 0.1, 0.16, -0.16, 0.06, 0.12, BLUETE).kasten(0.16, 0.1, 0.16, 0.18, 0.06, 0.12, BLAU);
    return this.dazu(f, { x, y, z, drehung: seite ? Math.sign(x) * Math.PI / 2 : 0 });
  }

  tuer(x, y, z, b = 0.75, h = 1.25) {
    return this.kasten(b + 0.24, h + 0.12, 0.14, x, y, z, HOLZ_DUNKEL).kasten(b, h, 0.2, x, y, z, HOLZ)
      .kasten(b, 0.07, 0.22, x, y + h * 0.25, z, EISEN).kasten(b, 0.07, 0.22, x, y + h * 0.75, z, EISEN)
      .kasten(b + 0.6, 0.16, 0.6, x, 0, z + 0.3, STEIN);
  }

  kamin(x, y, z, h) {
    this.kasten(0.5, h, 0.5, x, y, z, STEIN).kasten(0.64, 0.18, 0.64, x, y + h, z, STEIN_DUNKEL);
    this.teile.at(-1).kamin = true;
    return this;
  }

  banner(x, y, z, h = 0.9) { return this.kasten(0.34, h, 0.05, x, y, z, BLAU).kasten(0.42, 0.07, 0.08, x, y + h, z, GOLD); }

  fahne(x, y, z, h = 1.2) {
    this.stab(0.05, h, 'y', x, y + h / 2, z, HOLZ_DUNKEL);
    const tuch = new THREE.Shape([[0, 0], [0.95, 0.06], [0.7, 0.24], [0.95, 0.42], [0, 0.48]].map((p) => new THREE.Vector2(...p)));
    return this.form(new THREE.ExtrudeGeometry(tuch, { depth: 0.05, bevelEnabled: false }).translate(x, y + h - 0.52, z), BLAU);
  }

  balkon(x, y, z, b) {
    this.kasten(b, 0.12, 0.6, x, y, z + 0.3, HOLZ_DUNKEL).kasten(b, 0.1, 0.1, x, y + 0.56, z + 0.55, HOLZ_HELL);
    const n = Math.round(b / 0.3);
    for (let i = 0; i <= n; i++) this.kasten(0.08, 0.5, 0.08, x - b / 2 + 0.05 + i * (b - 0.1) / n, y + 0.1, z + 0.55, HOLZ_HELL);
    return this;
  }

  /** Holzstapel, Stämme zeigen nach vorne. */
  stapel(x, z, lagen, l = 1.1) {
    const r = 0.15;
    for (let i = 0; i < lagen; i++) {
      for (let k = 0; k < lagen - i; k++) {
        this.stab(r, l, 'z', x + (k - (lagen - i - 1) / 2) * r * 2, r + i * r * 1.75, z, HOLZ_DUNKEL)
          .stab(r * 0.8, l + 0.03, 'z', x + (k - (lagen - i - 1) / 2) * r * 2, r + i * r * 1.75, z, HOLZ_HELL);
      }
    }
    return this;
  }

  /** Eine einzige Form. userData.glas: nur die Scheiben, userData.kamine: Stellen, wo Rauch aufsteigt. */
  fertig() {
    const scheiben = this.teile.filter((t) => t.ton === GLAS).map(({ form, ton }) => ({ form: form.clone(), ton }));
    const kamine = this.teile.filter((t) => t.kamin).map(({ form }) => {
      form.computeBoundingBox();
      const oben = form.boundingBox.getCenter(new THREE.Vector3());
      return { x: oben.x, y: form.boundingBox.max.y + 0.1, z: oben.z };
    });
    const ganz = vereinen(this.teile);
    ganz.userData = { glas: scheiben.length ? vereinen(scheiben) : null, kamine };
    return ganz;
  }
}

// --- Die Gebäude ----------------------------------------------------------

function dorfzentrum(stufe) {
  const s = new Bausatz(), b = [5.8, 6, 6.2][stufe - 1], t = [3.8, 3.9, 4][stufe - 1];
  const y = s.stoecke(b, t, [['stein', 0.45], ['putz', 1.3], ...(stufe > 1 ? [['holz', 1.3]] : [])]);
  const hoch = 1.9, vorn = t / 2 + 0.05;
  s.dach(b, t, y, hoch, { reihen: 5 });
  // Quergiebel mit Eingang
  const quer = new Bausatz(), qb = 1.7, qt = 2.1, qy = quer.stoecke(qb, qt, [['stein', 0.45], ['putz', 1.3], ...(stufe > 1 ? [['holz', 1.3]] : [])]);
  quer.dach(qb, qt, qy, 1.2, { reihen: 3 });
  s.dazu(quer, { z: t / 2 + 0.35, drehung: Math.PI / 2 });
  const front = t / 2 + 0.35 + qb / 2 + 0.06;
  s.tuer(0, 0.12, front, 0.85, 1.35);
  if (stufe > 1) s.fenster(0, 2.1, front + 0.12);
  if (stufe > 2) s.balkon(0, 1.72, front, 1.9).banner(-0.85, 0.75, front + 0.1).banner(0.85, 0.75, front + 0.1);
  for (const x of [-b / 2 + 0.75, b / 2 - 0.75]) {
    s.fenster(x, 0.75, vorn, { laeden: stufe > 1 });
    if (stufe > 1) s.fenster(x, 2.15, vorn + 0.14, { blumen: stufe > 2 });
  }
  for (const x of [-b / 2 - 0.03, b / 2 + 0.03]) s.fenster(x, 0.75, 0, { seite: true });
  // Glockenturm
  const ty = y + hoch - 0.7, k = 0.62;
  s.kasten(1.6, 0.9, 1.6, 0, ty, 0, HOLZ);
  for (const x of [-k, k]) for (const z of [-k, k]) s.kasten(0.18, 1.3, 0.18, x, ty + 0.9, z, HOLZ_DUNKEL);
  s.form(new THREE.CylinderGeometry(0.16, 0.42, 0.6, 8).translate(0, ty + 1.55, 0), GOLD);
  s.kasten(1.5, 0.14, 1.5, 0, ty + 2.2, 0, HOLZ_DUNKEL);
  s.form(new THREE.ConeGeometry(1.35, 1.5, 4).rotateY(Math.PI / 4).translate(0, ty + 3.05, 0), ZIEGEL[0]);
  return s.fahne(0, ty + 3.7, 0, 1.1).skaliere(1.06);
}

function wohnhaus(stufe) {
  // Giebel nach vorne: erst entlang x bauen, dann drehen
  const s = new Bausatz(), haus = new Bausatz(), tief = [2.4, 2.6, 2.8][stufe - 1], breit = [2.3, 2.6, 2.8][stufe - 1];
  const y = haus.stoecke(tief, breit, stufe === 1 ? [['stein', 0.35], ['holz', 1.3]] : [['stein', 0.35], ['putz', 1.1], ['holz', 1.1]]);
  haus.dach(tief, breit, y, 1.3);
  s.dazu(haus, { drehung: Math.PI / 2 }).kamin(-0.65, y + 0.3, -0.5, 1.2);
  const vorn = tief / 2 + 0.05, w = breit / 2 + 0.04;
  s.tuer(0, 0.1, vorn + (stufe === 1 ? 0.14 : 0), 0.65, 1.1);
  if (stufe === 1) s.fenster(w + 0.14, 0.7, 0.2, { seite: true }).fenster(-w - 0.14, 0.7, 0.2, { seite: true });
  else {
    for (const x of [-0.85, 0.85]) s.fenster(x, 0.6, vorn, { laeden: stufe > 2 }).fenster(x, 1.72, vorn + 0.14, { blumen: stufe > 2 });
    s.fenster(w, 0.6, 0, { seite: true, laeden: true }).fenster(-w, 0.6, 0, { seite: true, laeden: true });
  }
  if (stufe > 2) s.balkon(0, 1.42, vorn + 0.08, 2.9).fenster(0, y + 0.15, vorn + 0.05);
  return s;
}

function holzfaeller(stufe) {
  const s = new Bausatz(), haus = new Bausatz(), b = [1.8, 2.1, 2.3][stufe - 1], t = [1.6, 1.7, 1.9][stufe - 1];
  const y = haus.stoecke(b, t, [['stein', 0.3], ['holz', stufe > 2 ? 1.6 : 1.2]]);
  haus.dach(b, t, y, 1, { reihen: 3, ueber: 0.3 });
  haus.tuer(0.3, 0.1, t / 2 + 0.17, 0.55, 1).fenster(-0.5, 0.65, t / 2 + 0.17);
  if (stufe > 1) haus.kamin(0.55, y + 0.2, -0.25, 1);
  haus.banner(0.86, 0.75, t / 2 + 0.22, 0.45);
  s.dazu(haus, { x: 0.45, z: -0.7 });
  // Unterstand links
  const ux = 0.45 - b / 2 - 0.75;
  for (const z of [-1.4, 0]) s.kasten(0.14, 1.1, 0.14, ux - 0.4, 0, z, HOLZ_DUNKEL);
  s.form(new THREE.BoxGeometry(1.25, 0.1, 1.9).rotateZ(0.42).translate(ux + 0.02, 1.32, -0.7), HOLZ_HELL);
  s.stapel(ux + 0.08, -0.7, 2 + Math.min(stufe, 2) - 1, 1.3);
  // Hackstock mit Axt, Holzstapel vor dem Haus
  s.stab(0.26, 0.42, 'y', -0.75, 0.21, 0.95, HOLZ_DUNKEL, 8).stab(0.22, 0.44, 'y', -0.75, 0.22, 0.95, HOLZ_HELL, 8);
  s.strebe([-0.75, 0.42, 0.95], [-0.4, 0.95, 0.95], 0.06, HOLZ).kasten(0.1, 0.24, 0.2, -0.72, 0.4, 0.95, EISEN);
  s.stapel(1.1, 1.1, 1 + stufe, 1);
  if (stufe > 2) s.stapel(0.1, 1.35, 2, 0.8);
  return s;
}

function steinbruch(stufe) {
  const s = new Bausatz(), zufall = zufallsquelle(41);
  const fels = (x, z, b, h, ton) => s.form(verbeulen(new THREE.CylinderGeometry(0.62, 1, 1, 7, 2).translate(0, 0.5, 0), 0.22, zufall)
    .scale(b, h, b * 0.9).rotateY(zufall() * 6).translate(x, -0.05, z), ton);
  fels(-0.6, -1.2, 1.55, 2.2 + stufe * 0.35, 0x9c968c); fels(-1.7, -0.4, 1.05, 1.7, 0xa8a196); fels(0.8, -1.5, 1.15, 1.9, 0x8d8982);
  fels(-1.5, 0.8, 0.8, 0.9, 0xb0a79a); fels(1.9, -1.6, 0.75, 1.1, 0xa8a196);
  for (let i = 0; i < 4; i++) s.kasten(0.9, 0.3 * (4 - i), 0.32, -0.35, 0, 0.1 + i * 0.3, i % 2 ? STEIN : STEIN_DUNKEL);
  const quader = (x, z, lagen) => {
    for (let y = 0; y < lagen; y++) for (let k = 0; k < lagen - y; k++) s.kasten(0.44, 0.32, 0.5, x + (k - (lagen - y - 1) / 2) * 0.47, y * 0.33, z, (k + y) % 2 ? STEIN : 0xb4ada2);
  };
  quader(-0.5, 2, 1 + stufe);
  // Schubkarre
  s.kasten(0.6, 0.26, 0.42, 1.1, 0.24, 2, HOLZ).stab(0.16, 0.1, 'z', 0.7, 0.16, 2, HOLZ_DUNKEL, 8).strebe([1.3, 0.3, 1.85], [1.85, 0.42, 1.85], 0.06, HOLZ_DUNKEL).strebe([1.3, 0.3, 2.15], [1.85, 0.42, 2.15], 0.06, HOLZ_DUNKEL);
  if (stufe > 1) { // Kran
    s.strebe([0.6, 0, 0], [0.6, 3.7, -0.3], 0.2, HOLZ_DUNKEL).strebe([-0.1, 1.9, -0.9], [0.6, 3.1, -0.3], 0.14, HOLZ).strebe([0.6, 3, -0.3], [2, 4.1, 0.7], 0.17, HOLZ)
      .strebe([0.6, 3.6, -0.3], [2, 4.1, 0.7], 0.08, HOLZ_DUNKEL).strebe([2, 4.1, 0.7], [2, 2.1, 0.7], 0.04, 0x4a3a2c).kasten(0.5, 0.42, 0.5, 2, 1.7, 0.7, STEIN).banner(0.6, 1.3, 0.12, 0.7);
  }
  if (stufe > 2) { // Unterstand
    const h = new Bausatz();
    for (const x of [-0.7, 0.7]) for (const z of [-0.5, 0.5]) h.kasten(0.13, 1.2, 0.13, x, 0, z, HOLZ_DUNKEL);
    h.dach(1.5, 1.2, 1.2, 0.5, { reihen: 2, ueber: 0.2 }).kasten(0.4, 0.4, 0.4, -0.35, 0, 0, HOLZ);
    s.dazu(h, { x: 2.05, z: -0.35 });
    quader(-1.9, 2.1, 2);
  }
  return s;
}

function bauernhof(stufe) {
  const s = new Bausatz(), haus = new Bausatz(), b = [2.4, 2.7, 3][stufe - 1], t = [1.9, 2, 2.2][stufe - 1];
  const y = haus.stoecke(b, t, [['stein', 0.5], ['holz', [1.1, 1.3, 1.6][stufe - 1]]]);
  haus.dach(b, t, y, 1.35).tuer(0.35, 0.1, t / 2 + 0.17, 0.9, 1.15).fenster(-0.75, 0.8, t / 2 + 0.17, { laeden: stufe > 1 });
  haus.strebe([-b / 2 - 0.55, 0, 0.35], [-b / 2 - 0.12, y + 0.3, 0.35], 0.07, HOLZ_HELL).strebe([-b / 2 - 0.55, 0, -0.05], [-b / 2 - 0.12, y + 0.3, -0.05], 0.07, HOLZ_HELL);
  for (let i = 1; i < 5; i++) haus.stab(0.03, 0.4, 'z', -b / 2 - 0.55 + i * 0.09, i * (y + 0.3) / 5, 0.15, HOLZ_HELL);
  s.dazu(haus, { x: -0.6, z: -1.35 });
  // Kornfeld mit Zaun
  const fb = [3, 4, 5][stufe - 1], ft = 2.1, fx = 2.6 - fb / 2, fz = 1.55;
  s.kasten(fb, 0.08, ft, fx, 0, fz, ERDE);
  const zufall = zufallsquelle(12), nx = Math.round(fb / 0.36), nz = 5;
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      const h = 0.62 + zufall() * 0.25;
      s.form(new THREE.ConeGeometry(0.17, h, 4).rotateY(zufall() * 3).translate(fx - fb / 2 + (i + 0.5) * fb / nx, h / 2 + 0.05, fz - ft / 2 + (k + 0.6) * ft / (nz + 0.2)), zufall() < 0.5 ? KORN : 0xc9973a);
    }
  }
  const x0 = fx - fb / 2 - 0.1, x1 = fx + fb / 2 + 0.1, z0 = fz - ft / 2 - 0.1, z1 = fz + ft / 2 + 0.1;
  for (const h of [0.28, 0.55]) s.kasten(x1 - x0, 0.08, 0.06, fx, h, z1, HOLZ).kasten(0.06, 0.08, z1 - z0, x0, h, fz, HOLZ).kasten(0.06, 0.08, z1 - z0, x1, h, fz, HOLZ);
  const pfosten = Math.round(fb / 0.9);
  for (let i = 0; i <= pfosten; i++) s.kasten(0.13, 0.75, 0.13, x0 + i * (x1 - x0) / pfosten, 0, z1, HOLZ_DUNKEL);
  for (const x of [x0, x1]) s.kasten(0.13, 0.75, 0.13, x, 0, z0, HOLZ_DUNKEL);
  // Strohballen
  for (let i = 0; i < stufe; i++) s.stab(0.32, 0.6, 'x', 1.75, 0.32 + (i > 1 ? 0.55 : 0), -0.5 - (i % 2) * 0.68 - (i > 1 ? 0.34 : 0), KORN, 9);
  return s;
}

function kaserne(stufe) {
  const s = new Bausatz(), b = [4, 4.4, 4.6][stufe - 1], t = [2.6, 2.8, 2.9][stufe - 1];
  const ober = stufe > 1 ? [['putz', 1.2]] : [];
  const y = s.stoecke(b, t, [['stein', 1.4], ...ober]);
  s.dach(b, t, y, 1.7, { reihen: 5 });
  const quer = new Bausatz(), qy = quer.stoecke(1.2, 1.9, [['stein', 1.6], ...ober]);
  quer.dach(1.2, 1.9, qy, 1.1, { reihen: 3 });
  s.dazu(quer, { z: t / 2 + 0.2, drehung: Math.PI / 2 });
  const front = t / 2 + 0.92, vorn = t / 2 + 0.1;
  s.tuer(0, 0.1, front, 0.85, 1.25).banner(-0.72, 0.6, front + 0.02, 0.8).banner(0.72, 0.6, front + 0.02, 0.8);
  for (const x of [-b / 2 + 0.6, b / 2 - 0.6]) { s.fenster(x, 0.55, vorn); if (stufe > 1) s.fenster(x, 1.75, vorn - 0.05); }
  for (const x of [-b / 2 - 0.1, b / 2 + 0.1]) s.fenster(x, 0.55, 0, { seite: true });
  if (stufe > 1) s.fenster(0, 1.85, front - 0.06);
  if (stufe > 2) s.fahne(-b / 2 + 0.3, y + 1.5, 0, 1.6).fahne(b / 2 - 0.3, y + 1.5, 0, 1.6);
  // Übungspuppe und Schwertständer
  s.stab(0.06, 1.1, 'y', -1.7, 0.55, 2.25, HOLZ_DUNKEL).kasten(0.42, 0.55, 0.28, -1.7, 0.55, 2.25, KORN).kasten(0.9, 0.09, 0.09, -1.7, 0.9, 2.25, HOLZ).form(new THREE.IcosahedronGeometry(0.17, 0).translate(-1.7, 1.28, 2.25), KORN);
  s.kasten(1.1, 0.09, 0.09, 1.65, 0.6, 2.25, HOLZ_DUNKEL);
  for (const x of [1.15, 2.15]) s.kasten(0.1, 0.75, 0.1, x, 0, 2.25, HOLZ_DUNKEL);
  for (let i = 0; i < 1 + stufe; i++) s.strebe([1.35 + i * 0.2, 0.05, 2.45], [1.35 + i * 0.2, 1.05, 2.2], 0.06, EISEN);
  return s;
}

function wachturm(stufe) {
  const s = new Bausatz(), sockel = [0.4, 1.3, 1.9][stufe - 1], h = [2.6, 2.7, 3.2][stufe - 1];
  s.form(new THREE.CylinderGeometry(1.35, 1.75, sockel, 4).rotateY(Math.PI / 4).translate(0, sockel / 2, 0), stufe > 1 ? STEIN : STEIN_DUNKEL);
  if (stufe > 1) for (const x of [-1, 1]) for (const z of [-1, 1]) s.kasten(0.4, sockel * 0.9, 0.4, x * 1.02, 0, z * 1.02, STEIN_DUNKEL);
  const u = 0.85, o = 0.7, oben = sockel + h;
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.strebe([x * u, sockel, z * u], [x * o, oben + 1.35, z * o], 0.18, HOLZ_DUNKEL);
  for (const z of [-1, 1]) {
    s.strebe([-u, sockel + 0.1, z * u], [o, oben - 0.1, z * o], 0.1, HOLZ).strebe([u, sockel + 0.1, z * u], [-o, oben - 0.1, z * o], 0.1, HOLZ);
    s.strebe([z * u, sockel + 0.1, -u], [z * o, oben - 0.1, o], 0.1, HOLZ).strebe([z * u, sockel + 0.1, u], [z * o, oben - 0.1, -o], 0.1, HOLZ);
  }
  s.kasten(2.2, 0.16, 2.2, 0, oben, 0, HOLZ);
  for (const d of [-1, 1]) {
    s.kasten(2.2, 0.1, 0.1, 0, oben + 0.62, d * 1.05, HOLZ_HELL).kasten(0.1, 0.1, 2.2, d * 1.05, oben + 0.62, 0, HOLZ_HELL);
    for (let i = -3; i <= 3; i++) s.kasten(0.12, 0.55, 0.08, i * 0.34, oben + 0.14, d * 1.05, HOLZ).kasten(0.08, 0.55, 0.12, d * 1.05, oben + 0.14, i * 0.34, HOLZ);
  }
  s.form(new THREE.ConeGeometry(1.75, 1.35, 4).rotateY(Math.PI / 4).translate(0, oben + 2, 0), ZIEGEL[1]);
  s.strebe([-0.25, sockel, 1.05], [-0.25, oben, 0.85], 0.07, HOLZ_HELL).strebe([0.25, sockel, 1.05], [0.25, oben, 0.85], 0.07, HOLZ_HELL);
  for (let i = 1; i < 8; i++) s.kasten(0.5, 0.06, 0.06, 0, sockel + i * h / 8, 1.05 - i * 0.025, HOLZ_HELL);
  if (stufe > 1) s.banner(0, sockel * 0.25, 1.3, sockel * 0.55);
  return s.fahne(0, oben + 2.5, 0, stufe > 2 ? 1.4 : 1);
}

/** maske: wohin die Mauer weitergeht. 1 hinten, 2 rechts, 4 vorne, 8 links. */
function mauer(stufe, maske) {
  const s = new Bausatz(), arme = maske || 10;
  const pfahl = (x, z, y, h) => s.stab(0.16, h, 'y', x, y + h / 2, z, (Math.round((x + z) * 3) & 1) ? HOLZ : STAMM, 5)
    .form(new THREE.ConeGeometry(0.16, 0.3, 5).translate(x, y + h + 0.15, z), HOLZ_HELL);
  const h = [0, 1.7, 2.3][stufe - 1], d = [0, 0.8, 1][stufe - 1];
  if (stufe > 1) s.kasten(d + 0.15, h + 0.1, d + 0.15, 0, 0, 0, STEIN_DUNKEL);
  else pfahl(0, 0, 0, 1.7);
  for (const [bit, dx, dz] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]) {
    if (!(arme & bit)) continue;
    if (stufe === 1) {
      for (const w of [0.33, 0.67]) pfahl(dx * w, dz * w, 0, w < 0.5 ? 1.55 : 1.65);
      s.strebe([0, 1, 0], [dx, 1, dz], 0.13, HOLZ_DUNKEL);
      if (dx + dz > 0) pfahl(dx, dz, 0, 1.6);
      continue;
    }
    s.kasten(dx ? 1 : d, h, dz ? 1 : d, dx / 2, 0, dz / 2, STEIN);
    s.kasten(dx ? 1 : d + 0.14, 0.4, dz ? 1 : d + 0.14, dx / 2, 0, dz / 2, STEIN_DUNKEL);
    if (stufe === 2) for (const q of [-1, 1]) s.kasten(dx ? 0.5 : 0.22, 0.35, dz ? 0.5 : 0.22, dx * 0.55 + (dz ? q * 0.29 : 0), h, dz * 0.55 + (dx ? q * 0.29 : 0), STEIN);
    else {
      s.kasten(dx ? 1 : d + 0.2, 0.12, dz ? 1 : d + 0.2, dx / 2, h, dz / 2, HOLZ);
      for (const w of [0.3, 0.75]) for (const q of [-1, 1]) pfahl(dx * w + (dz ? q * 0.45 : 0), dz * w + (dx ? q * 0.45 : 0), h + 0.1, 0.55);
    }
  }
  return s;
}

const PLAENE = { dorfzentrum, wohnhaus, holzfaeller, steinbruch, bauernhof, kaserne, wachturm, mauer };
const fertige = new Map();

/** Form eines Gebäudes. Jede wird nur einmal gebaut. */
export function gebaeudeForm(art, stufe, maske = 0) {
  const name = `${art}/${stufe}/${maske}`;
  if (!fertige.has(name)) fertige.set(name, PLAENE[art](stufe, maske).fertig());
  return fertige.get(name);
}

/** Gerüst rund um eine Baustelle. */
export function geruest(groesse) {
  const name = `geruest/${groesse}`;
  if (!fertige.has(name)) {
    const s = new Bausatz(), r = groesse - 0.15, h = groesse === 1 ? 1.4 : 2.6, n = groesse === 1 ? 1 : 2;
    for (let i = 0; i <= n; i++) {
      const w = -r + i * 2 * r / n;
      for (const d of [-r, r]) s.kasten(0.12, h, 0.12, w, 0, d, HOLZ_HELL).kasten(0.12, h, 0.12, d, 0, w, HOLZ_HELL);
    }
    for (const y of [h * 0.45, h * 0.9]) for (const d of [-r, r]) s.kasten(2 * r, 0.09, 0.09, 0, y, d, HOLZ).kasten(0.09, 0.09, 2 * r, d, y, 0, HOLZ);
    fertige.set(name, s.fertig());
  }
  return fertige.get(name);
}
