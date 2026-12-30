// Erste Schritte für ein neues Dorf. Reine Berechnung: Welcher Schritt ist dran?
import { GEBAEUDE } from './werte.js';
import { heerGroesse } from './logik.js';

const steht = (art) => (spiel) => spiel.gebaeude.some((g) => g.art === art);
const { holz, stein } = GEBAEUDE.kaserne.stufen[0].kosten;

// zeig:  was hervorgehoben wird: eine Gebäudeart im Baumenü oder die Id eines Knopfs
// getan: erfüllt, sobald das Spiel so weit ist. Oder ein Wort, das tue() meldet.
export const SCHRITTE = [
  { text: 'Baue einen Holzfäller. Holz brauchst du für fast alles.', zeig: 'holzfaeller', getan: steht('holzfaeller') },
  { text: 'Baue einen Bauernhof. Krieger kosten Nahrung.', zeig: 'bauernhof', getan: steht('bauernhof') },
  { text: `Spare ${holz} Holz und ${stein} Stein und baue eine Kaserne.`, zeig: 'kaserne', getan: steht('kaserne') },
  { text: 'Tippe die fertige Kaserne an und bilde einen Krieger aus.', getan: (spiel) => heerGroesse(spiel) > 0 },
  { text: 'Wähle unten deine Truppe und tippe auf den Platz vor der Brücke.', zeig: 'truppen', getan: 'schicken' },
  { text: 'Tippe oben auf die Zeit. Dort siehst du, welche Räuber kommen.', zeig: 'zeit', getan: 'nacht' },
];

export class Einfuehrung {
  /** schritt: Nummer des laufenden Schritts, ab SCHRITTE.length ist sie vorbei. */
  constructor(schritt) { this.schritt = schritt; this.gemeldet = new Set(); }

  get laeuft() { return this.schritt < SCHRITTE.length; }

  tue(was) { this.gemeldet.add(was); }

  /** Rückt vor, soweit Schritte erfüllt sind. true, wenn sich etwas geändert hat. */
  pruefe(spiel) {
    const vorher = this.schritt;
    // Ist der einzige Krieger gefallen, braucht es zuerst einen neuen
    if (SCHRITTE[vorher]?.getan === 'schicken' && !heerGroesse(spiel)) this.schritt--;
    while (this.laeuft) {
      const { getan } = SCHRITTE[this.schritt];
      if (!(typeof getan === 'string' ? this.gemeldet.has(getan) : getan(spiel))) break;
      this.schritt++;
    }
    return this.schritt !== vorher;
  }

  beginne() { this.schritt = 0; this.gemeldet.clear(); }
  beende() { this.schritt = SCHRITTE.length; }
}
