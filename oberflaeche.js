// Knöpfe und Anzeigen über dem Spiel. Rechnet nichts selbst, sondern zeigt, was logik.js liefert.
import { GEBAEUDE, KRIEGER, LEVEL, RAEUBER, ROHSTOFFE, VORTEILE } from './werte.js';
import { HOECHSTE_STUFE, abrissErtrag, arbeiter, ausbauPlan, bewohner, ertrag, fehlt, heerGroesse, istOffen, kriegerPlaetze, lebenVoll, lehrProblem, levelVon, mauerZug, proArbeiter, reicht, werteVon, wertung } from './logik.js';
import { istLetzteNacht, istVorbei, raeuberUebrig, welleVon } from './kampf.js';
import { baueLevelkarte, sternBild } from './levelkarte.js';
import { SCHRITTE } from './einfuehrung.js';

const ORTE = {
  bauwiese: ['Bauwiese', 'Hier ist Platz für ein Gebäude'],
  wiese: ['Wiese', 'Zu nah an Wasser, Weg oder Felsen zum Bauen'],
  bach: ['Bach', 'Nur über die Brücke kommt man hinüber'],
  bruecke: ['Brücke', 'Der einzige Zugang zum Dorf'],
  weg: ['Talweg', 'Über diesen Weg kommen die Räuber'],
  wald: ['Wald', 'Am Hang über dem Tal'],
  felsen: ['Felsen', 'Hier kommt niemand hinauf'],
  felsblock: ['Felsblock', 'Hier ist kein Platz für ein Gebäude'],
  tuempel: ['Tümpel', 'Hier ist kein Platz für ein Gebäude'],
  berg: ['Berge', 'Sie schliessen das Tal ein'],
};
export const NAMEN = { holz: 'Holz', stein: 'Stein', nahrung: 'Nahrung' };

const $ = (id) => document.getElementById(id);
const zahl = (w) => Math.floor(w).toLocaleString('de-CH');

/** Ändert Text nur, wenn er neu ist. Das hält die laufende Anzeige billig. */
const schreibe = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const sperre = (knopf, zu) => { if ((knopf.getAttribute('aria-disabled') === 'true') !== zu) knopf.setAttribute('aria-disabled', zu); };

function kostenListe(kosten) {
  const liste = document.createElement('span');
  liste.className = 'kosten';
  for (const [art, menge] of Object.entries(kosten)) {
    const teil = document.createElement('span');
    teil.dataset.art = art;
    teil.innerHTML = `<svg aria-hidden="true"><use href="#s-${art}"/></svg><span class="nur-vorlesen">${NAMEN[art]}</span>`;
    teil.append(String(menge));
    liste.append(teil);
  }
  return liste;
}

function markiereMangel(element, spiel, kosten) {
  const rest = fehlt(spiel, kosten);
  for (const teil of element.querySelectorAll('.kosten > span')) teil.classList.toggle('mangel', teil.dataset.art in rest);
}

export function mangelText(spiel, kosten) {
  return `Es fehlt noch ${Object.entries(fehlt(spiel, kosten)).map(([art, n]) => `${n} ${NAMEN[art]}`).join(' und ')}`;
}

const prozent = (faktor) => Math.round(Math.abs(faktor - 1) * 100);
/** Zum Beispiel: Gebäude halten 25 % mehr aus */
const vorteilText = (name) => VORTEILE[name].text.replace('{} ', `${prozent(VORTEILE[name].faktor)}\u00a0`);

/** Was in einem Level gilt, in kurzen Zeilen. */
const angaben = ({ naechte, haerte, ertrag: liefert, besonders }) => [
  `${naechte} Nächte, in der letzten kommt der Räuberhauptmann`,
  haerte > 1 && `Räuber sind ${prozent(haerte)} % stärker`,
  ...Object.entries(liefert).map(([art, f]) => `Betriebe liefern ${prozent(f)} % ${f > 1 ? 'mehr' : 'weniger'} ${NAMEN[art]}`),
  besonders,
].filter(Boolean);

export function baueOberflaeche(bilder, tun) {
  let modus = 'frei', uhr = 0, tafel = null, welle = '', vorbei = false;
  const klick = (id, was) => $(id).addEventListener('click', was);

  klick('naeher', tun.naeher);
  klick('weiter', tun.weiter);
  klick('mitte', tun.mitte);
  klick('raster', () => {
    const an = $('raster').getAttribute('aria-pressed') !== 'true';
    $('raster').setAttribute('aria-pressed', an);
    tun.raster(an);
  });
  klick('bauen', tun.oeffneBaumenue);
  klick('baumenue-zu', tun.schliessen);
  klick('setzen-zurueck', tun.schliessen);
  klick('setzen-ja', tun.setzen);
  klick('tafel-zu', tun.schliessen);
  klick('zeit', tun.zeigeNacht);
  klick('nacht-zu', tun.schliessen);
  klick('nacht-los', tun.beginneNacht);
  klick('ende-ansehen', () => $('ende').close());
  klick('ende-neu', () => { $('ende').close(); tun.neustart(); });
  klick('ende-karte', () => { $('ende').close(); tun.zeigeKarte(); });

  // --- Levelkarte ---
  let wahl = 1, stand = null, gewarnt = false; // stand: { spiel, sterne }
  const zeigeStationen = baueLevelkarte($('karte-bild'), (level) => { wahl = level; gewarnt = false; zeigeLevel(); });
  function zeigeLevel() {
    const { spiel, sterne } = stand, level = LEVEL[wahl - 1], offen = LEVEL.map((_, i) => istOffen(sterne, i + 1));
    const zu = !offen[wahl - 1], hier = spiel.level === wahl && !istVorbei(spiel);
    zeigeStationen(sterne, offen, wahl);
    schreibe($('karte-summe'), `${sterne.reduce((a, b) => a + b, 0)} von ${LEVEL.length * 3} Sternen`);
    schreibe($('level-titel'), `Level ${wahl}, ${level.name}`);
    schreibe($('level-text'), level.text);
    $('level-angaben').replaceChildren(...angaben(level).map((text) => Object.assign(document.createElement('li'), { textContent: text })));
    $('level-vorteil').hidden = !level.vorteil;
    if (level.vorteil) schreibe($('level-vorteil'), `${sterne[wahl - 1] ? 'Gewonnener Vorteil' : 'Vorteil nach dem Sieg'}: ${vorteilText(level.vorteil)}`);
    schreibe($('level-hinweis'), zu ? `Gewinne zuerst Level ${wahl - 1}, ${LEVEL[wahl - 2].name}`
      : hier ? `Dein Dorf ${spiel.phase === 'tag' ? 'steht vor' : 'kämpft in'} Nacht ${spiel.nacht}`
        : gewarnt ? `Dein jetziges Dorf (${levelVon(spiel).name}) geht dabei verloren` : '');
    $('level-los').hidden = zu;
    schreibe($('level-los'), hier ? 'Weiterspielen' : gewarnt ? 'Trotzdem beginnen' : sterne[wahl - 1] ? 'Nochmals spielen' : 'Level beginnen');
  }
  klick('level-los', () => {
    const { spiel } = stand, laeuft = !istVorbei(spiel), hier = laeuft && spiel.level === wahl;
    // Ein laufendes Dorf geht verloren, darum zweimal drücken
    if (laeuft && !hier && !gewarnt) { gewarnt = true; zeigeLevel(); return; }
    $('karte').close();
    if (!hier) tun.beginneLevel(wahl);
  });
  klick('karte-zu', () => $('karte').close());
  klick('karte-auf', () => { $('menue').close(); tun.zeigeKarte(); });
  klick('ausbauen', tun.ausbauen);
  // Abreissen lässt sich nicht rückgängig machen, darum zweimal drücken
  let sicher = 0;
  const entsichere = () => { clearTimeout(sicher); sicher = 0; };
  klick('abreissen', () => {
    if (sicher) { entsichere(); tun.abreissen(); return; }
    sicher = setTimeout(entsichere, 3000);
    schreibe($('abreissen'), 'Wirklich?');
  });
  klick('ton', tun.schalteTon);
  klick('einfuehrung-zu', tun.beendeEinfuehrung);
  klick('einfuehrung-neu', () => { $('menue').close(); tun.zeigeEinfuehrung(); });
  document.addEventListener('click', (e) => { if (e.target.closest('button')) tun.knopf(); }, true);
  klick('ganze-mauer', tun.ganzeMauer);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) tun.schliessen(); });

  // --- Baumenü ---
  const karte = (ort, art, name, kosten, was) => {
    const knopf = document.createElement('button'), bild = new Image();
    knopf.type = 'button';
    knopf.dataset.art = art;
    bild.src = bilder[art];
    bild.alt = '';
    knopf.append(bild, name, kostenListe(kosten));
    knopf.addEventListener('click', () => was(art));
    $(ort).append(knopf);
    return { knopf, kosten };
  };
  const karten = Object.entries(GEBAEUDE).filter(([, g]) => !g.einmalig).map(([art, g]) => karte('auswahl', art, g.name, g.stufen[0].kosten, tun.waehleGebaeude));

  // --- Krieger ---
  const lehrlinge = Object.entries(KRIEGER).map(([art, k]) => karte('ausbildung', art, k.kurz, k.kosten, tun.bildeAus));
  const truppen = Object.entries(KRIEGER).map(([art, k]) => {
    const knopf = document.createElement('button'), bild = new Image(), zaehler = document.createElement('span');
    knopf.type = 'button';
    knopf.title = `${k.name} schicken`;
    bild.src = bilder[art];
    bild.alt = k.name;
    knopf.append(bild, zaehler);
    knopf.addEventListener('click', () => tun.waehleTruppe(art));
    $('truppen').append(knopf);
    return { art, knopf, zaehler };
  });
  klick('truppe-zu', tun.schliessen);

  // --- Pause und Neustart ---
  const frage = (an) => {
    $('menue-normal').hidden = $('menue-mehr').hidden = an;
    $('menue-frage').hidden = !an;
    schreibe($('menue-titel'), an ? 'Wirklich neu beginnen?' : 'Pause');
    schreibe($('menue-text'), an ? 'Dein jetziges Dorf geht dabei verloren. Level und Sterne bleiben.' : 'Dein Dorf wird automatisch auf diesem Gerät gespeichert.');
  };
  klick('menue-auf', () => { if (vorbei) { $('ende').showModal(); return; } frage(false); $('menue').showModal(); $('weiterspielen').focus(); });
  klick('weiterspielen', () => $('menue').close());
  klick('neustart', () => { frage(true); $('neustart-nein').focus(); });
  klick('neustart-nein', () => frage(false));
  klick('neustart-ja', () => { $('menue').close(); tun.neustart(); });

  const melde = (text, dauer = 2600) => {
    clearTimeout(uhr);
    schreibe($('hinweis'), text);
    $('hinweis').classList.remove('weg');
    if (dauer) uhr = setTimeout(() => $('hinweis').classList.add('weg'), dauer);
  };

  /** liste: ein Gebäude oder mehrere Mauern */
  function zeigeGebaeude(spiel, liste) {
    const g = liste[0], art = GEBAEUDE[g.art], viele = liste.length > 1, ids = liste.map((h) => h.id);
    schreibe($('tafel-titel'), viele ? `${liste.length} Mauern` : g.stufe ? `${art.name}, Stufe ${g.stufe}` : art.name);
    schreibe($('tafel-text'), viele ? mauerText(liste) : beschreibung(spiel, g));
    // Zusammenhängende Mauern auf einmal wählen
    const zug = g.art === 'mauer' ? new Set(ids.flatMap((id) => mauerZug(spiel, id))).size : 0;
    $('ganze-mauer').hidden = zug <= liste.length;
    schreibe($('ganze-mauer'), `Ganze Mauer wählen, ${zug} Teile`);
    $('tafel-ausbau').hidden = false;
    $('abreissen').hidden = !!art.einmalig;
    $('ausbildung').hidden = !g.schlange || !g.stufe;
    if (g.schlange) for (const { knopf, kosten } of lehrlinge) { sperre(knopf, !!lehrProblem(spiel, g) || !reicht(spiel, kosten)); markiereMangel(knopf, spiel, kosten); }
    const plan = ausbauPlan(spiel, ids), hoechste = liste.every((h) => h.stufe >= HOECHSTE_STUFE);
    $('ausbauen').hidden = !plan;
    if (tafel?.split('/')[0] !== String(g.id)) entsichere();
    if (!sicher) schreibe($('abreissen'), viele ? `${liste.length} abreissen` : 'Abreissen');
    // Kosten nur neu zeichnen, wenn eine andere Stufe gezeigt wird
    const schluessel = `${liste.map((h) => `${h.id}/${h.stufe}/${h.bauRest > 0}`)}/${g.schlange?.length}`;
    if (tafel !== schluessel) {
      tafel = schluessel;
      $('ausbau-text').replaceChildren();
      if (plan) $('ausbau-text').append(`Stufe ${plan.stufe}${viele ? ` für ${plan.ids.length} ${plan.ids.length > 1 ? 'Teile' : 'Teil'}` : ''}: `, kostenListe(plan.kosten));
      else if (hoechste) $('ausbau-text').append('Vollständig ausgebaut');
      $('ausbau-text').hidden = !plan && !hoechste;
      const summe = {};
      for (const h of liste) for (const [a, n] of Object.entries(abrissErtrag(h))) summe[a] = (summe[a] ?? 0) + n;
      const zurueck = Object.entries(summe).filter(([, n]) => n).map(([a, n]) => `${n} ${NAMEN[a]}`).join(', ');
      $('abreissen').title = zurueck ? `Gibt zurück: ${zurueck}` : '';
    }
    if (plan) {
      markiereMangel($('ausbau-text'), spiel, plan.kosten);
      sperre($('ausbauen'), !reicht(spiel, plan.einzeln)); // reicht es nicht für alle, werden so viele wie möglich ausgebaut
    }
  }

  function zeigeZeit(spiel) {
    const { phase, nacht, phaseRest } = spiel, sekunden = Math.max(0, Math.ceil(phaseRest)), nachts = phase === 'nacht';
    document.body.dataset.phase = phase;
    vorbei = istVorbei(spiel);
    const uebrig = raeuberUebrig(spiel);
    schreibe($('zeit-text'), nachts ? `Nacht ${nacht}, noch ${uebrig} Räuber` : `Nacht ${nacht} in ${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, '0')}`);
    if (modus !== 'nacht') return;
    const alle = nachts ? [...spiel.raeuber, ...spiel.wartend] : welleVon(spiel), vorne = alle.filter((r) => r.vorne).length;
    schreibe($('nacht-titel'), istLetzteNacht(spiel) ? `Nacht ${nacht}, die letzte` : `Nacht ${nacht} von ${levelVon(spiel).naechte}`);
    schreibe($('nacht-text'), nachts ? 'Diese Räuber sind noch übrig' : vorne ? 'Sie kommen von beiden Seiten, vom Pass und aus dem Tal' : 'Sie kommen alle vom Pass');
    $('nacht-los').hidden = nachts;
    const neu = `${spiel.level}/${nacht}/${alle.length}/${vorne}`;
    if (neu === welle) return;
    welle = neu;
    $('welle').replaceChildren(...Object.keys(RAEUBER).filter((art) => alle.some((r) => r.art === art)).map((art) => {
      const li = document.createElement('li'), bild = new Image(), name = document.createElement('b'), woher = document.createElement('small'), rat = document.createElement('small');
      const gruppe = alle.filter((r) => r.art === art), ausTal = gruppe.filter((r) => r.vorne).length, vomPass = gruppe.length - ausTal;
      bild.src = bilder[art === 'dieb' ? 'r_beute' : `r_${art}`];
      bild.alt = '';
      name.textContent = art === 'hauptmann' ? RAEUBER[art].name : `${gruppe.length} ${gruppe.length === 1 && art === 'dieb' ? 'Dieb' : RAEUBER[art].name}`;
      woher.textContent = [vomPass && `${vomPass} vom Pass`, ausTal && `${ausTal} aus dem Tal`].filter(Boolean).join(', ');
      rat.textContent = art === 'hauptmann' ? 'Kommt als Letzter. Dagegen: alle zusammen' : art === 'dieb' ? 'Stehlen Vorräte. Dagegen: Reiter' : `Dagegen: ${Object.values(KRIEGER).find((k) => k.schlaegt === art).name}`;
      li.append(bild, name, woher, rat);
      return li;
    }));
  }

  return {
    melde,
    setzeModus(neu) { modus = neu; document.body.dataset.modus = neu; if (neu !== 'auswahl') tafel = null; },
    /** Laufend aufrufen, damit Vorrat, Preise und Tafel stimmen. */
    zeige(spiel, gewaehlt, truppe) {
      zeigeZeit(spiel);
      const verteilt = arbeiter(spiel), proMinute = ertrag(spiel, verteilt), alle = bewohner(spiel);
      const feld = (art, wert, dazu) => {
        const li = $('vorrat').querySelector(`[data-art="${art}"]`);
        schreibe(li.querySelector('b'), wert);
        schreibe(li.querySelector('small'), dazu);
      };
      for (const art of ROHSTOFFE) feld(art, zahl(spiel.rohstoffe[art]), `+${zahl(proMinute[art])}/min`);
      feld('bewohner', String(alle), `${alle - [...verteilt.values()].reduce((a, b) => a + b, 0)} frei`);
      $('truppen').hidden = !spiel.krieger.length;
      for (const { art, knopf, zaehler } of truppen) {
        const n = spiel.krieger.filter((k) => k.art === art).length;
        knopf.hidden = !n;
        schreibe(zaehler, String(n));
        knopf.setAttribute('aria-pressed', art === truppe);
      }
      if (modus === 'menue') for (const { knopf, kosten } of karten) { sperre(knopf, !reicht(spiel, kosten)); markiereMangel(knopf, spiel, kosten); }
      if (modus === 'auswahl' && gewaehlt.length) zeigeGebaeude(spiel, gewaehlt);
    },
    zeigeOrt(art) {
      [$('tafel-titel').textContent, $('tafel-text').textContent] = ORTE[art];
      $('tafel-ausbau').hidden = $('ausbildung').hidden = $('ganze-mauer').hidden = true;
      tafel = null;
    },
    zeigeSetzen(art, text, erlaubt) {
      schreibe($('setzen-titel'), `${GEBAEUDE[art].name} bauen`);
      schreibe($('setzen-text'), text);
      sperre($('setzen-ja'), !erlaubt);
    },
    zeigeTruppe(art) {
      const { name, schlaegt } = KRIEGER[art];
      schreibe($('truppe-titel'), `${name} schicken`);
      schreibe($('truppe-text'), `Wähle, wo sie warten sollen. Kommen Räuber zur Brücke, greifen sie von selbst an. Stark gegen ${KRIEGER[schlaegt].name}.`);
    },
    /** was: startet die Installation. null versteckt den Knopf. */
    zeigeInstallieren(was) {
      $('installieren').hidden = !was;
      $('installieren').onclick = () => { $('menue').close(); was(); };
    },
    zeigeTon(an) { schreibe($('ton'), an ? 'Ton ausschalten' : 'Ton einschalten'); },
    /** Laufender Schritt der Einführung. Ist sie vorbei, verschwindet die Tafel. */
    zeigeEinfuehrung(nummer) {
      const schritt = SCHRITTE[nummer];
      $('einfuehrung').hidden = !schritt;
      for (const e of document.querySelectorAll('.tipp')) e.classList.remove('tipp');
      if (!schritt) return;
      schreibe($('einfuehrung-titel'), `Schritt ${nummer + 1} von ${SCHRITTE.length}`);
      schreibe($('einfuehrung-text'), schritt.text);
      if (schritt.zeig in GEBAEUDE) { $('bauen').classList.add('tipp'); $('auswahl').querySelector(`[data-art="${schritt.zeig}"]`).classList.add('tipp'); }
      else if (schritt.zeig) $(schritt.zeig).classList.add('tipp');
    },
    zeigeEnde(spiel) {
      const sieg = spiel.phase === 'sieg', { name, vorteil } = levelVon(spiel);
      const texte = ['Alle Nächte überstanden', 'Dorfzentrum mindestens halb heil', 'Kein Gebäude ausser Mauern verloren'];
      $('ende-sterne').hidden = !sieg;
      $('ende-karte').className = sieg ? 'haupt' : 'neben';
      $('ende-neu').className = sieg ? 'neben' : 'haupt';
      $('ende-sterne').replaceChildren(...wertung(spiel).map((gut, i) => {
        const li = document.createElement('li');
        li.classList.toggle('fehlt', !gut);
        li.innerHTML = `${sternBild(gut)}<span class="nur-vorlesen">${gut ? 'Erreicht:' : 'Nicht erreicht:'}</span>`;
        li.append(texte[i]);
        return li;
      }));
      schreibe($('ende-titel'), !sieg ? 'Das Dorfzentrum ist gefallen' : vorteil ? `${name} ist verteidigt` : 'Der Klingenpass ist sicher');
      schreibe($('ende-text'), !sieg ? `Die Räuber haben dein Dorf in Nacht ${spiel.nacht} überrannt.` : vorteil ? `Ab jetzt gilt in jedem neuen Dorf: ${vorteilText(vorteil)}` : 'Du hast die Räuber in ihrem Versteck besiegt.');
      $('hinweis').classList.add('weg');
      for (const id of ['menue', 'karte']) if ($(id).open) $(id).close();
      if (!$('ende').open) $('ende').showModal();
    },
    /** level: welches zuerst gewählt ist */
    zeigeKarte(spiel, sterne, level) {
      stand = { spiel, sterne }; wahl = level; gewarnt = false;
      zeigeLevel();
      if (!$('karte').open) $('karte').showModal();
      $('level-los').focus();
    },
    istPause: () => $('menue').open || $('karte').open,
    bereit() { $('laden').classList.add('weg'); },
  };
}

function beschreibung(spiel, g) {
  const heil = g.leben / lebenVoll(g);
  return aufgabe(spiel, g) + (heil < 0.995 ? `. Zustand ${Math.max(1, Math.floor(heil * 100))} %` : '');
}

function aufgabe(spiel, g) {
  if (g.bauRest > 0) return `${g.stufe ? 'Wird ausgebaut' : 'Wird gebaut'}, noch ${Math.ceil(g.bauRest)} s`;
  const werte = werteVon(g), art = GEBAEUDE[g.art];
  if (werte.arbeiter) {
    const n = arbeiter(spiel).get(g.id);
    if (!n) return 'Steht still, es fehlen Bewohner. Baue ein Wohnhaus.';
    return `${n} von ${werte.arbeiter} Arbeitern, ${Math.round(n * proArbeiter(spiel, g))} ${NAMEN[art.liefert]} pro Minute`;
  }
  if (werte.bewohner) return `Platz für ${werte.bewohner} Bewohner`;
  if (g.art === 'kaserne') {
    const belegt = `${heerGroesse(spiel)} von ${kriegerPlaetze(spiel)} Plätzen`;
    return g.schlange.length ? `${belegt}, ${KRIEGER[g.schlange[0]].kurz} in ${Math.ceil(g.lehrRest)} s${g.schlange.length > 1 ? `, ${g.schlange.length - 1} warten` : ''}` : `${belegt} belegt`;
  }
  if (g.art === 'wachturm') return `Schiesst auf Räuber im Umkreis von ${werte.reichweite / 2} Bauplätzen`;
  return 'Tippe weitere Mauern an, um mehrere zu wählen';
}

/** Zum Beispiel: 4 auf Stufe 1, 6 auf Stufe 2, 3 im Bau */
function mauerText(liste) {
  const teile = Array.from({ length: HOECHSTE_STUFE }, (_, i) => i + 1).map((stufe) => [liste.filter((g) => !g.bauRest && g.stufe === stufe).length, `auf Stufe ${stufe}`]);
  teile.push([liste.filter((g) => g.bauRest > 0).length, 'im Bau']);
  return teile.filter(([n]) => n).map(([n, was]) => `${n} ${was}`).join(', ');
}

export function zeigeFehler(text) {
  const laden = document.getElementById('laden');
  laden.classList.remove('weg');
  laden.textContent = text;
}
