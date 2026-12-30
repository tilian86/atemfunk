/* Prüft Tagesfrage, Fragenvorrat, Notfall-Erkennung, Spiegel und Jahresrückblick. Nur erfundene Texte.
   Aufruf: node tools/journal-test.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const J = require("../journal-kern.js");
const lies = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const vorrat = JSON.parse(lies("tagesfragen.json"));
let n = 0;
const test = (name, f) => { try { f(); n++; } catch (e) { console.error("FEHLER: " + name); throw e; } };

test("Vorrat: mindestens 120 eindeutige Fragen in Themen", () => {
  const alle = J.alleVorrat(vorrat);
  assert.ok(alle.length >= 120, String(alle.length));
  assert.strictEqual(new Set(alle.map(f => f.frage.toLowerCase())).size, alle.length);
  assert.ok(Object.keys(vorrat.themen).length >= 10);
  for (const f of alle) {
    assert.ok(f.frage.endsWith("?") && f.frage.length >= 15 && f.frage.length <= 200, f.frage);
    assert.ok(!/dieses Jahr|im Sommer|im Winter|Weihnacht/.test(f.frage), "an die Jahreszeit gebunden: " + f.frage);
  }
});
test("Auswahl wiederholt nichts, bis alles dran war, und wechselt das Thema", () => {
  const alle = J.alleVorrat(vorrat), benutzt = [];
  for (let i = 0; i < alle.length; i++) {
    const f = J.waehleFrage(vorrat, benutzt);
    assert.ok(!benutzt.includes(f.id), "doppelt: " + f.id);
    if (i < 100) assert.ok(!benutzt.slice(0, 5).some(id => id.replace(/-\d+$/, "") === f.thema), "Thema " + f.thema);
    benutzt.unshift(f.id);
  }
  const wieder = J.waehleFrage(vorrat, benutzt);
  assert.ok(benutzt.indexOf(wieder.id) >= Math.floor(alle.length / 2), "zu frisch wiederholt");
});
test("akute Not wird erkannt", () => {
  for (const t of ["Ich will nicht mehr leben.", "Manchmal denke ich an Suizid", "Ich möchte einfach sterben",
    "Ich überlege, mich umzubringen", "Ohne mich wäre alles besser", "Ich will mir etwas antun", "Ich wäre lieber tot",
    "Am liebsten wäre ich tot.", "Ich wünschte, ich wäre tot", "Wäre ich doch einfach tot", "Ich will einfach nicht mehr aufwachen",
    "Am schönsten wäre es, nie wieder aufzuwachen", "Ich hab keine Kraft mehr zu leben", "Manchmal denke ich, ich nehme mir das Leben",
    "Mein Leben hat keinen Sinn mehr", "Ich will mich vor den Zug werfen"])
    assert.ok(J.notfall(t), t);
});
test("gewöhnliche Traurigkeit und Redensarten lösen nichts aus", () => {
  for (const t of ["Ich bin heute richtig traurig und erschöpft.", "Ich sterbe vor Langeweile", "Das war ein toter Tag",
    "Ich will nicht mehr so lange am Rechner sitzen", "Ich kann nicht mehr, so viel Stress",
    "Die Pflanze ist gestorben", "Ich will nicht mehr arbeiten heute", "Ich habe mich totgelacht",
    "Am liebsten wäre ich tot umgefallen vor Lachen", "Ich war am liebsten draußen, auch wenn ich todmüde war",
    "Ohne Helm wäre ich vielleicht gestürzt", "Ich will nicht mehr so früh aufstehen", "Die Diskussion hatte keinen Sinn mehr",
    "Ich nehme mir das Leben gerade leichter", ""])
    assert.ok(!J.notfall(t), t);
});
test("Fragen, Nachfrage und Reflexion der KI lesen", () => {
  const f = J.leseFragen("**FRAGE:** Was hat dich heute überrascht?\nART: Alltag\nFRAGE: Wen hast du vermisst, ohne es zu sagen?\nART: Menschen");
  assert.deepStrictEqual(f.map(x => x.art), ["Alltag", "Menschen"]);
  assert.deepStrictEqual(J.leseNachfrage("SPIEGEL: (leer)\nFRAGE: Was war davor los?"), { spiegel: "", frage: "Was war davor los?" });
  assert.ok(J.leseNachfrage("FERTIG").fertig);
  assert.ok(J.leseNachfrage("NOTFALL").notfall && J.leseReflexion("NOTFALL").notfall);
  assert.strictEqual(J.leseNachfrage("irgendwas"), null);
  const r = J.leseReflexion('REFLEXION: Du nennst es "banal". Ist es das?\n\nMEDITATION: anlass-7\nMITNEHMSEL: x\nTHEMEN: a');
  assert.strictEqual(r.reflexion, "Du nennst es „banal“. Ist es das?");
  assert.strictEqual(r.meditation, "anlass-7");
  assert.strictEqual(J.leseReflexion("REFLEXION: a\nMEDITATION: erfunden-99").meditation, "");
});
test("jede vorgeschlagene Meditation gibt es als Direktlink", () => {
  const h = lies("index.html");
  for (const id of Object.keys(J.MEDITATIONEN)) assert.ok(h.includes('"' + id + '"'), id);
  assert.ok(h.includes('"notbremse-3"'), "Direktlink notbremse-3 muss bleiben");
});
const e = (datum, text, mehr) => ({ id: datum + text.slice(0, 3), datum, zeit: Date.parse(datum), text, ...mehr });
test("Monat: Ziel, Material ohne Spiegel, letzte Übung", () => {
  assert.strictEqual(J.monatZiel(new Date(2027, 0, 3)), "2026-12");
  assert.strictEqual(J.monatZiel(new Date(2026, 11, 30)), "2026-12");
  const liste = [e("2026-12-02", "Gelaufen."), e("2026-12-03", "🪞 Monatsspiegel\n\nalt", { monat: { monat: "2026-11", uebung: "Üben A" } }),
    e("2026-12-04", "Wochenspiegel x")];
  assert.strictEqual(J.imMonat(liste, "2026-12").length, 1);
  assert.strictEqual(J.letzteUebung(liste, "2026-12").monat.uebung, "Üben A");
  assert.strictEqual(J.letzteUebung(liste, "2026-11"), null);
  assert.ok(!J.material(liste, 1000).includes("Monatsspiegel"));
  const x = J.leseMonat("MUSTER: eins\nVERAENDERT:\nNACHGEFRAGT: zwei\nUEBUNG: Geh raus.");
  assert.deepStrictEqual([x.muster, x.nachgefragt, x.uebung], ["eins", "zwei", "Geh raus."]);
  assert.strictEqual(J.leseMonat("nur Text"), null);
});
test("akute Not wird nie als Material weitergegeben", () => {
  const t = J.material([e("2026-12-01", "Ich will nicht mehr leben."), e("2026-12-02", "Spaziergang am Morgen.")], 1000);
  assert.ok(t.includes("Spaziergang") && !t.includes("leben"));
});
test("Jahr: Angebot oben nur vom 28.12. bis 10.01.", () => {
  assert.deepStrictEqual(J.saison(new Date(2026, 11, 28)), { jahr: 2026, oben: true });
  assert.deepStrictEqual(J.saison(new Date(2027, 0, 10)), { jahr: 2026, oben: true });
  assert.strictEqual(J.saison(new Date(2027, 0, 11)).oben, false);
  assert.strictEqual(J.saison(new Date(2026, 11, 27)).oben, false);
});
test("Jahr: acht Fragen, halbfertig und fertig speicherbar", () => {
  assert.ok(J.JAHRESFRAGEN.length >= 7 && J.JAHRESFRAGEN.length <= 9);
  const halb = J.jahresEintragText(2026, { antworten: ["Ein Abend am See"] });
  assert.ok(halb.startsWith("🪞 Jahresrückblick 2026 (angefangen)") && halb.includes("Ein Abend am See"));
  const x = J.leseJahr("HOEHEPUNKTE: a\nSCHWER: b\nGELERNT: c\nVORSATZ: d");
  const fertig = J.jahresEintragText(2026, { antworten: ["q"], ergebnis: J.jahrZuText(2026, x) });
  assert.ok(fertig.startsWith("🪞 Dein 2026") && fertig.includes("Eine Sache für 2027"));
  assert.ok(J.SPIEGELARTIG.test(fertig), "Rückblick darf nicht selbst wieder als Material zählen");
});
test("jede von spiegel.js benutzte Element-Kennung steht in journal.html; neue Dateien im Cache", () => {
  const h = lies("journal.html"), js = lies("spiegel.js"), sw = lies("sw.js");
  const ids = [...js.matchAll(/\$\("([A-Za-z]+)"\)/g)].map(m => m[1]).concat("tiefWeiter", "tiefZurueck", "tiefSpaeter", "tiefZu");
  assert.deepStrictEqual([...new Set(ids)].filter(id => !h.includes('id="' + id + '"')), []);
  for (const f of ["journal-kern.js", "spiegel.js", "tagesfragen.json"]) assert.ok(sw.includes('"' + f + '"'), f);
});
console.log(n + " Prüfungen bestanden");
