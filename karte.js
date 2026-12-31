// Form des Tals. Reine Berechnung, ohne 3D-Darstellung.
// x: links nach rechts, z: hinten (minus) nach vorne (plus), y: Höhe.
import { KARTE, LEVEL } from './werte.js';

// --- Hilfen ---------------------------------------------------------------

/** Zufall, der bei gleicher Zahl immer gleich ausfällt. */
export function zufallsquelle(zahl) {
  let a = zahl >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function weich(von, bis, wert) {
  const t = Math.min(1, Math.max(0, (wert - von) / (bis - von)));
  return t * t * (3 - 2 * t);
}

function gitterwert(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + KARTE.zufall * 1013;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Weiche Unregelmässigkeit zwischen 0 und 1. */
export function rauschen(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const u = weich(0, 1, x - ix), v = weich(0, 1, z - iz);
  const oben = gitterwert(ix, iz) * (1 - u) + gitterwert(ix + 1, iz) * u;
  const unten = gitterwert(ix, iz + 1) * (1 - u) + gitterwert(ix + 1, iz + 1) * u;
  return oben * (1 - v) + unten * v;
}

/** Glatte Linie durch die Punkte (Catmull-Rom). */
function kurve(punkte, schritte = 8) {
  const linie = [];
  for (let i = 0; i < punkte.length - 1; i++) {
    const p0 = punkte[Math.max(0, i - 1)], p1 = punkte[i];
    const p2 = punkte[i + 1], p3 = punkte[Math.min(punkte.length - 1, i + 2)];
    for (let s = 0; s < schritte; s++) {
      const t = s / schritte, t2 = t * t, t3 = t2 * t;
      const misch = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t
        + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
        + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      linie.push([misch(0), misch(1)]);
    }
  }
  linie.push(punkte[punkte.length - 1]);
  return linie;
}

/** Kürzester Abstand eines Punktes zu einer Linie. */
export function abstandZu(linie, x, z) {
  let bester = Infinity;
  for (let i = 0; i < linie.length - 1; i++) {
    const [ax, az] = linie[i], [bx, bz] = linie[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const ex = x - ax - t * dx, ez = z - az - t * dz;
    bester = Math.min(bester, ex * ex + ez * ez);
  }
  return Math.sqrt(bester);
}

function zwischen(tabelle, z) {
  if (z <= tabelle[0][0]) return tabelle[0][1];
  for (let i = 0; i < tabelle.length - 1; i++) {
    const [z0, w0] = tabelle[i], [z1, w1] = tabelle[i + 1];
    if (z <= z1) return w0 + (w1 - w0) * weich(z0, z1, z);
  }
  return tabelle[tabelle.length - 1][1];
}

// --- Das Tal --------------------------------------------------------------

export const BACH = kurve([[3, -206], [0, -160], [-3, -118], [2, -75], [4, -56], [-2, -43], [-12, -33], [-22, -21], [-27, -7], [-27, 7],
  [-20, 20], [-10, 31], [0, 43], [6, 60], [9, 80], [10, 112]]);

/** Liegt diese Stelle auf der Seite des Bachs, auf der das Dorf steht? */
export const istDorfseite = (x, z) => x > BACH.reduce((a, b) => (Math.abs(b[1] - z) < Math.abs(a[1] - z) ? b : a))[0];

/** Talweg. Hier kommen die Räuber, vom Pass (hinten) oder vom anderen Ende (vorne). */
export const WEG = kurve([[-8, -206], [-11, -160], [-13, -118], [-7, -75], [-5, -58], [-11, -46], [-21, -36], [-32, -23], [-37, -8], [-37, 6],
  [-31, 21], [-23, 35], [-22, 52], [-26, 75], [-28, 112]]);

export const BRUECKE = { x: -27.4, z: 0, laenge: 9, breite: 3.6 };

/** Vom Talweg über die Brücke bis an die Bauwiese. */
export const ZUFAHRT = kurve([[-37.4, -1], [-33, 0], [-27, 0], [-21, 0]]);

const RAND_RECHTS = [[-112, 14], [-45, 14], [-24, 25], [0, 31], [20, 30], [38, 25], [60, 25], [112, 28]];
const RAND_LINKS = [[-112, -22], [-48, -20], [-24, -41], [0, -47], [24, -43], [48, -35], [112, -40]];

export const randRechts = (z) => zwischen(RAND_RECHTS, z);
export const randLinks = (z) => zwischen(RAND_LINKS, z);

/** Unter 0: im flachen Tal. Über 0: so weit hinter der Felskante. */
export function hinterRand(x, z) {
  return Math.max(x - randRechts(z), randLinks(z) - x) + (rauschen(x * 0.17, z * 0.17) - 0.5) * 2;
}

function grat(x, z) {
  const a = 1 - Math.abs(2 * rauschen(x * 0.021 + 5, z * 0.021) - 1);
  const b = 1 - Math.abs(2 * rauschen(x * 0.06, z * 0.06 + 9) - 1);
  return a * a * 0.72 + b * 0.28;
}

/** So hoch steigt der Talboden hinten zum Pass an. */
export const passhoehe = (z) => 11 * weich(100, 165, -z);

export function hoehe(x, z) {
  const d = hinterRand(x, z);
  let h = 0;
  if (d > 0) {
    h += weich(0, 2.6, d) * (3.6 + 2.8 * rauschen(x * 0.09, z * 0.09));
    h += Math.max(0, d - 3) * 0.2 + weich(3, 9, d) * (rauschen(x * 0.13, z * 0.13) - 0.5) * 2;
    h += weich(26, 66, d) * (6 + 46 * grat(x, z));
  }
  // Berge, die das Tal hinten abschliessen, mit dem Pass in der Mitte
  const hinten = -100 - z;
  if (hinten > 0) h += passhoehe(z) + weich(0, 55, hinten) * weich(17, 48, Math.abs(x + 5)) * 46 * grat(x, z);
  return h - 1.5 * (1 - weich(1.5, 3.3, abstandZu(BACH, x, z)));
}

// --- Bauplätze ------------------------------------------------------------

/** Bauplatz an einer Stelle, oder null ausserhalb des Rasters. */
export function feldBei(x, z) {
  const spalte = Math.floor((x - KARTE.linksX) / KARTE.feld);
  const zeile = Math.floor((z - KARTE.hintenZ) / KARTE.feld);
  if (spalte < 0 || zeile < 0 || spalte >= KARTE.spalten || zeile >= KARTE.zeilen) return null;
  return { spalte, zeile };
}

export function feldMitte(spalte, zeile) {
  return { x: KARTE.linksX + (spalte + 0.5) * KARTE.feld, z: KARTE.hintenZ + (zeile + 0.5) * KARTE.feld };
}

/** Mitte eines Gebäudes, das mehrere Bauplätze belegt. */
export function flaechenMitte(spalte, zeile, groesse) {
  return { x: KARTE.linksX + (spalte + groesse / 2) * KARTE.feld, z: KARTE.hintenZ + (zeile + groesse / 2) * KARTE.feld };
}

/** Linke hintere Ecke, wenn ein Gebäude möglichst mittig auf dieser Stelle stehen soll. */
export function flaecheUm(x, z, groesse) {
  return {
    spalte: Math.round((x - KARTE.linksX) / KARTE.feld - groesse / 2),
    zeile: Math.round((z - KARTE.hintenZ) / KARTE.feld - groesse / 2),
  };
}

const bebaubar = [];
for (let zeile = 0; zeile < KARTE.zeilen; zeile++) {
  for (let spalte = 0; spalte < KARTE.spalten; spalte++) {
    const { x, z } = feldMitte(spalte, zeile);
    bebaubar.push(hinterRand(x, z) < -3 && abstandZu(BACH, x, z) > 5 && abstandZu(ZUFAHRT, x, z) > 2);
  }
}

/** Steht hier ein Felsblock oder Tümpel des Levels? rand: so viel Abstand dazu */
export const istHindernis = (x, z, level, rand = 0) => !!LEVEL[level - 1].hindernis?.orte.some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r + rand);

export function istBebaubar(spalte, zeile, level = 1) {
  if (spalte < 0 || zeile < 0 || spalte >= KARTE.spalten || zeile >= KARTE.zeilen) return false;
  const { x, z } = feldMitte(spalte, zeile);
  return bebaubar[zeile * KARTE.spalten + spalte] && !istHindernis(x, z, level, 0.9);
}

/** Was liegt an dieser Stelle? */
export function gelaende(x, z, level = 1) {
  if (istHindernis(x, z, level)) return LEVEL[level - 1].hindernis.art;
  if (Math.abs(x - BRUECKE.x) < BRUECKE.laenge / 2 && Math.abs(z - BRUECKE.z) < BRUECKE.breite / 2) return 'bruecke';
  if (abstandZu(BACH, x, z) < 2.8) return 'bach';
  if (abstandZu(WEG, x, z) < 1.7 || abstandZu(ZUFAHRT, x, z) < 1.5) return 'weg';
  const d = hinterRand(x, z);
  if (d > 40) return 'berg';
  if (d > 3) return 'wald';
  if (d > -1.2) return 'felsen';
  const feld = feldBei(x, z);
  return feld && istBebaubar(feld.spalte, feld.zeile, level) ? 'bauwiese' : 'wiese';
}
