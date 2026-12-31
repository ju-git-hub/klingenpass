// Zeigt Pfeile im Flug und Lebensbalken über allem, was beschädigt ist.
import * as THREE from './three.module.min.js';
import { GEBAEUDE, KRIEGER } from './werte.js';
import { flaechenMitte } from './karte.js';
import { lebenVoll } from './logik.js';
import { raeuberLeben } from './kampf.js';

const PLATZ = 256, FLUGZEIT = 0.35; // Sekunden
const EIGEN = 0x6fb0ee, RAEUBERROT = 0xe0564a;

export function baueGefecht(szene, kamera) {
  const netz = (form, stoff, ordnung = 0) => {
    const n = new THREE.InstancedMesh(form, stoff, PLATZ);
    n.frustumCulled = false; n.count = 0; n.renderOrder = ordnung;
    szene.add(n);
    return n;
  };
  const flach = (color) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, fog: false });
  const tafel = new THREE.PlaneGeometry(1, 1);
  const leer = netz(tafel, flach(0x1d140d), 12), voll = netz(tafel, flach(0xffffff), 13);
  const pfeile = netz(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({ color: 0xf3e6cc }));

  const matrix = new THREE.Matrix4(), ort = new THREE.Vector3(), mass = new THREE.Vector3(), rechts = new THREE.Vector3();
  const vorher = new THREE.Vector3(), dreh = new THREE.Quaternion(), farbe = new THREE.Color(), VORNE = new THREE.Vector3(0, 0, 1);
  const flug = [];

  function balken(x, y, z, breite, anteil, ton) {
    if (leer.count >= PLATZ) return;
    const i = leer.count++, f = Math.max(0.02, anteil);
    voll.count = leer.count;
    leer.setMatrixAt(i, matrix.compose(ort.set(x, y, z), kamera.quaternion, mass.set(breite + 0.14, 0.34, 1)));
    ort.addScaledVector(rechts, -breite * (1 - f) / 2); // linksbündig
    voll.setMatrixAt(i, matrix.compose(ort, kamera.quaternion, mass.set(breite * f, 0.2, 1)));
    voll.setColorAt(i, farbe.setHex(ton));
  }

  return {
    zeige(spiel, dt, ereignisse) {
      rechts.set(1, 0, 0).applyQuaternion(kamera.quaternion);
      leer.count = voll.count = 0;
      for (const g of spiel.gebaeude) {
        const ganz = lebenVoll(g), n = GEBAEUDE[g.art].groesse;
        if (g.leben >= ganz - 0.5 || g.leben <= 0) continue;
        const { x, z } = flaechenMitte(g.spalte, g.zeile, n);
        balken(x, (n === 1 ? 2.6 : 4.6 + n * 0.6) + (g.bauRest > 0 ? 0.8 : 0), z, 0.8 + n * 0.7, g.leben / ganz, EIGEN);
      }
      const figur = (e, ganz, ton) => { if (e.leben < ganz - 0.5) balken(e.x, { reiter: 4.4, hauptmann: 4.6 }[e.art] ?? 2.7, e.z, e.art === 'hauptmann' ? 2.6 : 1.3, e.leben / ganz, ton); };
      for (const k of spiel.krieger) figur(k, KRIEGER[k.art].leben, EIGEN);
      for (const r of spiel.raeuber) figur(r, raeuberLeben(spiel, r.art), RAEUBERROT);
      for (const n of [leer, voll]) n.instanceMatrix.needsUpdate = true;
      if (voll.instanceColor) voll.instanceColor.needsUpdate = true;

      for (const e of ereignisse) if (e.was === 'pfeil' && flug.length < PLATZ) flug.push({ von: e.von, nach: e.nach, t: 0 });
      const stelle = ({ von, nach }, t) => ort.set(von.x + (nach.x - von.x) * t, von.y + (1.2 - von.y) * t + Math.sin(Math.PI * t) * 1.2, von.z + (nach.z - von.z) * t);
      for (let i = flug.length - 1; i >= 0; i--) if ((flug[i].t += dt / FLUGZEIT) >= 1) flug.splice(i, 1);
      flug.forEach((p, i) => {
        vorher.copy(stelle(p, p.t - 0.03));
        dreh.setFromUnitVectors(VORNE, vorher.subVectors(stelle(p, p.t), vorher).normalize());
        pfeile.setMatrixAt(i, matrix.compose(ort, dreh, mass.setScalar(1)));
      });
      pfeile.count = flug.length;
      pfeile.instanceMatrix.needsUpdate = true;
    },
  };
}
