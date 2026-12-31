// Tag, Nacht, Räuber und Kampf. Reine Berechnung, ohne 3D-Darstellung.
// Was für die Darstellung wichtig ist (Hiebe, Pfeile, Gefallene), kommt als Liste von Ereignissen zurück.
import { GEBAEUDE, KAMPF, KARTE, KRIEGER, RAEUBER, ROHSTOFFE, TAG, WELLEN } from './werte.js';
import { BRUECKE, WEG, flaechenMitte, istDorfseite } from './karte.js';
import { gehe, lebenVoll, levelVon, ortVon, stelleAuf, vorteil, werteVon } from './logik.js';
import { bauKarte, feldZu, istFrei, naechsteFreie, naechsterPunkt, zelle } from './wege.js';

const SCHRITT = 0.1; // Sekunden, feiner wird bei langen Zeitsprüngen nicht gerechnet
const weite = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Räuber werden jede Nacht und mit jedem Level zäher und schlagen härter zu. */
const haerte = (spiel) => levelVon(spiel).haerte * (1 + KAMPF.haerterProNacht * (spiel.nacht - 1));
// Wer durch einen Vorteil mehr aushält, bekommt entsprechend weniger Schaden
const gegenKrieger = (spiel) => haerte(spiel) / vorteil(spiel, 'krieger'), gegenHaus = (spiel) => haerte(spiel) / vorteil(spiel, 'gebaeude');
export const raeuberLeben = (spiel, art) => RAEUBER[art].leben * haerte(spiel);
export const raeuberUebrig = (spiel) => spiel.raeuber.length + spiel.wartend.length;
export const istLetzteNacht = (spiel) => spiel.nacht >= levelVon(spiel).naechte;
/** Alle Räuber der laufenden oder nächsten Nacht als Liste { art, vorne }. */
export const welleVon = (spiel) => Object.entries(WELLEN[spiel.nacht - 1])
  .flatMap(([seite, arten]) => Object.entries(arten).flatMap(([art, n]) => Array.from({ length: n }, () => ({ art, vorne: seite === 'vorne' }))))
  .concat(istLetzteNacht(spiel) ? [{ art: 'hauptmann', vorne: false }] : []);
export const istVorbei = (spiel) => spiel.phase === 'sieg' || spiel.phase === 'niederlage';

export function beginneNacht(spiel) {
  if (spiel.phase !== 'tag') return false;
  spiel.phase = 'nacht';
  spiel.phaseRest = 0; // nachts: Sekunden bis zum nächsten Räuber
  // Die Arten kommen gemischt, nicht nacheinander
  const welle = welleVon(spiel), gleiche = (a, b) => a.art === b.art && a.vorne === b.vorne;
  spiel.wartend = welle
    .map((r, i) => ({ r, rang: (welle.slice(0, i).filter((a) => gleiche(a, r)).length + 0.5) / welle.filter((a) => gleiche(a, r)).length + ({ dieb: 0.5, hauptmann: 1 }[r.art] ?? 0) }))
    .sort((a, b) => a.rang - b.rang).map(({ r }) => r);
  return true;
}

/** Lässt Tag oder Nacht weiterlaufen. */
export function tagUndNacht(spiel, sekunden, ereignisse) {
  if (spiel.phase === 'tag') {
    for (const k of spiel.krieger) { gehe(k, KRIEGER[k.art].tempo * sekunden); if (!k.weg.length) k.befehl = false; heile(k, KRIEGER[k.art].leben, sekunden); }
    for (const g of spiel.gebaeude) heile(g, lebenVoll(g), sekunden);
    spiel.phaseRest -= sekunden;
    if (spiel.phaseRest <= 0) { beginneNacht(spiel); ereignisse.push({ was: 'nacht' }); }
    return;
  }
  for (let rest = sekunden; rest > 1e-9 && spiel.phase === 'nacht'; rest -= SCHRITT) kampf(spiel, Math.min(SCHRITT, rest), ereignisse);
}

function heile(e, voll, sekunden) {
  if (e.leben < voll) e.leben = Math.min(voll, e.leben + voll * sekunden / KAMPF.heilzeit);
}

// --- Strasse und Alarm -------------------------------------------------------

/** Punkte der Strasse von aussen bis an den Rand des Gebiets, in dem frei gelaufen wird. */
const STRASSE = {
  hinten: WEG.filter(([, z]) => z > KAMPF.startHinten && z < -56).map(([x, z]) => ({ x, z })),
  vorne: WEG.filter(([, z]) => z < KAMPF.startVorne && z > 44).map(([x, z]) => ({ x, z })).reverse(),
};
const strasse = (vorne) => STRASSE[vorne ? 'vorne' : 'hinten'];

/** Räuber nahe der Brücke oder schon auf der Dorfseite. */
const loestAlarmAus = (r) => !r.weg.length && (weite(r, BRUECKE) < KAMPF.alarm || istDorfseite(r.x, r.z));

// --- Überblick --------------------------------------------------------------

const lagen = new WeakMap(); // Karten und Wege zum Spiel. Sie lassen sich jederzeit neu rechnen und werden nicht gespeichert.

function lageVon(spiel, dt) {
  let l = lagen.get(spiel);
  if (!l) lagen.set(spiel, l = { merkmal: '', rest: 0, heimRest: 0 });
  const merkmal = spiel.gebaeude.map((g) => g.id).join();
  if (l.merkmal !== merkmal) {
    l.merkmal = merkmal;
    l.rest = 0;
    Object.assign(l, bauKarte(spiel));
    // Ziel ist das Dorfzentrum. Andere Häuser greifen sie an, wenn sie deutlich näher liegen.
    const ziele = zellenVon(spiel.gebaeude.filter((g) => g.art !== 'mauer'), (g) => (g.art === 'dorfzentrum' ? 0 : KAMPF.umwegZumDorfzentrum));
    l.zumDorf = feldZu(l.karte, ziele);
    // Diebe wollen zu den Betrieben, ohne Betriebe zum Vorrat im Dorfzentrum
    l.zurBeute = feldZu(l.karte, zellenVon(spiel.gebaeude.filter((g) => istLager(spiel, g))));
    l.hinaus = feldZu(l.karte, [false, true].map((vorne) => naechsteFreie(l.karte, strasse(vorne).at(-1).x, strasse(vorne).at(-1).z)));
  }
  l.rest -= dt;
  if (l.rest <= 0) {
    l.rest = 0.3;
    l.zuKriegern = feldZu(l.karte, spiel.krieger, KAMPF.sichtRaeuber);
    l.zuRaeubern = feldZu(l.karte, spiel.raeuber, KAMPF.sichtKrieger);
    // Kämpft schon einer, greifen alle an, sonst erst bei der Brücke. Jeder läuft zum nächsten Räuber
    const ziele = spiel.krieger.some((k) => k.kaempft) ? spiel.raeuber : spiel.raeuber.filter(loestAlarmAus);
    l.alarm = ziele.length ? feldZu(l.karte, ziele) : null;
  }
  return l;
}

/** Alle Zellen, die diese Gebäude belegen. */
function zellenVon(gebaeude, weit = () => 0) {
  return gebaeude.flatMap((g) => {
    const n = GEBAEUDE[g.art].groesse * KARTE.feld, x0 = KARTE.linksX + g.spalte * KARTE.feld, z0 = KARTE.hintenZ + g.zeile * KARTE.feld;
    return Array.from({ length: n * n }, (_, i) => ({ x: x0 + (i % n) + 0.5, z: z0 + Math.floor(i / n) + 0.5, weit: weit(g) }));
  });
}

/** Kann hier etwas gestohlen werden? */
const istLager = (spiel, g) => (spiel.gebaeude.some((h) => GEBAEUDE[h.art].liefert) ? !!GEBAEUDE[g.art].liefert : g.art === 'dorfzentrum');

function naechster(e, liste) {
  let gegner = null, d = Infinity;
  for (const a of liste) {
    if (a.leben <= 0) continue;
    const w = weite(a, e);
    if (w < d) { d = w; gegner = a; }
  }
  return { gegner, d };
}

// --- Eine Nacht -------------------------------------------------------------

function kampf(spiel, dt, ereignisse) {
  const lage = lageVon(spiel, dt);
  spiel.phaseRest -= dt;
  while (spiel.wartend.length && spiel.phaseRest <= 0) {
    spiel.raeuber.push(neuerRaeuber(spiel, spiel.wartend.shift(), lage.karte));
    spiel.phaseRest += KAMPF.abstandRaeuber;
  }

  for (const r of spiel.raeuber) (r.art === 'dieb' ? diebZug : raeuberZug)(spiel, r, lage, dt, ereignisse);
  const heim = new Set();
  for (const k of spiel.krieger) kriegerZug(spiel, k, lage, dt, ereignisse, heim);
  for (const g of spiel.gebaeude) if (g.art === 'wachturm' && g.stufe) turmZug(spiel, g, dt, ereignisse);

  drueckeAuseinander([...spiel.raeuber.filter((r) => !r.weg.length && !r.beute), ...spiel.krieger.filter((k) => k.kaempft)], lage.karte);

  // Wer keinen Gegner mehr hat, geht zurück zu seiner Fahne
  lage.heimRest -= dt;
  if (heim.size && lage.heimRest <= 0) { lage.heimRest = 1; for (const art of heim) stelleAuf(spiel, art); }

  raeumeAuf(spiel, ereignisse);
}

function neuerRaeuber(spiel, { art, vorne }, karte) {
  const id = spiel.naechsteId++, seite = ((id * 7) % 5 - 2) * 0.5; // nicht alle in einer Linie
  const weg = strasse(vorne).map(({ x, z }) => ({ x: x + seite, z }));
  weg.push(naechsteFreie(karte, weg.at(-1).x, weg.at(-1).z));
  const { x, z } = weg.shift();
  return { id, art, vorne, x, z, weg, leben: raeuberLeben(spiel, art), warte: 0 };
}

function raeuberZug(spiel, r, lage, dt, ereignisse) {
  const werte = RAEUBER[r.art], strecke = werte.tempo * dt, { gegner, d } = naechster(r, spiel.krieger);
  r.warte = Math.max(0, r.warte - dt);
  if (d <= werte.reichweite) return schlage(r, werte, gegner, gegenKrieger(spiel), ereignisse);
  if (r.weg.length) return gehe(r, strecke); // noch auf dem Talweg
  loeseVonEcke(r, lage.karte);
  const hier = zelle(r.x, r.z);
  if (lage.zuKriegern.weit[hier] < Infinity) return laufe(r, lage.zuKriegern, gegner, strecke);
  // Steht auf dem Weg ins Dorf ein Gebäude in Reichweite, wird es angegriffen
  const haus = hausVoraus(spiel, r, lage, lage.zumDorf, werte);
  if (haus) return schlageHaus(r, werte, haus, gegenHaus(spiel), ereignisse);
  laufe(r, lage.zumDorf, null, strecke);
}

/** Das erste Gebäude auf dem Weg, wenn es schon in Reichweite ist. */
function hausVoraus(spiel, r, lage, feld, werte) {
  let i = zelle(r.x, r.z);
  for (let n = Math.max(1, Math.floor(werte.reichweite)); i >= 0 && n >= 0; n--) {
    const g = lage.wer[i] && spiel.gebaeude.find((h) => h.id === lage.wer[i]);
    if (g?.leben > 0) return g;
    i = feld.naechste[i];
  }
  return null;
}

/** Ein Dieb läuft zum nächsten Betrieb, nimmt sich etwas und flieht zur Strasse hinaus. */
function diebZug(spiel, r, lage, dt, ereignisse) {
  // Er bleibt hinter den anderen und rennt erst bei der Brücke los
  if (!r.rennt && weite(r, BRUECKE) < KAMPF.spurt) r.rennt = true;
  const werte = RAEUBER.dieb, strecke = (r.rennt ? werte.tempo : werte.schleicht) * dt;
  r.warte = Math.max(0, r.warte - dt);
  if (r.weg.length) return gehe(r, strecke); // noch oder wieder auf der Strasse
  loeseVonEcke(r, lage.karte);
  if (r.beute && lage.hinaus.weit[zelle(r.x, r.z)] < 1.5) {
    // Am Rand des Gebiets geht es auf der Strasse weiter, danach ist er weg
    r.weg = strasse(r.z > 0).map((p) => ({ ...p })).reverse();
    r.raus = true;
    return;
  }
  const feld = r.beute ? lage.hinaus : lage.zurBeute, haus = hausVoraus(spiel, r, lage, feld, werte);
  if (haus && !r.beute && istLager(spiel, haus)) return stiehl(spiel, r, haus, ereignisse);
  if (haus) return schlageHaus(r, werte, haus, gegenHaus(spiel), ereignisse); // eine Mauer im Weg
  laufe(r, feld, null, strecke);
}


function kriegerZug(spiel, k, lage, dt, ereignisse, heim) {
  const werte = KRIEGER[k.art], strecke = werte.tempo * dt, { gegner, d } = naechster(k, spiel.raeuber);
  k.warte = Math.max(0, (k.warte ?? 0) - dt);
  k.kaempft = false;
  // Bei Alarm laufen alle hin. Sonst bleiben sie in der Nähe ihrer Fahne. Auf einem Befehl wehren sie sich nur gegen Räuber direkt vor ihnen
  const alarm = !k.befehl && lage.alarm;
  if (gegner && (d <= KAMPF.nahkontakt || alarm || (!k.befehl && weite(k, k.platz) < KAMPF.leine))) {
    const nah = d <= werte.reichweite, feld = alarm || lage.zuRaeubern;
    if (nah || feld.weit[zelle(k.x, k.z)] < Infinity) {
      k.kaempft = true;
      k.weg = [];
      if (nah) schlage(k, werte, gegner, 1, ereignisse); else laufe(k, feld, gegner, strecke);
      return;
    }
  }
  gehe(k, strecke);
  if (k.weg.length) return;
  k.befehl = false;
  if (weite(k, k.platz) > 0.1) heim.add(k.art);
}

function turmZug(spiel, g, dt, ereignisse) {
  const { schaden, reichweite } = werteVon(g), mitte = flaechenMitte(g.spalte, g.zeile, GEBAEUDE.wachturm.groesse);
  g.warte = Math.max(0, (g.warte ?? 0) - dt);
  if (g.warte > 0) return;
  const { gegner, d } = naechster(mitte, spiel.raeuber);
  if (d > reichweite) return;
  g.warte = KAMPF.turmAlle;
  gegner.leben -= schaden;
  ereignisse.push({ was: 'pfeil', von: { ...mitte, y: 4 + g.stufe * 0.4 }, nach: { x: gegner.x, z: gegner.z } });
}

/** Wer beim Gehen eine Hausecke streift, steht knapp in ihr. Das zählt nicht als im Weg stehen. */
function loeseVonEcke(e, karte) {
  if (istFrei(karte, e.x, e.z)) return;
  for (const [dx, dz] of [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) {
    if (istFrei(karte, e.x + dx, e.z + dz)) { e.x += dx; e.z += dz; return; }
  }
}

/** Geht dem Feld entlang. Ohne nächste Zelle geradewegs zum Gegner. */
function laufe(e, feld, gegner, strecke) {
  const p = naechsterPunkt(feld, e) ?? gegner;
  if (!p) return;
  const d = weite(p, e), t = d > strecke ? strecke / d : 1;
  e.x += (p.x - e.x) * t; e.z += (p.z - e.z) * t;
}

function melde(e, werte, nach, ereignisse, haus = false) {
  const nah = werte.reichweite <= KAMPF.nahkontakt;
  e.warte = werte.alle;
  ereignisse.push({ was: 'hieb', id: e.id, nach, nah, haus });
  if (!nah) ereignisse.push({ was: 'pfeil', von: { x: e.x, z: e.z, y: 1.6 }, nach });
}

function schlage(e, werte, gegner, faktor, ereignisse) {
  if (e.warte > 0) return;
  gegner.leben -= werte.schaden * faktor * (werte.schlaegt === gegner.art ? KAMPF.stark : 1);
  melde(e, werte, { x: gegner.x, z: gegner.z }, ereignisse);
}

function schlageHaus(r, werte, g, faktor, ereignisse) {
  if (r.warte > 0) return;
  g.leben -= werte.schaden * faktor;
  melde(r, werte, flaechenMitte(g.spalte, g.zeile, GEBAEUDE[g.art].groesse), ereignisse, true);
}

function stiehl(spiel, r, g, ereignisse) {
  // Im Dorfzentrum liegt alles, dort nimmt er, wovon am meisten da ist
  const art = GEBAEUDE[g.art].liefert ?? ROHSTOFFE.reduce((a, b) => (spiel.rohstoffe[b] > spiel.rohstoffe[a] ? b : a));
  const menge = Math.min(RAEUBER.dieb.traegt, Math.floor(spiel.rohstoffe[art]));
  spiel.rohstoffe[art] -= menge;
  r.beute = { art, menge };
  melde(r, RAEUBER.dieb, flaechenMitte(g.spalte, g.zeile, GEBAEUDE[g.art].groesse), ereignisse, true);
  if (menge) ereignisse.push({ was: 'gestohlen', beute: r.beute });
}

/** Niemand steht im anderen. */
function drueckeAuseinander(liste, karte) {
  const platz = (e) => ({ reiter: 0.75, hauptmann: 0.9 }[e.art] ?? 0.5);
  const schiebe = (e, dx, dz) => { if (istFrei(karte, e.x + dx, e.z + dz)) { e.x += dx; e.z += dz; } };
  for (let i = 0; i < liste.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = liste[i], b = liste[j], soll = platz(a) + platz(b);
      let dx = a.x - b.x, dz = a.z - b.z;
      if (Math.abs(dx) >= soll || Math.abs(dz) >= soll) continue;
      let d = Math.hypot(dx, dz);
      if (d >= soll) continue;
      if (d < 0.01) { dx = Math.cos(a.id); dz = Math.sin(a.id); d = 1; } // genau aufeinander
      const weg = (soll - Math.min(d, soll)) * 0.25 / d + (d === 1 ? 0.02 : 0);
      schiebe(a, dx * weg, dz * weg); schiebe(b, -dx * weg, -dz * weg);
    }
  }
}

function raeumeAuf(spiel, ereignisse) {
  for (const r of spiel.raeuber) {
    if (!r.beute?.menge) continue;
    // Ein gefallener Dieb lässt seine Beute liegen
    if (r.leben <= 0) { spiel.rohstoffe[r.beute.art] += r.beute.menge; ereignisse.push({ was: 'zurueck', beute: r.beute }); }
    else if (r.raus && !r.weg.length) ereignisse.push({ was: 'entkommen', beute: r.beute });
  }
  spiel.raeuber = spiel.raeuber.filter((r) => r.leben <= 0 || !r.raus || r.weg.length);
  for (const [name, raeuber] of [['krieger', false], ['raeuber', true]]) {
    if (!spiel[name].some((e) => e.leben <= 0)) continue;
    for (const { id, art, x, z, leben } of spiel[name]) if (leben <= 0) ereignisse.push({ was: 'gefallen', id, art, x, z, raeuber });
    spiel[name] = spiel[name].filter((e) => e.leben > 0);
  }
  const weg = spiel.gebaeude.filter((g) => g.leben <= 0);
  if (weg.length) {
    for (const g of weg) { ereignisse.push({ was: 'zerstoert', ...ortVon(g) }); if (g.art !== 'mauer') spiel.verluste++; }
    // Das gefallene Dorfzentrum bleibt als Ruine stehen
    spiel.gebaeude = spiel.gebaeude.filter((g) => g.leben > 0 || g.art === 'dorfzentrum');
    const zentrum = weg.find((g) => g.art === 'dorfzentrum');
    if (zentrum) { zentrum.leben = 0; spiel.phase = 'niederlage'; ereignisse.push({ was: 'niederlage' }); return; }
  }
  if (raeuberUebrig(spiel)) return;
  if (istLetzteNacht(spiel)) { spiel.phase = 'sieg'; ereignisse.push({ was: 'sieg' }); return; }
  spiel.nacht++;
  spiel.phase = 'tag';
  spiel.phaseRest = TAG.dauer;
  for (const k of spiel.krieger) k.befehl = k.kaempft = false;
  stelleAuf(spiel);
  ereignisse.push({ was: 'morgen' });
}
