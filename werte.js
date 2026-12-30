// Alle Werte zum Anpassen. Längen: 1 Bauplatz ist 2 Einheiten breit.

// --- Rohstoffe und Gebäude ------------------------------------------------

export const ROHSTOFFE = ['holz', 'stein', 'nahrung'];

export const START = {
  rohstoffe: { holz: 150, stein: 80, nahrung: 80 },
  dorfzentrum: { spalte: 10, zeile: 10 },
};

// So viel kommt pro Minute immer herein, auch ohne Betriebe. Damit bleibt man nie stecken.
export const GRUNDERTRAG = { holz: 10, stein: 5, nahrung: 10 };

// So viel der Kosten gibt ein Abriss zurück (0.5 = die Hälfte)
export const ABRISS_ANTEIL = 0.5;

// groesse:     Bauplätze pro Seite
// stufen:      Werte für Stufe 1, 2 und 3
//   kosten       was Bau oder Ausbau kostet
//   bauzeit      Sekunden
//   bewohner     so viele wohnen hier
//   arbeiter     so viele können hier arbeiten
//   proArbeiter  Ertrag pro Arbeiter und Minute
//   plaetze      so viele Krieger haben hier Platz
//   leben        so viel Schaden hält es aus
//   schaden, reichweite   Pfeile des Wachturms, 2 Einheiten sind ein Bauplatz
export const GEBAEUDE = {
  dorfzentrum: {
    name: 'Dorfzentrum', groesse: 4, einmalig: true,
    stufen: [
      { kosten: {}, bauzeit: 0, bewohner: 5, leben: 600 },
      { kosten: { holz: 250, stein: 200, nahrung: 100 }, bauzeit: 60, bewohner: 8, leben: 1000 },
      { kosten: { holz: 600, stein: 600, nahrung: 300 }, bauzeit: 120, bewohner: 12, leben: 1500 },
    ],
  },
  wohnhaus: {
    name: 'Wohnhaus', groesse: 2,
    stufen: [
      { kosten: { holz: 40, nahrung: 20 }, bauzeit: 10, bewohner: 3, leben: 200 },
      { kosten: { holz: 70, stein: 40, nahrung: 30 }, bauzeit: 20, bewohner: 5, leben: 300 },
      { kosten: { holz: 140, stein: 120, nahrung: 60 }, bauzeit: 35, bewohner: 8, leben: 420 },
    ],
  },
  holzfaeller: {
    name: 'Holzfäller', groesse: 2, liefert: 'holz',
    stufen: [
      { kosten: { holz: 30 }, bauzeit: 8, arbeiter: 2, proArbeiter: 20, leben: 180 },
      { kosten: { holz: 60, stein: 30 }, bauzeit: 18, arbeiter: 3, proArbeiter: 24, leben: 270 },
      { kosten: { holz: 130, stein: 100 }, bauzeit: 30, arbeiter: 4, proArbeiter: 28, leben: 380 },
    ],
  },
  steinbruch: {
    name: 'Steinbruch', groesse: 3, liefert: 'stein',
    stufen: [
      { kosten: { holz: 50 }, bauzeit: 12, arbeiter: 2, proArbeiter: 15, leben: 180 },
      { kosten: { holz: 90, stein: 30 }, bauzeit: 22, arbeiter: 3, proArbeiter: 18, leben: 270 },
      { kosten: { holz: 180, stein: 90 }, bauzeit: 36, arbeiter: 4, proArbeiter: 22, leben: 380 },
    ],
  },
  bauernhof: {
    name: 'Bauernhof', groesse: 3, liefert: 'nahrung',
    stufen: [
      { kosten: { holz: 40 }, bauzeit: 10, arbeiter: 2, proArbeiter: 20, leben: 180 },
      { kosten: { holz: 80, stein: 30 }, bauzeit: 20, arbeiter: 3, proArbeiter: 24, leben: 270 },
      { kosten: { holz: 150, stein: 100 }, bauzeit: 32, arbeiter: 4, proArbeiter: 28, leben: 380 },
    ],
  },
  kaserne: {
    name: 'Kaserne', groesse: 3,
    stufen: [
      { kosten: { holz: 100, stein: 60 }, bauzeit: 25, plaetze: 6, leben: 350 },
      { kosten: { holz: 180, stein: 140 }, bauzeit: 40, plaetze: 10, leben: 520 },
      { kosten: { holz: 320, stein: 280 }, bauzeit: 60, plaetze: 15, leben: 750 },
    ],
  },
  wachturm: {
    name: 'Wachturm', groesse: 2,
    stufen: [
      { kosten: { holz: 50, stein: 40 }, bauzeit: 15, leben: 250, schaden: 8, reichweite: 11 },
      { kosten: { holz: 80, stein: 90 }, bauzeit: 25, leben: 400, schaden: 12, reichweite: 11.5 },
      { kosten: { holz: 140, stein: 180 }, bauzeit: 40, leben: 600, schaden: 17, reichweite: 12 },
    ],
  },
  mauer: {
    name: 'Mauer', groesse: 1,
    stufen: [
      { kosten: { holz: 6 }, bauzeit: 3, leben: 120 },
      { kosten: { stein: 10 }, bauzeit: 5, leben: 280 },
      { kosten: { holz: 6, stein: 20 }, bauzeit: 8, leben: 500 },
    ],
  },
};

// --- Krieger ----------------------------------------------------------------

// kosten:      einmalig bei der Ausbildung
// ausbildung:  Sekunden in der Kaserne
// tempo:       Einheiten pro Sekunde, 2 Einheiten sind ein Bauplatz
// abstand:     so viel Platz braucht einer in der Aufstellung
// schlaegt:    gegen diese Art ist er stark, auch gegen Räuber dieser Art
// leben:       so viel Schaden hält er aus
// schaden:     pro Hieb oder Pfeil, alle so viele Sekunden (alle)
// reichweite:  Einheiten
export const KRIEGER = {
  schwert: { name: 'Schwertkämpfer', kurz: 'Schwert', kosten: { nahrung: 40, stein: 20 }, ausbildung: 10, tempo: 3.2, abstand: 1.6, schlaegt: 'reiter', leben: 100, schaden: 14, alle: 1, reichweite: 1.8 },
  bogen: { name: 'Bogenschützen', kurz: 'Bogen', kosten: { nahrung: 30, holz: 40 }, ausbildung: 10, tempo: 3.4, abstand: 1.6, schlaegt: 'schwert', leben: 50, schaden: 10, alle: 1.2, reichweite: 8 },
  reiter: { name: 'Reiter', kurz: 'Reiter', kosten: { nahrung: 80, holz: 30 }, ausbildung: 16, tempo: 6, abstand: 2.8, schlaegt: 'bogen', leben: 140, schaden: 17, alle: 1, reichweite: 2 },
};
export const WARTESCHLANGE = 5; // so viele können pro Kaserne gleichzeitig in Ausbildung sein

// --- Tag, Nacht und Räuber ---------------------------------------------------

export const TAG = {
  erster: 300,              // Sekunden bis zur ersten Nacht
  dauer: 180,               // Sekunden, alle weiteren Tage
  warnung: 30,              // so viele Sekunden vor der Nacht kommt eine Meldung
};

// Gleiche Arten wie bei den Kriegern, damit klar ist, wer gegen wen stark ist
export const RAEUBER = {
  schwert: { name: 'Axträuber', tempo: 2.6, schlaegt: 'reiter', leben: 70, schaden: 11, alle: 1.1, reichweite: 1.8 },
  bogen: { name: 'Räuberschützen', tempo: 2.7, schlaegt: 'schwert', leben: 45, schaden: 8, alle: 1.4, reichweite: 8 },
  reiter: { name: 'Räuberreiter', tempo: 5.2, schlaegt: 'bogen', leben: 110, schaden: 14, alle: 1.1, reichweite: 2 },
};

// Eine Zeile pro Nacht. Wer alle übersteht, hat gewonnen.
export const WELLEN = [
  { schwert: 3 },
  { schwert: 5 },
  { schwert: 5, bogen: 2 },
  { schwert: 6, bogen: 4 },
  { schwert: 6, bogen: 3, reiter: 3 },
  { schwert: 9, bogen: 5, reiter: 3 },
  { schwert: 9, bogen: 8, reiter: 5 },
  { schwert: 12, bogen: 8, reiter: 8 },
  { schwert: 14, bogen: 11, reiter: 10 },
  { schwert: 18, bogen: 14, reiter: 12 },
];

export const KAMPF = {
  stark: 1.8,               // Schaden mal so viel gegen die Art, die man schlägt
  haerterProNacht: 0.03,    // so viel mehr Leben und Schaden haben Räuber jede Nacht (0.03 = 3 %)
  abstandRaeuber: 1.2,      // Sekunden zwischen zwei Räubern
  startZ: -96,              // hier tauchen sie auf dem Talweg auf
  sichtRaeuber: 7,          // so weit laufen sie einem Krieger entgegen
  sichtKrieger: 11,         // so weit laufen Krieger einem Räuber entgegen
  nahkontakt: 3,            // so nah wehrt sich jeder, auch unterwegs auf einen Befehl
  leine: 14,                // weiter weg von der Fahne kehren sie um
  umwegZumDorfzentrum: 12,  // andere Häuser greifen sie an, wenn das Dorfzentrum so viel weiter weg ist
  turmAlle: 1.2,            // Sekunden zwischen zwei Pfeilen des Wachturms
  heilzeit: 60,             // so viele Sekunden brauchen Krieger und Gebäude am Tag, bis alles geheilt ist
};

export const SPEICHERN_ALLE = 10; // Sekunden

// --- Karte, Kamera, Bedienung ---------------------------------------------

export const KARTE = {
  feld: 2,          // Breite eines Bauplatzes
  spalten: 24,      // Bauplätze von links nach rechts
  zeilen: 24,       // Bauplätze von hinten nach vorne
  linksX: -22,      // linke Kante des Rasters
  hintenZ: -24,     // hintere Kante des Rasters
  zufall: 7,        // andere Zahl = andere Bäume und Felsen
  baeume: 900,
};

export const KAMERA = {
  blickwinkel: 40,          // Grad
  naechste: 22,             // kleinster Abstand
  weiteste: 115,            // grösster Abstand
  start: 84,
  neigungNah: 44,           // Grad nach unten, ganz herangezoomt
  neigungFern: 29,          // Grad nach unten, ganz herausgezoomt
  grenzen: { links: -34, rechts: 26, hinten: -32, vorne: 28 },
};

export const BEDIENUNG = {
  tippWeg: 10,              // so viele Pixel darf ein Tippen wackeln
  tippZeit: 450,            // Millisekunden
  zoomKnopf: 1.35,          // Faktor pro Druck auf Plus oder Minus
  tastenTempo: 0.9,         // Verschieben mit Pfeiltasten, Anteil des Abstands pro Sekunde
};
