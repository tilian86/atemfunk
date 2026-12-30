/* Prüft stimmung-kern.js: node tools/stimmung-test.js  (nur erfundene Daten) */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const S = require("../stimmung-kern.js"), J = require("../journal-kern.js"), K = require("../runde-kern.js"), G = require("../gespraech-kern.js");
let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error("FEHLER:", name); throw e; } };
const at = s => new Date(s).getTime();
const tagE = (tag, wert, hoch = [], runter = []) => S.eintrag(tag, { wert, hoch, runter }, at(tag + "T21:00"));
/* 2027-03-08 ist ein Montag, 2027-03-14 der Sonntag darauf */
const SONNTAG = at("2027-03-14T18:00");

test("bis 5 Uhr früh zählt der Vortag", () => {
  assert.equal(S.tagVon(at("2027-03-10T04:59")), "2027-03-09");
  assert.equal(S.tagVon(at("2027-03-10T05:00")), "2027-03-10");
});
test("ein Eintrag je Tag, lesbar auch ohne neue Version", () => {
  const e = tagE("2027-03-10", 7, ["Bewegung", "Hund"], ["Arbeit"]);
  assert.equal(e.id, "stimmung-2027-03-10");
  assert.equal(e.datum, "2027-03-10");
  assert.equal(e.art, "text");
  assert.equal(e.text, "🎚 Stimmung: 7 von 10\nHochgezogen: Bewegung, Hund\nRuntergezogen: Arbeit");
  assert.deepEqual(S.lies(e), { tag: "2027-03-10", wert: 7, hoch: ["Bewegung", "Hund"], runter: ["Arbeit"] });
  assert.match(e.id, /^[\w.:-]{1,120}$/);              /* sonst nimmt der Abgleich ihn nicht mit */
});
test("Ändern: jüngere Zeit gewinnt beim Abgleich, fremde Felder bleiben", () => {
  const alt = { ...tagE("2027-03-10", 3), spaeter: { a: 1 }, stimmung: { v: 1, wert: 3, hoch: [], runter: [], extra: 5 } };
  const neu = S.eintrag("2027-03-10", { wert: 8, hoch: [], runter: [] }, alt.zeit - 60000, alt);
  assert.ok(neu.zeit > alt.zeit);                      /* auch wenn die Uhr des anderen Geräts vorgeht */
  assert.deepEqual(neu.spaeter, { a: 1 });
  assert.equal(neu.stimmung.extra, 5);
  assert.equal(S.lies(neu).wert, 8);
});
test("Unbrauchbares wird nicht gelesen", () => {
  for (const e of [null, {}, { id: "stimmung-2027-03-10" }, { id: "x", stimmung: { wert: 5 } }, { id: "stimmung-2027-03-10", stimmung: { wert: 0 } },
    { id: "stimmung-2027-03-10", stimmung: { wert: 11 } }, { id: "stimmung-2027-03-10", stimmung: { wert: "7" } }]) assert.equal(S.lies(e), null);
});
test("Stichworte: höchstens drei, wieder abwählbar, eigene kommen wieder", () => {
  let l = [];
  for (const w of ["Schlaf", "Hund", "Essen"]) l = S.umschalten(l, w);
  assert.equal(S.umschalten(l, "Arbeit"), null);
  assert.deepEqual(S.umschalten(l, "Hund"), ["Schlaf", "Essen"]);
  assert.equal(S.sauber("  schlaf "), "Schlaf");
  assert.equal(S.sauber("Musik, laut;\nabends"), "Musik laut abends");
  assert.equal(S.sauber("x".repeat(99)).length, 24);
  const alle = [tagE("2026-12-01", 5, ["Uralt"]), tagE("2027-03-01", 5, ["Musik"]), tagE("2027-03-02", 5, ["Schlaf"], ["Lärm", "Musik"])];
  assert.deepEqual(S.eigene(alle, "2027-03-10"), ["Lärm", "Musik"]);
});
test("Verlauf: Lücken bleiben Lücken und werden nicht verbunden", () => {
  const v = S.verlauf([tagE("2027-03-10", 4), tagE("2027-03-09", 6), tagE("2027-03-06", 8), tagE("2027-01-01", 1)], "2027-03-10", 7);
  assert.deepEqual(v.map(t => t.wert), [null, null, 8, null, null, 6, 4]);
  assert.deepEqual(S.stuecke(v), [[2], [5, 6]]);
  assert.deepEqual(S.stuecke(S.verlauf([], "2027-03-10")), []);
  assert.equal(S.verlauf([], "2027-03-10").length, 28);
  /* über die Zeitumstellung hinweg fehlt kein Tag und keiner kommt doppelt */
  const z = S.verlauf([], "2027-04-05", 14).map(t => t.tag);
  assert.equal(new Set(z).size, 14); assert.equal(z[0], "2027-03-23"); assert.equal(z[13], "2027-04-05");
});
test("Rückblick zeigt sich Sonntag 17 Uhr bis Montag 5 Uhr", () => {
  for (const [t, ja] of [["2027-03-14T16:59", false], ["2027-03-14T17:00", true], ["2027-03-15T04:59", true], ["2027-03-15T05:00", false], ["2027-03-10T20:00", false]])
    assert.equal(S.istRueckblickZeit(at(t)), ja, t);
  /* nachts am Montag geht es noch um die Woche, die gerade endet */
  assert.equal(S.woche([], at("2027-03-15T02:00")).von, "2027-03-08");
  assert.equal(S.woche([], at("2027-03-15T06:00")).von, "2027-03-15");
  assert.equal(S.woche([], at("2027-03-15T06:00"), 1).von, "2027-03-08");
});
const zeilen = (e, t = SONNTAG, z = 0) => S.wochenZeilen(S.woche(e, t, z)).map(z => (z.marke ? z.marke + ": " : "") + z.text);
test("Woche ohne und mit wenig Einträgen bleibt ehrlich", () => {
  assert.deepEqual(zeilen([]), ["In dieser Woche ist kein Tag eingetragen."]);
  assert.deepEqual(zeilen([], at("2027-03-10T12:00")), ["Diese Woche ist noch kein Tag eingetragen."]);
  assert.deepEqual(zeilen([tagE("2027-03-08", 9, ["Hund"])]), ["Erst 1 Tag – noch kein Muster.", "Eingetragen: Montag 9."]);
  assert.deepEqual(zeilen([tagE("2027-03-07", 1), tagE("2027-03-08", 9), tagE("2027-03-10", 4), tagE("2027-03-14", 6)]),
    ["Erst 3 Tage – noch kein Muster.", "Eingetragen: Montag 9, Mittwoch 4, Sonntag 6."]);
});
const VOLL = [tagE("2027-03-08", 7, ["Bewegung", "Schlaf"]), tagE("2027-03-09", 4, [], ["Arbeit", "Schlaf"]), tagE("2027-03-10", 8, ["Bewegung"], ["Arbeit"]),
  tagE("2027-03-11", 5), tagE("2027-03-12", 2, ["Hund"], ["Arbeit"]), tagE("2027-03-13", 8, ["Draußen"]), tagE("2027-03-14", 6)];
test("volle Woche: gezählt, nicht gedeutet", () => {
  const z = zeilen(VOLL);
  assert.deepEqual(z, ["Schnitt: 5,7 von 10, aus 7 Tagen.", "Beste Tage: Mittwoch und Samstag mit 8.", "Schwerster Tag: Freitag mit 2.",
    "Gute Tage (ab 7): 3 Tage. Hochgezogen: Bewegung 2×, Draußen, Schlaf. Runtergezogen: Arbeit.",
    "Schwere Tage (bis 4): 2 Tage. Hochgezogen: Hund. Runtergezogen: Arbeit 2×, Schlaf."]);
  assert.doesNotMatch(z.join(" "), /\b(weil|wegen|dadurch|deshalb|führt|liegt an|tut dir)\b/i);
});
test("gleiche Werte, viele beste Tage, keine Stichworte", () => {
  assert.deepEqual(zeilen(VOLL.map(e => tagE(e.datum, 6))), ["Schnitt: 6 von 10, aus 7 Tagen.", "Bester und schwerster Tag: Alle Tage lagen bei 6.",
    "Gute Tage (ab 7): Keiner in dieser Woche.", "Schwere Tage (bis 4): Keiner in dieser Woche."]);
  const z = zeilen(VOLL.map((e, i) => tagE(e.datum, i < 4 ? 8 : 5 - (i > 5))));
  assert.equal(z[1], "Beste Tage: 4 Tage mit 8."); assert.equal(z[2], "Schwerster Tag: Sonntag mit 4.");
  assert.equal(z[3], "Gute Tage (ab 7): 4 Tage. Ohne Stichworte.");
  assert.equal(zeilen(VOLL.map((e, i) => tagE(e.datum, i < 3 ? 9 : 5)))[1], "Beste Tage: Montag, Dienstag und Mittwoch mit 9.");
});
test("Titel der Woche", () => {
  assert.equal(S.wochenTitel(S.woche([], SONNTAG)), "8. bis 14. März");
  assert.equal(S.wochenTitel(S.woche([], at("2026-12-30T12:00"))), "28. Dezember bis 3. Januar");
});
test("eine Zahl ist kein Eintrag: kein Fundstück, kein Stoff, keine Schwelle, aber sichtbar", () => {
  const e = tagE("2027-03-10", 7, ["Bewegung"]);
  assert.deepEqual(J.eigene([e]), []);
  assert.equal(J.material([e], 5000), "");
  assert.equal(J.imMonat([e], "2027-03").length, 0);
  assert.equal(K.fundstueck([e], at("2027-05-10T12:00"), () => 0), null);
  assert.equal(K.tagesZeile([e]), "Stimmung: 7 von 10");
  assert.equal(K.tagesZeile([e, { id: "1", zeit: e.zeit - 1000, art: "text", text: "Heute war ich lange am Fluss." }]), "Heute war ich lange am Fluss");
});
test("Gespräch kennt den Wert als Hintergrund und fragt nicht nach einer Zahl", () => {
  const z = G.neu(3, at("2027-03-10T21:00")), u = { jetzt: at("2027-03-10T21:00"), extras: [], stimmung: S.stand([tagE("2027-03-10", 4, ["Hund"], ["Arbeit"])], "2027-03-10") };
  const t = G.frageText(z, u);
  assert.match(t, /mit 4 von 10/); assert.match(t, /Hochgezogen hat ihn: Hund\./); assert.match(t, /Runtergezogen hat ihn: Arbeit\./); assert.match(t, /NICHT nach einer Zahl/);
  assert.doesNotMatch(G.frageText(z, { ...u, stimmung: null }), /von 10/);
});
test("Einbau: Kennungen, Dateien, nichts Persönliches", () => {
  const lies = f => fs.readFileSync(path.join(__dirname, "..", f), "utf-8");
  const html = lies("journal.html"), sw = lies("sw.js");
  for (const f of ["stimmung.js", "erkannt.js"]) for (const [, id] of lies(f).matchAll(/\$\("([\w-]+)"\)/g)) assert.ok(html.includes(`id="${id}"`), f + ": " + id);
  for (const f of ["stimmung-kern.js", "stimmung.js", "erkannt.js"]) { assert.ok(sw.includes(`"${f}"`), f); assert.ok(html.includes(f + "?v="), f); }
  assert.ok(html.indexOf("stimmung-kern.js?v=") > html.indexOf("gespraech-kern.js?v=") && html.indexOf("stimmung-kern.js?v=") < html.indexOf('"gespraech.js?v='));
  const ids = [...html.matchAll(/ id="([\w-]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, "doppelte Kennung");
});
console.log("stimmung-test:", n, "Prüfungen bestanden");
