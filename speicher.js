// Speichert den Spielstand auf diesem Gerät.
// Nur dieses Modul weiss, wo der Stand liegt. Für einen späteren Abgleich zwischen PC und Handy
// tragen die Daten Zeitpunkt und fortlaufende Nummer, damit man den neueren Stand erkennt.
import { uebernimm } from './logik.js';

const NAME = 'klingenpass.spielstand', EINSTELLUNGEN = 'klingenpass.einstellungen';

/** ton: an oder aus. einfuehrung: Nummer des Schritts, null solange nie eine lief. */
export function ladeEinstellungen(ablage) {
  const einstellungen = { ton: true, einfuehrung: null };
  try {
    const g = JSON.parse((ablage ?? window.localStorage).getItem(EINSTELLUNGEN)) ?? {};
    if (typeof g.ton === 'boolean') einstellungen.ton = g.ton;
    if (Number.isInteger(g.einfuehrung) && g.einfuehrung >= 0) einstellungen.einfuehrung = g.einfuehrung;
  } catch { /* dann gelten die üblichen Werte */ }
  return einstellungen;
}
export function sichereEinstellungen(einstellungen, ablage) {
  try { (ablage ?? window.localStorage).setItem(EINSTELLUNGEN, JSON.stringify(einstellungen)); } catch { /* gilt dann nur bis zum Schliessen */ }
}

export class Speicher {
  /** ablage: etwas mit getItem, setItem und removeItem. Ohne Angabe der Speicher des Browsers. */
  constructor(ablage) {
    try { this.ablage = ablage ?? window.localStorage; } catch { this.ablage = null; }
    this.nummer = 0;
    this.veraltet = false; // true: ein anderes Fenster hat inzwischen einen neueren Stand gespeichert
  }

  /** { spiel, problem }. spiel ist null, wenn nichts Brauchbares da ist. */
  laden() {
    let text = null;
    try {
      text = this.ablage.getItem(NAME);
      if (text === null) return { spiel: null, problem: false };
      const daten = JSON.parse(text);
      const spiel = uebernimm(daten.spiel);
      if (!spiel) throw new Error('Spielstand ungültig');
      this.nummer = Number.isInteger(daten.nummer) ? daten.nummer : 0;
      return { spiel, problem: false };
    } catch (fehler) {
      console.warn('Spielstand nicht lesbar', fehler);
      // Unlesbaren Stand beiseitelegen, statt ihn zu überschreiben
      try { if (text !== null) this.ablage.setItem(`${NAME}.defekt`, text); } catch { /* nichts zu machen */ }
      return { spiel: null, problem: true };
    }
  }

  /** false, wenn nicht gespeichert wurde: Browser lässt es nicht zu, oder der Stand ist veraltet. */
  sichern(spiel) {
    try {
      if (this.gespeicherteNummer() > this.nummer) { this.veraltet = true; return false; }
      this.ablage.setItem(NAME, JSON.stringify({ nummer: this.nummer + 1, gespeichert: Date.now(), spiel }));
      this.nummer++;
      return true;
    } catch {
      return false;
    }
  }

  gespeicherteNummer() {
    const text = this.ablage.getItem(NAME);
    try { return JSON.parse(text)?.nummer ?? 0; } catch { return 0; }
  }
}
