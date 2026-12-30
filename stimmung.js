/* „Wie war dein Tag?“ oben im Journal (seit Version 86): Regler, Stichworte, Verlauf, Wochenrückblick.
   Gerechnet wird in stimmung-kern.js. Gespeichert wird erst nach einer Berührung, als ein Journal-Eintrag je Tag.
   Braucht aus journal.html: speichern, alleEintraege, zeigeHeute, zeigeFrueher. */
"use strict";
(function () {
  const S = window.StimmungKern;
  const AUF = "atemfunk_stimmung_verlauf", ZU = "atemfunk_stimmung_woche_zu";   /* nur Ansicht, bleibt auf diesem Gerät */
  const TAGE = 28;
  let tag = "", stand = null, eigene = [], alle = [];
  let zieht = false, worteAuf = false, wocheAuf = null, zurueck = 0, gewaehlt = null;
  let reihe = Promise.resolve();                       /* Speichern immer nacheinander */

  const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  const regler = $("stimmungRegler");
  const hinweis = t => { $("stimmungHinweis").textContent = t || ""; };
  const merke = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };

  /* ---------- Laden und Speichern ---------- */
  async function zeige() {
    await reihe;
    const liste = await alleEintraege();
    if (zieht) return;                                 /* nie unter dem Daumen umstellen */
    const jetzt = S.tagVon(Date.now());
    if (jetzt !== tag) { tag = jetzt; worteAuf = false; wocheAuf = null; zurueck = 0; gewaehlt = null; hinweis(""); }
    alle = liste;
    stand = S.stand(alle, tag);
    eigene = [...new Set([...S.eigene(alle, tag), ...eigene])];
    zeichne();
  }
  /* neu: { wert, hoch, runter } oder null (Wert löschen) */
  function sichere(neu) {
    const fuer = tag;
    stand = neu ? { tag: fuer, ...neu } : null;
    zeichne();
    reihe = reihe.then(async () => {
      const id = S.kennung(fuer);
      try {
        if (neu) await speichern(S.eintrag(fuer, neu, Date.now(), (await alleEintraege()).find(e => e.id === id)));
        else {
          await dbTx("journal", "readwrite", s => s.delete(id));
          if (window.atemSync) atemSync.weg("j", id);
        }
        hinweis("");
      } catch { hinweis("Konnte nicht speichern. Versuch es bitte noch einmal."); return; }
      alle = await alleEintraege();
      zeichneMehr();
      zeigeHeute(); zeigeFrueher();
    });
  }

  /* ---------- Regler ---------- */
  function zeigeWert(wert, da) {
    regler.value = wert;
    regler.style.setProperty("--teil", (wert - 1) / 9);
    regler.classList.toggle("leer", !da);
    regler.setAttribute("aria-valuetext", da ? wert + " von 10" : "noch nichts eingetragen");
    $("stimmungZahl").textContent = da ? wert : "–";
  }
  function uebernimm() {
    zieht = false;
    const wert = +regler.value;
    if (stand && stand.wert === wert) return zeigeWert(wert, true);
    if (!stand) worteAuf = true;
    sichere({ wert, hoch: stand ? stand.hoch : [], runter: stand ? stand.runter : [] });
  }
  /* Ein Tipp auf die Mitte ändert den Wert nicht und meldet sich deshalb nicht von selbst, ebenso Ziehen und wieder
     zurück; und nicht jedes iPhone springt beim Tippen auf die Schiene. Darum wird beim Loslassen selbst nachgesehen. */
  let unten = null;
  regler.addEventListener("pointerdown", e => { unten = { wert: +regler.value, x: e.clientX }; });
  regler.addEventListener("pointercancel", () => {        /* daraus wurde Blättern: nichts eintragen */
    unten = null; zieht = false;
    zeigeWert(stand ? stand.wert : S.MITTE, !!stand);
  });
  window.addEventListener("pointerup", e => {
    if (!unten) return;
    if (+regler.value === unten.wert && Math.abs(e.clientX - unten.x) < 10) {
      const r = regler.getBoundingClientRect(), knopf = 34;
      const genau = 1 + 9 * Math.min(1, Math.max(0, (e.clientX - r.left - knopf / 2) / (r.width - knopf)));
      if (Math.abs(genau - unten.wert) > 0.75) regler.value = Math.round(genau);
    }
    unten = null;
    uebernimm();
  });
  regler.addEventListener("input", () => { zieht = true; zeigeWert(+regler.value, true); });
  regler.addEventListener("change", uebernimm);
  regler.addEventListener("click", uebernimm);            /* VoiceOver: Doppeltippen übernimmt den angezeigten Wert */

  /* ---------- Stichworte ---------- */
  function zeichneWorte() {
    for (const feld of ["hoch", "runter"]) {
      const kasten = $(feld === "hoch" ? "stimmungHoch" : "stimmungRunter");
      const an = stand ? stand[feld] : [];
      kasten.replaceChildren(...[...new Set([...S.WOERTER, ...eigene, ...an])].map(w => {
        const b = el("button", "wort", w);
        b.type = "button"; b.dataset.wort = w; b.dataset.feld = feld;
        b.setAttribute("aria-pressed", an.includes(w));
        return b;
      }));
      const b = el("button", "wort neu", "＋ Eigenes");
      b.type = "button"; b.dataset.neu = feld;
      kasten.append(b);
    }
  }
  function schalte(feld, wort) {
    const neu = S.umschalten(stand[feld], wort);
    if (!neu) { hinweis("Höchstens drei. Tipp eins an, um es wieder herauszunehmen."); return; }
    hinweis("");
    sichere({ ...stand, [feld]: neu });
  }
  $("stimmungWorte").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || !stand) return;
    if (b.dataset.wort) {
      const { feld, wort } = b.dataset;
      schalte(feld, wort);
      const wieder = [...document.querySelectorAll("#stimmungWorte [data-wort]")].find(x => x.dataset.feld === feld && x.dataset.wort === wort);
      if (wieder) wieder.focus({ preventScroll: true });   /* die Knöpfe werden neu gezeichnet */
    } else if (b.dataset.neu) {
      const feld = b.dataset.neu, f = el("input", "wort-feld");
      f.type = "text"; f.maxLength = 24; f.placeholder = "Stichwort"; f.enterKeyHint = "done"; f.autocomplete = "off";
      f.setAttribute("aria-label", feld === "hoch" ? "Eigenes Stichwort, hat hochgezogen" : "Eigenes Stichwort, hat runtergezogen");
      let fertig = false;
      const nimm = () => {
        if (fertig) return;
        fertig = true;
        const w = S.sauber(f.value);
        if (!w || !stand) return zeichneWorte();
        const da = [...S.WOERTER, ...eigene].find(x => x.toLowerCase() === w.toLowerCase()) || w;
        if (!S.WOERTER.includes(da)) eigene = [...new Set([...eigene, da])];
        if (stand[feld].includes(da)) return zeichneWorte();
        schalte(feld, da);
        zeichneWorte();
      };
      f.addEventListener("keydown", ev => {
        if (ev.key === "Enter") { ev.preventDefault(); nimm(); }
        if (ev.key === "Escape") { f.value = ""; nimm(); }
      });
      f.addEventListener("blur", nimm);
      b.replaceWith(f);
      f.focus();
    }
  });
  $("stimmungAendern").addEventListener("click", () => { worteAuf = true; zeichne(); });
  $("stimmungFertig").addEventListener("click", () => { worteAuf = false; hinweis(""); zeichne(); });
  $("stimmungLoeschen").addEventListener("click", () => {
    if (!confirm("Den Wert für diesen Tag wirklich löschen?")) return;
    worteAuf = false;
    sichere(null);
  });

  function zeichne() {
    if (zieht) return;
    const da = !!stand;
    /* Nach Mitternacht dazusagen, welcher Tag gemeint ist */
    $("stimmungTag").textContent = new Date().getHours() < 5 ? "zählt für " + S.wochentag(tag) : "";
    zeigeWert(da ? stand.wert : S.MITTE, da);
    $("stimmungWorte").hidden = !(da && worteAuf);
    $("stimmungKurz").hidden = !da || worteAuf;
    if (da && worteAuf) zeichneWorte();
    if (da) {
      const t = [stand.hoch.length && "Hochgezogen: " + stand.hoch.join(", "), stand.runter.length && "Runtergezogen: " + stand.runter.join(", ")].filter(Boolean);
      $("stimmungKurzText").textContent = t.join(" · ");
      $("stimmungAendern").textContent = t.length ? "Stichworte ändern" : "Stichworte dazu";
    }
    zeichneMehr();
  }

  /* ---------- Verlauf ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const s = (art, a, text) => { const e = document.createElementNS(NS, art); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
  let punkte = [];
  function zeichneVerlauf() {
    const v = S.verlauf(alle, tag, TAGE), da = v.filter(t => t.wert != null);
    $("stimmungBild").hidden = !da.length;
    $("stimmungListe").hidden = !da.length;
    if (!da.length) { $("stimmungPunkt").textContent = "Noch nichts eingetragen. Hier erscheint dein Verlauf."; return; }
    const breit = $("stimmungBild").clientWidth || 300, hoch = 148, links = 64, rechts = 12, oben = 10, unten = 26;
    const x = i => links + (breit - links - rechts) * i / (TAGE - 1), y = w => oben + (hoch - oben - unten) * (10 - w) / 9;
    const bild = s("svg", { viewBox: `0 0 ${breit} ${hoch}`, width: breit, height: hoch, role: "img",
      "aria-label": `Stimmung der letzten vier Wochen, oben ist besser. An ${da.length} von ${TAGE} Tagen eingetragen, zuletzt ${da[da.length - 1].wert} von 10.` });
    for (const w of [10, 5.5, 1]) bild.append(s("line", { class: "raster", x1: links, x2: breit - rechts + 6, y1: y(w), y2: y(w) }));
    bild.append(s("text", { x: 0, y: y(10) + 4 }, "besser"), s("text", { x: links - 6, y: y(10) + 4, "text-anchor": "end" }, "10"),
      s("text", { x: 0, y: y(1) + 4 }, "schwer"), s("text", { x: links - 6, y: y(1) + 4, "text-anchor": "end" }, "1"));
    v.forEach((t, i) => {                              /* jeden Montag das Datum */
      if (new Date(t.tag + "T12:00").getDay() !== 1) return;
      bild.append(s("line", { class: "raster", x1: x(i), x2: x(i), y1: y(1), y2: y(1) + 4 }),
        s("text", { x: Math.min(x(i), breit - 16), y: hoch - 6, "text-anchor": "middle" }, +t.tag.slice(8) + "." + +t.tag.slice(5, 7) + "."));
    });
    for (const teil of S.stuecke(v))
      if (teil.length > 1) bild.append(s("polyline", { class: "linie", points: teil.map(i => x(i) + "," + y(v[i].wert)).join(" ") }));
    punkte = v.map((t, i) => ({ ...t, x: x(i) })).filter(t => t.wert != null);
    if (!punkte.some(p => p.tag === gewaehlt)) gewaehlt = punkte[punkte.length - 1].tag;
    for (const p of punkte) bild.append(s("circle", { class: p.tag === gewaehlt ? "punkt an" : "punkt", cx: p.x, cy: y(p.wert), r: p.tag === gewaehlt ? 6 : 4 }));
    $("stimmungBild").replaceChildren(bild);
    $("stimmungPunkt").textContent = S.tagText(punkte.find(p => p.tag === gewaehlt));
    $("stimmungZeilen").replaceChildren(...[...da].reverse().map(t => el("li", "", S.tagText(t))));
  }
  /* Tippen oder Darüberfahren zeigt den nächstgelegenen Tag */
  function waehle(e) {
    if (!punkte.length) return;
    const px = e.clientX - $("stimmungBild").getBoundingClientRect().left;
    const p = punkte.reduce((a, b) => (Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a));
    if (p.tag !== gewaehlt) { gewaehlt = p.tag; zeichneVerlauf(); }
  }
  $("stimmungBild").addEventListener("click", waehle);
  $("stimmungBild").addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) waehle(e); });
  addEventListener("resize", () => { if (!$("stimmungVerlauf").hidden) zeichneVerlauf(); });

  /* ---------- Wochenrückblick: Sonntag ab 17 Uhr bis Montag 5 Uhr von selbst, sonst über den Knopf ---------- */
  function zeichneWoche() {
    const w = S.woche(alle, Date.now(), zurueck);
    $("stimmungWocheTitel").textContent = "Woche " + S.wochenTitel(w) + (w.laeuft ? " · läuft noch" : "");
    $("stimmungWocheText").replaceChildren(...S.wochenZeilen(w).map(z => {
      const p = el("p");
      if (z.marke) p.append(el("b", "", z.marke), el("br"));
      p.append(z.text);
      return p;
    }));
    const erste = S.tage(alle)[0];
    $("stimmungDavor").disabled = !erste || erste.tag >= w.von;
    $("stimmungDanach").disabled = !zurueck;
    $("stimmungBlaettern").hidden = $("stimmungDavor").disabled && !zurueck;
  }
  function zeichneMehr() {
    const verlauf = store.get(AUF, "") === "1";
    $("stimmungVerlaufBtn").setAttribute("aria-expanded", verlauf);
    $("stimmungVerlauf").hidden = !verlauf;
    if (verlauf) zeichneVerlauf();
    const vonSelbst = S.istRueckblickZeit(Date.now()) && store.get(ZU, "") !== S.woche([], Date.now()).von;
    const woche = wocheAuf == null ? vonSelbst : wocheAuf;
    $("stimmungWocheBtn").setAttribute("aria-expanded", woche);
    $("stimmungWoche").hidden = !woche;
    if (woche) zeichneWoche();
  }
  $("stimmungVerlaufBtn").addEventListener("click", () => {
    const auf = $("stimmungVerlauf").hidden;
    merke(AUF, auf ? "1" : "");
    gewaehlt = null;
    zeichneMehr();
  });
  $("stimmungWocheBtn").addEventListener("click", () => {
    wocheAuf = $("stimmungWoche").hidden;
    zurueck = 0;
    if (S.istRueckblickZeit(Date.now())) merke(ZU, wocheAuf ? "" : S.woche([], Date.now()).von);
    zeichneMehr();
  });
  $("stimmungDavor").addEventListener("click", () => { zurueck++; zeichneWoche(); });
  $("stimmungDanach").addEventListener("click", () => { zurueck = Math.max(0, zurueck - 1); zeichneWoche(); });

  /* Bleibt die App über Nacht offen, beginnt beim nächsten Hinsehen der neue Tag */
  document.addEventListener("visibilitychange", () => { if (!document.hidden) zeige(); });
  window.addEventListener("pageshow", e => { if (e.persisted) zeige(); });
  window.atemStimmung = { zeige };                     /* zeigeStart() in journal.html ruft das nach Löschen und Abgleich */
  zeige();
})();
