// Alle Geräusche werden hier im Code erzeugt, es braucht keine Tondateien.

/** Kurzer Ton. bis: Tonhöhe am Schluss, ein: Sekunden bis zur vollen Lautstärke */
function klang(c, ziel, { hz, bis = hz, art = 'sine', dauer, laut, ab = 0, ein = 0.005, filter = 0 }) {
  const t = c.currentTime + ab, o = c.createOscillator(), g = c.createGain();
  o.type = art;
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  huelle(g, t, ein, dauer, laut);
  let ende = o;
  if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); ende = f; }
  ende.connect(g).connect(ziel);
  o.start(t); o.stop(t + dauer + 0.02);
}

/** Kurzes Rauschen durch einen Filter. */
function rauschen(c, ziel, { hz, bis = hz, art = 'bandpass', guete = 1, dauer, laut, ab = 0, ein = 0.003 }) {
  const t = c.currentTime + ab, q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  q.buffer = rauschband(c);
  q.loop = true;
  f.type = art; f.Q.value = guete;
  f.frequency.setValueAtTime(hz, t);
  f.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  huelle(g, t, ein, dauer, laut);
  q.connect(f).connect(g).connect(ziel);
  q.start(t, Math.random()); q.stop(t + dauer + 0.02);
}

function huelle(g, t, ein, dauer, laut) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(laut, t + ein);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
}

const baender = new WeakMap();
function rauschband(c) {
  if (!baender.has(c)) {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    baender.set(c, b);
  }
  return baender.get(c);
}

const melodie = (c, z, toene, schritt, mehr) => toene.forEach((hz, i) => klang(c, z, { hz, ab: i * schritt, ...mehr }));
const klopfen = (c, z, ab, laut) => { klang(c, z, { hz: 320, bis: 150, art: 'triangle', dauer: 0.09, laut, ab }); rauschen(c, z, { hz: 1400, dauer: 0.04, laut: laut * 0.7, ab }); };

/** Jedes Geräusch: (Tonrechner, Ziel) => spielt es ab */
export const GERAEUSCHE = {
  knopf: (c, z) => klang(c, z, { hz: 420, bis: 300, art: 'triangle', dauer: 0.06, laut: 0.12 }),
  bauen: (c, z) => { for (const ab of [0, 0.16, 0.32]) klopfen(c, z, ab, 0.3); },
  fertig: (c, z) => melodie(c, z, [523, 784], 0.11, { art: 'triangle', dauer: 0.35, laut: 0.16 }),
  krieger: (c, z) => melodie(c, z, [392, 392, 523], 0.09, { art: 'sawtooth', dauer: 0.16, laut: 0.1, ein: 0.02, filter: 1400 }),
  marsch: (c, z) => { for (const ab of [0, 0.14, 0.28, 0.42]) rauschen(c, z, { hz: 260, art: 'lowpass', dauer: 0.08, laut: 0.35, ab }); },
  abriss: (c, z) => rauschen(c, z, { hz: 900, bis: 160, art: 'lowpass', dauer: 0.5, laut: 0.35 }),
  hieb: (c, z) => { const h = 0.9 + Math.random() * 0.3; klang(c, z, { hz: 1900 * h, bis: 1500 * h, art: 'square', dauer: 0.1, laut: 0.035 }); klang(c, z, { hz: 3150 * h, dauer: 0.18, laut: 0.05 }); rauschen(c, z, { hz: 3200, dauer: 0.05, laut: 0.12 }); },
  holz: (c, z) => klopfen(c, z, 0, 0.22),
  pfeil: (c, z) => rauschen(c, z, { hz: 2600, bis: 900, guete: 3, dauer: 0.18, laut: 0.16, ein: 0.02 }),
  gefallen: (c, z) => klang(c, z, { hz: 190, bis: 70, art: 'triangle', dauer: 0.22, laut: 0.25 }),
  einsturz: (c, z) => { rauschen(c, z, { hz: 700, bis: 70, art: 'lowpass', dauer: 1.1, laut: 0.6 }); for (const ab of [0.05, 0.2, 0.42]) klopfen(c, z, ab, 0.2); },
  // Die Glocke im Dorfzentrum: Teiltöne einer echten Glocke, zwei Schläge
  glocke: (c, z) => { for (const ab of [0, 0.9]) [[0.5, 0.1, 2.2], [1, 0.16, 1.8], [1.19, 0.08, 1.4], [1.5, 0.06, 1.1], [2, 0.08, 0.9], [2.74, 0.03, 0.5]].forEach(([mal, laut, dauer]) => klang(c, z, { hz: 440 * mal, dauer, laut, ab })); },
  horn: (c, z) => { klang(c, z, { hz: 110, art: 'sawtooth', dauer: 0.9, laut: 0.28, ein: 0.12, filter: 650 }); klang(c, z, { hz: 147, art: 'sawtooth', dauer: 1.5, laut: 0.3, ein: 0.12, ab: 0.8, filter: 750 }); },
  morgen: (c, z) => melodie(c, z, [392, 494, 587, 784], 0.16, { art: 'triangle', dauer: 0.6, laut: 0.14, ein: 0.02 }),
  sieg: (c, z) => { melodie(c, z, [392, 392, 523, 659, 784], 0.2, { art: 'sawtooth', dauer: 0.4, laut: 0.14, ein: 0.02, filter: 1800 }); for (const hz of [523, 659, 784]) klang(c, z, { hz, art: 'sawtooth', dauer: 1.6, laut: 0.1, ein: 0.05, ab: 1.05, filter: 1600 }); },
  niederlage: (c, z) => melodie(c, z, [294, 262, 233, 196], 0.42, { art: 'sawtooth', dauer: 0.8, laut: 0.16, ein: 0.06, filter: 700 }),
  vogel: (c, z) => { const h = 2400 + Math.random() * 1200; for (let i = 0; i < 2 + Math.random() * 3; i++) klang(c, z, { hz: h, bis: h * 1.25, dauer: 0.09, laut: 0.022, ab: i * 0.13, ein: 0.02 }); },
  grille: (c, z) => { for (let i = 0; i < 4; i++) klang(c, z, { hz: 4300, dauer: 0.05, laut: 0.012, ab: i * 0.07, ein: 0.01 }); },
};

// So viele Sekunden liegen mindestens zwischen zwei gleichen Geräuschen, damit eine Schlacht nicht dröhnt
const ABSTAND = { hieb: 0.09, holz: 0.12, pfeil: 0.1, gefallen: 0.12, einsturz: 0.3, fertig: 0.25, bauen: 0.2 };

export class Ton {
  /** Browser erlauben Ton erst nach der ersten Berührung, darum beginnt er erst mit wecke(). */
  constructor(an) { this.an = an; this.zuletzt = {}; this.naechstesTier = 4; }

  wecke() {
    if (!this.an) return;
    if (!this.c) {
      const Rechner = window.AudioContext ?? window.webkitAudioContext;
      if (!Rechner) return;
      this.c = new Rechner();
      this.ziel = this.c.createDynamicsCompressor(); // fängt Spitzen ab, wenn viel zusammenkommt
      this.ziel.connect(this.c.destination);
      // Leises Rauschen des Bachs
      const q = this.c.createBufferSource(), f = this.c.createBiquadFilter();
      this.bach = this.c.createGain();
      q.buffer = rauschband(this.c); q.loop = true;
      f.type = 'lowpass'; f.frequency.value = 520; this.bach.gain.value = 0.02;
      q.connect(f).connect(this.bach).connect(this.ziel);
      q.start();
    }
    if (this.c.state !== 'running') this.c.resume().catch(() => {});
  }

  schlafe() { this.c?.suspend().catch(() => {}); }

  schalte(an) { this.an = an; if (an) this.wecke(); else this.schlafe(); }

  spiele(name) {
    if (!this.an || this.c?.state !== 'running') return;
    const jetzt = this.c.currentTime;
    if (jetzt - (this.zuletzt[name] ?? -9) < (ABSTAND[name] ?? 0)) return;
    this.zuletzt[name] = jetzt;
    GERAEUSCHE[name](this.c, this.ziel);
  }

  /** Vögel am Tag, Grillen in der Nacht. */
  umgebung(dt, nacht) {
    this.naechstesTier -= dt;
    if (this.naechstesTier > 0) return;
    this.naechstesTier = nacht ? 0.8 + Math.random() * 1.6 : 2.5 + Math.random() * 6;
    this.spiele(nacht ? 'grille' : 'vogel');
  }

  /** Spielt, was in der Spielwelt geschah. */
  zu(ereignisse) {
    for (const e of ereignisse) {
      const name = { nacht: 'horn', morgen: 'morgen', sieg: 'sieg', niederlage: 'niederlage', zerstoert: 'einsturz', gefallen: 'gefallen', pfeil: 'pfeil', fertig: 'fertig', ausgebildet: 'krieger' }[e.was];
      if (name) this.spiele(name);
      else if (e.was === 'hieb' && e.nah) this.spiele(e.haus ? 'holz' : 'hieb');
    }
  }
}
