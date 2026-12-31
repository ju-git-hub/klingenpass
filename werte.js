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
// stufen:      Werte für Stufe 1 bis 5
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
      { kosten: { holz: 1100, stein: 1200, nahrung: 600 }, bauzeit: 180, bewohner: 17, leben: 2200 },
      { kosten: { holz: 1900, stein: 2200, nahrung: 1000 }, bauzeit: 240, bewohner: 23, leben: 3100 },
    ],
  },
  wohnhaus: {
    name: 'Wohnhaus', groesse: 2,
    stufen: [
      { kosten: { holz: 40, nahrung: 20 }, bauzeit: 10, bewohner: 3, leben: 200 },
      { kosten: { holz: 70, stein: 40, nahrung: 30 }, bauzeit: 20, bewohner: 5, leben: 300 },
      { kosten: { holz: 140, stein: 120, nahrung: 60 }, bauzeit: 35, bewohner: 8, leben: 420 },
      { kosten: { holz: 240, stein: 240, nahrung: 110 }, bauzeit: 50, bewohner: 11, leben: 560 },
      { kosten: { holz: 400, stein: 420, nahrung: 180 }, bauzeit: 70, bewohner: 15, leben: 720 },
    ],
  },
  holzfaeller: {
    name: 'Holzfäller', groesse: 2, liefert: 'holz',
    stufen: [
      { kosten: { holz: 30 }, bauzeit: 8, arbeiter: 2, proArbeiter: 20, leben: 180 },
      { kosten: { holz: 60, stein: 30 }, bauzeit: 18, arbeiter: 3, proArbeiter: 24, leben: 270 },
      { kosten: { holz: 130, stein: 100 }, bauzeit: 30, arbeiter: 4, proArbeiter: 28, leben: 380 },
      { kosten: { holz: 230, stein: 200 }, bauzeit: 45, arbeiter: 5, proArbeiter: 32, leben: 500 },
      { kosten: { holz: 380, stein: 360 }, bauzeit: 60, arbeiter: 6, proArbeiter: 36, leben: 650 },
    ],
  },
  steinbruch: {
    name: 'Steinbruch', groesse: 3, liefert: 'stein',
    stufen: [
      { kosten: { holz: 50 }, bauzeit: 12, arbeiter: 2, proArbeiter: 15, leben: 180 },
      { kosten: { holz: 90, stein: 30 }, bauzeit: 22, arbeiter: 3, proArbeiter: 18, leben: 270 },
      { kosten: { holz: 180, stein: 90 }, bauzeit: 36, arbeiter: 4, proArbeiter: 22, leben: 380 },
      { kosten: { holz: 300, stein: 170 }, bauzeit: 50, arbeiter: 5, proArbeiter: 26, leben: 500 },
      { kosten: { holz: 480, stein: 300 }, bauzeit: 65, arbeiter: 6, proArbeiter: 30, leben: 650 },
    ],
  },
  bauernhof: {
    name: 'Bauernhof', groesse: 3, liefert: 'nahrung',
    stufen: [
      { kosten: { holz: 40 }, bauzeit: 10, arbeiter: 2, proArbeiter: 20, leben: 180 },
      { kosten: { holz: 80, stein: 30 }, bauzeit: 20, arbeiter: 3, proArbeiter: 24, leben: 270 },
      { kosten: { holz: 150, stein: 100 }, bauzeit: 32, arbeiter: 4, proArbeiter: 28, leben: 380 },
      { kosten: { holz: 260, stein: 200 }, bauzeit: 48, arbeiter: 5, proArbeiter: 32, leben: 500 },
      { kosten: { holz: 430, stein: 360 }, bauzeit: 64, arbeiter: 6, proArbeiter: 36, leben: 650 },
    ],
  },
  kaserne: {
    name: 'Kaserne', groesse: 3,
    stufen: [
      { kosten: { holz: 100, stein: 60 }, bauzeit: 25, plaetze: 6, leben: 350 },
      { kosten: { holz: 180, stein: 140 }, bauzeit: 40, plaetze: 10, leben: 520 },
      { kosten: { holz: 320, stein: 280 }, bauzeit: 60, plaetze: 15, leben: 750 },
      { kosten: { holz: 540, stein: 500 }, bauzeit: 80, plaetze: 20, leben: 1000 },
      { kosten: { holz: 850, stein: 850 }, bauzeit: 100, plaetze: 26, leben: 1300 },
    ],
  },
  wachturm: {
    name: 'Wachturm', groesse: 2,
    stufen: [
      { kosten: { holz: 50, stein: 40 }, bauzeit: 15, leben: 250, schaden: 8, reichweite: 11 },
      { kosten: { holz: 80, stein: 90 }, bauzeit: 25, leben: 400, schaden: 12, reichweite: 11.5 },
      { kosten: { holz: 140, stein: 180 }, bauzeit: 40, leben: 600, schaden: 17, reichweite: 12 },
      { kosten: { holz: 230, stein: 320 }, bauzeit: 55, leben: 850, schaden: 23, reichweite: 12.5 },
      { kosten: { holz: 360, stein: 540 }, bauzeit: 70, leben: 1150, schaden: 30, reichweite: 13 },
    ],
  },
  mauer: {
    name: 'Mauer', groesse: 1,
    stufen: [
      { kosten: { holz: 6 }, bauzeit: 3, leben: 120 },
      { kosten: { stein: 10 }, bauzeit: 5, leben: 280 },
      { kosten: { holz: 6, stein: 20 }, bauzeit: 8, leben: 500 },
      { kosten: { holz: 10, stein: 35 }, bauzeit: 10, leben: 760 },
      { kosten: { holz: 15, stein: 60 }, bauzeit: 12, leben: 1080 },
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
  // Diebe meiden den Kampf. traegt: so viel stiehlt einer aus einem Betrieb. schleicht: Tempo, bis er bei der Brücke losrennt
  dieb: { name: 'Diebe', tempo: 4.4, schleicht: 2.5, leben: 80, schaden: 8, alle: 1.1, reichweite: 1.8, traegt: 40 },
  // Kommt nur in der letzten Nacht eines Levels, als Letzter
  hauptmann: { name: 'Räuberhauptmann', tempo: 2.3, leben: 700, schaden: 32, alle: 1.4, reichweite: 2.4 },
};

// Eine Zeile pro Nacht. Ein Level nutzt so viele davon, wie es Nächte hat. In der letzten kommt dazu der Hauptmann.
// hinten: kommen über den Pass, vorne: kommen vom anderen Ende der Strasse
export const WELLEN = [
  { hinten: { schwert: 3 } },
  { hinten: { schwert: 4, dieb: 1 } },
  { hinten: { schwert: 3, bogen: 1 }, vorne: { schwert: 2, bogen: 1, dieb: 1 } },
  { hinten: { schwert: 3, bogen: 2, dieb: 1 }, vorne: { schwert: 3, bogen: 2 } },
  { hinten: { schwert: 3, bogen: 3, dieb: 1 }, vorne: { schwert: 3, reiter: 3, dieb: 1 } },
  { hinten: { schwert: 5, bogen: 3, dieb: 1 }, vorne: { schwert: 4, bogen: 2, reiter: 3, dieb: 1 } },
  { hinten: { schwert: 5, bogen: 4, reiter: 2, dieb: 2 }, vorne: { schwert: 4, bogen: 4, reiter: 3, dieb: 1 } },
  { hinten: { schwert: 6, bogen: 4, reiter: 4, dieb: 2 }, vorne: { schwert: 6, bogen: 4, reiter: 4, dieb: 1 } },
  { hinten: { schwert: 7, bogen: 6, reiter: 5, dieb: 2 }, vorne: { schwert: 7, bogen: 5, reiter: 5, dieb: 2 } },
  { hinten: { schwert: 9, bogen: 7, reiter: 6, dieb: 3 }, vorne: { schwert: 9, bogen: 7, reiter: 6, dieb: 2 } },
];

// --- Level -------------------------------------------------------------------

// naechte:  so viele muss man überstehen, höchstens so viele wie WELLEN hat
// haerte:   Leben und Schaden der Räuber mal so viel
// ertrag:   Betriebe liefern mal so viel, ohne Angabe wie üblich
// vorteil:  gilt nach dem Sieg in jedem neuen Dorf
// umgebung: Aussehen, siehe umgebungen.js
// besonders: was sonst noch gilt, als Text für die Levelkarte
// hindernis: hier kann niemand bauen oder gehen. orte: Mitte x, z und Radius
export const LEVEL = [
  { name: 'Alpental', text: 'Hier lernst du, dein Dorf zu verteidigen.', naechte: 6, haerte: 1, ertrag: {}, vorteil: 'vorrat', umgebung: 'alpental' },
  { name: 'Herbstwald', text: 'Rundherum steht dichter Wald, Holz ist nie weit.', naechte: 7, haerte: 1.15, ertrag: { holz: 1.3 }, vorteil: 'gebaeude', umgebung: 'herbstwald',
    besonders: 'Nebel verdeckt die Räuber länger' },
  { name: 'Winterpass', text: 'Auf den gefrorenen Feldern wächst wenig.', naechte: 8, haerte: 1.25, ertrag: { nahrung: 0.7 }, vorteil: 'krieger', umgebung: 'winterpass' },
  { name: 'Felsschlucht', text: 'Stein gibt es genug, Bäume kaum.', naechte: 9, haerte: 1.3, ertrag: { holz: 0.8, stein: 1.4 }, vorteil: 'ertrag', umgebung: 'felsschlucht',
    besonders: 'Felsblöcke nehmen Bauplätze weg',
    hindernis: { art: 'felsblock', orte: [[-10, -13, 3], [9, -14, 3.2], [18, 2, 3.4], [-9, 12, 2.8], [8, 15, 3.4]] } },
  { name: 'Moor', text: 'Das Versteck der Räuber. Hier entscheidet sich alles.', naechte: 10, haerte: 1.35, ertrag: {}, umgebung: 'moor',
    besonders: 'Tümpel nehmen Bauplätze weg',
    hindernis: { art: 'tuempel', orte: [[-11, -11, 3.2], [2, -15, 3], [14, -9, 3.6], [19, 7, 3.4], [7, 14, 3.4], [-7, 15, 3], [-13, 8, 2.2]] } },
];

// {} im Text wird durch die Prozente aus faktor ersetzt
export const VORTEILE = {
  vorrat: { text: 'Mehr Rohstoffe am Anfang', rohstoffe: { holz: 150, stein: 100, nahrung: 100 } },
  gebaeude: { text: 'Gebäude halten {} % mehr aus', faktor: 1.25 },
  krieger: { text: 'Krieger halten {} % mehr aus', faktor: 1.2 },
  ertrag: { text: 'Betriebe liefern {} % mehr', faktor: 1.2 },
};

export const KAMPF = {
  stark: 1.8,               // Schaden mal so viel gegen die Art, die man schlägt
  haerterProNacht: 0.1,     // so viel mehr Leben und Schaden haben Räuber jede Nacht (0.1 = 10 %)
  abstandRaeuber: 1.2,      // Sekunden zwischen zwei Räubern
  startHinten: -96,         // hier tauchen sie auf der Strasse auf, vom Pass her
  startVorne: 88,           // und hier vom anderen Ende der Strasse
  sichtRaeuber: 7,          // so weit laufen sie einem Krieger entgegen
  sichtKrieger: 11,         // so weit laufen Krieger einem Räuber entgegen
  alarm: 16,                // so nah an der Brücke greifen alle Krieger an, egal wo ihre Fahne steht. Ebenso überall auf der Dorfseite
  spurt: 9,                 // so nah an der Brücke rennt ein Dieb los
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
