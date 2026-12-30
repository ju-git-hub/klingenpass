// Knöpfe und Anzeigen über dem Spiel. Rechnet nichts selbst, sondern zeigt, was logik.js liefert.
import { GEBAEUDE, KRIEGER, RAEUBER, ROHSTOFFE, WELLEN } from './werte.js';
import { HOECHSTE_STUFE, abrissErtrag, arbeiter, ausbauPlan, bewohner, ertrag, fehlt, heerGroesse, kriegerPlaetze, lebenVoll, lehrProblem, mauerZug, reicht, werteVon } from './logik.js';
import { istVorbei, raeuberUebrig } from './kampf.js';
import { SCHRITTE } from './einfuehrung.js';

const ORTE = {
  bauwiese: ['Bauwiese', 'Hier ist Platz für ein Gebäude'],
  wiese: ['Wiese', 'Zu nah an Bach, Weg oder Felsen zum Bauen'],
  bach: ['Bach', 'Nur über die Brücke kommt man hinüber'],
  bruecke: ['Brücke', 'Der einzige Zugang zum Dorf'],
  weg: ['Talweg', 'Über diesen Weg kommen die Räuber'],
  wald: ['Wald', 'Tannen am Hang über dem Tal'],
  felsen: ['Felsen', 'Hier kommt niemand hinauf'],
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
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('menue').open) tun.schliessen(); });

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
    schreibe($('menue-text'), an ? 'Dein jetziges Dorf geht dabei verloren.' : 'Dein Dorf wird automatisch auf diesem Gerät gespeichert.');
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
    const arten = nachts ? [...spiel.raeuber.map((r) => r.art), ...spiel.wartend] : Object.entries(WELLEN[nacht - 1]).flatMap(([art, n]) => Array(n).fill(art));
    schreibe($('nacht-titel'), `Nacht ${nacht} von ${WELLEN.length}`);
    schreibe($('nacht-text'), nachts ? 'Diese Räuber sind noch übrig' : 'Diese Räuber kommen über den Talweg');
    $('nacht-los').hidden = nachts;
    const neu = `${nacht}/${arten.length}`;
    if (neu === welle) return;
    welle = neu;
    $('welle').replaceChildren(...Object.keys(RAEUBER).filter((art) => arten.includes(art)).map((art) => {
      const li = document.createElement('li'), bild = new Image(), name = document.createElement('b'), rat = document.createElement('small');
      bild.src = bilder[`r_${art}`];
      bild.alt = '';
      name.textContent = `${arten.filter((a) => a === art).length} ${RAEUBER[art].name}`;
      rat.textContent = `Dagegen: ${Object.values(KRIEGER).find((k) => k.schlaegt === art).name}`;
      li.append(bild, name, rat);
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
      schreibe($('truppe-text'), `Wähle den Ort, an dem sie stehen sollen. Stark gegen ${KRIEGER[schlaegt].name}.`);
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
      const sieg = spiel.phase === 'sieg';
      schreibe($('ende-titel'), sieg ? 'Der Klingenpass ist sicher' : 'Das Dorfzentrum ist gefallen');
      schreibe($('ende-text'), sieg ? `Dein Dorf hat alle ${WELLEN.length} Nächte überstanden.` : `Die Räuber haben dein Dorf in Nacht ${spiel.nacht} überrannt.`);
      $('hinweis').classList.add('weg');
      if ($('menue').open) $('menue').close();
      if (!$('ende').open) $('ende').showModal();
    },
    istPause: () => $('menue').open,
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
    return `${n} von ${werte.arbeiter} Arbeitern, ${n * werte.proArbeiter} ${NAMEN[art.liefert]} pro Minute`;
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
  const teile = [1, 2, 3].map((stufe) => [liste.filter((g) => !g.bauRest && g.stufe === stufe).length, `auf Stufe ${stufe}`]);
  teile.push([liste.filter((g) => g.bauRest > 0).length, 'im Bau']);
  return teile.filter(([n]) => n).map(([n, was]) => `${n} ${was}`).join(', ');
}

export function zeigeFehler(text) {
  const laden = document.getElementById('laden');
  laden.classList.remove('weg');
  laden.textContent = text;
}
