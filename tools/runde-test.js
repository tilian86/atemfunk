/* Tests für die Bausteine der Journal-Runde (runde-kern.js). Nur erfundene Daten. Aufruf: node tools/runde-test.js */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const K = require("../runde-kern.js");
const lies = d => fs.readFileSync(path.join(__dirname, "..", d), "utf8");
let n = 0;
const test = (name, f) => { try { f(); n++; } catch (e) { console.error("FEHLER: " + name); throw e; } };

const TAG = 864e5, JETZT = Date.parse("2026-03-20T20:00:00Z");
const tagVon = ts => new Date(ts - 4 * 3600e3).toISOString().slice(0, 10);

test("jeden Tag eine andere Form, alle kommen dran", () => {
  const f = [0, 1, 2, 3, 4, 5].map(i => K.tagesForm("2026-03-0" + (i + 1), "abend", 0));
  assert.strictEqual(new Set(f).size, K.FORMEN.length);
  assert.notStrictEqual(K.tagesForm("2026-03-01", "abend", 0), K.tagesForm("2026-03-01", "abend", 1));
  assert.notStrictEqual(K.tagesForm("2026-03-01", "morgen", 0), K.tagesForm("2026-03-01", "abend", 0));
});
test("jede Form hat Fragen für jede Tageszeit", () => {
  for (const form of K.FORMEN) for (const zeit of ["morgen", "mittag", "abend"]) {
    const f = K.spielFrage(form, zeit, "Heute war der Drucker kaputt und ich habe gelacht.", []);
    assert.ok(f.frage.length > 10 && !f.frage.includes("{a}"), form + " " + zeit);
  }
});
test("Gegenrede zitiert, ohne Antwort eigene Variante", () => {
  assert.ok(K.spielFrage("gegen", "abend", "Der Drucker war schuld.", []).frage.includes("Der Drucker war schuld"));
  assert.ok(!K.spielFrage("gegen", "abend", "", []).frage.includes("„“"));
});
test("zuletzt benutzte Spielfrage wird gemieden", () => {
  const alle = K.SPIELE.satz.abend.map(x => x.frage);
  assert.strictEqual(K.spielFrage("satz", "abend", "", alle.slice(1)).vorlage, alle[0]);
});
test("Mitnehmsel lesen", () => {
  assert.strictEqual(K.leseMitnehmsel("**MITNEHMSEL:** „Erst essen, dann entscheiden.“\nZUSAMMENFASSUNG: x"), "Erst essen, dann entscheiden.");
  assert.strictEqual(K.leseMitnehmsel("MITNEHMSEL: keins"), "");
  assert.strictEqual(K.leseMitnehmsel("irgendwas"), "");
});
test("„Aus deinen Worten“ nur bei wörtlichem Zitat", () => {
  const a = ["Ich war müde. Trotzdem bin ich noch eine Runde gelaufen."];
  assert.strictEqual(K.satzAusWorten(a), "Trotzdem bin ich noch eine Runde gelaufen.");
  assert.ok(K.istWoertlich("trotzdem bin ich noch eine Runde gelaufen", a));
  assert.ok(!K.istWoertlich("Laufen hilft immer", a));
  assert.strictEqual(K.satzAusWorten(["nö"]), "");
});

const z = { runden: [{ frage: "Was war?", a: "Der Drucker hat gestreikt.", status: "beantwortet" }, { frage: "Noch was?", a: "", status: "übersprungen" }],
  mitnehmsel: "Der Drucker hat gestreikt.", mitnehmselVon: "du", zusammenfassung: "Du hattest Druckerärger.", wennDann: "Wenn er streikt, dann hole ich Kaffee." };
test("Eintragstext enthält Antworten, Mitnehmsel, Wenn-dann", () => {
  const t = K.eintragText("🌙 Abendrunde", z);
  assert.ok(t.includes("→ Der Drucker hat gestreikt.") && t.includes("→ (übersprungen)"));
  assert.ok(t.includes("Mitnehmsel: Der Drucker") && t.includes("Wenn-dann: Wenn er streikt"));
  assert.ok(K.eintragText("x", { ...z, mitnehmselVon: "app" }).includes("Vorschlag der App"));
  const g = K.gesternAusRunde(t);
  assert.ok(g.includes("Sein Mitnehmsel") && g.includes("Sein eigenes Wenn-dann"));
});
test("alter „Faden für morgen“ gilt nicht als seine Worte", () => {
  const alt = "🌙 Abendrunde\n\nKurz gesagt: Ruhiger Tag.\n\nFaden für morgen: Was brauchst du?";
  assert.ok(K.fadenKlar(alt).includes("nicht seine Worte") && !/^Faden für/m.test(K.fadenKlar(alt)));
  assert.ok(K.gesternAusRunde(alt).includes("nicht seine Worte"));
  assert.ok(!lies("abend.js").includes("selbst so stehen lassen"));
});
test("Wenn-dann: nur von früher, höchstens drei Tage, nur einmal", () => {
  const e = (tage, status) => ({ id: "abend-" + tage, zeit: JETZT - tage * TAG, datum: "d", text: "t", runde: { wennDann: "w", wennDannStatus: status || "" } });
  assert.strictEqual(K.offenesWennDann([e(0)], tagVon(JETZT), tagVon, JETZT), null);
  assert.strictEqual(K.offenesWennDann([e(2), e(1)], tagVon(JETZT), tagVon, JETZT).id, "abend-1");
  assert.strictEqual(K.offenesWennDann([e(5), e(1, "noe")], tagVon(JETZT), tagVon, JETZT), null);
  const neu = K.mitStatus(e(1), "noe");
  assert.strictEqual(neu.id, "abend-1"); assert.strictEqual(neu.zeit, JETZT - TAG);
  assert.ok(neu.text.endsWith("Nachgefragt: nö"));
});
test("Fundstücke: alt, eigene Worte, nichts Schweres, abschaltbar", () => {
  const e = (tage, text, extra) => ({ id: "x", art: "text", zeit: JETZT - tage * TAG, text, ...extra });
  const gut = "Der Spaziergang am Fluss hat richtig gut getan.";
  assert.ok(K.fundstueck([e(20, gut)], JETZT));
  assert.strictEqual(K.fundstueck([e(2, gut)], JETZT), null);
  assert.strictEqual(K.fundstueck([e(20, "Ich hatte den ganzen Abend große Angst davor.")], JETZT), null);
  assert.strictEqual(K.fundstueck([e(20, gut, { art: "klaerung" })], JETZT), null);
  assert.strictEqual(K.fundstueck([e(20, "🪞 Wochenspiegel\n\n" + gut)], JETZT), null);
  assert.strictEqual(K.fundstueck([e(20, gut, { fundstueckAus: true })], JETZT), null);
});
test("Tageszeile für alte und neue Einträge", () => {
  assert.strictEqual(K.tagesZeile([{ id: "abend-1", zeit: 1, text: "Kopf\n\n1. Frage?\n→ Viel gelacht heute." }]), "Viel gelacht heute");
  assert.strictEqual(K.tagesZeile([{ id: "a", zeit: 1, text: "x", runde: { mitnehmsel: "Merksatz" } }]), "Merksatz");
});
test("Wochenkarten aus neuem und altem Format", () => {
  const t = "Vermutung: Dienstags wirst du ungeduldig, wenn alles gleichzeitig kommt.\n**Vermutung:** Nach dem Laufen klingst du deutlich heller.\nFrage für die Woche: Was lässt du weg?";
  assert.strictEqual(K.vermutungen(t).length, 2);
  assert.strictEqual(K.wochenFrage(t), "Was lässt du weg?");
  assert.strictEqual(K.vermutungen("**Überblick**\n- nur Fließtext").length, 0);
});
test("gleiche Version und Cache überall", () => {
  const v = lies("sw.js").match(/"atemfunk-v(\d+)"/)[1];   /* Nummer aus sw.js, damit der Test nicht bei jeder Fassung mitwächst */
  assert.ok(+v >= 82 && lies("sw.js").includes('"runde-kern.js"'));
  assert.ok(lies("index.html").includes("Version " + v + "<br>") && lies("journal.html").includes("Version " + v));
  for (const d of fs.readdirSync(path.join(__dirname, "..")).filter(d => d.endsWith(".html")))
    assert.ok(!lies(d).includes("shared.js?v=36"), d);
});
test("jede von abend.js benutzte Element-Kennung steht in journal.html", () => {
  const h = lies("journal.html"), js = lies("abend.js");
  const fehlen = [...new Set([...js.matchAll(/\$\("([A-Za-z]+)"\)/g)].map(m => m[1]))]
    .filter(id => !h.includes('id="' + id + '"') && !js.includes('id="' + id + '"'));
  assert.deepStrictEqual(fehlen, []);
});
console.log(n + " Prüfungen bestanden");
