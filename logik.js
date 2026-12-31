// Spielregeln. Reine Berechnung, ohne 3D-Darstellung und ohne Bildschirm.
import { ABRISS_ANTEIL, GEBAEUDE, GRUNDERTRAG, KRIEGER, LEVEL, RAEUBER, ROHSTOFFE, START, TAG, VORTEILE, WARTESCHLANGE, WELLEN } from './werte.js';
import { flaechenMitte, istBebaubar } from './karte.js';
import { aufstellung, imGebiet, istFrei, kostenkarte, naechsteFreie, wegZu, wegfeld } from './wege.js';
import { istVorbei, tagUndNacht } from './kampf.js';

export const STAND_VERSION = 5;
export const HOECHSTE_STUFE = 5;

/** level: ab 1. vorteile: Namen aus VORTEILE, sie gelten für das ganze Level. */
export function neuesSpiel(level = 1, vorteile = []) {
  const { spalte, zeile } = START.dorfzentrum, mehr = vorteile.includes('vorrat') ? VORTEILE.vorrat.rohstoffe : {};
  return {
    version: STAND_VERSION,
    level, vorteile,
    verluste: 0, // zerstörte Gebäude ohne Mauern
    zeit: 0,
    rohstoffe: Object.fromEntries(ROHSTOFFE.map((art) => [art, START.rohstoffe[art] + (mehr[art] ?? 0)])),
    naechsteId: 2,
    // stufe 0 heisst: wird zum ersten Mal gebaut. bauRest: Sekunden bis zur nächsten Stufe
    gebaeude: [{ id: 1, art: 'dorfzentrum', spalte, zeile, stufe: 1, bauRest: 0, leben: GEBAEUDE.dorfzentrum.stufen[0].leben }],
    // weg: die nächsten Punkte bis zum Platz in der Truppe. befehl: unterwegs zu einer neuen Fahne
    krieger: [], // { id, art, x, z, leben, weg, platz, befehl }
    sammelpunkte: {}, // Kriegerart zu { x, z }
    ...ersterTag(),
  };
}

/** phase: tag, nacht, sieg oder niederlage. nacht: Nummer der laufenden oder nächsten Nacht. */
const ersterTag = () => ({
  phase: 'tag', nacht: 1, phaseRest: TAG.erster,
  // vorne: kommt vom anderen Ende der Strasse. beute: { art, menge } eines Diebs auf der Flucht. rennt: Dieb ist losgelaufen. raus: schon auf der Strasse hinaus
  raeuber: [], // { id, art, vorne, x, z, leben, weg, warte, beute, rennt, raus }
  wartend: [], // { art, vorne }, die in dieser Nacht noch kommen
});

// --- Level ----------------------------------------------------------------

export const levelVon = (spiel) => LEVEL[spiel.level - 1];
/** Faktor eines Vorteils, 1 ohne ihn. */
export const vorteil = (spiel, name) => (spiel.vorteile.includes(name) ? VORTEILE[name].faktor : 1);

/** Die drei Sterne: gewonnen, Dorfzentrum mindestens halb heil, kein Gebäude ausser Mauern verloren. */
export function wertung(spiel) {
  const zentrum = spiel.gebaeude.find((g) => g.art === 'dorfzentrum');
  return [true, zentrum.leben >= lebenVoll(zentrum) / 2, !spiel.verluste].map((gut) => gut && spiel.phase === 'sieg');
}
export const sterneVon = (spiel) => wertung(spiel).filter(Boolean).length;

// sterne: beste Wertung je Level, 0 heisst noch nicht gewonnen
export const keineSterne = () => LEVEL.map(() => 0);
export const istOffen = (sterne, level) => level === 1 || sterne[level - 2] > 0;
export const vorteileVon = (sterne) => LEVEL.filter((l, i) => l.vorteil && sterne[i] > 0).map((l) => l.vorteil);

/** Leben, wenn nichts beschädigt ist. */
export const lebenVoll = (g) => werteVon(g, g.stufe || 1).leben;
export const werteVon = (g, stufe = g.stufe) => GEBAEUDE[g.art].stufen[stufe - 1];
/** Angaben für Meldungen über ein Gebäude. */
export const ortVon = (g) => ({ art: g.art, groesse: GEBAEUDE[g.art].groesse, ...flaechenMitte(g.spalte, g.zeile, GEBAEUDE[g.art].groesse) });
export const gebaeudeMitId = (spiel, id) => spiel.gebaeude.find((g) => g.id === id);

export function gebaeudeBei(spiel, spalte, zeile) {
  return spiel.gebaeude.find((g) => {
    const n = GEBAEUDE[g.art].groesse;
    return spalte >= g.spalte && spalte < g.spalte + n && zeile >= g.zeile && zeile < g.zeile + n;
  });
}

// --- Bezahlen -------------------------------------------------------------

/** Was noch fehlt, z. B. { holz: 12 }. Leer, wenn es reicht. */
export function fehlt(spiel, kosten) {
  const rest = {};
  for (const [art, menge] of Object.entries(kosten)) {
    const da = Math.floor(spiel.rohstoffe[art]);
    if (da < menge) rest[art] = menge - da;
  }
  return rest;
}
export const reicht = (spiel, kosten) => Object.keys(fehlt(spiel, kosten)).length === 0;

function bezahle(spiel, kosten) {
  for (const [art, menge] of Object.entries(kosten)) spiel.rohstoffe[art] -= menge;
}

// --- Bauen ----------------------------------------------------------------

/** Leer, wenn das Gebäude hier stehen darf, sonst der Grund. */
export function platzProblem(spiel, art, spalte, zeile) {
  const n = GEBAEUDE[art].groesse;
  for (let z = zeile; z < zeile + n; z++) {
    for (let s = spalte; s < spalte + n; s++) {
      if (!istBebaubar(s, z, spiel.level)) return 'Nur auf der Bauwiese ist Platz';
      if (gebaeudeBei(spiel, s, z)) return 'Hier steht schon etwas';
    }
  }
  return '';
}

/** Setzt ein neues Gebäude. Gibt es zurück, oder null, wenn es nicht geht. */
export function baue(spiel, art, spalte, zeile) {
  const werte = GEBAEUDE[art].stufen[0];
  if (GEBAEUDE[art].einmalig || platzProblem(spiel, art, spalte, zeile) || !reicht(spiel, werte.kosten)) return null;
  bezahle(spiel, werte.kosten);
  const g = { id: spiel.naechsteId++, art, spalte, zeile, stufe: 0, bauRest: werte.bauzeit, leben: werte.leben };
  if (werte.plaetze) Object.assign(g, { schlange: [], lehrRest: 0 }); // Ausbildung: Kriegerarten, Sekunden für den ersten
  spiel.gebaeude.push(g);
  stelleAuf(spiel);
  return g;
}

export function baueAus(spiel, id) {
  const g = gebaeudeMitId(spiel, id);
  if (!g || g.bauRest > 0 || g.stufe >= HOECHSTE_STUFE) return false;
  const werte = werteVon(g, g.stufe + 1);
  if (!reicht(spiel, werte.kosten)) return false;
  bezahle(spiel, werte.kosten);
  g.bauRest = werte.bauzeit;
  return true;
}

/** Alle Mauern, die mit dieser zusammenhängen, sie selbst zuerst. */
export function mauerZug(spiel, id) {
  const mauern = new Map(spiel.gebaeude.filter((g) => g.art === 'mauer').map((g) => [`${g.spalte}/${g.zeile}`, g]));
  const zug = [gebaeudeMitId(spiel, id)];
  for (const { spalte, zeile } of zug) { // wächst, während sie durchlaufen wird
    for (const [s, z] of [[spalte - 1, zeile], [spalte + 1, zeile], [spalte, zeile - 1], [spalte, zeile + 1]]) {
      const g = mauern.get(`${s}/${z}`);
      if (g && !zug.includes(g)) zug.push(g);
    }
  }
  return zug.map((g) => g.id);
}

/** Nächster gemeinsamer Ausbau gleicher Gebäude: die tiefste Stufe zuerst. null, wenn gerade nichts geht. */
export function ausbauPlan(spiel, ids) {
  const bereit = ids.map((id) => gebaeudeMitId(spiel, id)).filter((g) => g && !g.bauRest && g.stufe < HOECHSTE_STUFE);
  if (!bereit.length) return null;
  const stufe = Math.min(...bereit.map((g) => g.stufe)), dran = bereit.filter((g) => g.stufe === stufe);
  const einzeln = werteVon(dran[0], stufe + 1).kosten;
  const kosten = Object.fromEntries(Object.entries(einzeln).map(([art, menge]) => [art, menge * dran.length]));
  return { stufe: stufe + 1, ids: dran.map((g) => g.id), einzeln, kosten };
}

/** Was ein Abriss zurückgibt: ein Teil von allem, was bezahlt wurde. Beschädigtes gibt weniger. */
export function abrissErtrag(g) {
  const zurueck = {};
  const bezahlt = g.stufe + (g.bauRest > 0 ? 1 : 0);
  for (let stufe = 1; stufe <= bezahlt; stufe++) {
    for (const [art, menge] of Object.entries(werteVon(g, stufe).kosten)) zurueck[art] = (zurueck[art] ?? 0) + menge;
  }
  for (const art of Object.keys(zurueck)) zurueck[art] = Math.floor(zurueck[art] * ABRISS_ANTEIL * Math.min(1, g.leben / lebenVoll(g)));
  // Wer noch in Ausbildung ist, wird ganz zurückbezahlt
  for (const k of g.schlange ?? []) for (const [art, menge] of Object.entries(KRIEGER[k].kosten)) zurueck[art] = (zurueck[art] ?? 0) + menge;
  return zurueck;
}

export function reisseAb(spiel, ...ids) {
  const weg = ids.map((id) => gebaeudeMitId(spiel, id)).filter((g) => g && !GEBAEUDE[g.art].einmalig);
  if (!weg.length) return false;
  for (const g of weg) for (const [art, menge] of Object.entries(abrissErtrag(g))) spiel.rohstoffe[art] += menge;
  spiel.gebaeude = spiel.gebaeude.filter((g) => !weg.includes(g));
  stelleAuf(spiel);
  return true;
}

// --- Bewohner und Ertrag --------------------------------------------------

export function bewohner(spiel) {
  return spiel.gebaeude.reduce((n, g) => n + (g.stufe ? werteVon(g).bewohner ?? 0 : 0), 0);
}

/** Verteilt die Bewohner reihum auf die Betriebe. Map: Gebäude-Id zu Anzahl. */
export function arbeiter(spiel) {
  const betriebe = spiel.gebaeude.filter((g) => g.stufe && werteVon(g).arbeiter);
  const verteilt = new Map(betriebe.map((g) => [g.id, 0]));
  let frei = bewohner(spiel), vorher = -1;
  while (frei > 0 && frei !== vorher) {
    vorher = frei;
    for (const g of betriebe) {
      if (frei > 0 && verteilt.get(g.id) < werteVon(g).arbeiter) { verteilt.set(g.id, verteilt.get(g.id) + 1); frei--; }
    }
  }
  return verteilt;
}

/** Was ein Arbeiter in diesem Betrieb pro Minute liefert, mit Level und Vorteil. */
export const proArbeiter = (spiel, g) => werteVon(g).proArbeiter * (levelVon(spiel).ertrag[GEBAEUDE[g.art].liefert] ?? 1) * vorteil(spiel, 'ertrag');

/** Ertrag aller Betriebe pro Minute. */
export function ertrag(spiel, verteilt = arbeiter(spiel)) {
  const summe = { ...GRUNDERTRAG };
  for (const [id, anzahl] of verteilt) {
    const g = gebaeudeMitId(spiel, id);
    summe[GEBAEUDE[g.art].liefert] += anzahl * proArbeiter(spiel, g);
  }
  return summe;
}

/** Lässt das Spiel um einige Sekunden weiterlaufen. Gibt zurück, was dabei geschah, siehe kampf.js. */
export function takt(spiel, sekunden) {
  const ereignisse = [];
  if (istVorbei(spiel)) return ereignisse;
  const proMinute = ertrag(spiel);
  for (const art of ROHSTOFFE) spiel.rohstoffe[art] += proMinute[art] * sekunden / 60;
  spiel.zeit += sekunden;
  for (const g of spiel.gebaeude) {
    if (g.schlange?.length) lehre(spiel, g, sekunden, ereignisse);
    if (g.bauRest <= 0) continue;
    g.bauRest = Math.max(0, g.bauRest - sekunden);
    if (g.bauRest > 0) continue;
    const vorher = lebenVoll(g);
    g.stufe++;
    g.leben += lebenVoll(g) - vorher;
    ereignisse.push({ was: 'fertig', ...ortVon(g) });
  }
  tagUndNacht(spiel, sekunden, ereignisse);
  return ereignisse;
}

// --- Krieger ----------------------------------------------------------------

export const kriegerPlaetze = (spiel) => spiel.gebaeude.reduce((n, g) => n + (g.stufe ? werteVon(g).plaetze ?? 0 : 0), 0);
/** Alle Krieger, auch die in Ausbildung. */
export const heerGroesse = (spiel) => spiel.gebaeude.reduce((n, g) => n + (g.schlange?.length ?? 0), spiel.krieger.length);

/** Leer, wenn die Kaserne noch jemanden aufnehmen kann, sonst der Grund. Kosten zählen hier nicht. */
export function lehrProblem(spiel, g) {
  if (!g.stufe) return 'Die Kaserne ist noch nicht fertig';
  if (heerGroesse(spiel) >= kriegerPlaetze(spiel)) return 'Alle Plätze sind belegt, baue die Kaserne aus oder eine zweite';
  if (g.schlange.length >= WARTESCHLANGE) return 'Hier warten schon genug auf ihre Ausbildung';
  return '';
}

export function bildeAus(spiel, id, art) {
  const g = gebaeudeMitId(spiel, id), { kosten, ausbildung } = KRIEGER[art];
  if (!g?.schlange || lehrProblem(spiel, g) || !reicht(spiel, kosten)) return false;
  bezahle(spiel, kosten);
  if (!g.schlange.length) g.lehrRest = ausbildung;
  g.schlange.push(art);
  return true;
}

function lehre(spiel, g, sekunden, ereignisse) {
  g.lehrRest -= sekunden;
  while (g.schlange.length && g.lehrRest <= 0) {
    const art = g.schlange.shift(), n = GEBAEUDE[g.art].groesse;
    const { x, z } = flaechenMitte(g.spalte, g.zeile, n), karte = kostenkarte(spiel);
    const tuer = naechsteFreie(karte, x, z + n + 0.5); // Mitte plus halbe Tiefe: gleich vor dem Eingang
    spiel.krieger.push({ id: spiel.naechsteId++, art, x: tuer.x, z: tuer.z, leben: KRIEGER[art].leben, weg: [] });
    ereignisse.push({ was: 'ausgebildet', art });
    spiel.sammelpunkte[art] ??= naechsteFreie(karte, x + (Object.keys(KRIEGER).indexOf(art) - 1) * 6, z + n + 5);
    stelleAuf(spiel, art);
    g.lehrRest = g.schlange.length ? g.lehrRest + KRIEGER[g.schlange[0]].ausbildung : 0;
  }
}

/** Geht so weit den Wegpunkten nach. */
export function gehe(k, strecke) {
  while (strecke > 0 && k.weg.length) {
    const p = k.weg[0], d = Math.hypot(p.x - k.x, p.z - k.z);
    if (d <= strecke) { k.x = p.x; k.z = p.z; k.weg.shift(); strecke -= d; continue; }
    k.x += (p.x - k.x) * strecke / d; k.z += (p.z - k.z) * strecke / d;
    strecke = 0;
  }
}

/** Schickt eine Truppe an einen Ort. false, wenn dort niemand stehen kann. */
export function setzeSammelpunkt(spiel, art, x, z) {
  if (!istFrei(kostenkarte(spiel), x, z)) return false;
  spiel.sammelpunkte[art] = { x, z };
  stelleAuf(spiel, art);
  for (const k of spiel.krieger) if (k.art === art) k.befehl = true;
  return true;
}

/** Gibt den Kriegern ihren Platz bei der Fahne und den Weg dorthin. Ohne Angabe für alle Truppen. */
export function stelleAuf(spiel, nur) {
  if (!spiel.krieger.length) return;
  const karte = kostenkarte(spiel), genommen = [];
  // Plätze anderer Truppen bleiben frei
  const platzVon = (k) => k.platz ?? k;
  if (nur) for (const k of spiel.krieger) if (k.art !== nur) genommen.push({ ...platzVon(k), abstand: KRIEGER[k.art].abstand });
  for (const art of nur ? [nur] : Object.keys(KRIEGER)) {
    const truppe = spiel.krieger.filter((k) => k.art === art);
    if (!truppe.length) continue;
    const { x, z } = spiel.sammelpunkte[art];
    const ziel = spiel.sammelpunkte[art] = naechsteFreie(karte, x, z), feld = wegfeld(karte, ziel);
    const stellen = aufstellung(feld, truppe.length, KRIEGER[art].abstand, genommen);
    truppe.forEach((k, i) => {
      const s = k.platz = stellen[i];
      k.weg = Math.hypot(s.x - k.x, s.z - k.z) < 0.01 ? [] : wegZu(feld, k, s);
    });
  }
}

/** Baufortschritt von 0 bis 1. */
export const fortschritt = (g) => (g.bauRest > 0 ? Math.max(0, 1 - g.bauRest / werteVon(g, g.stufe + 1).bauzeit) : 1);

/** Bringt einen geladenen Spielstand auf den heutigen Aufbau. null, wenn er unbrauchbar ist. */
export function uebernimm(spiel) {
  if (spiel?.version === 1 && Array.isArray(spiel.gebaeude)) { // vor den Kriegern
    for (const g of spiel.gebaeude) if (g?.art === 'kaserne') Object.assign(g, { schlange: [], lehrRest: 0 });
    Object.assign(spiel, { version: 2, krieger: [], sammelpunkte: {} });
  }
  if (spiel?.version === 2 && Array.isArray(spiel.gebaeude) && Array.isArray(spiel.krieger)) { // vor den Räubern
    for (const g of spiel.gebaeude) if (g && Object.hasOwn(GEBAEUDE, g.art) && [0, 1, 2, 3].includes(g.stufe)) g.leben = lebenVoll(g);
    for (const k of spiel.krieger) if (k) k.leben = KRIEGER[k.art]?.leben;
    Object.assign(spiel, { version: 3, ...ersterTag() });
  }
  if (spiel?.version === 3 && Array.isArray(spiel.wartend) && Array.isArray(spiel.raeuber)) { // vor der zweiten Seite und den Dieben
    spiel.wartend = spiel.wartend.map((art) => ({ art, vorne: false }));
    for (const r of spiel.raeuber) if (r) r.vorne = false;
    spiel.version = 4;
  }
  // vor den Leveln: das Dorf zählt als Level 1. Ist es schon weiter als dessen letzte Nacht, gewinnt es nach der nächsten
  if (spiel?.version === 4) Object.assign(spiel, { version: 5, level: 1, vorteile: [], verluste: 0 });
  if (!istGueltig(spiel)) return null;
  for (const k of spiel.krieger) Object.assign(k, { weg: [], befehl: false });
  stelleAuf(spiel);
  return spiel;
}

/** Prüft einen geladenen Spielstand, damit beschädigte Daten das Spiel nicht stören. */
export function istGueltig(spiel) {
  const zahl = (w) => Number.isFinite(w) && w >= 0, istKrieger = (art) => Object.hasOwn(KRIEGER, art);
  if (!spiel || spiel.version !== STAND_VERSION || !zahl(spiel.zeit) || !Array.isArray(spiel.gebaeude)) return false;
  if (!ROHSTOFFE.every((art) => zahl(spiel.rohstoffe?.[art]))) return false;
  if (!['tag', 'nacht', 'sieg', 'niederlage'].includes(spiel.phase) || !WELLEN[spiel.nacht - 1] || !Number.isFinite(spiel.phaseRest)) return false;
  if (!Number.isInteger(spiel.level) || !LEVEL[spiel.level - 1] || !zahl(spiel.verluste)) return false;
  if (!Array.isArray(spiel.vorteile) || !spiel.vorteile.every((v) => Object.hasOwn(VORTEILE, v))) return false;
  const ids = new Set(), leer = { gebaeude: [] };
  for (const g of spiel.gebaeude) {
    if (!g || !Object.hasOwn(GEBAEUDE, g.art) || !Number.isInteger(g.id) || g.id >= spiel.naechsteId || ids.has(g.id)) return false;
    if (!Number.isInteger(g.stufe) || g.stufe < 0 || g.stufe > HOECHSTE_STUFE || !zahl(g.bauRest) || !zahl(g.leben)) return false;
    if ((g.stufe === 0 && g.bauRest === 0) || (g.stufe === HOECHSTE_STUFE && g.bauRest > 0)) return false;
    if (platzProblem(leer, g.art, g.spalte, g.zeile)) return false;
    if (g.art === 'kaserne' && !(Array.isArray(g.schlange) && g.schlange.length <= WARTESCHLANGE && g.schlange.every(istKrieger) && zahl(g.lehrRest))) return false;
    ids.add(g.id);
    leer.gebaeude.push(g);
  }
  const istOrt = (o) => !!o && Number.isFinite(o.x) && Number.isFinite(o.z) && imGebiet(o.x, o.z);
  if (!Array.isArray(spiel.krieger) || !spiel.sammelpunkte || !Object.entries(spiel.sammelpunkte).every(([art, o]) => istKrieger(art) && istOrt(o))) return false;
  for (const k of spiel.krieger) {
    if (!istOrt(k) || !istKrieger(k.art) || !istOrt(spiel.sammelpunkte[k.art]) || !Number.isInteger(k.id) || k.id >= spiel.naechsteId || ids.has(k.id) || !(k.leben > 0)) return false;
    ids.add(k.id);
  }
  const istRaeuber = (art) => Object.hasOwn(RAEUBER, art), istPunkt = (o) => Number.isFinite(o?.x) && Number.isFinite(o?.z);
  if (!Array.isArray(spiel.wartend) || !spiel.wartend.every((r) => istRaeuber(r?.art)) || !Array.isArray(spiel.raeuber)) return false;
  for (const r of spiel.raeuber) {
    if (!istPunkt(r) || !istRaeuber(r.art) || !(r.leben > 0) || !zahl(r.warte) || !Array.isArray(r.weg) || !r.weg.every(istPunkt) || ids.has(r.id)) return false;
    if (r.beute && !(ROHSTOFFE.includes(r.beute.art) && zahl(r.beute.menge))) return false;
    ids.add(r.id);
  }
  return spiel.gebaeude.filter((g) => g.art === 'dorfzentrum').length === 1;
}
