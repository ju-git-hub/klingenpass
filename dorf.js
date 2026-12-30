// Zeigt die Gebäude aus dem Spielstand in der 3D-Welt.
import * as THREE from './three.module.min.js';
import { GEBAEUDE } from './werte.js';
import { flaechenMitte } from './karte.js';
import { fortschritt } from './logik.js';
import { gebaeudeForm, geruest } from './haeuser.js';
import { vielfach } from './modelle.js';

const BAUSCHRITTE = 12; // so oft wächst ein Gebäude sichtbar, bis es steht

const mitteVon = (g) => flaechenMitte(g.spalte, g.zeile, GEBAEUDE[g.art].groesse);

/** Wohin eine Mauer weitergeht. 1 hinten, 2 rechts, 4 vorne, 8 links. */
export function mauerMaske(belegt, spalte, zeile) {
  const da = (s, z) => belegt.has(`${s}/${z}`);
  return (da(spalte, zeile - 1) ? 1 : 0) | (da(spalte + 1, zeile) ? 2 : 0) | (da(spalte, zeile + 1) ? 4 : 0) | (da(spalte - 1, zeile) ? 8 : 0);
}

export function baueDorf(szene, schattenNeu) {
  const gruppe = new THREE.Group(), balken = new THREE.Group();
  szene.add(gruppe, balken);
  let merkmal = '', kamine = [];

  // --- Licht in der Nacht: helle Scheiben und ein warmer Schein vor jedem Haus ---
  const lichter = new THREE.Group();
  lichter.visible = false;
  szene.add(lichter);
  const scheiben = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const schein = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const kreis = new THREE.RingGeometry(0, 1, 20, 6).rotateX(-Math.PI / 2);
  kreis.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: kreis.attributes.position.count }, (_, i) => {
    const hell = (1 - Math.min(1, Math.hypot(kreis.attributes.position.getX(i), kreis.attributes.position.getZ(i)))) ** 3; // läuft weich aus
    return [hell, hell * 0.3, hell * 0.04];
  }).flat(), 3));
  const stelle = new THREE.Matrix4();

  function leuchte(form, stoff, orte) {
    const netz = new THREE.InstancedMesh(form, stoff, orte.length);
    orte.forEach(({ x, y = 0, z, gross = 1 }, i) => netz.setMatrixAt(i, stelle.makeScale(gross, 1, gross).setPosition(x, y, z)));
    netz.frustumCulled = false;
    lichter.add(netz);
  }
  const anzeigen = new Map(); // Fortschrittsbalken nach Gebäude-Id

  // --- Vorschau beim Platzieren ---
  const geist = new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.75 }));
  geist.visible = false;
  szene.add(geist);

  function mauern(spiel) {
    return new Set(spiel.gebaeude.filter((g) => g.art === 'mauer').map((g) => `${g.spalte}/${g.zeile}`));
  }

  function neuAufbauen(spiel) {
    for (const netz of gruppe.children) { netz.material.dispose(); netz.dispose(); }
    gruppe.clear();
    const belegt = mauern(spiel), haufen = new Map();
    const lege = (form, stelle, id) => {
      if (!haufen.has(form)) haufen.set(form, { stellen: [], ids: [] });
      haufen.get(form).stellen.push(stelle);
      haufen.get(form).ids.push(id);
    };
    for (const g of spiel.gebaeude) {
      const { x, z } = mitteVon(g), baut = g.bauRest > 0;
      const maske = g.art === 'mauer' ? mauerMaske(belegt, g.spalte, g.zeile) : 0;
      const hoehe = g.leben <= 0 ? 0.18 : g.stufe ? 1 : Math.max(0.06, schritt(g) / BAUSCHRITTE);
      lege(gebaeudeForm(g.art, g.stufe || 1, maske), { x, y: 0, z, hoehe }, g.id);
      if (baut) lege(geruest(GEBAEUDE[g.art].groesse), { x, y: 0, z }, g.id);
    }
    for (const [form, { stellen, ids }] of haufen) {
      const netz = vielfach(form, stellen);
      netz.userData.ids = ids;
      gruppe.add(netz);
    }
    for (const netz of lichter.children) netz.dispose();
    lichter.clear();
    kamine = [];
    const bewohnt = spiel.gebaeude.filter((g) => g.stufe && g.leben > 0 && g.art !== 'mauer');
    const nachForm = new Map();
    for (const g of bewohnt) {
      const { x, z } = mitteVon(g), form = gebaeudeForm(g.art, g.stufe, 0), { glas } = form.userData;
      if (glas) nachForm.set(glas, [...(nachForm.get(glas) ?? []), { x, z }]);
      for (const k of form.userData.kamine) kamine.push({ x: x + k.x, y: k.y, z: z + k.z });
    }
    for (const [glas, orte] of nachForm) leuchte(glas, scheiben, orte);
    if (bewohnt.length) leuchte(kreis, schein, bewohnt.map((g) => { const { x, z } = mitteVon(g), n = GEBAEUDE[g.art].groesse; return { x, y: 0.08, z: z + n * 0.6, gross: 1.2 + n * 1.1 }; }));
    schattenNeu();
  }

  const schritt = (g) => Math.floor(fortschritt(g) * BAUSCHRITTE);

  function zeigeBalken(spiel) {
    const offen = new Set();
    for (const g of spiel.gebaeude) {
      if (g.bauRest <= 0) continue;
      offen.add(g.id);
      if (!anzeigen.has(g.id)) anzeigen.set(g.id, neuerBalken(g));
      const { voll, breite } = anzeigen.get(g.id), f = Math.max(0.001, fortschritt(g));
      voll.scale.x = breite * f;
      voll.center.x = 0.5 / f; // linksbündig, auch wenn der Balken kürzer ist
    }
    for (const [id, a] of anzeigen) {
      if (offen.has(id)) continue;
      balken.remove(a.leer, a.voll);
      a.leer.material.dispose(); a.voll.material.dispose();
      anzeigen.delete(id);
    }
  }

  function neuerBalken(g) {
    const { x, z } = mitteVon(g), n = GEBAEUDE[g.art].groesse, breite = 0.8 + n * 0.7, y = n === 1 ? 2.6 : 4.6 + (g.stufe ? n * 0.6 : 0);
    const sprite = (color, ordnung, b, h) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, fog: false }));
      s.position.set(x, y, z); s.scale.set(b, h, 1); s.renderOrder = ordnung;
      balken.add(s);
      return s;
    };
    return { leer: sprite(0x2b1f17, 10, breite + 0.18, 0.5), voll: sprite(0xf3e6cc, 11, breite, 0.32), breite };
  }

  return {
    get kamine() { return kamine; },
    /** t: 0 ist Tag, 1 ist Nacht */
    setzeNacht(t) {
      const s = Math.max(0, (t - 0.15) / 0.85);
      lichter.visible = s > 0.01;
      scheiben.opacity = s;
      schein.color.setScalar(s * 0.3);
    },
    /** Passt die Darstellung an. Baut nur neu auf, wenn sich etwas Sichtbares geändert hat. */
    aktualisiere(spiel) {
      const neu = spiel.gebaeude.map((g) => [g.id, g.art, g.spalte, g.zeile, g.stufe, g.bauRest > 0 ? (g.stufe ? 'b' : schritt(g)) : '', g.leben <= 0].join()).join(';');
      if (neu !== merkmal) { merkmal = neu; neuAufbauen(spiel); }
      zeigeBalken(spiel);
    },
    /** Id des Gebäudes unter dem Strahl, oder null. */
    treffer(strahl) {
      const t = strahl.intersectObjects(gruppe.children, false)[0];
      return t ? { id: t.object.userData.ids[t.instanceId], abstand: t.distance } : null;
    },
    /** vorschau: { art, spalte, zeile, erlaubt } oder null */
    zeigeVorschau(spiel, vorschau) {
      geist.visible = !!vorschau;
      if (!vorschau) return;
      const { art, spalte, zeile, erlaubt } = vorschau;
      geist.geometry = gebaeudeForm(art, 1, art === 'mauer' ? mauerMaske(mauern(spiel), spalte, zeile) : 0);
      geist.material.color.setHex(erlaubt ? 0xffffff : 0xff6a5a);
      const { x, z } = mitteVon({ art, spalte, zeile });
      geist.position.set(x, 0.02, z);
    },
  };
}

/** Kleine Bilder für die Menüs. formen: { art: Form }. Gibt { art: Bildadresse } zurück. */
export function menueBilder(formen) {
  const zeichner = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  zeichner.setSize(192, 160);
  const szene = new THREE.Scene(), kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const sonne = new THREE.DirectionalLight(0xffe3b8, 3.1);
  sonne.position.set(-5, 8, 6);
  szene.add(sonne, new THREE.HemisphereLight(0xcfe0f0, 0x7d7a4e, 1.8));
  const netz = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true }));
  szene.add(netz);
  const bilder = {}, kugel = new THREE.Sphere();
  for (const [art, form] of Object.entries(formen)) {
    netz.geometry = form;
    netz.geometry.computeBoundingBox();
    netz.geometry.boundingBox.getBoundingSphere(kugel);
    const r = kugel.radius * 0.86;
    Object.assign(kamera, { left: -r * 1.2, right: r * 1.2, top: r, bottom: -r });
    kamera.updateProjectionMatrix();
    kamera.position.copy(kugel.center).add(new THREE.Vector3(16, 15, 24));
    kamera.lookAt(kugel.center);
    zeichner.render(szene, kamera);
    bilder[art] = zeichner.domElement.toDataURL();
  }
  zeichner.dispose();
  zeichner.forceContextLoss();
  return bilder;
}
