// Rauch aus den Kaminen, Staub beim Bauen und Einstürzen, Funken im Kampf.
import * as THREE from './three.module.min.js';

const PLATZ = 260, KAMINE = 12; // mehr rauchen nicht gleichzeitig
const RAUCH = 0xd9d5cd, STAUB = [0xb9a688, 0xa39d93, 0xcbb898], TRUEMMER = [0x9a6a3e, 0x857f77, 0xb0523e], FUNKE = 0xffd27a;

export function baueEffekte(szene) {
  const netz = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), PLATZ);
  netz.frustumCulled = false;
  netz.count = 0;
  szene.add(netz);
  const matrix = new THREE.Matrix4(), farbe = new THREE.Color();
  let teile = [], seitRauch = 0;
  const streu = (w) => (Math.random() - 0.5) * 2 * w;

  /** zeit: Lebensdauer in Sekunden, wuchs: Grösse pro Sekunde, fall: Schwerkraft */
  const neu = (teil) => { if (teile.length < PLATZ) teile.push({ vx: 0, vy: 0, vz: 0, wuchs: 0, fall: 0, alter: 0, ...teil }); };

  function wolke(x, z, weite, anzahl, toene, kraft) {
    for (let i = 0; i < anzahl; i++) {
      const w = Math.random() * Math.PI * 2, c = Math.cos(w), s = Math.sin(w);
      neu({ x: x + c * weite, y: 0.3 + Math.random() * 0.6, z: z + s * weite, vx: c * kraft, vy: 0.6 + Math.random() * kraft, vz: s * kraft,
        zeit: 0.7 + Math.random() * 0.5, gross: 0.16 + Math.random() * 0.2, wuchs: 0.25, fall: 2, ton: toene[i % toene.length] });
    }
  }

  return {
    /** kamine: Stellen { x, y, z }, aus denen es raucht */
    zeige(dt, ereignisse, kamine) {
      seitRauch += dt;
      if (seitRauch > 0.5) {
        seitRauch = 0;
        for (const { x, y, z } of kamine.slice(0, KAMINE)) {
          neu({ x: x + streu(0.08), y, z: z + streu(0.08), vx: 0.25 + streu(0.08), vy: 0.75, vz: streu(0.1), zeit: 3, gross: 0.17, wuchs: 0.15, ton: RAUCH });
        }
      }
      for (const e of ereignisse) {
        if (e.was === 'fertig') wolke(e.x, e.z, e.groesse, 6 + e.groesse * 4, STAUB, 0.9);
        if (e.was === 'zerstoert') { wolke(e.x, e.z, e.groesse * 0.6, 8 + e.groesse * 5, STAUB, 1.6); wolke(e.x, e.z, e.groesse * 0.4, 5 + e.groesse * 3, TRUEMMER, 2.6); }
        if (e.was === 'hieb' && e.nah) {
          for (let i = 0; i < 3; i++) neu({ x: e.nach.x + streu(0.3), y: 1.4, z: e.nach.z + streu(0.3), vx: streu(2.2), vy: 1.5 + Math.random(), vz: streu(2.2), zeit: 0.3, gross: 0.07, fall: 8, ton: e.haus ? TRUEMMER[0] : FUNKE });
        }
      }
      teile = teile.filter((t) => (t.alter += dt) < t.zeit);
      teile.forEach((t, i) => {
        t.vy -= t.fall * dt;
        t.x += t.vx * dt; t.y = Math.max(0.05, t.y + t.vy * dt); t.z += t.vz * dt;
        const rest = 1 - t.alter / t.zeit, r = (t.gross + t.wuchs * t.alter) * Math.min(1, rest * 2.5); // schrumpft am Schluss weg
        netz.setMatrixAt(i, matrix.makeScale(r, r, r).setPosition(t.x, t.y, t.z));
        netz.setColorAt(i, farbe.setHex(t.ton));
      });
      netz.count = teile.length;
      netz.instanceMatrix.needsUpdate = true;
      if (netz.instanceColor) netz.instanceColor.needsUpdate = true;
    },
  };
}
