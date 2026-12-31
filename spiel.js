// Start: verbindet Spielregeln, Welt, Steuerung und Oberfläche.
import * as THREE from './three.module.min.js';
import { BEDIENUNG, GEBAEUDE, KAMERA, KRIEGER, LEVEL, SPEICHERN_ALLE, TAG } from './werte.js';
import { flaecheUm, feldBei, gelaende } from './karte.js';
import * as logik from './logik.js';
import { beginneNacht, istLetzteNacht, istVorbei, welleVon } from './kampf.js';
import { Speicher, ladeEinstellungen, sichereEinstellungen } from './speicher.js';
import { Einfuehrung, SCHRITTE } from './einfuehrung.js';
import { Ton } from './ton.js';
import { baueEffekte } from './effekte.js';
import { baueWelt } from './welt.js';
import { baueDorf, menueBilder } from './dorf.js';
import { gebaeudeForm } from './haeuser.js';
import { RAEUBERFIGUREN, baueHeer, figurForm } from './krieger.js';
import { baueGefecht } from './gefecht.js';
import { Steuerung } from './steuerung.js';
import { NAMEN, baueOberflaeche, mangelText, zeigeFehler } from './oberflaeche.js';

function starte() {
  const flaeche = document.getElementById('spiel');
  const bilder = menueBilder({
    ...Object.fromEntries(Object.keys(GEBAEUDE).map((art) => [art, gebaeudeForm(art, 1)])),
    ...Object.fromEntries([...Object.keys(KRIEGER), ...RAEUBERFIGUREN].map((art) => [art, figurForm(art)])),
  });
  const zeichner = new THREE.WebGLRenderer({ canvas: flaeche, antialias: true, powerPreference: 'high-performance' });
  zeichner.shadowMap.enabled = true;
  zeichner.shadowMap.type = THREE.PCFShadowMap;
  zeichner.shadowMap.autoUpdate = false; // Schatten nur neu berechnen, wenn sich am Dorf etwas ändert

  const szene = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(KAMERA.blickwinkel, 1, 2, 420);
  let welt = null; // die Landschaft des laufenden Levels
  const dorf = baueDorf(szene, () => { zeichner.shadowMap.needsUpdate = true; });

  const heer = baueHeer(szene), gefecht = baueGefecht(szene, kamera), effekte = baueEffekte(szene);

  let schaerfe = Math.min(devicePixelRatio, 2);
  const passeAn = () => {
    kamera.aspect = innerWidth / innerHeight;
    kamera.updateProjectionMatrix();
    zeichner.setPixelRatio(schaerfe);
    zeichner.setSize(innerWidth, innerHeight, false);
  };
  passeAn();

  // --- Spielstand ---------------------------------------------------------
  const speicher = new Speicher(), geladen = speicher.laden();
  let spiel = geladen.spiel ?? logik.neuesSpiel();
  const { sterne } = geladen; // beste Wertung je Level
  /** Hält die Sterne eines gewonnenen Levels fest. */
  const verbuche = () => { sterne[spiel.level - 1] = Math.max(sterne[spiel.level - 1], logik.sterneVon(spiel)); };
  verbuche(); // ein altes Dorf kann schon gewonnen haben
  const zeigeWelt = () => {
    if (welt?.level === spiel.level) return;
    welt?.entferne();
    welt = baueWelt(szene, spiel.level);
    zeichner.shadowMap.needsUpdate = true;
  };
  zeigeWelt();
  let speichernGeht = true, seitSpeichern = 0;
  const sichern = () => {
    seitSpeichern = 0;
    const gut = speicher.sichern(spiel, sterne);
    if (!gut && speichernGeht) {
      oberflaeche.melde(speicher.veraltet
        ? 'Dein Dorf läuft in einem anderen Fenster weiter. Hier wird nicht mehr gespeichert, lade die Seite neu.'
        : 'Dein Browser lässt das Speichern nicht zu. Das Dorf geht beim Schliessen verloren.', speicher.veraltet ? 0 : 8000);
    }
    speichernGeht = gut;
  };

  // --- Ton und Einführung ---------------------------------------------------
  const einstellungen = ladeEinstellungen(), ton = new Ton(einstellungen.ton);
  // Wer schon ein Dorf hat, braucht keine Einführung
  const einfuehrung = new Einfuehrung(einstellungen.einfuehrung ?? (geladen.spiel ? SCHRITTE.length : 0));
  const zeigeSchritt = () => {
    einstellungen.einfuehrung = einfuehrung.schritt;
    sichereEinstellungen(einstellungen);
    oberflaeche.zeigeEinfuehrung(einfuehrung.schritt);
  };
  for (const art of ['pointerup', 'keydown']) addEventListener(art, () => { if (!document.hidden) ton.wecke(); }, true);

  // --- Auswählen und Bauen ------------------------------------------------
  let gewaehlt = []; // Ids: ein Gebäude oder mehrere Mauern
  let vorhaben = null; // { art, spalte, zeile } beim Platzieren
  let truppe = null; // gewählte Kriegerart
  let rasterAn = false;

  const zeigeAlles = () => {
    // Ein gewähltes Gebäude kann inzwischen zerstört sein
    if (gewaehlt.some((id) => !logik.gebaeudeMitId(spiel, id))) {
      const da = gewaehlt.filter((id) => logik.gebaeudeMitId(spiel, id));
      if (da.length) { waehleGebaeude(...da); return; }
      schliessen();
    }
    dorf.aktualisiere(spiel);
    oberflaeche.zeige(spiel, gewaehlt.map((id) => logik.gebaeudeMitId(spiel, id)), truppe);
    if (vorhaben) zeigeVorhaben();
    if (einfuehrung.laeuft && einfuehrung.pruefe(spiel)) {
      zeigeSchritt();
      if (!einfuehrung.laeuft) oberflaeche.melde(`Das war alles. Überstehe ${logik.levelVon(spiel).naechte} Nächte, dann hast du gewonnen.`, 7000);
    }
  };
  const raeumeAuf = () => {
    gewaehlt = [];
    vorhaben = truppe = null;
    welt.zeigeAuswahl(null);
    dorf.zeigeVorschau(spiel, null);
    welt.raster.visible = rasterAn;
  };
  const schliessen = () => { raeumeAuf(); oberflaeche.setzeModus('frei'); };

  function waehleGebaeude(...ids) {
    raeumeAuf();
    gewaehlt = ids;
    welt.zeigeAuswahl(ids.map((id) => logik.gebaeudeMitId(spiel, id)).map(({ art, spalte, zeile }) => ({ spalte, zeile, groesse: GEBAEUDE[art].groesse })));
    oberflaeche.setzeModus('auswahl');
    zeigeAlles();
  }

  /** Ist schon eine Mauer gewählt, kommen weitere dazu. Nochmals antippen nimmt sie wieder weg. */
  function tippeGebaeude(id) {
    const istMauer = (i) => logik.gebaeudeMitId(spiel, i)?.art === 'mauer';
    if (!istMauer(id) || !istMauer(gewaehlt[0])) return waehleGebaeude(id);
    const neu = gewaehlt.includes(id) ? gewaehlt.filter((i) => i !== id) : [...gewaehlt, id];
    if (neu.length) waehleGebaeude(...neu); else schliessen();
  }

  function waehleTruppe(art) {
    raeumeAuf();
    truppe = art;
    oberflaeche.zeigeTruppe(art);
    oberflaeche.setzeModus('truppe');
    zeigeAlles();
  }

  function schicke(punkt) {
    steuerung.strahl.setFromCamera(punkt, kamera);
    const boden = steuerung.strahl.intersectObject(welt.boden)[0]?.point;
    if (!boden || !logik.setzeSammelpunkt(spiel, truppe, boden.x, boden.z)) { oberflaeche.melde('Dort können sie nicht stehen'); return; }
    ton.spiele('marsch');
    einfuehrung.tue('schicken');
    sichern();
    oberflaeche.melde(`${KRIEGER[truppe].name} sind unterwegs`);
  }

  function zeigeVorhaben() {
    const { art, spalte, zeile } = vorhaben, kosten = GEBAEUDE[art].stufen[0].kosten;
    const problem = logik.platzProblem(spiel, art, spalte, zeile) || (logik.reicht(spiel, kosten) ? '' : mangelText(spiel, kosten));
    dorf.zeigeVorschau(spiel, { art, spalte, zeile, erlaubt: !problem });
    welt.zeigeAuswahl({ spalte, zeile, groesse: GEBAEUDE[art].groesse, erlaubt: !problem });
    oberflaeche.zeigeSetzen(art, problem || (feinerZeiger ? 'Klicke auf den gewünschten Platz' : 'Tippe auf den gewünschten Platz'), !problem);
    return problem;
  }
  const feinerZeiger = !matchMedia('(pointer: coarse)').matches;

  const bodenBei = (punkt) => { steuerung.strahl.setFromCamera(punkt, kamera); return steuerung.bodenBei(punkt); };
  function verschiebeVorhaben(punkt) {
    const { x, z } = bodenBei(punkt);
    Object.assign(vorhaben, flaecheUm(x, z, GEBAEUDE[vorhaben.art].groesse));
    zeigeVorhaben();
  }

  function setze() {
    if (!vorhaben) return;
    const problem = zeigeVorhaben();
    if (problem) { oberflaeche.melde(problem); return; }
    const { art, spalte, zeile } = vorhaben;
    const neu = logik.baue(spiel, art, spalte, zeile);
    ton.spiele('bauen');
    sichern();
    if (art === 'mauer') { zeigeAlles(); return; } // Mauern setzt man meist mehrere hintereinander
    waehleGebaeude(neu.id);
  }

  function tippe(punkt, istMaus) {
    if (istVorbei(spiel)) return;
    if (vorhaben) {
      verschiebeVorhaben(punkt);
      if (istMaus) setze();
      return;
    }
    const getroffen = heer.treffer(spiel, punkt, kamera, innerWidth, innerHeight, istMaus ? 14 : 22);
    if (getroffen && getroffen !== truppe) return waehleTruppe(getroffen);
    if (truppe) return schicke(punkt);
    steuerung.strahl.setFromCamera(punkt, kamera);
    const haus = dorf.treffer(steuerung.strahl), boden = steuerung.strahl.intersectObject(welt.boden)[0];
    if (haus && (!boden || haus.abstand < boden.distance + 1)) return tippeGebaeude(haus.id);
    if (!boden) return schliessen();
    const { x, z } = boden.point, art = gelaende(x, z, spiel.level);
    raeumeAuf();
    if (art === 'bauwiese') welt.zeigeAuswahl(feldBei(x, z));
    oberflaeche.zeigeOrt(art);
    oberflaeche.setzeModus('auswahl');
  }

  const steuerung = new Steuerung(flaeche, kamera, {
    beiBewegung() {},
    beiTippen: tippe,
    beiSchweben: (punkt) => { if (vorhaben) verschiebeVorhaben(punkt); },
  });

  const oberflaeche = baueOberflaeche(bilder, {
    naeher: () => steuerung.zoome(1 / BEDIENUNG.zoomKnopf),
    weiter: () => steuerung.zoome(BEDIENUNG.zoomKnopf),
    mitte: () => steuerung.startAnsicht(),
    raster(an) { rasterAn = an; welt.raster.visible = an || !!vorhaben; },
    schliessen,
    knopf: () => ton.spiele('knopf'),
    schalteTon() { einstellungen.ton = !ton.an; ton.schalte(!ton.an); sichereEinstellungen(einstellungen); oberflaeche.zeigeTon(ton.an); },
    beendeEinfuehrung() { einfuehrung.beende(); zeigeSchritt(); },
    zeigeEinfuehrung() { schliessen(); einfuehrung.beginne(); zeigeSchritt(); zeigeAlles(); },
    zeigeNacht() { einfuehrung.tue('nacht'); raeumeAuf(); oberflaeche.setzeModus(document.body.dataset.modus === 'nacht' ? 'frei' : 'nacht'); zeigeAlles(); },
    beginneNacht() { if (beginneNacht(spiel)) { schliessen(); melde([{ was: 'nacht' }]); ton.spiele('horn'); } },
    oeffneBaumenue() { raeumeAuf(); oberflaeche.setzeModus('menue'); zeigeAlles(); },
    waehleGebaeude(art) {
      const kosten = GEBAEUDE[art].stufen[0].kosten;
      if (!logik.reicht(spiel, kosten)) { oberflaeche.melde(mangelText(spiel, kosten)); return; }
      raeumeAuf();
      vorhaben = { art, ...freierPlatz(art) };
      welt.raster.visible = true;
      oberflaeche.setzeModus('setzen');
      zeigeVorhaben();
    },
    setzen: setze,
    ausbauen() {
      const plan = logik.ausbauPlan(spiel, gewaehlt);
      if (!plan) return;
      const fertig = plan.ids.filter((id) => logik.baueAus(spiel, id)).length; // so viele, wie die Rohstoffe reichen
      if (!fertig) { oberflaeche.melde(mangelText(spiel, plan.einzeln)); return; }
      if (fertig < plan.ids.length) oberflaeche.melde(`${fertig} von ${plan.ids.length} werden ausgebaut, für die übrigen fehlen Rohstoffe`, 4000);
      ton.spiele('bauen'); sichern(); zeigeAlles();
    },
    ganzeMauer() { waehleGebaeude(...new Set([...gewaehlt, ...gewaehlt.flatMap((id) => logik.mauerZug(spiel, id))])); },
    waehleTruppe: (art) => (art === truppe ? schliessen() : waehleTruppe(art)),
    bildeAus(art) {
      const g = logik.gebaeudeMitId(spiel, gewaehlt[0]);
      if (!g) return;
      if (logik.bildeAus(spiel, g.id, art)) { sichern(); zeigeAlles(); }
      else oberflaeche.melde(logik.lehrProblem(spiel, g) || mangelText(spiel, KRIEGER[art].kosten));
    },
    abreissen() {
      if (!logik.reisseAb(spiel, ...gewaehlt)) return;
      ton.spiele('abriss'); sichern(); schliessen(); zeigeAlles();
    },
    neustart: () => beginneLevel(spiel.level),
    beginneLevel,
    zeigeKarte() {
      schliessen();
      // Nach einem Sieg geht es beim nächsten Level weiter
      oberflaeche.zeigeKarte(spiel, sterne, spiel.phase === 'sieg' ? Math.min(LEVEL.length, spiel.level + 1) : spiel.level);
    },
  });

  function beginneLevel(level) {
    spiel = logik.neuesSpiel(level, logik.vorteileVon(sterne));
    zeigeWelt();
    sichern(); schliessen(); steuerung.startAnsicht(); zeigeAlles();
    oberflaeche.melde(`Level ${level}, ${logik.levelVon(spiel).name}`, 5000);
  }

  /** Meldet, was gerade geschehen ist. */
  function melde(ereignisse) {
    const hat = (was) => ereignisse.some((e) => e.was === was);
    const zerstoert = ereignisse.find((e) => e.was === 'zerstoert' && e.art !== 'mauer');
    if (hat('sieg') || hat('niederlage')) { verbuche(); sichern(); schliessen(); zeigeAlles(); oberflaeche.zeigeEnde(spiel); return; }
    const beute = (was) => { const e = ereignisse.find((x) => x.was === was); return e && `${e.beute.menge} ${NAMEN[e.beute.art]}`; };
    if (hat('nacht')) oberflaeche.melde(istLetzteNacht(spiel) ? 'Die letzte Nacht. Der Räuberhauptmann kommt selbst.' : welleVon(spiel).some((r) => r.vorne) ? 'Die Räuber kommen von beiden Seiten' : 'Die Räuber kommen vom Pass', 5000);
    else if (hat('morgen')) oberflaeche.melde(`${hat('entkommen') ? `Ein Dieb ist mit ${beute('entkommen')} entkommen. ` : ''}Nacht ${spiel.nacht - 1} ist überstanden. Bis zum Abend heilen Krieger und Häuser.`, 6000);
    else if (ereignisse.some((e) => e.was === 'gefallen' && e.art === 'hauptmann')) oberflaeche.melde('Der Räuberhauptmann ist gefallen', 4000);
    else if (zerstoert) oberflaeche.melde(`Zerstört: ${GEBAEUDE[zerstoert.art].name}`);
    else if (hat('gestohlen')) oberflaeche.melde(`Ein Dieb flieht mit ${beute('gestohlen')}`, 4000);
    else if (hat('zurueck')) oberflaeche.melde(`Dieb gefasst, ${beute('zurueck')} zurück`, 4000);
    else if (hat('entkommen')) oberflaeche.melde(`Ein Dieb ist mit ${beute('entkommen')} entkommen`, 4000);
    else return;
    sichern(); zeigeAlles();
  }

  /** Freier Platz, der dem Ort in der Bildmitte am nächsten liegt. */
  function freierPlatz(art) {
    const mitte = flaecheUm(steuerung.ziel.x, steuerung.ziel.z, GEBAEUDE[art].groesse);
    for (let r = 0; r < 24; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let ds = -r; ds <= r; ds++) {
          if (Math.max(Math.abs(ds), Math.abs(dz)) !== r) continue;
          const platz = { spalte: mitte.spalte + ds, zeile: mitte.zeile + dz };
          if (!logik.platzProblem(spiel, art, platz.spalte, platz.zeile)) return platz;
        }
      }
    }
    return mitte;
  }

  addEventListener('resize', passeAn);
  addEventListener('pagehide', sichern);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { sichern(); ton.schlafe(); } else if (ton.c) ton.wecke(); });

  // --- Als App installieren -------------------------------------------------
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // der Knopf steht im Pausemenü
    oberflaeche.zeigeInstallieren(() => { e.prompt(); oberflaeche.zeigeInstallieren(null); });
  });
  // Das iPhone kennt nur den Weg über «Teilen»
  if (navigator.standalone === false) oberflaeche.zeigeInstallieren(() => oberflaeche.melde('Tippe in Safari auf «Teilen» und dann auf «Zum Home-Bildschirm»', 8000));
  // Auf dem Testserver nicht, sonst zeigt er nach Änderungen die alte Fassung
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) navigator.serviceWorker?.register('sw.js').catch(() => {});

  // --- Bilder pro Sekunde ---------------------------------------------------
  // Ist das Gerät zu langsam, wird das Bild etwas weniger scharf gezeichnet
  const messung = { bilder: 0, zeit: 0, bilderProSekunde: 0 };
  const messe = (dt) => {
    messung.bilder++; messung.zeit += dt;
    if (messung.zeit < 2) return;
    messung.bilderProSekunde = Math.round(messung.bilder / messung.zeit);
    messung.bilder = messung.zeit = 0;
    if (messung.bilderProSekunde < 28 && schaerfe > 1) { schaerfe = Math.max(1, schaerfe - 0.25); passeAn(); }
  };

  let letzte = performance.now(), seitAnzeige = 0;
  let dunkel = spiel.phase === 'nacht' ? 1 : 0;
  zeichner.setAnimationLoop((jetzt) => {
    const echt = Math.max(0, jetzt - letzte) / 1000, dt = Math.min(0.1, echt);
    letzte = jetzt;
    if (echt < 0.5) messe(echt); // nach einer Pause im Hintergrund nicht mitzählen
    steuerung.bewege(dt);
    let ereignisse = [];
    if (!oberflaeche.istPause()) {
      const vorher = spiel.phaseRest;
      ereignisse = logik.takt(spiel, dt);
      if (ereignisse.length) { melde(ereignisse); ton.zu(ereignisse); }
      if (spiel.phase === 'tag' && vorher > TAG.warnung && spiel.phaseRest <= TAG.warnung) { oberflaeche.melde(`In ${TAG.warnung} Sekunden wird es Nacht`, 5000); ton.spiele('glocke'); }
      // Es dämmert schon vor der Nacht und wird am Morgen langsam hell
      const soll = spiel.phase === 'nacht' || spiel.phase === 'niederlage' ? 1 : spiel.phase === 'tag' ? Math.max(0, 0.6 - spiel.phaseRest / 30) : 0;
      if (Math.abs(soll - dunkel) > 0.002) dunkel += (soll - dunkel) * Math.min(1, dt * 0.9);
      welt.setzeNacht(dunkel);
      dorf.setzeNacht(dunkel);
      ton.umgebung(dt, dunkel > 0.5);
      if (!steuerung.ruhig.matches) { welt.bewege(dt); effekte.zeige(dt, ereignisse, dorf.kamine); }
      seitSpeichern += dt;
      if (seitSpeichern > SPEICHERN_ALLE) sichern();
      seitAnzeige += dt;
      if (seitAnzeige > 0.2) { seitAnzeige = 0; zeigeAlles(); }
    }
    heer.zeige(spiel, oberflaeche.istPause() ? 0 : dt, truppe, ereignisse);
    gefecht.zeige(spiel, oberflaeche.istPause() ? 0 : dt, ereignisse);
    szene.fog.near = steuerung.abstand + welt.nebel[0];
    szene.fog.far = steuerung.abstand + welt.nebel[1];
    zeichner.render(szene, kamera);
  });

  zeigeAlles();
  zeigeSchritt();
  oberflaeche.zeigeTon(ton.an);
  oberflaeche.melde(geladen.problem
    ? 'Dein gespeichertes Dorf liess sich nicht lesen, darum beginnt ein neues'
    : geladen.spiel ? 'Dein Dorf ist wieder da'
      : feinerZeiger ? 'Ziehen zum Verschieben, Mausrad zum Zoomen, klicken zum Auswählen'
        : 'Mit einem Finger verschieben, mit zwei Fingern zoomen, tippen zum Auswählen', geladen.spiel ? 2600 : 7000);
  if (istVorbei(spiel)) oberflaeche.zeigeEnde(spiel);
  window.klingenpass = { ton, steuerung, kamera, zeichner, messung, szene, beginneLevel, get welt() { return welt; }, get spiel() { return spiel; } }; // nur zum Prüfen
  oberflaeche.bereit();
}

try {
  starte();
} catch (fehler) {
  console.error(fehler);
  zeigeFehler('Das Spiel konnte nicht starten. Es braucht einen aktuellen Browser mit eingeschalteter 3D-Grafik (WebGL).');
}
