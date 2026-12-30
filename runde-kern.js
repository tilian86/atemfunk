/* Journal-Runde: die Bausteine ohne Oberfläche (seit Version 81) – Spiele, Texte, Auswertungen.
   Läuft im Browser (window.RundeKern) und in Node (node tools/runde-test.js).
   Alle Fragen hier sind eigene Formulierungen. */
"use strict";
(function (ziel) {
  /* ---------- Schnelle Spiele ----------
     Je Form und Tageszeit. typ „wahl“: ein Tipp genügt, ein Satz dazu ist freiwillig. */
  const eo = (frage, a, b) => ({ frage, wahl: [a, b] });
  const STERNE = ["★", "★★", "★★★", "★★★★", "★★★★★"];
  const sterne = frage => ({ frage, wahl: STERNE });
  const SPIELE = {
    eo: { art: "Entweder – oder",
      abend: [eo("Der Tag war eher …", "Sprint", "Kaugummi"), eo("Heute warst du eher …", "Kapitän", "Passagier"),
        eo("Dein Kopf war heute …", "Werkstatt", "Jahrmarkt"), eo("Heute lief eher …", "Plan A", "Improvisation"),
        eo("Der Akku sagt …", "fast leer", "da geht noch was"), eo("Heute war mehr …", "Angefangenes", "Fertiges"),
        eo("Die Menschen heute haben eher …", "Saft gegeben", "Saft gezogen"), eo("Der Tag riecht nach …", "Wiederholung", "Premiere")],
      morgen: [eo("Gerade bist du eher …", "Faultier", "Flummi"), eo("Der Tag sieht aus wie …", "Autobahn", "Trampelpfad"),
        eo("Dein Kopf ist …", "noch im Bett", "schon drei Schritte weiter"), eo("Heute brauchst du eher …", "Schwung", "Ruhe"),
        eo("Die erste Stunde wird …", "sanfter Anlauf", "Kaltstart"), eo("Heute lieber …", "eine große Sache", "fünf kleine")],
      mittag: [eo("Der Vormittag war …", "Flow", "Zäh wie Teig"), eo("Gerade fehlt eher …", "Futter", "Frischluft"),
        eo("Du hast bisher eher …", "reagiert", "selbst gesteuert"), eo("Der Nachmittag darf …", "liefern", "gemütlich werden"),
        eo("Dein Kopf hat gerade …", "drei Tabs offen", "dreißig")] },
    satz: { art: "Satz zu Ende",
      abend: ["Am längsten aufgehalten hat mich heute …", "Kurz richtig gut war es, als …", "Ich hätte nicht gedacht, dass ich heute …",
        "Wenn mich heute jemand gefilmt hätte, wäre die beste Szene …", "Morgen mache ich garantiert nicht nochmal …",
        "Heimlich stolz bin ich darauf, dass …", "Der Satz, den ich heute runtergeschluckt habe, war …"].map(frage => ({ frage })),
      morgen: ["Heute wird nur dann seltsam, wenn …", "Ich tue heute so, als wäre ich jemand, der …", "Keine Lust habe ich auf …, aber …",
        "Ein bisschen freue ich mich auf …", "Heute lasse ich liegen: …", "Falls es hakt, dann an …"].map(frage => ({ frage })),
      mittag: ["Bis jetzt hat mich überrascht, dass …", "Ich schiebe gerade vor mir her: …", "Was ich jetzt eigentlich bräuchte, ist …",
        "Wenn der Nachmittag nett zu mir ist, dann …", "Seit heute früh denke ich immer wieder an …"].map(frage => ({ frage })) },
    schlag: { art: "Schlagzeile",
      abend: ["Die Schlagzeile über deinen Tag, groß auf Seite eins?", "Dein Tag als Folge einer Serie: Wie heißt sie?",
        "Die Eilmeldung aus deinem Kopf von heute?", "Welche Überschrift bekäme dein Tag im Sportteil?"].map(frage => ({ frage })),
      morgen: ["Welche Schlagzeile soll heute Abend über diesem Tag stehen?", "Dein Wetterbericht für dich selbst: Wie wird es heute in dir?",
        "Heute als Filmtitel: Was läuft?"].map(frage => ({ frage })),
      mittag: ["Zwischenmeldung vom Liveticker: Was ist bisher passiert?", "Halbzeit. Was sagt der Kommentator über deinen Vormittag?",
        "Schlagzeile der ersten Hälfte?"].map(frage => ({ frage })) },
    zeit: { art: "Zeitreise",
      abend: ["Du in einem Jahr blätterst hierher zurück. Was soll er über heute wissen?", "Dein Zehnjähriges Ich guckt zu: Was an heute findet es cool?",
        "Schick dir von heute Abend nach heute früh eine Nachricht. Was steht drin?", "In fünf Jahren erzählst du von dieser Woche. Womit fängst du an?",
        "Dein 80-jähriges Ich winkt: Worüber an heute lacht es?"].map(frage => ({ frage })),
      morgen: ["Du von heute Abend ruft kurz an. Worum bittet er dich?", "Spul zum Schlafengehen vor: Worüber bist du froh, dass du es angefasst hast?",
        "Dein Ich von vor einem Jahr sieht deinen heutigen Tag. Was wundert ihn?"].map(frage => ({ frage })),
      mittag: ["Du von heute Abend schaut auf genau diesen Moment. Was rät er dir?", "Drei Stunden weiter: Was soll dann hinter dir liegen?",
        "Heute früh wusstest du etwas noch nicht. Was?"].map(frage => ({ frage })) },
    gegen: { art: "Gegenrede",
      /* {a} = seine erste Antwort; ohne Antwort greift „ohne“ */
      abend: ["Du sagst: „{a}“. Ich halte dagegen: Das war doch reiner Zufall. Dein Konter?",
        "„{a}“ – der innere Nörgler meint: Halb so wild. Hat er recht?",
        "Gegenrede zu „{a}“: Ein Freund sähe das völlig anders. Wie nämlich?"].map(frage => ({ frage })),
      morgen: ["Du sagst: „{a}“. Ich wette, das geht auch mit halb so viel Aufwand. Wie?",
        "„{a}“ – der innere Schweinehund hat einen Einwand. Welchen, und was antwortest du?"].map(frage => ({ frage })),
      mittag: ["Du sagst: „{a}“. Was, wenn das Gegenteil stimmt?",
        "„{a}“ – spiel kurz dein eigener Anwalt der Gegenseite. Was sagt er?"].map(frage => ({ frage })),
      ohne: ["Behauptung: Heute war nichts Erwähnenswertes. Widersprich mir.",
        "Behauptung: Du hattest heute alles im Griff. Einspruch?"].map(frage => ({ frage })) },
    sterne: { art: "Sterne-Rezension",
      abend: [sterne("Wie viele Sterne für heute – und was steht in der Rezension?"), sterne("Bewerte den Gastgeber dieses Tages: dich. Begründung?"),
        sterne("Würdest du diesen Tag weiterempfehlen? Sterne und ein Satz."), sterne("Sterne für deine beste Entscheidung heute – welche war es?")],
      morgen: [sterne("Wie viele Sterne bekommt die Nacht – und was wird bemängelt?"), sterne("Vorab-Kritik zum heutigen Tag: Sterne und ein Satz."),
        sterne("Sterne für deinen Start bisher. Was fehlt zum fünften?")],
      mittag: [sterne("Sterne für den Vormittag – und was steht drunter?"), sterne("Wie viele Sterne hat deine Laune gerade, und warum nicht einen weniger?"),
        sterne("Bewerte deine letzte Pause. Gab es eine?")] },
  };
  const FORMEN = ["eo", "satz", "schlag", "gegen", "zeit", "sterne"];
  const VERSATZ = { morgen: 0, mittag: 2, abend: 4 };

  /* Jeden Tag eine andere Form; weitere Runden am selben Tag rücken eins weiter */
  function tagesForm(datum, zeit, nr) {
    const tag = Math.round(Date.parse(datum + "T12:00:00Z") / 864e5);
    return FORMEN[(tag + (VERSATZ[zeit] || 0) + (nr || 0)) % FORMEN.length];
  }

  const kurzZitat = (t, max = 70) => {
    let s = String(t || "").replace(/[„“"»«]/g, "").replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s/)[0].replace(/[\s.!?…,;:]+$/, "");
    if (s.length > max) s = s.slice(0, s.lastIndexOf(" ", max) > 20 ? s.lastIndexOf(" ", max) : max) + " …";
    return s;
  };

  /* Die Spielfrage: nicht eine der zuletzt benutzten */
  function spielFrage(form, zeit, antwort, benutzt, zufall = Math.random) {
    const s = SPIELE[form] || SPIELE.satz;
    const zitat = kurzZitat(antwort);
    const liste = form === "gegen" && !zitat ? s.ohne : s[zeit] || s.abend;
    const frei = liste.filter(x => !(benutzt || []).includes(x.frage));
    const pool = frei.length ? frei : liste;
    const x = pool[Math.floor(zufall() * pool.length)];
    return { typ: "spiel", art: s.art, vorlage: x.frage, frage: x.frage.replace("{a}", () => zitat), wahl: x.wahl || null };
  }

  /* ---------- Mitnehmsel ---------- */
  const woerter = s => String(s || "").trim().split(/\s+/).filter(Boolean).length;

  /* Ohne KI: der gehaltvollste Satz aus seinen eigenen Antworten */
  function satzAusWorten(antworten) {
    const saetze = [];
    for (const a of antworten) for (const s of String(a || "").split(/(?<=[.!?…])\s+|\n+/)) {
      const t = s.trim(), n = woerter(t);
      if (n >= 4 && n <= 24) saetze.push(t);
    }
    return saetze.sort((a, b) => b.length - a.length)[0] || "";
  }
  const glatt = s => String(s || "").toLowerCase().replace(/[^a-zäöüß0-9]+/g, " ").trim();
  /* Nur wörtlich Gesagtes darf „Aus deinen Worten“ heißen */
  const istWoertlich = (satz, antworten) => !!glatt(satz) && antworten.some(a => (" " + glatt(a) + " ").includes(" " + glatt(satz) + " "));

  const zeile = (text, name) => ((String(text || "").match(new RegExp("^[ \\t*_]*" + name + "[*_]*[ \\t]*:[ \\t*_]*(.*)$", "im")) || [])[1] || "")
    .replace(/\*\*/g, "").trim();
  function leseMitnehmsel(text) {
    const s = zeile(text, "MITNEHMSEL").replace(/^["„“»]+|["“”«]+$/g, "").trim();
    return /^(keiner?|keins|-|–|—)?\.?$/i.test(s) || s.length > 220 ? "" : s;
  }

  /* ---------- Der Journal-Eintrag einer Runde ---------- */
  const STATUS = { geklappt: "geklappt", noe: "nö", kam: "kam nicht vor" };
  function eintragText(kopf, z) {
    const teile = [kopf];
    if (z.mitnehmsel) teile.push("Mitnehmsel" + (z.mitnehmselVon === "app" ? " (Vorschlag der App, angenommen)" : "") + ": " + z.mitnehmsel);
    if (z.zusammenfassung) teile.push("Kurz gesagt: " + z.zusammenfassung);
    z.runden.forEach((r, i) => teile.push((i + 1) + ". " + r.frage + "\n→ " + (r.status === "übersprungen" ? "(übersprungen)" : r.a)));
    if (z.wennDann) teile.push("Wenn-dann: " + z.wennDann);
    return teile.join("\n\n");
  }

  /* Bis Version 80 stand der „Faden für morgen“ der KI im Eintrag, als wäre er von ihm.
     Bestand bleibt unverändert gespeichert – nur was an die KI geht, wird richtig beschriftet. */
  const fadenKlar = text => String(text || "").replace(/^Faden für (?:morgen|heute):/gm,
    "Offene Frage, die die App damals notiert hat (nicht seine Worte):");

  /* Was morgens von der Abendrunde gestern zählt */
  function gesternAusRunde(text) {
    const k = zeile(text, "Kurz gesagt"), m = zeile(text, "Mitnehmsel(?: \\([^)]*\\))?"), w = zeile(text, "Wenn-dann");
    const f = zeile(text, "Faden für (?:morgen|heute)");
    return [k && "Kurz gesagt: " + k, m && "Sein Mitnehmsel: " + m, w && "Sein eigenes Wenn-dann: " + w,
      f && "Offene Frage, die DU (die App) gestern notiert hast – nicht seine Worte, nicht als seine ausgeben: " + f]
      .filter(Boolean).join("\n");
  }

  /* ---------- Wenn-dann von gestern (oder vorgestern) nachfragen ---------- */
  function offenesWennDann(eintraege, heuteTag, tagVon, jetzt) {
    return eintraege.filter(e => e.runde && e.runde.wennDann && !e.runde.wennDannStatus
        && tagVon(e.zeit) < heuteTag && jetzt - e.zeit < 3.5 * 864e5)
      .sort((a, b) => b.zeit - a.zeit)[0] || null;
  }
  function mitStatus(e, status) {
    return { ...e, runde: { ...e.runde, wennDannStatus: status }, text: (e.text || "") + "\n\nNachgefragt: " + STATUS[status] };
  }

  /* ---------- Fundstücke ---------- */
  const SCHWER = /angst|panik|wein|heul|traurig|wütend|streit|schmerz|\bweh\b|krank|gestorben|tot\b|tod\b|einsam|verzweifel|schlimm|scheiß|hass|überforder|erschöpft|depress|suizid|sterben|trennung|krebs|klinik/i;
  const AUSSEN = /^(🪞|Wochenspiegel|Wochenrückblick|Journal-Gespräch|💬|🫂|🫀|🎚)/;
  function satzAusEintrag(e) {
    if (e.art !== "text" && e.art !== "audio") return "";
    const t = String(e.text || "");
    if (AUSSEN.test(t)) return "";
    const runde = /^(abend|morgen|mittag|tag)-/.test(String(e.id));
    const antworten = runde ? t.split("\n").filter(l => l.startsWith("→ ") && !l.startsWith("→ (")).map(l => l.slice(2)) : [t];
    if (antworten.some(a => SCHWER.test(a))) return "";
    const s = satzAusWorten(antworten);
    return s.length >= 20 && s.length <= 170 ? s : "";
  }
  function fundstueck(eintraege, jetzt, zufall = Math.random) {
    const pool = eintraege.filter(e => !e.fundstueckAus && jetzt - e.zeit > 7 * 864e5)
      .map(e => ({ e, satz: satzAusEintrag(e) })).filter(x => x.satz);
    return pool.length ? pool[Math.floor(zufall() * pool.length)] : null;
  }
  function alterText(zeit, jetzt) {
    const tage = Math.round((jetzt - zeit) / 864e5);
    return tage < 14 ? "Vor " + tage + " Tagen" : tage < 60 ? "Vor " + Math.round(tage / 7) + " Wochen" : "Vor " + Math.round(tage / 30) + " Monaten";
  }

  /* Schlagzeile eines Tages in „Frühere Tage“: Mitnehmsel, sonst die ersten eigenen Worte */
  function tagesZeile(liste) {
    const sortiert = [...liste].sort((a, b) => a.zeit - b.zeit);
    const m = [...sortiert].reverse().find(e => e.runde && e.runde.mitnehmsel);
    if (m) return m.runde.mitnehmsel;
    for (const e of sortiert) {
      const t = String(e.text || "");
      if (AUSSEN.test(t)) continue;
      const a = /^(abend|morgen|mittag|tag)-/.test(String(e.id))
        ? (t.split("\n").find(l => l.startsWith("→ ") && !l.startsWith("→ (")) || "").slice(2) : t;
      if (a.trim()) return kurzZitat(a, 60);
    }
    /* Tag nur mit Stimmungswert: den zeigen */
    return (sortiert.map(e => String(e.text || "")).find(t => t.startsWith("🎚")) || "").split("\n")[0].replace(/^🎚\s*/, "");
  }

  /* ---------- Wochenspiegel als Karten ---------- */
  const sauber = t => t.replace(/\*\*/g, "").replace(/^[„"]|[“"]$/g, "").trim();
  const vermutungen = text => [...String(text || "").matchAll(/^[\s>*_-]*Vermutung[*_]*\s*\d*[*_]*\s*:\s*(.+)$/gim)]
    .map(m => sauber(m[1])).filter(t => t.length > 15).slice(0, 3);
  const wochenFrage = text => sauber((String(text || "").match(/^[\s>*_-]*Frage für die (?:nächste )?Woche[*_]*\s*:\s*(.+)$/im) || [])[1] || "");

  const K = { SPIELE, FORMEN, tagesForm, spielFrage, kurzZitat, satzAusWorten, istWoertlich, leseMitnehmsel, eintragText,
    fadenKlar, gesternAusRunde, offenesWennDann, mitStatus, satzAusEintrag, fundstueck, alterText, tagesZeile,
    vermutungen, wochenFrage };
  if (typeof module === "object" && module.exports) module.exports = K;
  else ziel.RundeKern = K;
})(this);
