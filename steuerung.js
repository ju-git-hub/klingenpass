// Kamera sowie Bedienung mit Maus, Touch und Tastatur.
import * as THREE from './three.module.min.js';
import { BEDIENUNG, KAMERA } from './werte.js';

const klemme = (w, von, bis) => Math.min(bis, Math.max(von, w));

export class Steuerung {
  /**
   * beiTippen(punkt, istMaus) erhält die Stelle in Bildschirm-Anteilen von -1 bis 1.
   * beiSchweben(punkt) meldet den Mauszeiger ohne gedrückte Taste.
   */
  constructor(flaeche, kamera, { beiTippen, beiBewegung, beiSchweben }) {
    this.flaeche = flaeche;
    this.kamera = kamera;
    this.beiTippen = beiTippen;
    this.beiBewegung = beiBewegung;
    this.beiSchweben = beiSchweben;
    this.ziel = new THREE.Vector3();
    this.schwung = new THREE.Vector3();
    this.finger = new Map();
    this.tasten = new Set();
    this.ruhig = matchMedia('(prefers-reduced-motion: reduce)');
    this.strahl = new THREE.Raycaster();
    this.startAnsicht(true);
    this.verbinde();
  }

  startAnsicht(sofort = false) {
    // Im Hochformat weiter weg beginnen, sonst sieht man zu wenig vom Tal
    const hochkant = klemme(1.25 / this.kamera.aspect, 1, 1.45);
    this.anker = null;
    this.schwung.set(0, 0, 0);
    this.abstandSoll = klemme(KAMERA.start * hochkant, KAMERA.naechste, KAMERA.weiteste);
    this.zielSoll = new THREE.Vector3(this.kamera.aspect < 0.8 ? -11 : -2, 0, -6);
    if (sofort) { this.ziel.copy(this.zielSoll); this.abstand = this.abstandSoll; this.zielSoll = null; }
    this.stelleKamera();
  }

  stelleKamera() {
    const g = KAMERA.grenzen;
    this.ziel.x = klemme(this.ziel.x, g.links, g.rechts);
    this.ziel.z = klemme(this.ziel.z, g.hinten, g.vorne);
    const weite = (this.abstand - KAMERA.naechste) / (KAMERA.weiteste - KAMERA.naechste);
    const winkel = THREE.MathUtils.degToRad(KAMERA.neigungNah + (KAMERA.neigungFern - KAMERA.neigungNah) * weite);
    this.kamera.position.set(this.ziel.x, this.abstand * Math.sin(winkel), this.ziel.z + this.abstand * Math.cos(winkel));
    this.kamera.lookAt(this.ziel);
    this.kamera.updateMatrixWorld();
  }

  /** Stelle am Boden unter einem Bildschirmpunkt. */
  bodenBei(punkt) {
    this.strahl.setFromCamera(punkt, this.kamera);
    const { origin, direction } = this.strahl.ray;
    const weg = direction.y < -0.02 ? Math.min(-origin.y / direction.y, 260) : 260;
    return origin.clone().addScaledVector(direction, weg);
  }

  /** Merkt sich, welche Bodenstelle unter Finger oder Mauszeiger liegt. */
  setzeAnker(punkt) {
    this.zielSoll = null;
    this.anker = { punkt: punkt.clone(), boden: this.bodenBei(punkt) };
  }

  halteAnker() {
    if (!this.anker) return;
    const jetzt = this.bodenBei(this.anker.punkt);
    this.ziel.x += this.anker.boden.x - jetzt.x;
    this.ziel.z += this.anker.boden.z - jetzt.z;
    this.stelleKamera();
  }

  zoome(faktor, punkt = new THREE.Vector2(0, 0)) {
    this.schwung.set(0, 0, 0);
    this.setzeAnker(punkt);
    this.abstandSoll = klemme(this.abstandSoll * faktor, KAMERA.naechste, KAMERA.weiteste);
    this.beiBewegung();
  }

  bewege(dt) {
    if (this.tasten.size) {
      const s = this.abstand * BEDIENUNG.tastenTempo * dt;
      const an = (...namen) => (namen.some((n) => this.tasten.has(n)) ? s : 0);
      this.zielSoll = this.anker = null;
      this.ziel.x += an('ArrowRight', 'KeyD') - an('ArrowLeft', 'KeyA');
      this.ziel.z += an('ArrowDown', 'KeyS') - an('ArrowUp', 'KeyW');
    }
    const rest = this.ruhig.matches ? 0 : Math.exp(-dt * 14);
    if (this.zielSoll) {
      this.ziel.lerp(this.zielSoll, 1 - rest);
      if (this.ziel.distanceTo(this.zielSoll) < 0.02) this.zielSoll = null;
    }
    if (!this.finger.size && this.schwung.lengthSq() > 0.05) {
      this.anker = null;
      this.ziel.addScaledVector(this.schwung, dt);
      this.schwung.multiplyScalar(Math.exp(-dt * 6));
    }
    const vorher = this.abstand;
    this.abstand = this.abstandSoll + (this.abstand - this.abstandSoll) * rest;
    if (Math.abs(this.abstand - this.abstandSoll) < 0.01) this.abstand = this.abstandSoll;
    this.stelleKamera();
    if (vorher !== this.abstand || this.finger.size) this.halteAnker();
    else if (!this.finger.size) this.anker = null;
  }

  punktVon(e) {
    const r = this.flaeche.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  }

  verbinde() {
    const f = this.flaeche, finger = this.finger;
    const mitte = () => {
      const p = [...finger.values()];
      return p.reduce((s, q) => s.add(q.punkt), new THREE.Vector2()).divideScalar(p.length);
    };
    const spreizung = () => {
      const [a, b] = [...finger.values()];
      return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    };
    const greife = () => {
      // Laufenden Zoom beenden, damit der Boden am Finger bleibt
      this.abstandSoll = this.abstand;
      this.setzeAnker(mitte());
      if (finger.size === 2) this.griff = { spreizung: spreizung(), abstand: this.abstand };
      this.spur = [{ zeit: performance.now(), ziel: this.ziel.clone() }];
    };

    f.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || finger.size === 2) return;
      try { f.setPointerCapture(e.pointerId); } catch { /* künstliche Ereignisse in Tests */ }
      this.schwung.set(0, 0, 0);
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY, punkt: this.punktVon(e) });
      this.tipp = finger.size === 1 ? { x: e.clientX, y: e.clientY, zeit: performance.now() } : null;
      greife();
    });

    f.addEventListener('pointermove', (e) => {
      const p = finger.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') this.beiSchweben?.(this.punktVon(e)); return; }
      p.x = e.clientX; p.y = e.clientY; p.punkt = this.punktVon(e);
      if (this.tipp) {
        if (Math.hypot(p.x - this.tipp.x, p.y - this.tipp.y) < BEDIENUNG.tippWeg) return;
        this.tipp = null;
        this.flaeche.classList.add('zieht');
      }
      if (finger.size === 2) {
        this.abstand = this.abstandSoll = klemme(
          this.griff.abstand * this.griff.spreizung / spreizung(), KAMERA.naechste, KAMERA.weiteste);
        this.stelleKamera();
      }
      this.anker.punkt.copy(mitte());
      this.halteAnker();
      this.spur.push({ zeit: performance.now(), ziel: this.ziel.clone() });
      if (this.spur.length > 8) this.spur.shift();
      this.beiBewegung();
    });

    const los = (e) => {
      if (!finger.delete(e.pointerId)) return;
      if (finger.size) { this.tipp = null; greife(); return; }
      this.flaeche.classList.remove('zieht');
      const jetzt = performance.now();
      if (this.tipp) {
        if (e.type === 'pointerup' && jetzt - this.tipp.zeit < BEDIENUNG.tippZeit) this.beiTippen(this.punktVon(e), e.pointerType === 'mouse');
      } else if (!this.ruhig.matches) {
        const alt = this.spur.find((s) => jetzt - s.zeit < 100);
        if (alt && jetzt - alt.zeit > 15) this.schwung.subVectors(this.ziel, alt.ziel).divideScalar((jetzt - alt.zeit) / 1000).clampLength(0, 90);
      }
      this.tipp = this.anker = null;
    };
    f.addEventListener('pointerup', los);
    f.addEventListener('pointercancel', los);

    f.addEventListener('wheel', (e) => {
      e.preventDefault();
      const schritt = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      if (!finger.size) this.zoome(Math.exp(klemme(schritt, -240, 240) * 0.0014), this.punktVon(e));
    }, { passive: false });

    const taste = /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (taste.test(e.code)) { this.tasten.add(e.code); this.beiBewegung(); e.preventDefault(); }
      else if (e.key === '+') this.zoome(1 / BEDIENUNG.zoomKnopf);
      else if (e.key === '-') this.zoome(BEDIENUNG.zoomKnopf);
    });
    addEventListener('keyup', (e) => this.tasten.delete(e.code));
    addEventListener('blur', () => this.tasten.clear());
  }
}
