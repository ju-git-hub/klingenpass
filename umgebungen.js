// Aussehen der fünf Landschaften. Die Form des Tals ist überall gleich, siehe karte.js.
// Welche zu einem Level gehört, steht in LEVEL (werte.js).

// licht:     tag und nacht: Himmel, Sonne oder Mond und ihre Stärke, Umgebung von oben und unten und ihre Stärke
// nebel:     so weit hinter der Bildmitte beginnt er und verdeckt er alles. raster: Farbe der Bauplätze, wenn hell nicht zu sehen ist
// wiese:     zwei Töne des Bodens
// fels:      Töne der Felsen. schichten: als Streifen übereinander
// decke:     Farbe oben auf den Felsen, zum Beispiel Schnee oder Moos
// felsAb:    ab dieser Höhe ist der Boden kahl. gipfel: ab dieser Höhe ungefähr diese Farbe
// baeume:    Anzahl am Hang, einzeln: Anteil im Tal, arten: Form (welt.js), Anteil, Grösse
// gras:      Farbe und Höhe der Büschel
// laub:      Farben der Blätter am Boden. wetter: was in der Luft treibt
export const UMGEBUNGEN = {
  alpental: {
    licht: {
      tag: { himmel: 0xdfe6e4, sonne: 0xffe3b8, staerke: 3.1, oben: 0xcfe0f0, unten: 0x7d7a4e, umgebung: 1.5 },
      nacht: { himmel: 0x1b2740, sonne: 0xb4c8ee, staerke: 1.75, oben: 0x93abd2, unten: 0x46506a, umgebung: 1.4 },
    },
    nebel: [45, 260],
    wiese: [0x86ab48, 0x7da342], ufer: 0x9b7f58, weg: 0x9d8566, bach: 0x4f9fc4, schaum: 0xb9dfec,
    fels: [0x9c968c, 0xa8a196, 0x8d8982, 0xb0a79a], felsAb: 21, gipfel: { ab: 25, ton: 0xf1f4f7 },
    baeume: { anzahl: 900, einzeln: 0.3, arten: [{ form: 'tanne', anteil: 1 }] },
    gras: { ton: 0x6f9a3a, hoehe: 1 },
  },
  herbstwald: {
    licht: {
      tag: { himmel: 0xe2cfae, sonne: 0xffcf8e, staerke: 3, oben: 0xe6d8bd, unten: 0x7d6a3e, umgebung: 1.45 },
      nacht: { himmel: 0x2a2a3c, sonne: 0xb9c4e4, staerke: 1.7, oben: 0x9aa3c4, unten: 0x544a4a, umgebung: 1.4 },
    },
    nebel: [2, 95],
    wiese: [0x8f9440, 0x848a3a], ufer: 0x86683f, weg: 0xa07f55, bach: 0x3f8391, schaum: 0xa9cfce,
    fels: [0x8b8374, 0x978e7c, 0x7d776b], decke: 0x7f8440, felsAb: 34,
    baeume: {
      anzahl: 860, einzeln: 0.3,
      arten: [
        { form: 'laubOrange', anteil: 0.3 }, { form: 'laubRot', anteil: 0.2 }, { form: 'laubGelb', anteil: 0.24 },
        { form: 'tanneDunkel', anteil: 0.26, gross: 1.1 },
      ],
    },
    gras: { ton: 0xa08a3a, hoehe: 1 },
    laub: [0xc9682a, 0xb5442a, 0xdba23a],
    wetter: { ton: 0xd27a30, anzahl: 140, gross: 0.6, fall: 1.5, wind: 1.6 },
  },
  winterpass: {
    licht: {
      tag: { himmel: 0xd5e2ee, sonne: 0xfff0da, staerke: 2.6, oben: 0xc6dbf8, unten: 0xb4c4d6, umgebung: 1.55 },
      nacht: { himmel: 0x1c2c48, sonne: 0xaec6f2, staerke: 1.15, oben: 0x86a2d2, unten: 0x4a5a7c, umgebung: 1.05 },
    },
    nebel: [40, 240], raster: 0x3f5068,
    wiese: [0xeef3f8, 0xe3ebf4], ufer: 0xb9cad8, weg: 0xa79a8c, bach: 0x86c3d1, schaum: 0xe6f4f8,
    fels: [0x68738a, 0x747f95, 0x5c667b], decke: 0xf0f5fa, felsAb: 999,
    baeume: { anzahl: 620, einzeln: 0.24, arten: [{ form: 'tanneSchnee', anteil: 0.86, gross: 1.05 }, { form: 'kahl', anteil: 0.14 }] },
    gras: { ton: 0xb9aa7c, hoehe: 0.8 },
    wetter: { ton: 0xffffff, anzahl: 480, gross: 0.42, fall: 3, wind: 0.8 },
  },
  felsschlucht: {
    licht: {
      tag: { himmel: 0xe9dccb, sonne: 0xffe8cc, staerke: 2.9, oben: 0xdfe0e2, unten: 0x9a7560, umgebung: 1.35 },
      nacht: { himmel: 0x262640, sonne: 0xbcc6ea, staerke: 1.7, oben: 0x9ca4cc, unten: 0x5c4a56, umgebung: 1.35 },
    },
    nebel: [45, 260],
    wiese: [0xc7a07a, 0xbd9570], ufer: 0x9c6a4a, weg: 0xdabf9e, bach: 0x4c9d9b, schaum: 0xb8dcd4,
    fels: [0xb0664c, 0xc68a68, 0xa05842, 0xd0a582], schichten: true, felsAb: 999,
    baeume: { anzahl: 90, einzeln: 0.08, arten: [{ form: 'foehre', anteil: 0.75 }, { form: 'kahl', anteil: 0.25, gross: 0.7 }] },
    gras: { ton: 0xb79a4e, hoehe: 0.9 },
  },
  moor: {
    licht: {
      tag: { himmel: 0x93a29b, sonne: 0xdfe3c8, staerke: 1.9, oben: 0xaebcb4, unten: 0x55583e, umgebung: 1.55 },
      nacht: { himmel: 0x1a2829, sonne: 0xa6c4c0, staerke: 1.5, oben: 0x84a29e, unten: 0x3e4a42, umgebung: 1.4 },
    },
    nebel: [4, 130],
    wiese: [0x74724a, 0x696844], ufer: 0x4d4630, weg: 0x7c6a50, bach: 0x3b6462, schaum: 0x86a59c,
    fels: [0x6a6d66, 0x767970, 0x5d605a], decke: 0x666a40, felsAb: 999,
    baeume: { anzahl: 380, einzeln: 0.16, arten: [{ form: 'kahl', anteil: 0.62, gross: 1.2 }, { form: 'tanneDunkel', anteil: 0.38, gross: 1.1 }] },
    gras: { ton: 0x59622f, hoehe: 1.7 },
  },
};
