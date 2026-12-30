/* „Das ist dir heute aufgefallen“ (seit Version 86): Gedanken, die tagsüber gemerkt wurden, warten im Journal.
   Sie liegen im eigenen Speicher (…/erkannt/<Tag>, vierzehn Tage) und werden erst durch „Darüber schreiben“ Teil des
   Journals. Ist nichts da, erscheint keine Karte. Auswahl und Prüfung: gespraech-kern.js (erkanntOk, besprochen). */
"use strict";
(function () {
  const G = window.GespraechKern;
  const LISTE = "atemfunk_erkannt", WEG = "atemfunk_erkannt_weg";      /* für ohne Verbindung; bleibt auf diesem Gerät */
  let geladen = "", alleZeigen = false;

  const weggelassen = () => { const w = store.getJSON(WEG, []); return Array.isArray(w) ? w.map(String) : []; };
  const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  async function hole(tag) {
    if (!kiBasis() || !navigator.onLine) return;
    try {
      const r = await fetch(kiBasis() + "erkannt/" + tag, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      const p = r.ok ? await r.json() : null;
      if (p && p.tag === tag && Array.isArray(p.eintraege)) { merke(LISTE, p); geladen = tag; }
    } catch {}
  }
  /* frisch: neu nachsehen (beim Öffnen und Zurückkommen), sonst nur neu zeichnen */
  async function zeige(frisch) {
    const tag = G.gespraechsTag(Date.now());
    if (frisch || geladen !== tag) await hole(tag);
    const offen = G.erkanntOk(store.getJSON(LISTE, null), tag, [...weggelassen(), ...G.besprochen(await alleEintraege())]).reverse();
    $("erkanntKarte").hidden = !offen.length;
    const zeigen = alleZeigen ? offen : offen.slice(0, 1);
    $("erkanntListe").replaceChildren(...zeigen.map(e => {
      const li = document.createElement("li"), satz = document.createElement("p"), reihe = document.createElement("div");
      satz.className = "mit-satz"; satz.textContent = e.text;
      reihe.className = "row";
      const knopf = (text, klasse, tu) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = klasse; b.textContent = text;
        b.setAttribute("aria-label", text + ": " + e.text);
        b.addEventListener("click", tu);
        return b;
      };
      reihe.append(knopf("Darüber schreiben", "btn", () => window.atemGespraech.mitAnlass({ id: e.id, text: e.text })),
        knopf("Weglassen", "leise", () => lasseWeg(tag, e.id)));
      li.append(satz, reihe);
      return li;
    }));
    const mehr = offen.length - zeigen.length;
    $("erkanntMehr").hidden = !mehr;
    $("erkanntMehr").textContent = mehr === 1 ? "Noch einen zeigen" : "Noch " + mehr + " zeigen";
  }
  async function lasseWeg(tag, id) {
    merke(WEG, [...weggelassen().filter(x => x !== id), id].slice(-60));
    zeige();
    /* auch für die anderen Geräte; klappt es nicht, bleibt es wenigstens hier weg */
    if (kiBasis() && navigator.onLine)
      fetch(kiBasis() + "erkannt", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ tag, weg: id }) }).catch(() => {});
  }
  $("erkanntMehr").addEventListener("click", () => { alleZeigen = true; zeige(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) zeige(true); });
  window.addEventListener("pageshow", e => { if (e.persisted) zeige(true); });
  window.atemErkannt = { zeige };
  zeige(true);
})();
