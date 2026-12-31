// Zeichnet die Karte mit den fünf Leveln. Gerechnet wird nichts, das macht logik.js.
import { LEVEL } from './werte.js';
import { zufallsquelle } from './karte.js';

const BREIT = 720, HOCH = 340;
// Mitte der Stationen und Grenzen zwischen den Landschaften, oben und unten
const ORTE = [[80, 238], [218, 122], [360, 216], [502, 112], [640, 206]];
const GRENZEN = [[0, 0], [166, 128], [296, 276], [446, 420], [566, 588], [BREIT, BREIT]];
const BODEN = ['#7f9f45', '#a0803a', '#dfe7ec', '#b9704a', '#4f5b45'];

// Kleine Zeichen, Fuss bei 0/0
const tanne = (a, b) => `<path d="M0-26 9-2H-9Z" fill="${a}"/><path d="M0-26V-2H-9Z" fill="${b}"/><path d="M-1.500-2h3v4h-3z" fill="#5a3b26"/>`;
const laub = (a, b) => `<path d="M-1.500-8h3V2h-3z" fill="#5a3b26"/><path d="m0-26 9 6 1 8-6 6h-8l-6-6 1-8Z" fill="${a}"/><path d="m0-26-9 6-1 8 6 6 2-10Z" fill="${b}"/>`;
const fels = (a, b) => `<path d="m-12 2 3-12 8-6 9 5 5 13Z" fill="${a}"/><path d="m-12 2 3-12 8-6-3 18Z" fill="${b}"/>`;
const tafelberg = '<path d="m-19 2 5-25h22l11 25Z" fill="#c8754c"/><path d="m-19 2 5-25h6l-2 25Z" fill="#8f4a30"/><path d="M-15.200-12h27.600l2 5h-30.600Z" fill="#e0a071"/>';
const schneetanne = `${tanne('#4f7482', '#3b5b69')}<path d="M0-26 4.500-14l-3-1.500L-1-13l-3.500-1Z" fill="#fff"/>`;
const kahl = '<path d="M0 2v-22M0-9l-7-8M0-13l7-7M-4-13.500v-6" fill="none" stroke="#2b2a22" stroke-width="2.200" stroke-linecap="round"/>';
const tuempel = '<path d="m-15-2 6-5h16l8 4-5 5h-19Z" fill="#6d8a86"/>';
const ZEICHEN = [
  [tanne('#3f7a3a', '#2f6130'), tanne('#4b8740', '#376c34'), fels('#a39d93', '#857f77')],
  [laub('#c9682c', '#a44e20'), laub('#dba437', '#b98226'), laub('#a83e2c', '#842d20'), tanne('#3f6a3a', '#2f5430')],
  [schneetanne, schneetanne, fels('#8794a3', '#66727f')],
  [tafelberg, fels('#cf8259', '#9b5437'), tafelberg],
  [kahl, tuempel, kahl, tanne('#33443a', '#27352d')],
];
const STERN = 'm12 3 2.800 5.800 6.200.9-4.500 4.400 1.100 6.300-5.600-3-5.600 3 1.100-6.300L3 9.700l6.200-.9Z';
export const sternBild = (voll) => `<svg class="stern${voll ? ' voll' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STERN}"/></svg>`;
const SCHLOSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg>';

/** Punkte einer weichen Strasse durch alle Stationen. */
function strasse() {
  const p = [[-30, 200], ...ORTE, [BREIT + 30, 130]], punkte = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    for (let t = 0; t < 1; t += 0.05) {
      punkte.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  return punkte;
}

/** Gezackte Grenze zwischen zwei Landschaften, von oben nach unten. */
const grenze = (i) => Array.from({ length: 6 }, (_, k) => {
  const [oben, unten] = GRENZEN[i], rand = i === 0 || i === LEVEL.length;
  return [oben + (unten - oben) * k / 5 + (rand ? 0 : (k % 2 ? 9 : -9)), HOCH * k / 5];
});

function landschaft() {
  const weg = strasse(), zufall = zufallsquelle(23), linie = weg.map((q) => q.map((w) => w.toFixed(1)).join(' ')).join('L');
  const flaechen = LEVEL.map((_, i) => [...grenze(i), ...grenze(i + 1).reverse()].map((q) => q.map(Math.round).join()).join(' '));
  const zeichen = [];
  for (let i = 0; i < LEVEL.length; i++) {
    for (let n = 0, versuch = 0; n < 17 && versuch < 400; versuch++) {
      const y = 30 + zufall() * (HOCH - 38), t = y / HOCH, links = GRENZEN[i][0] + (GRENZEN[i][1] - GRENZEN[i][0]) * t, rechts = GRENZEN[i + 1][0] + (GRENZEN[i + 1][1] - GRENZEN[i + 1][0]) * t;
      const x = links + 18 + zufall() * (rechts - links - 36);
      if (weg.some(([a, b]) => Math.abs(a - x) < 24 && y > b - 14 && y < b + 40)) continue;
      if (ORTE.some(([a, b]) => Math.abs(a - x) < 58 && y > b - 40 && y < b + 86)) continue;
      if (zeichen.some((z) => Math.hypot(z.x - x, (z.y - y) * 1.4) < 23)) continue;
      zeichen.push({ x, y, i, bild: ZEICHEN[i][n++ % ZEICHEN[i].length] });
    }
  }
  zeichen.sort((a, b) => a.y - b.y);
  return `<svg class="landschaft" viewBox="0 0 ${BREIT} ${HOCH}" aria-hidden="true">
    ${flaechen.map((f, i) => `<polygon points="${f}" fill="${BODEN[i]}"/>`).join('')}
    <path d="M${linie}" class="strasse"/>
    ${zeichen.map(({ x, y, bild }) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${bild}</g>`).join('')}
    ${flaechen.map((f) => `<polygon class="zu" points="${f}"/>`).join('')}
  </svg>`;
}

/** waehle(level) wird beim Antippen einer Station aufgerufen. */
export function baueLevelkarte(ort, waehle) {
  ort.innerHTML = landschaft();
  const zu = [...ort.querySelectorAll('.zu')];
  const stationen = LEVEL.map(({ name }, i) => {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'station';
    knopf.style.left = `${ORTE[i][0] / BREIT * 100}%`;
    knopf.style.top = `${ORTE[i][1] / HOCH * 100}%`;
    knopf.addEventListener('click', () => waehle(i + 1));
    ort.append(knopf);
    return { knopf, name };
  });
  /** offen: true je Level, das gespielt werden darf */
  return function zeige(sterne, offen, gewaehlt) {
    stationen.forEach(({ knopf, name }, i) => {
      zu[i].style.display = offen[i] ? 'none' : '';
      knopf.classList.toggle('gesperrt', !offen[i]);
      knopf.setAttribute('aria-pressed', gewaehlt === i + 1);
      knopf.setAttribute('aria-label', `Level ${i + 1}, ${name}, ${offen[i] ? `${sterne[i]} von 3 Sternen` : 'noch gesperrt'}`);
      knopf.innerHTML = `<span class="nummer">${offen[i] ? i + 1 : SCHLOSS}</span>${offen[i] ? `<span class="sterne">${[1, 2, 3].map((n) => sternBild(sterne[i] >= n)).join('')}</span>` : ''}`;
    });
  };
}