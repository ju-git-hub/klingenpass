// Wegsuche im Tal. Reine Berechnung, ohne 3D-Darstellung.
// Das Tal ist in Zellen von 1 x 1 Einheit geteilt, ein Bauplatz hat also 2 x 2 Zellen.
import { GEBAEUDE, KARTE } from './werte.js';
import { BACH, BRUECKE, abstandZu, hinterRand, istHindernis } from './karte.js';

const LINKS = -50, HINTEN = -62, BREIT = 84, TIEF = 112;
// So viel teurer ist ein Schritt durch eigene Bauten. Krieger gehen aussen herum und nur
// durch eine Mauer, wenn das Dorf sonst ganz zu ist.
const DURCH_MAUER = 40, DURCH_HAUS = 400;

export const zelle = (x, z) => {
  const s = Math.floor(x - LINKS), r = Math.floor(z - HINTEN);
  return s < 0 || r < 0 || s >= BREIT || r >= TIEF ? -1 : r * BREIT + s;
};
const mitte = (i) => ({ x: LINKS + (i % BREIT) + 0.5, z: HINTEN + Math.floor(i / BREIT) + 0.5 });

export const imGebiet = (x, z) => zelle(x, z) >= 0;

/** Zellen, die man von der Brücke aus zu Fuss erreicht. */
const begehbar = [];
const begehbarIm = (level) => begehbar[level] ??= (() => {
  const offen = new Uint8Array(BREIT * TIEF), erreicht = new Uint8Array(BREIT * TIEF);
  for (let i = 0; i < offen.length; i++) {
    const { x, z } = mitte(i);
    const aufBruecke = Math.abs(x - BRUECKE.x) < BRUECKE.laenge / 2 && Math.abs(z - BRUECKE.z) < BRUECKE.breite / 2 - 0.4;
    offen[i] = hinterRand(x, z) < -1.6 && (aufBruecke || abstandZu(BACH, x, z) > 3.3) && !istHindernis(x, z, level, 0.4) ? 1 : 0;
  }
  const liste = [zelle(BRUECKE.x, BRUECKE.z)];
  erreicht[liste[0]] = 1;
  while (liste.length) {
    const i = liste.pop(), s = i % BREIT;
    for (const n of [i - BREIT, i + BREIT, s > 0 ? i - 1 : -1, s < BREIT - 1 ? i + 1 : -1]) {
      if (n >= 0 && n < offen.length && offen[n] && !erreicht[n]) { erreicht[n] = 1; liste.push(n); }
    }
  }
  return erreicht;
})();

/** karte: was ein Schritt in jede Zelle kostet. 0 heisst: kein Durchkommen, 1: freier Boden. wer: Id des Gebäudes dort oder 0. */
export function bauKarte(spiel) {
  const karte = Uint16Array.from(begehbarIm(spiel.level)), wer = new Int32Array(karte.length);
  for (const g of spiel.gebaeude) {
    const n = GEBAEUDE[g.art].groesse * KARTE.feld;
    const x0 = KARTE.linksX + g.spalte * KARTE.feld, z0 = KARTE.hintenZ + g.zeile * KARTE.feld;
    for (let z = z0; z < z0 + n; z++) {
      for (let x = x0; x < x0 + n; x++) {
        const i = zelle(x + 0.5, z + 0.5);
        if (i < 0 || !karte[i]) continue;
        karte[i] = g.art === 'mauer' ? DURCH_MAUER : DURCH_HAUS;
        wer[i] = g.id;
      }
    }
  }
  return { karte, wer };
}
export const kostenkarte = (spiel) => bauKarte(spiel).karte;

export function istFrei(karte, x, z) {
  const i = zelle(x, z);
  return i >= 0 && karte[i] === 1;
}

/** Freie Stelle, die am nächsten liegt. */
export function naechsteFreie(karte, x, z) {
  if (istFrei(karte, x, z)) return { x, z };
  let bester = null, kurz = Infinity;
  for (let i = 0; i < karte.length; i++) {
    if (karte[i] !== 1) continue;
    const m = mitte(i), d = (m.x - x) ** 2 + (m.z - z) ** 2;
    if (d < kurz) { kurz = d; bester = m; }
  }
  return bester;
}

/** Freie Sicht: Liegt zwischen zwei Punkten nur freier Boden? */
function gerade(karte, a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1); // fein genug, um keine Ecke zu schneiden
  for (let i = 0; i <= n; i++) if (!istFrei(karte, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false;
  return true;
}

/** Kürzeste Wege von überall her zu einem Ziel. Reicht damit für eine ganze Truppe. */
export const wegfeld = (karte, ziel) => ({ ...feldZu(karte, [ziel]), ziel });

/** Kürzeste Wege zum jeweils nächsten von mehreren Zielen { x, z, weit }. grenze: weiter weg wird nicht gesucht. */
export function feldZu(karte, ziele, grenze = Infinity) {
  const weit = new Float64Array(karte.length).fill(Infinity), naechste = new Int32Array(karte.length).fill(-1);
  const haufen = [];
  for (const { x, z, weit: anfang = 0 } of ziele) {
    const i = zelle(x, z);
    if (i >= 0 && anfang < weit[i]) { weit[i] = anfang; rein(haufen, [anfang, i]); }
  }
  while (haufen.length) {
    const [w, i] = nimmKleinsten(haufen);
    if (w > weit[i]) continue;
    const s = i % BREIT;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const n = i + dz * BREIT + dx;
        if ((!dx && !dz) || s + dx < 0 || s + dx >= BREIT || n < 0 || n >= karte.length || !karte[n]) continue;
        // Nicht schräg über Hausecken
        if (dx && dz && (karte[i + dx] !== 1 || karte[i + dz * BREIT] !== 1)) continue;
        const neu = w + (dx && dz ? Math.SQRT2 : 1) * (karte[n] + karte[i]) / 2;
        if (neu < weit[n] && neu <= grenze) { weit[n] = neu; naechste[n] = i; rein(haufen, [neu, n]); }
      }
    }
  }
  return { karte, weit, naechste };
}

/** Der weiteste Punkt auf dem Weg, den man geradeaus erreicht. null, wenn man schon beim Ziel ist. */
export function naechsterPunkt(feld, von) {
  let i = feld.naechste[zelle(von.x, von.z)] ?? -1;
  if (i < 0) return null;
  let punkt = mitte(i);
  for (let n = 0; n < 6; n++) {
    i = feld.naechste[i];
    if (i < 0 || feld.karte[i] !== 1 || !gerade(feld.karte, von, mitte(i))) break;
    punkt = mitte(i);
  }
  return punkt;
}

/** Wegpunkte von einem Ort zu einer Stelle in der Nähe des Ziels. */
export function wegZu(feld, von, stelle) {
  const punkte = [];
  for (let i = zelle(von.x, von.z); i >= 0; i = feld.naechste[i]) punkte.push(mitte(i));
  punkte.push(feld.ziel, stelle);
  const weg = [];
  let hier = von, i = 0;
  while (i < punkte.length) {
    let j = punkte.length - 1;
    while (j > i && !gerade(feld.karte, hier, punkte[j])) j--;
    hier = punkte[j];
    weg.push({ x: hier.x, z: hier.z });
    i = j + 1;
  }
  return weg;
}

/** Stellen rund um das Ziel, eine pro Krieger. genommen: schon vergebene Stellen { x, z, abstand }. */
export function aufstellung(feld, anzahl, abstand, genommen) {
  const stellen = [], reihen = Math.ceil(Math.sqrt(anzahl)) + 12, moegliche = [];
  for (let r = -reihen; r <= reihen; r++) for (let s = -reihen; s <= reihen; s++) if (r || s) moegliche.push([s * abstand, r * abstand]);
  moegliche.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (const [dx, dz] of moegliche) {
    if (stellen.length === anzahl) break;
    const x = feld.ziel.x + dx, z = feld.ziel.z + dz;
    if (!istFrei(feld.karte, x, z) || feld.weit[zelle(x, z)] > Math.hypot(dx, dz) * 1.5 + 3) continue; // nicht über den Bach
    if (genommen.some((g) => Math.hypot(g.x - x, g.z - z) < (g.abstand + abstand) / 2 - 0.01)) continue;
    stellen.push({ x, z });
    genommen.push({ x, z, abstand });
  }
  while (stellen.length < anzahl) stellen.push({ ...feld.ziel });
  return stellen;
}

// --- Haufen: das kleinste Paar liegt immer vorne ----------------------------

function rein(h, paar) {
  let i = h.push(paar) - 1;
  while (i > 0) {
    const e = (i - 1) >> 1;
    if (h[e][0] <= paar[0]) break;
    h[i] = h[e]; i = e;
  }
  h[i] = paar;
}

function nimmKleinsten(h) {
  const erster = h[0], letzter = h.pop();
  if (h.length) {
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= h.length) break;
      if (k + 1 < h.length && h[k + 1][0] < h[k][0]) k++;
      if (h[k][0] >= letzter[0]) break;
      h[i] = h[k]; i = k;
    }
    h[i] = letzter;
  }
  return erster;
}
