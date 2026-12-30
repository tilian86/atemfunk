/* Gespräch „Wie geht's dir gerade?“ (seit Version 84): 3 oder 6 Fragen, jede entsteht aus den bisherigen Antworten.
   Ablauf und Aufträge stehen in gespraech-kern.js (mit Node geprüft: tools/gespraech-test.js).

   Nichts geht verloren: Zustand im localStorage (atemfunk_gespraech), Entwurf (…_entwurf), laufende KI-Anfrage
   per rid (…_offen). Nach jeder Antwort liegt das Gespräch als ein Journal-Eintrag „tag-<start>“ im Journal und
   läuft damit über Archiv, Monatsspiegel, Jahresrückblick und Abgleich wie alles andere.
   Braucht aus journal.html: speichern, alleEintraege, zeigeHeute, zeigeFrueher, zeigeFaeden, erkenntnisse. */
"use strict";
(function () {
  const G = window.GespraechKern, J = window.JournalKern, K = window.RundeKern, S = window.StimmungKern;
  const ZUSTAND = "atemfunk_gespraech", ENTWURF = "atemfunk_gespraech_entwurf", OFFEN = "atemfunk_gespraech_offen";
  const LAENGE = "atemfunk_gespraech_laenge", PLAN = "atemfunk_tagesplan";
  const FRAGE_GEDULD = 45000;           /* so lange darf eine Frage dauern, dann eine aus der Sammlung */
  const ENDE_GEDULD = 90000;
  const PLAN_GEDULD = 4000;
  let uhr = null, mikro = null, vorratDaten = null, gelesen = "";

  const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
  function lade() {
    const z = store.getJSON(ZUSTAND, null);
    return G.gueltig(z, Date.now()) ? z : null;
  }
  /* Direkt in den localStorage: der Zwischenstand bleibt auf diesem Gerät, abgeglichen wird der Journal-Eintrag */
  const sichereZustand = z => { z.aktiv = Date.now(); try { localStorage.setItem(ZUSTAND, JSON.stringify(z)); } catch {} };
  const merkeEntwurf = t => { try { t ? localStorage.setItem(ENTWURF, t) : localStorage.removeItem(ENTWURF); } catch {} };
  const entwurf = () => store.get(ENTWURF, "");
  const hinweis = t => { $("gespraechHinweis").textContent = t || ""; };
  const nochWarten = (start, token) => {
    const z = lade();
    return z && z.start === start && z.token === token && (z.phase === "warte" || z.phase === "auswerten") ? z : null;
  };

  async function eintragSichern(z) {
    if (!z.runden.length) return true;
    try { await speichern(G.eintrag(z)); }
    catch { hinweis("Konnte nicht ins Journal speichern. Deine Antworten bleiben hier gemerkt."); return false; }
    zeigeHeute(); zeigeFrueher();
    return true;
  }

  /* ---------- Was die KI über den Tag erfährt ---------- */
  async function holePlan(tag) {
    const gemerkt = () => G.planOk(store.getJSON(PLAN, null), tag);
    if (!kiBasis() || !navigator.onLine) return gemerkt();
    const ab = new AbortController(), t = setTimeout(() => ab.abort(), PLAN_GEDULD);
    try {
      const r = await fetch(kiBasis() + "plan/" + tag, { cache: "no-store", signal: ab.signal });
      if (!r.ok) return gemerkt();
      const p = G.planOk(await r.json(), tag);
      if (p) try { localStorage.setItem(PLAN, JSON.stringify(p)); } catch {}
      return p;
    } catch { return gemerkt(); }
    finally { clearTimeout(t); }
  }
  async function umfeld(z) {
    const jetzt = Date.now(), alle = await alleEintraege(), eigene = "tag-" + z.start;
    const amTag = e => e.datum === z.tag || (e.zeit && G.gespraechsTag(e.zeit) === z.tag);
    const heuteText = alle.filter(e => String(e.id) !== eigene && amTag(e) && !S.istStimmung(e) && !J.notfall(e.text))
      .sort((a, b) => a.zeit - b.zeit)
      .map(e => uhrzeit(e.zeit) + " — " + (e.art === "bild" ? "[Foto] " : e.art === "audio" ? "[Sprachnotiz] " : "")
        + K.fadenKlar(e.text || "")).join("\n");
    const extras = [];
    const mo = alle.filter(e => e.monat && e.monat.uebung).sort((a, b) => b.zeit - a.zeit)[0];
    if (mo) extras.push("Er übt gerade (selbst gewählt im Monatsspiegel): " + mo.monat.uebung);
    const jr = alle.filter(e => e.jahr && e.jahr.vorsatz).sort((a, b) => b.zeit - a.zeit)[0];
    if (jr) extras.push("Seine eine Sache für dieses Jahr: " + jr.jahr.vorsatz);
    return {
      jetzt, extras,
      stimmung: S.stand(alle, z.tag),
      plan: await holePlan(z.tag),
      log: store.getJSON("atemfunk_log", []),
      gedaechtnis: kontextBlock(erkenntnisse().slice(0, 5)),
      heute: heuteText.length > 4000 ? "…" + heuteText.slice(-4000) : heuteText,
      frueher: J.material(alle.filter(e => !amTag(e) && jetzt - e.zeit < 21 * 864e5), 5000),
      krise: alle.some(e => String(e.id) !== eigene && jetzt - e.zeit < 4 * 864e5 && J.notfall(e.text)),
    };
  }

  /* ---------- Nächste Frage ---------- */
  async function vorrat() {
    if (vorratDaten) return vorratDaten;
    try {
      const r = await fetch("tagesfragen.json?v=1");
      if (r.ok) vorratDaten = await r.json();
    } catch {}
    return vorratDaten;
  }
  async function ausSammlung(start, token, grund) {
    const daten = await vorrat();
    const z = nochWarten(start, token);
    if (!z || z.phase !== "warte") return;
    clearTimeout(uhr);
    const f = G.vorratFrage(daten, z, (store.getJSON("atemfunk_abend_gedaechtnis", {}).vorrat) || []);
    const neu = G.stelle(z, f);
    sichereZustand(neu);
    zeichne(neu);
    hinweis((grund || "Die KI ist gerade nicht erreichbar.") + " Diese Frage kommt aus der Sammlung.");
  }
  function geduld(z) {
    clearTimeout(uhr);
    const { start, token } = z;
    if (z.phase === "warte") uhr = setTimeout(() => ausSammlung(start, token, "Das dauert gerade zu lange."), FRAGE_GEDULD);
    else uhr = setTimeout(() => endeFehlt(start, token), ENDE_GEDULD);
  }
  async function naechsteFrage(z) {
    const { start, token } = z;
    if (!nochWarten(start, token)) return;
    if (!kiBasis() || !navigator.onLine) return ausSammlung(start, token, "Gerade ohne Verbindung.");
    geduld(z);
    const text = G.frageText(z, await umfeld(z));
    if (!nochWarten(start, token)) return;
    const r = await frageKIgemerkt(OFFEN, { runde: start, art: "frage", token }, G.SYSTEM_FRAGE, text, "opus");
    if (!r.ueberholt) frageDa(r, { runde: start, token });
  }
  function frageDa(r, info) {
    const z = nochWarten(info.runde, info.token);
    if (!z || z.phase !== "warte") return;
    const f = r.fehler ? null : J.leseNachfrage(r.text);
    if (f && f.notfall) return notfall(z);
    if (!f || !f.frage) return ausSammlung(z.start, z.token);
    clearTimeout(uhr);
    const neu = G.stelle(z, f);
    sichereZustand(neu);
    zeichne(neu);
  }
  async function notfall(z) {
    clearTimeout(uhr);
    const neu = G.notlage(z);
    sichereZustand(neu);
    zeichne(neu);
    await eintragSichern(neu);
  }

  /* ---------- Auswertung ---------- */
  async function auswerten(z) {
    const { start, token } = z;
    if (!nochWarten(start, token)) return;
    if (!kiBasis() || !navigator.onLine) return endeFehlt(start, token);
    geduld(z);
    const text = G.endeText(z, await umfeld(z));
    if (!nochWarten(start, token)) return;
    const r = await frageKIgemerkt(OFFEN, { runde: start, art: "ende" }, G.SYSTEM_ENDE + META_AUFTRAG, text, "opus");
    if (!r.ueberholt) endeDa(r, { runde: start });
  }
  function endeFehlt(start, token) {
    const z = nochWarten(start, token);
    if (!z || z.phase !== "auswerten") return;
    clearTimeout(uhr);
    const neu = G.ohneAuswertung(z);
    sichereZustand(neu);
    zeichne(neu);
  }
  /* Kommt die Antwort erst nach der Wartefrist, wird sie trotzdem noch genommen */
  async function endeDa(r, info) {
    const z = lade();
    if (!z || z.start !== info.runde || !(z.phase === "auswerten" || (z.phase === "ende" && z.kiFehlt))) return;
    const gelesenes = r.fehler ? null : G.leseEnde(r.text);
    if (gelesenes && gelesenes.notfall) return notfall(z);
    const a = gelesenes ? G.leseEnde(verarbeiteAntwort(r.text).text) : null;
    clearTimeout(uhr);
    const neu = a ? G.mitAuswertung(z, a) : G.ohneAuswertung(z);
    sichereZustand(neu);
    zeichne(neu);
    if (a) { await eintragSichern(neu); zeigeFaeden(); }
  }

  /* ---------- Schritte ---------- */
  function weitergehen(z) {
    if (z.phase === "warte") return naechsteFrage(z);
    if (z.phase === "auswerten") return auswerten(z);
  }
  function uebernimm(z) {
    sichereZustand(z);
    zeichne(z);
    weitergehen(z);
  }
  async function starten() {
    vorleseStopp();
    if (lese()) vorleseFreigabe();
    let z = lade();
    if (z && z.phase !== "ende") {                       /* fortsetzen */
      z.pause = false;
      sichereZustand(z);
      zeichne(z);
      return fortsetzen(z);
    }
    beginne();
  }
  function beginne(anlass) {
    const n = G.laenge(document.querySelector('input[name="gespraechLaenge"]:checked').value);
    merkeEntwurf(""); hinweis("");
    uebernimm(G.neu(n, Date.now(), anlass));
    scrollTo(0, 0);
  }
  /* „Darüber schreiben“ (erkannt.js): ein Gespräch, das mit diesem Gedanken beginnt */
  function mitAnlass(anlass) {
    const z = lade();
    if (z && z.phase !== "ende") {
      if (z.anlass && z.anlass.id === anlass.id) return starten();
      if ((z.runden.length || entwurf()) && !confirm("Du hast noch ein angefangenes Gespräch. Damit endet es. Was du gesagt hast, bleibt im Journal.")) return;
    }
    schliessen();
    if (lese()) vorleseFreigabe();
    beginne(anlass);
  }
  async function antworten() {
    if (mikro && mikro.aktiv()) return;
    const feld = $("gespraechAntwort"), a = feld.value.trim();
    const z = lade();
    if (!z || z.phase !== "frage") return;
    if (!a) { feld.focus(); return; }
    vorleseStopp(); hinweis("");
    if (lese()) vorleseFreigabe();
    const neu = G.antworte(z, a);
    sichereZustand(neu);
    merkeEntwurf(""); feld.value = "";
    zeichne(neu);
    scrollTo(0, 0);
    await eintragSichern(neu);
    weitergehen(neu);
  }
  function andere() {
    const z = lade();
    if (!z || z.phase !== "frage") return;
    vorleseStopp(); hinweis("");
    if (lese()) vorleseFreigabe();
    uebernimm(G.andereFrage(z));
  }
  async function reicht() {
    if (mikro && mikro.aktiv()) return;
    const z = lade();
    if (!z) return;
    vorleseStopp(); hinweis("");
    const neu = G.reicht(z, $("gespraechAntwort").value);
    merkeEntwurf(""); $("gespraechAntwort").value = "";
    if (neu.phase === "leer") { schliessen(); return; }
    sichereZustand(neu);
    zeichne(neu);
    scrollTo(0, 0);
    await eintragSichern(neu);
    weitergehen(neu);
  }
  function aendern() {
    const z = lade();
    if (!z) return;
    const neu = G.zurueck(z);
    if (neu === z) return;
    clearTimeout(uhr);
    const a = z.runden[z.runden.length - 1].a;
    sichereZustand(neu);
    merkeEntwurf(a); $("gespraechAntwort").value = a;
    zeichne(neu);
    $("gespraechAntwort").focus();
  }
  function spaeter() {
    const z = lade();
    if (!z || (mikro && mikro.aktiv())) return;
    vorleseStopp();
    if ($("gespraechAntwort").value.trim()) merkeEntwurf($("gespraechAntwort").value);
    z.pause = true;
    sichereZustand(z);
    zeichne(z);
    scrollTo(0, 0);
  }
  function schliessen() {
    vorleseStopp(); clearTimeout(uhr);
    localStorage.removeItem(ZUSTAND); localStorage.removeItem(OFFEN);
    merkeEntwurf(""); $("gespraechAntwort").value = "";
    hinweis("");
    zeichne(null);
    scrollTo(0, 0);
    zeigeStart();
  }
  function nochmalAuswerten() {
    const z = lade();
    if (!z || !z.kiFehlt) return;
    uebernimm({ ...z, phase: "auswerten", kiFehlt: false, token: z.token + 1 });
  }

  /* ---------- Anzeige ---------- */
  const lese = () => store.get("atemfunk_abend_vorlesen", "off") === "on";      /* derselbe Schalter wie bei der Runde */
  function zeichne(z) {
    const offen = !!z && !z.pause;
    const ende = offen && z.phase === "ende";
    $("gespraechLeer").hidden = offen;
    $("gespraechLauf").hidden = !offen || ende;
    $("gespraechEnde").hidden = !ende;
    $("gespraechKarte").classList.toggle("laeuft", offen);
    document.body.classList.toggle("in-gespraech", offen);
    if (!offen) {
      const weiter = z && z.phase !== "ende";
      $("gespraechBtnText").textContent = weiter ? "Gespräch fortsetzen" : "Wie geht's dir gerade?";
      $("gespraechBtnSub").textContent = weiter
        ? "Du warst bei Frage " + Math.min(G.nummer(z), z.ziel) + " von " + z.ziel
        : "Ein Gespräch, eine Frage nach der anderen, am Ende kurz ausgewertet";
      $("gespraechWahl").hidden = !!weiter;
      $("gespraechNeu").hidden = !weiter;
      return;
    }
    if (ende) return zeichneEnde(z);

    const warten = z.phase !== "frage", aus = z.phase === "auswerten";
    const n = Math.min(G.nummer(z), z.ziel);
    $("gespraechStand").textContent = aus ? "Auswertung" : "Frage " + n + " von " + z.ziel;
    $("gespraechPunkte").innerHTML = Array.from({ length: z.ziel }, (_, i) =>
      `<i class="${i < z.runden.length ? "fertig" : i === z.runden.length ? "jetzt" : ""}"></i>`).join("");
    const letzte = z.runden[z.runden.length - 1];
    $("gespraechZuletzt").innerHTML = letzte ? `✓ gespeichert: „${esc(K.kurzZitat(letzte.a, 44))}“`
      + (aus ? "" : ` <button type="button" class="leise" data-aendern>Ändern</button>`) : z.anlass ? `Dein Gedanke: „${esc(z.anlass.text)}“` : "";
    $("gespraechEingabe").hidden = warten;
    $("gespraechWarte").hidden = !warten;
    $("gespraechNichtWarten").textContent = "Nicht warten";
    $("gespraechWarteText").textContent = aus ? "Liest noch einmal, was du gesagt hast …"
      : z.runden.length ? "Denkt über deine Antwort nach …" : "Überlegt sich eine erste Frage …";
    for (const id of ["gespraechAndere", "gespraechLesen"]) $(id).hidden = warten;
    $("gespraechReicht").hidden = aus;
    if (warten) {
      $("gespraechSpiegel").hidden = true; $("gespraechFrage").textContent = "";
      return;
    }
    $("gespraechSpiegel").textContent = z.aktuell.spiegel;
    $("gespraechSpiegel").hidden = !z.aktuell.spiegel;
    $("gespraechFrage").textContent = z.aktuell.frage;
    if (!$("gespraechAntwort").value) $("gespraechAntwort").value = entwurf();
    $("gespraechWeiter").hidden = !$("gespraechAntwort").value.trim();
    const marke = z.start + ":" + z.token;
    if (lese() && gelesen !== marke) {
      gelesen = marke;
      vorlesenStarten((z.aktuell.spiegel ? z.aktuell.spiegel + "\n" : "") + z.aktuell.frage, $("gespraechLesen"));
    }
  }
  function zeichneEnde(z) {
    const a = z.auswertung;
    $("gespraechNot").hidden = !z.not;
    $("gespraechNotText").textContent = z.not ? J.NOTFALL_TEXT : "";
    $("gespraechAus").hidden = !a;
    $("gespraechAusText").textContent = a ? a.text : "";
    $("gespraechSchrittKasten").hidden = !(a && a.schritt);
    $("gespraechSchritt").textContent = a ? a.schritt : "";
    $("gespraechMitKasten").hidden = !(a && a.frage);
    $("gespraechMit").textContent = a ? a.frage : "";
    $("gespraechFehlt").hidden = !(z.kiFehlt && !z.not);
  }

  /* Beim Öffnen: dort weitermachen, wo er war, und eine ausstehende Antwort abholen */
  async function fortsetzen(z) {
    if (z.phase !== "warte" && z.phase !== "auswerten" && !(z.phase === "ende" && z.kiFehlt)) return;
    const o = store.getJSON(OFFEN, null);
    if (o && o.runde === z.start && (o.art === "ende" || o.token === z.token)) {
      if (z.phase !== "ende") geduld(z);
      const r = await offeneAnfrage(OFFEN);
      if (r) return r.info.art === "ende" ? endeDa(r, r.info) : frageDa(r, r.info);
      return;                              /* schon anderswo übernommen */
    }
    return weitergehen(z);
  }

  function init() {
    if (!$("gespraechKarte")) return;
    const gemerkt = G.laenge(store.get(LAENGE, G.KURZ));
    for (const r of document.querySelectorAll('input[name="gespraechLaenge"]')) {
      r.checked = +r.value === gemerkt;
      r.addEventListener("change", () => store.set(LAENGE, r.value));
    }
    $("gespraechBtn").addEventListener("click", starten);
    $("gespraechNeu").addEventListener("click", () => schliessen());
    $("gespraechWeiter").addEventListener("click", antworten);
    $("gespraechAndere").addEventListener("click", andere);
    $("gespraechReicht").addEventListener("click", reicht);
    $("gespraechSpaeter").addEventListener("click", spaeter);
    $("gespraechFertig").addEventListener("click", schliessen);
    $("gespraechNochmal").addEventListener("click", nochmalAuswerten);
    $("gespraechNichtWarten").addEventListener("click", () => {
      const z = lade();
      if (!z) return;
      if (z.phase === "warte") return ausSammlung(z.start, z.token, "Okay, ohne Warten.");
      endeFehlt(z.start, z.token);
    });
    $("gespraechZuletzt").addEventListener("click", e => { if (e.target.closest("[data-aendern]")) aendern(); });
    $("gespraechLesen").addEventListener("click", () => {
      const z = lade();
      if (z && z.aktuell) vorlesen(z.aktuell.frage, $("gespraechLesen"));
    });
    $("gespraechAusLesen").addEventListener("click", () => {
      const z = lade();
      if (z && z.auswertung) vorlesen(G.vorleseText(z.auswertung), $("gespraechAusLesen"));
    });
    const feld = $("gespraechAntwort");
    let bei = "";
    const stelle = () => { const z = lade(); return z ? z.start + ":" + z.token : ""; };
    mikro = diktat(feld, $("gespraechDiktat"), {
      label: "🎙 Sprechen", hinweis: $("gespraechHinweis"),
      zustand: s => {
        if (s === "aufnahme" || s === "browser") { bei = stelle(); hinweis(""); }
        for (const id of ["gespraechWeiter", "gespraechAndere", "gespraechReicht", "gespraechSpaeter"]) $(id).disabled = s !== "frei";
      },
      /* Sprechen, stoppen, weiter: wie bei der Runde geht es nach dem Diktat von selbst weiter */
      fertig: () => { if (stelle() === bei) { merkeEntwurf(feld.value); antworten(); } },
    });
    $("gespraechDiktat").addEventListener("pointerdown", () => vorleseStopp());
    feld.addEventListener("input", () => { merkeEntwurf(feld.value); $("gespraechWeiter").hidden = !feld.value.trim(); });
    feld.addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); antworten(); } });
    window.addEventListener("pagehide", () => { if (feld.value && lade()) merkeEntwurf(feld.value); });
    window.addEventListener("pageshow", ev => { if (ev.persisted) { const z = lade(); zeichne(z); if (z && !z.pause) fortsetzen(z); } });

    const z = lade();
    /* Läuft gerade eine Runde (oder kommt er über deren Erinnerung), wartet das Gespräch hinter seinem Knopf */
    const aufruf = (performance.getEntriesByType("navigation")[0] || {}).name || "";
    if (z && (document.body.classList.contains("in-runde") || /[?&](abend|runde)=/.test(aufruf))) {
      z.pause = true;
      sichereZustand(z);
    }
    zeichne(z);
    if (z && !z.pause) fortsetzen(z);
    window.atemGespraech = { mitAnlass };
  }
  init();
})();
