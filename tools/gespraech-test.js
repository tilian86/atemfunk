/* Gespräch über den Tag: Ablauf, Speicherbarkeit, Ausfälle, Nachtgrenze, Notlage. Nur erfundene Daten.
   node tools/gespraech-test.js */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const G = require("../gespraech-kern.js");
const J = require("../journal-kern.js");
const K = require("../runde-kern.js");
const lies = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const vorrat = JSON.parse(lies("tagesfragen.json"));

let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error("FEHLER:", name); throw e; } };
const at = s => new Date(s).getTime();
const abends = at("2027-03-10T21:00");
/* Ein Schritt durch das Gespräch: Frage stellen, antworten */
const runde = (z, a = "Ich habe die Hälfte geschafft.") => G.antworte(G.stelle(z, { frage: "Was war heute, Nummer " + G.nummer(z) + "?" }), a);
/* So liegt der Stand im localStorage: alles muss JSON überleben */
const neuGeladen = z => JSON.parse(JSON.stringify(z));

test("kurz: nach 3 Antworten wird ausgewertet", () => {
  let z = G.neu(3, abends);
  assert.equal(z.phase, "warte");
  z = runde(runde(z));
  assert.equal(z.phase, "warte");
  z = runde(z);
  assert.equal(z.phase, "auswerten");
  assert.equal(z.runden.length, 3);
});
test("ausführlich: 6 Fragen; unbekannte Länge heißt kurz", () => {
  let z = G.neu("6", abends);
  for (let i = 0; i < 5; i++) { z = runde(z); assert.equal(z.phase, "warte"); }
  assert.equal(runde(z).phase, "auswerten");
  assert.equal(G.neu(99, abends).ziel, 3);
  assert.equal(G.neu(undefined, abends).ziel, 3);
});
test("leere Antwort zählt nicht", () => {
  const z = G.stelle(G.neu(3, abends), { frage: "Was war?" });
  assert.strictEqual(G.antworte(z, "   "), z);
});
test("andere Frage: gleiche Nummer, alte Frage wird gemieden", () => {
  let z = G.stelle(G.neu(3, abends), { frage: "Was war heute schwer?" });
  const vorher = z.token;
  z = G.andereFrage(z);
  assert.equal(z.phase, "warte");
  assert.equal(G.nummer(z), 1);
  assert.ok(z.token > vorher, "eine späte KI-Antwort zur alten Frage wird so erkannt");
  assert.ok(G.frageText(z, { jetzt: abends }).includes("- Was war heute schwer?"));
});
test("letzte Antwort ändern", () => {
  let z = runde(G.neu(3, abends), "Verhört.");
  z = G.zurueck(z);
  assert.equal(z.phase, "frage");
  assert.equal(z.runden.length, 0);
  assert.equal(z.aktuell.frage, "Was war heute, Nummer 1?");
});
test("vorzeitiges Ende: halb Gesagtes zählt, ohne Antwort bleibt nichts", () => {
  let z = runde(G.neu(6, abends));
  z = G.stelle(z, { frage: "Und dann?" });
  const e = G.reicht(z, "Dann bin ich Rad gefahren");
  assert.equal(e.phase, "auswerten");
  assert.equal(e.runden.length, 2);
  assert.ok(G.endeText(e, { jetzt: abends }).includes("nach 2 von 6 Fragen"));
  assert.equal(G.reicht(z, "").runden.length, 1);
  assert.equal(G.reicht(G.neu(3, abends), "").phase, "leer");
});
test("Abbruch und Fortsetzen: Stand übersteht Neuladen, verfällt erst am nächsten Tag", () => {
  let z = neuGeladen(G.stelle(runde(G.neu(3, abends)), { frage: "Und dann?" }));
  assert.ok(G.gueltig(z, abends + 30 * 60e3));
  assert.ok(G.gueltig(z, at("2027-03-11T03:00")), "nach Mitternacht derselbe Tag");
  assert.ok(!G.gueltig(z, at("2027-03-11T12:00")));
  z = runde(z);
  assert.equal(z.runden.length, 2);
  assert.ok(!G.gueltig(null, abends) && !G.gueltig({ v: 9 }, abends));
  const spaet = { ...G.neu(3, at("2027-03-11T04:50")), aktiv: at("2027-03-11T04:55") };
  assert.ok(G.gueltig(spaet, at("2027-03-11T05:05")), "wer gerade spricht, verliert nichts an der Tagesgrenze");
});
test("jede Antwort ergibt einen mitwachsenden Journal-Eintrag mit fester Nummer", () => {
  let z = runde(G.neu(3, abends), "Zäh, aber ein Anfang.");
  const a = G.eintrag(z);
  z = runde(z, "Danach Rad gefahren.");
  const b = G.eintrag(z);
  assert.equal(a.id, b.id);
  assert.equal(a.id, "tag-" + abends);
  assert.equal(b.datum, "2027-03-10");
  assert.ok(b.text.startsWith(G.KOPF + " · 2 Fragen"));
  assert.ok(b.text.includes("\n→ Zäh, aber ein Anfang.") && b.text.includes("\n→ Danach Rad gefahren."));
});
test("Archiv, Monatsspiegel, Jahresrückblick und Fundstück sehen den Eintrag richtig", () => {
  let z = runde(G.neu(3, abends), "Die Runde mit dem Rad hat mir richtig gutgetan.");
  z = G.mitAuswertung(z, { text: "Absatz eins.\n\nAbsatz zwei.", schritt: "Du könntest rausgehen.", frage: "Was zieht dich raus?" });
  const e = G.eintrag(z);
  assert.ok(!J.SPIEGELARTIG.test(e.text), "darf nicht als Spiegel aussortiert werden");
  assert.equal(J.imMonat([e], "2027-03").length, 1);
  const m = J.material([e], 4000);
  assert.ok(m.includes("Rückmeldung der App (nicht seine Worte): Absatz eins. Absatz zwei. Ein kleiner Schritt: Du könntest rausgehen. Zum Mitnehmen: Was zieht dich raus?"));
  const satz = K.satzAusEintrag(e);
  assert.ok(!satz || satz.includes("Rad"), "Fundstück nur aus seinen Worten: " + satz);
  assert.ok(K.tagesZeile([e]).startsWith("Die Runde mit dem Rad"));
});

/* ---------- KI-Ausfall ---------- */
test("ohne KI: Fragen aus der Sammlung, nie zweimal dieselbe", () => {
  for (const ziel of [3, 6]) {
    let z = G.neu(ziel, abends);
    const gesehen = new Set();
    for (let i = 0; i < ziel; i++) {
      const f = G.vorratFrage(vorrat, z);
      assert.ok(f.frage && f.vorratId && !gesehen.has(f.vorratId));
      gesehen.add(f.vorratId);
      z = G.antworte(G.stelle(z, f), "Ja.");
    }
    assert.equal(z.phase, "auswerten");
  }
});
test("die erste Frage gilt der Grundstimmung, der Plan steht nur im Hintergrund und ganz hinten", () => {
  const z = G.neu(3, abends);
  assert.ok(G.AUFTAKT.includes(G.vorratFrage(vorrat, z).frage));
  const andere = G.vorratFrage(vorrat, G.andereFrage(G.stelle(z, G.vorratFrage(vorrat, z, [], () => 0))), [], () => 0);
  assert.equal(andere.frage, G.AUFTAKT[1], "„Andere Frage“ bringt eine andere");
  const t = G.umfeldText(z, { jetzt: abends, frueher: "FRUEHER", heute: "HEUTE",
    plan: G.planOk({ datum: "2027-03-10", top3: ["PLANPUNKT"] }, "2027-03-10") });
  assert.ok(t.indexOf("FRUEHER") < t.indexOf("HEUTE") && t.indexOf("HEUTE") < t.indexOf("PLANPUNKT"));
  assert.ok(t.includes("meistens NICHT erwähnen") && G.frageText(z, { jetzt: abends }).includes("Grundstimmung"));
});
test("ohne KI und ohne Sammlung: eingebaute Fragen", () => {
  let z = G.neu(3, abends);
  const gesehen = new Set();
  for (let i = 0; i < 3; i++) {
    const f = G.vorratFrage(null, z);
    assert.ok(f.frage && !gesehen.has(f.frage));
    gesehen.add(f.frage);
    z = G.antworte(G.stelle(z, f), "Ja.");
  }
});
test("ohne Auswertung bleibt das Gespräch gespeichert und kann nachgeholt werden", () => {
  let z = runde(runde(runde(G.neu(3, abends))));
  z = G.ohneAuswertung(z);
  assert.ok(z.kiFehlt && z.phase === "ende");
  assert.ok(!G.eintrag(z).text.includes("Reflexion:"));
});
test("Antwort der KI lesen: Listen und Emojis fliegen raus, Unsinn gilt als Ausfall", () => {
  const a = G.leseEnde("AUSWERTUNG: Du sagst „raus“. 🌿\n\n- Zweiter Punkt.\nSCHRITT: Du könntest kurz gehen.\nFRAGE: Was hilft?");
  assert.equal(a.schritt, "Du könntest kurz gehen.");
  assert.ok(!a.text.includes("🌿") && !/^- /m.test(a.text));
  assert.ok(G.vorleseText(a).includes("Ein kleiner Schritt:"));
  assert.equal(G.leseEnde("Entschuldige, das geht nicht."), null);
  assert.equal(G.leseEnde(""), null);
});

/* ---------- Plan ---------- */
const plan = { datum: "2027-03-10", bloecke: [{ von: "09:00", bis: "11:00", art: "aufgabe", titel: "Steuer\nsortieren", notiz: "GEHEIM" }],
  top3: ["Paket wegbringen"] };
test("Plan: nur der passende Tag, nur Zeit und Titel", () => {
  const p = G.planOk(plan, "2027-03-10");
  const t = G.planText(p);
  assert.ok(t.includes("- 09:00–11:00 Steuer sortieren") && t.includes("Paket wegbringen"));
  assert.ok(t.includes("nur GEPLANT") && !t.includes("GEHEIM"));
  assert.equal(G.planOk(plan, "2027-03-11"), null);
  for (const kaputt of [null, {}, "x", { datum: "2027-03-10", bloecke: "nein" }, { datum: "2027-03-10", bloecke: [null] }])
    assert.equal(G.planOk(kaputt, "2027-03-10"), null);
});
test("fehlender Plan: alles geht trotzdem", () => {
  const z = G.neu(3, abends);
  const t = G.frageText(z, { jetzt: abends, plan: null, log: null });
  assert.ok(!t.includes("Tagesplan") && t.includes("Frage 1 von 3"));
});
test("Meditationen nur von diesem Tag", () => {
  const log = [{ t: at("2027-03-09T20:00"), min: 9, titel: "Gestern" }, { t: at("2027-03-10T08:00"), min: 5, titel: "Innehalten" },
               { t: at("2027-03-11T00:30"), min: 3, art: "atem" }];
  const t = G.meditationenText(log, "2027-03-10");
  assert.ok(t.includes("08:00 Innehalten, 5 Min") && t.includes("00:30 atem") && !t.includes("Gestern"));
  assert.equal(G.meditationenText([], "2027-03-10"), "");
  assert.equal(G.meditationenText("kaputt", "2027-03-10"), "");
});

/* ---------- Nacht ---------- */
test("Nachtgrenze 5 Uhr: davor zählt der Vortag", () => {
  assert.equal(G.gespraechsTag(at("2027-03-11T00:10")), "2027-03-10");
  assert.equal(G.gespraechsTag(at("2027-03-11T04:59")), "2027-03-10");
  assert.equal(G.gespraechsTag(at("2027-03-11T05:00")), "2027-03-11");
  assert.equal(G.gespraechsTag(at("2027-01-01T02:00")), "2026-12-31");
  const z = G.neu(3, at("2027-03-11T01:30"));
  assert.equal(z.tag, "2027-03-10");
  const t = G.wannText(z.start, z.tag);
  assert.ok(t.includes("Nacht zu") && t.includes("10. März") && t.includes("morgen"));
  assert.equal(G.eintrag(runde(z)).datum, "2027-03-10");
});

/* ---------- Akute Not ---------- */
test("akute Not in der Antwort: sofort Schluss, keine Analyse, trotzdem gespeichert", () => {
  const z = runde(G.neu(6, abends), "Ich will nicht mehr leben.");
  assert.ok(z.not && z.phase === "ende" && !z.auswertung);
  assert.equal(G.reicht(z, "").phase, "ende");
  const e = G.eintrag(z);
  assert.equal(J.material([e], 4000), "", "wird nie als Stoff weitergereicht");
});
test("akute Not auch im halb getippten Satz bei „Reicht für heute“", () => {
  const z = G.reicht(G.stelle(G.neu(3, abends), { frage: "?" }), "Ich will nicht mehr leben");
  assert.ok(z.not && z.phase === "ende");
});
test("Die KI meldet NOTFALL", () => {
  assert.ok(G.leseEnde("NOTFALL").notfall);
  assert.ok(J.leseNachfrage("NOTFALL").notfall);
  const z = G.notlage(runde(G.neu(3, abends)));
  assert.ok(z.not && z.phase === "ende" && !z.auswertung);
});

/* ---------- „Das ist dir heute aufgefallen“ ---------- */
const GEDANKE = { id: "e-1", text: "Wer langsam geht, kommt auch an." };
test("Gespräch über einen Gedanken: erste Frage dorthin, danach der übliche Weg", () => {
  let z = neuGeladen(G.neu(3, abends, GEDANKE));
  assert.deepEqual(z.anlass, GEDANKE);
  assert.ok(G.gueltig(z, abends));
  const u = { jetzt: abends, extras: [] };
  let t = G.frageText(z, u);
  assert.ok(t.includes("„" + GEDANKE.text + "“") && t.includes("der Gedanke, den er heute festgehalten hat"));
  z = runde(runde(z));
  t = G.frageText(z, u);
  assert.ok(t.includes(GEDANKE.text) && !t.includes("der Gedanke, den er heute festgehalten hat"));
  assert.ok(G.endeText(runde(z), u).includes(GEDANKE.text));
  const e = G.eintrag(z);
  assert.ok(e.text.includes("Heute aufgefallen: „" + GEDANKE.text + "“"));
  assert.equal(e.gespraech.anlass, "e-1");
  assert.deepEqual(G.besprochen([e, G.eintrag(runde(G.neu(3, abends))), { id: "x" }]), ["e-1"]);
  assert.equal(K.fundstueck([e], abends + 30 * 864e5, () => 0)?.satz?.includes("langsam") || false, false);
});
test("Ohne KI passt auch die erste Ersatzfrage zum Gedanken; „Andere Frage“ bringt eine neue", () => {
  let z = G.neu(3, abends, GEDANKE);
  const f = G.vorratFrage(vorrat, z, []);
  assert.equal(f.frage, G.ZUM_GEDANKEN[0]);
  z = G.andereFrage(G.stelle(z, f));
  assert.equal(G.vorratFrage(vorrat, z, []).frage, G.ZUM_GEDANKEN[1]);
  assert.ok(!G.ZUM_GEDANKEN.includes(G.vorratFrage(vorrat, runde(G.neu(3, abends, GEDANKE)), []).frage));
});
test("Ohne Gedanken bleibt alles wie vorher", () => {
  const z = G.neu(3, abends);
  assert.ok(!("anlass" in z) && !("anlass" in G.eintrag(runde(z)).gespraech));
  assert.ok(!G.frageText(z, { jetzt: abends, extras: [] }).includes("festgehalten"));
});
test("Gemerktes wird geprüft: Tag, Weggelassenes, Besprochenes, Notlage, Zeichensalat", () => {
  const p = { tag: "2027-03-10", eintraege: [GEDANKE, { id: "e-2", text: "Zweiter  Satz", weg: 1 }, { id: "e-3", text: "„Dritter\nSatz.“" }, { id: "e-4", text: "" },
    { id: "böse id", text: "x" }, { id: "e-5", text: "Ich will nicht mehr leben" }, null] };
  assert.deepEqual(G.erkanntOk(p, "2027-03-10"), [GEDANKE, { id: "e-3", text: "Dritter Satz." }]);
  assert.deepEqual(G.erkanntOk(p, "2027-03-10", ["e-1"]).map(e => e.id), ["e-3"]);
  for (const x of [null, {}, { tag: "2027-03-10" }, { ...p, tag: "2027-03-09" }]) assert.deepEqual(G.erkanntOk(x, "2027-03-10"), []);
});

/* ---------- Aufträge und Oberfläche ---------- */
test("Aufträge: eine Frage, Plan ist kein Ereignis, Notfallregel, kurze Auswertung ohne Listen", () => {
  assert.ok(G.SYSTEM_FRAGE.includes("genau EINE"));
  for (const s of [G.SYSTEM_FRAGE, G.SYSTEM_ENDE]) {
    assert.ok(s.includes("NOTFALL") && s.includes("nur, was geplant war"));
    assert.ok(s.includes("Keine Diagnosen"));
  }
  assert.ok(/höchstens 130 Wörter/.test(G.SYSTEM_ENDE) && G.SYSTEM_ENDE.includes("Keine Liste"));
});
test("Öffentlicher Code ohne Namen und Diagnose", () => {
  for (const f of ["gespraech.js", "gespraech-kern.js", "tools/gespraech-test.js", "stimmung-kern.js", "stimmung.js", "erkannt.js", "tools/stimmung-test.js"])
    assert.ok(!new RegExp(["Flor" + "ian", "AD" + "HS"].join("|"), "i").test(lies(f)), f);
});
test("Seite: alle Elemente da, Dateien im Cache, KI nur über die Bridge mit Opus", () => {
  const html = lies("journal.html"), js = lies("gespraech.js"), sw = lies("sw.js");
  for (const id of new Set([...js.matchAll(/\$\("([A-Za-z0-9_]+)"\)/g)].map(m => m[1])))
    assert.ok(html.includes('id="' + id + '"'), "fehlt in journal.html: " + id);
  for (const f of ["gespraech-kern.js", "gespraech.js"]) {
    assert.ok(sw.includes('"' + f + '"'), f + " fehlt im Cache");
    assert.ok(html.includes(f + "?v="), f + " fehlt in journal.html");
  }
  assert.ok(html.indexOf("gespraech-kern.js?v=") > html.indexOf("journal-kern.js?v="));
  assert.equal([...js.matchAll(/frageKIgemerkt\([^;]*"opus"\)/g)].length, 2);
  assert.ok(!/api\.anthropic|x-api-key|sk-ant/i.test(js));
});

console.log("gespraech-test:", n, "Prüfungen bestanden");
