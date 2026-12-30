/* Stimmung des Tages (seit Version 86): Wert 1 bis 10 mit Stichworten, Verlauf und Wochenrückblick. Nur Rechnen,
   keine Oberfläche, keine KI. Läuft im Browser (window.StimmungKern) und in Node (node tools/stimmung-test.js).

   Gespeichert wird je Tag EIN Journal-Eintrag „stimmung-JJJJ-MM-TT“ mit dem Feld „stimmung“. Dadurch läuft er ohne
   eigenen Weg über den Abgleich, und ältere Versionen der App zeigen ihn einfach als Text und behalten ihn. */
"use strict";
(function (ziel) {
  const G = typeof module === "object" && module.exports ? require("./gespraech-kern.js") : ziel.GespraechKern;

  const WOERTER = ["Schlaf", "Hund", "Bewegung", "Arbeit", "Menschen", "Alleinsein", "Essen", "Draußen"];
  const MITTE = 5, HOECHSTENS = 3;              /* Startplatz des Reglers · Stichworte je Richtung */
  const GUT = 7, SCHWER = 4, MUSTER_AB = 4;     /* ab 7 guter, bis 4 schwerer Tag · erst ab vier Tagen wird verglichen */
  const MARKE = "🎚";

  /* Bis 5 Uhr früh zählt der Vortag – dieselbe Regel wie im Gespräch */
  const tagVon = G.gespraechsTag;
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  function plus(tag, n) { const d = new Date(tag + "T12:00"); d.setDate(d.getDate() + n); return iso(d); }
  const datum = (tag, art) => new Date(tag + "T12:00").toLocaleDateString("de-DE", art);
  const wochentag = tag => datum(tag, { weekday: "long" });

  /* ---------- Stichworte ---------- */
  function sauber(w) {
    w = String(w || "").replace(/[\s,;·]+/g, " ").trim().slice(0, 24).trim();
    return WOERTER.find(x => x.toLowerCase() === w.toLowerCase()) || w;
  }
  const worte = l => [...new Set((Array.isArray(l) ? l : []).map(sauber).filter(Boolean))].slice(0, HOECHSTENS);
  /* Eigene Stichworte ergeben sich aus den letzten zwei Monaten, zuletzt benutzte zuerst */
  function eigene(eintraege, heute) {
    const ab = plus(heute, -60), raus = [];
    for (const t of tage(eintraege).filter(t => t.tag >= ab).reverse())
      for (const w of [...t.hoch, ...t.runter])
        if (!WOERTER.includes(w) && !raus.some(x => x.toLowerCase() === w.toLowerCase())) raus.push(w);
    return raus.slice(0, 6);
  }
  /* Antippen: rein oder raus; bei drei ist voll (null) */
  function umschalten(liste, wort) {
    if (liste.includes(wort)) return liste.filter(w => w !== wort);
    return liste.length >= HOECHSTENS ? null : [...liste, wort];
  }

  /* ---------- Eintrag ---------- */
  const kennung = tag => "stimmung-" + tag;
  function text(s) {
    return [MARKE + " Stimmung: " + s.wert + " von 10", s.hoch.length && "Hochgezogen: " + s.hoch.join(", "),
      s.runter.length && "Runtergezogen: " + s.runter.join(", ")].filter(Boolean).join("\n");
  }
  /* alt: der bisherige Eintrag des Tages. Unbekannte Felder (neuere Version) bleiben erhalten; die Zeit steigt immer,
     weil beim Abgleich der jüngere Eintrag gewinnt. */
  function eintrag(tag, s, jetzt, alt) {
    const stand = { wert: s.wert, hoch: worte(s.hoch), runter: worte(s.runter) };
    return { ...alt, id: kennung(tag), datum: tag, zeit: Math.max(jetzt, ((alt && alt.zeit) || 0) + 1), art: "text",
             text: text(stand), stimmung: { ...(alt && alt.stimmung), v: 1, ...stand } };
  }
  function lies(e) {
    const s = e && e.stimmung;
    if (!s || !/^stimmung-\d{4}-\d\d-\d\d$/.test(String(e.id)) || !Number.isInteger(s.wert) || s.wert < 1 || s.wert > 10) return null;
    return { tag: String(e.id).slice(9), wert: s.wert, hoch: worte(s.hoch), runter: worte(s.runter) };
  }
  const istStimmung = e => /^stimmung-/.test(String(e && e.id));
  /* Alle Tage mit Wert, älteste zuerst */
  const tage = eintraege => (eintraege || []).map(lies).filter(Boolean).sort((a, b) => (a.tag < b.tag ? -1 : 1));
  const stand = (eintraege, tag) => tage(eintraege).find(t => t.tag === tag) || null;

  /* ---------- Verlauf: Lücken bleiben Lücken ---------- */
  function verlauf(eintraege, heute, n = 28) {
    const da = new Map(tage(eintraege).map(t => [t.tag, t]));
    return Array.from({ length: n }, (_, i) => {
      const tag = plus(heute, i - n + 1);
      return da.get(tag) || { tag, wert: null, hoch: [], runter: [] };
    });
  }
  /* Zusammenhängende Stücke als Listen von Stellen – nur sie werden mit einer Linie verbunden */
  function stuecke(v) {
    const raus = [];
    v.forEach((t, i) => {
      if (t.wert == null) return;
      const letztes = raus[raus.length - 1];
      if (letztes && letztes[letztes.length - 1] === i - 1) letztes.push(i); else raus.push([i]);
    });
    return raus;
  }
  const tagText = t => datum(t.tag, { weekday: "short", day: "numeric", month: "numeric" }) + ": " + t.wert + " von 10"
    + (t.hoch.length ? " · hochgezogen: " + t.hoch.join(", ") : "") + (t.runter.length ? " · runtergezogen: " + t.runter.join(", ") : "");

  /* ---------- Wochenrückblick (Montag bis Sonntag) ---------- */
  /* Sonntag ab 17 Uhr bis Montag 5 Uhr */
  function istRueckblickZeit(ts) {
    const d = new Date(ts), t = d.getDay(), h = d.getHours();
    return (t === 0 && h >= 17) || (t === 1 && h < 5);
  }
  const montag = tag => plus(tag, -((new Date(tag + "T12:00").getDay() + 6) % 7));
  const zahl = x => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "").replace(".", ",");
  function zaehle(liste, feld) {
    const z = new Map();
    for (const t of liste) for (const w of t[feld]) z.set(w, (z.get(w) || 0) + 1);
    return [...z].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "de"));
  }
  /* zurueck: 0 = diese Woche, 1 = die davor … */
  function woche(eintraege, jetzt, zurueck = 0) {
    const von = plus(montag(tagVon(jetzt)), -7 * zurueck), bis = plus(von, 6);
    const da = tage(eintraege).filter(t => t.tag >= von && t.tag <= bis);
    const w = { von, bis, tage: da, n: da.length, laeuft: !zurueck && !istRueckblickZeit(jetzt) };
    if (w.n < MUSTER_AB) return w;
    const werte = da.map(t => t.wert), max = Math.max(...werte), min = Math.min(...werte);
    const gruppe = l => ({ n: l.length, hoch: zaehle(l, "hoch"), runter: zaehle(l, "runter") });
    return { ...w, schnitt: werte.reduce((a, b) => a + b, 0) / w.n, max, min,
      beste: da.filter(t => t.wert === max), schwerste: da.filter(t => t.wert === min),
      gut: gruppe(da.filter(t => t.wert >= GUT)), schwer: gruppe(da.filter(t => t.wert <= SCHWER)) };
  }
  function wochenTitel(w) {
    const lang = { day: "numeric", month: "long" };
    return (w.von.slice(0, 7) === w.bis.slice(0, 7) ? +w.von.slice(8) + "." : datum(w.von, lang)) + " bis " + datum(w.bis, lang);
  }
  const namen = l => l.length > 3 ? l.length + " Tage" : l.map(t => wochentag(t.tag)).join(" und ").replace(/ und (?=.* und )/, ", ");
  const liste = z => z.map(([w, n]) => w + (n > 1 ? " " + n + "×" : "")).join(", ");
  const gruppenText = g => [g.hoch.length && "Hochgezogen: " + liste(g.hoch) + ".", g.runter.length && "Runtergezogen: " + liste(g.runter) + "."]
    .filter(Boolean).join(" ") || "Ohne Stichworte.";
  const anTagen = n => n === 1 ? "1 Tag" : n + " Tage";
  /* Der Rückblick als Zeilen { marke, text }. Nur Gezähltes, nichts gedeutet. */
  function wochenZeilen(w) {
    if (!w.n) return [{ marke: "", text: w.laeuft ? "Diese Woche ist noch kein Tag eingetragen." : "In dieser Woche ist kein Tag eingetragen." }];
    if (w.n < MUSTER_AB) return [{ marke: "", text: "Erst " + anTagen(w.n) + " – noch kein Muster." },
      { marke: "Eingetragen", text: w.tage.map(t => wochentag(t.tag) + " " + t.wert).join(", ") + "." }];
    const z = [{ marke: "Schnitt", text: zahl(w.schnitt) + " von 10, aus " + w.n + " Tagen." }];
    if (w.max === w.min) z.push({ marke: "Bester und schwerster Tag", text: "Alle Tage lagen bei " + w.max + "." });
    else z.push({ marke: w.beste.length > 1 ? "Beste Tage" : "Bester Tag", text: namen(w.beste) + " mit " + w.max + "." },
      { marke: w.schwerste.length > 1 ? "Schwerste Tage" : "Schwerster Tag", text: namen(w.schwerste) + " mit " + w.min + "." });
    z.push({ marke: "Gute Tage (ab " + GUT + ")", text: w.gut.n ? anTagen(w.gut.n) + ". " + gruppenText(w.gut) : "Keiner in dieser Woche." },
      { marke: "Schwere Tage (bis " + SCHWER + ")", text: w.schwer.n ? anTagen(w.schwer.n) + ". " + gruppenText(w.schwer) : "Keiner in dieser Woche." });
    return z;
  }

  const S = { WOERTER, MITTE, HOECHSTENS, GUT, SCHWER, MUSTER_AB, MARKE, tagVon, plus, sauber, eigene, umschalten, kennung, text, eintrag,
    lies, istStimmung, tage, stand, verlauf, stuecke, tagText, istRueckblickZeit, woche, wochenTitel, wochenZeilen, wochentag };
  if (typeof module === "object" && module.exports) module.exports = S;
  else ziel.StimmungKern = S;
})(this);
