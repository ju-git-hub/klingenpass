// Tag, Nacht, Räuber und Kampf. Reine Berechnung, ohne 3D-Darstellung.
// Was für die Darstellung wichtig ist (Hiebe, Pfeile, Gefallene), kommt als Liste von Ereignissen zurück.
import { GEBAEUDE, KAMPF, KARTE, KRIEGER, RAEUBER, TAG, WELLEN } from './werte.js';
import { WEG, flaechenMitte } from './karte.js';
import { gehe, lebenVoll, ortVon, stelleAuf, werteVon } from './logik.js';
import { bauKarte, feldZu, istFrei, naechsteFreie, naechsterPunkt, zelle } from './wege.js';

const SCHRITT = 0.1; // Sekunden, feiner wird bei langen Zeitsprüngen nicht gerechnet
const weite = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Räuber werden jede Nacht zäher und schlagen härter zu. */
const haerte = (spiel) => 1 + KAMPF.haerterProNacht * (spiel.nacht - 1);
export const raeuberLeben = (spiel, art) => RAEUBER[art].leben * haerte(spiel);
export const raeuberUebrig = (spiel) => spiel.raeuber.length + spiel.wartend.length;
export const istVorbei = (spiel) => spiel.phase === 'sieg' || spiel.phase === 'niederlage';

export function beginneNacht(spiel) {
  if (spiel.phase !== 'tag') return false;
  spiel.phase = 'nacht';
  spiel.phaseRest = 0; // nachts: Sekunden bis zum nächsten Räuber
  // Die Arten kommen gemischt, nicht nacheinander
  spiel.wartend = Object.entries(WELLEN[spiel.nacht - 1])
    .flatMap(([art, n]) => Array.from({ length: n }, (_, i) => ({ art, rang: (i + 0.5) / n })))
    .sort((a, b) => a.rang - b.rang).map(({ art }) => art);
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
    const ziele = [];
    for (const g of spiel.gebaeude) {
      if (g.art === 'mauer') continue;
      const n = GEBAEUDE[g.art].groesse * KARTE.feld, x0 = KARTE.linksX + g.spalte * KARTE.feld, z0 = KARTE.hintenZ + g.zeile * KARTE.feld;
      for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) ziele.push({ x: x0 + x + 0.5, z: z0 + z + 0.5, weit: g.art === 'dorfzentrum' ? 0 : KAMPF.umwegZumDorfzentrum });
    }
    l.zumDorf = feldZu(l.karte, ziele);
  }
  l.rest -= dt;
  if (l.rest <= 0) {
    l.rest = 0.3;
    l.zuKriegern = feldZu(l.karte, spiel.krieger, KAMPF.sichtRaeuber);
    l.zuRaeubern = feldZu(l.karte, spiel.raeuber, KAMPF.sichtKrieger);
  }
  return l;
}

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

  for (const r of spiel.raeuber) raeuberZug(spiel, r, lage, dt, ereignisse);
  const heim = new Set();
  for (const k of spiel.krieger) kriegerZug(spiel, k, lage, dt, ereignisse, heim);
  for (const g of spiel.gebaeude) if (g.art === 'wachturm' && g.stufe) turmZug(spiel, g, dt, ereignisse);

  drueckeAuseinander([...spiel.raeuber.filter((r) => !r.weg.length), ...spiel.krieger.filter((k) => k.kaempft)], lage.karte);

  // Wer keinen Gegner mehr hat, geht zurück zu seiner Fahne
  lage.heimRest -= dt;
  if (heim.size && lage.heimRest <= 0) { lage.heimRest = 1; for (const art of heim) stelleAuf(spiel, art); }

  raeumeAuf(spiel, ereignisse);
}

function neuerRaeuber(spiel, art, karte) {
  const id = spiel.naechsteId++, seite = ((id * 7) % 5 - 2) * 0.5; // nicht alle in einer Linie
  const weg = WEG.filter(([, z]) => z > KAMPF.startZ && z < -56).map(([x, z]) => ({ x: x + seite, z }));
  weg.push(naechsteFreie(karte, weg.at(-1).x, weg.at(-1).z));
  const { x, z } = weg.shift();
  return { id, art, x, z, weg, leben: raeuberLeben(spiel, art), warte: 0 };
}

function raeuberZug(spiel, r, lage, dt, ereignisse) {
  const werte = RAEUBER[r.art], strecke = werte.tempo * dt, { gegner, d } = naechster(r, spiel.krieger);
  r.warte = Math.max(0, r.warte - dt);
  if (d <= werte.reichweite) return schlage(r, werte, gegner, haerte(spiel), ereignisse);
  if (r.weg.length) return gehe(r, strecke); // noch auf dem Talweg
  loeseVonEcke(r, lage.karte);
  const hier = zelle(r.x, r.z);
  if (lage.zuKriegern.weit[hier] < Infinity) return laufe(r, lage.zuKriegern, gegner, strecke);
  // Steht auf dem Weg ins Dorf ein Gebäude in Reichweite, wird es angegriffen
  let i = hier;
  for (let n = Math.max(1, Math.floor(werte.reichweite)); i >= 0 && n >= 0; n--) {
    if (lage.wer[i]) {
      const g = spiel.gebaeude.find((h) => h.id === lage.wer[i]);
      if (g?.leben > 0) return schlageHaus(r, werte, g, haerte(spiel), ereignisse);
    }
    i = lage.zumDorf.naechste[i];
  }
  laufe(r, lage.zumDorf, null, strecke);
}

function kriegerZug(spiel, k, lage, dt, ereignisse, heim) {
  const werte = KRIEGER[k.art], strecke = werte.tempo * dt, { gegner, d } = naechster(k, spiel.raeuber);
  k.warte = Math.max(0, (k.warte ?? 0) - dt);
  k.kaempft = false;
  // Auf einem Befehl oder weit weg von der Fahne wehren sie sich nur gegen Räuber direkt vor ihnen
  if (gegner && (d <= KAMPF.nahkontakt || (!k.befehl && weite(k, k.platz) < KAMPF.leine))) {
    const nah = d <= werte.reichweite;
    if (nah || lage.zuRaeubern.weit[zelle(k.x, k.z)] < Infinity) {
      k.kaempft = true;
      k.weg = [];
      if (nah) schlage(k, werte, gegner, 1, ereignisse); else laufe(k, lage.zuRaeubern, gegner, strecke);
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
  ereignisse.push({ was: 'pfeil', von: { ...mitte, y: 5 }, nach: { x: gegner.x, z: gegner.z } });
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

/** Niemand steht im anderen. */
function drueckeAuseinander(liste, karte) {
  const platz = (e) => (e.art === 'reiter' ? 0.75 : 0.5);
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
  for (const [name, raeuber] of [['krieger', false], ['raeuber', true]]) {
    if (!spiel[name].some((e) => e.leben <= 0)) continue;
    for (const { id, art, x, z, leben } of spiel[name]) if (leben <= 0) ereignisse.push({ was: 'gefallen', id, art, x, z, raeuber });
    spiel[name] = spiel[name].filter((e) => e.leben > 0);
  }
  const weg = spiel.gebaeude.filter((g) => g.leben <= 0);
  if (weg.length) {
    for (const g of weg) ereignisse.push({ was: 'zerstoert', ...ortVon(g) });
    // Das gefallene Dorfzentrum bleibt als Ruine stehen
    spiel.gebaeude = spiel.gebaeude.filter((g) => g.leben > 0 || g.art === 'dorfzentrum');
    const zentrum = weg.find((g) => g.art === 'dorfzentrum');
    if (zentrum) { zentrum.leben = 0; spiel.phase = 'niederlage'; ereignisse.push({ was: 'niederlage' }); return; }
  }
  if (raeuberUebrig(spiel)) return;
  if (spiel.nacht >= WELLEN.length) { spiel.phase = 'sieg'; ereignisse.push({ was: 'sieg' }); return; }
  spiel.nacht++;
  spiel.phase = 'tag';
  spiel.phaseRest = TAG.dauer;
  for (const k of spiel.krieger) k.befehl = k.kaempft = false;
  stelleAuf(spiel);
  ereignisse.push({ was: 'morgen' });
}
