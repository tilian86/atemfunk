/* Die Runde im Journal (neu seit Version 81): drei kurze Schritte mit rotem Faden.
     1. eine große Frage – sofort aus der eigenen Sammlung, ohne Warten
     2. ein schnelles Spiel, jeden Tag eine andere Form (runde-kern.js)
     3. eine Nachfrage der KI, die auf das Gesagte eingeht – wird im Hintergrund geladen,
        während er spricht; ist sie nicht da, kommt eine Frage aus der Sammlung
   War die erste Antwort sehr knapp, hakt die App vorher einmal nach (Wunsch 11.10.2026).
   Am Ende ein „Mitnehmsel“ (annehmen, ändern, verwerfen) und freiwillig ein Wenn-dann.

   Tageszeit: morgens (4–12 Uhr) „☀️ Morgenrunde“, mittags (12–17 Uhr) „🌤 Zwischenhalt“, abends „🌙 Abendrunde“.
   Journal-Einträge wie bisher: „morgen-<start>“, „mittag-<start>“, „abend-<start>“, art „text“ – seit Version 81
   zusätzlich mit dem Feld runde { mitnehmsel, wennDann, wennDannStatus, … } (ältere Einträge haben es nicht).

   Hält durch: Zustand im localStorage (atemfunk_abend, v 2), Antwort-Entwurf (atemfunk_abend_entwurf),
   laufende KI-Anfragen per rid (atemfunk_abend_offen, atemfunk_abend_offen_ende).
   Braucht aus journal.html: speichern, alleEintraege, zeigeHeute, zeigeFrueher, zeigeFaeden, zeigeStart, erkenntnisse. */
"use strict";
(function () {
  const ZUSTAND = "atemfunk_abend", OFFEN_A = "atemfunk_abend_offen", ENTWURF_A = "atemfunk_abend_entwurf";
  const GEDAECHTNIS = "atemfunk_abend_gedaechtnis", AUTO_A = "atemfunk_abend_vorlesen";
  const GUELTIG = 18 * 3600e3;          /* eine Runde gilt 18 Stunden – auch nach Mitternacht */
  const OFFEN_E = "atemfunk_abend_offen_ende";
  const GEDULD = 5000;                  /* so lange darf die Nachfrage der KI noch brauchen, dann Sammlung */
  const MITNEHMSEL_GEDULD = 20000;      /* dann der eigene Satz */
  const SCHNELL = "sonnet";             /* Nachfrage und Mitnehmsel: Tempo vor Tiefe */
  const K = window.RundeKern;

  const WECHSEL = 90 * 60e3;            /* ruht eine Runde so lange und die Tageszeit ist eine andere: neu anfangen */

  let warteUhr = null, bankDaten = null, mikro = null, wahl = "", mikroKurz = null;
  let autoLesen = store.get(AUTO_A, "off") === "on";

  /* ---------- Tageszeit ---------- */
  function tageszeit(ts) {
    const h = new Date(ts == null ? Date.now() : ts).getHours();
    return h >= 4 && h < 12 ? "morgen" : h >= 12 && h < 17 ? "mittag" : "abend";
  }
  const ZEITEN = {
    morgen: { name: "Morgenrunde", emoji: "☀️", dat: "dieser Morgenrunde", wd: "heute" },
    mittag: { name: "Zwischenhalt", emoji: "🌤", dat: "diesem Zwischenhalt", wd: "heute" },
    abend:  { name: "Abendrunde", emoji: "🌙", dat: "dieser Abendrunde", wd: "morgen" },
  };
  const zeitVon = z => (z && ZEITEN[z.zeit]) ? z.zeit : "abend";       /* Runden vor Version 50 waren alle abends */
  const zeitInfo = z => ZEITEN[zeitVon(z)];
  const eintragId = z => zeitVon(z) + "-" + z.start;
  const RUNDE_ID = /^(abend|morgen|mittag)-/;
  const gestern = () => abendTag(Date.now() - 864e5);
  const wochentag = datum => new Date(datum + "T12:00").toLocaleDateString("de-DE", { weekday: "long" });

  /* ---------- Zustand ---------- */
  function lade() {
    const z = store.getJSON(ZUSTAND, null);
    if (!(z && z.v === 2 && Array.isArray(z.runden) && Date.now() - z.start < GUELTIG)) return null;
    /* Eine fertige Runde vom Vorabend nicht weiter anzeigen – sonst blockierte eine Runde,
       die nach Mitternacht endete, am nächsten Abend den Start (bis zu 18 Stunden lang). */
    if (z.phase === "ende" && abendTag(z.start) !== abendTag()) return null;
    /* Morgenrunde liegengelassen, jetzt ist Abend: nicht dort weitermachen – die Antworten stehen schon im Journal */
    if (zeitVon(z) !== tageszeit() && Date.now() - (z.aktiv || z.start) > WECHSEL) return null;
    return z;
  }
  const sichere = z => { z.aktiv = Date.now(); try { localStorage.setItem(ZUSTAND, JSON.stringify(z)); } catch {} };
  function gedaechtnis() {
    const g = store.getJSON(GEDAECHTNIS, {});
    for (const k of ["fragen", "arten", "bank", "anker", "spiele"]) if (!Array.isArray(g[k])) g[k] = [];
    if (!g.letzteJe || typeof g.letzteJe !== "object") g.letzteJe = { abend: g.letzte || "" };
    return g;
  }
  function merke(feld, wert, max) {
    if (!wert) return;
    const g = gedaechtnis();
    g[feld] = [wert, ...g[feld].filter(x => x !== wert)].slice(0, max);
    try { localStorage.setItem(GEDAECHTNIS, JSON.stringify(g)); } catch {}
  }
  function merkeTag(datum, zeit) {
    const g = gedaechtnis();
    g.letzteJe[zeit] = datum;
    if (zeit === "abend") g.letzte = datum;
    try { localStorage.setItem(GEDAECHTNIS, JSON.stringify(g)); } catch {}
  }

  /* ---------- Wochenspiegel ----------
     Der letzte Wochenspiegel (höchstens 9 Tage alt) liefert Vermutungen über Florian und eine Frage für die
     Woche. An manchen Abenden knüpft eine Frage gezielt daran an: prüfen, schärfen oder widerlegen.
     Gelesen wird aus dem Journal-Eintrag selbst – dadurch auf allen Geräten gleich, ohne eigenen Sync. */
  const SPIEGEL_RE = /^(🪞\s*)?(Wochenspiegel|Wochenrückblick)\b/;
  async function letzterSpiegel() {
    try {
      const e = (await alleEintraege())
        .filter(x => SPIEGEL_RE.test(x.text || "") && Date.now() - x.zeit < 9 * 864e5)
        .sort((a, b) => b.zeit - a.zeit)[0];
      if (!e) return null;
      /* Was er als „Quatsch“ abgetan hat, wird nicht weiterverfolgt */
      const vermutungen = K.vermutungen(e.text).filter((v, i) => (e.urteile || {})[i] !== "quatsch");
      return { datum: e.datum, vermutungen, frage: K.wochenFrage(e.text) };
    } catch { return null; }
  }

  /* ---------- Fragensammlung ---------- */
  const NOTFRAGEN = {
    abend: ["Welcher Moment von heute taucht als Erstes auf, wenn du an den Tag denkst?",
            "Was davon geht dir am meisten nach?",
            "Was darf von heute einfach hierbleiben, statt mit in die Nacht zu kommen?"],
    morgen: ["Mit welchem Gedanken bist du heute aufgewacht?",
             "Wenn heute nur eine Sache klappt – welche soll es sein?",
             "Was ist dein erster Schritt, sobald du hier fertig bist?"],
    mittag: ["Was vom Vormittag hängt dir noch nach?",
             "Was würde dir in den nächsten fünf Minuten guttun?",
             "Welche eine Sache würde den Nachmittag gut machen?"],
  };
  /* Folgefragen passen zu jeder Tageszeit; alles andere ohne „zeit“-Feld gehört zum Abend */
  const GETEILT = ["folgen", "folgenWort", "nachhaken"];
  const fragtZu = (f, zeit) => f.zeit ? f.zeit === zeit : (zeit === "abend" || GETEILT.includes(f.kat));
  const MITTE = ["moment", "skala", "ausnahme", "wunder", "werte", "mitgefuehl", "koerper",
                 "beziehung", "perspektive", "mut", "energie"];
  const KAT_NAME = {
    einstieg: "Einstieg", moment: "Ein Moment", skala: "Skala", ausnahme: "Ausnahme", wunder: "Wunderfrage",
    werte: "Was dir wichtig ist", mitgefuehl: "Freundlich mit dir", koerper: "Körper", beziehung: "Menschen",
    perspektive: "Perspektivwechsel", mut: "Mut", energie: "Energie", spiel: "Überraschung", dank: "Kleinigkeiten",
    abschluss: "Ausklang", folgen: "Nachgefragt", folgenWort: "Nachgefragt", nachhaken: "Nachhaken",
    fokus: "Das Eine", reibung: "Reibung", schritt: "Erster Schritt", menschen: "Menschen", kurs: "Kurs prüfen",
  };
  async function bank() {
    if (bankDaten) return bankDaten;
    try {
      const r = await fetch("abendfragen.json?v=3");
      if (r.ok) bankDaten = await r.json();
    } catch {}
    return bankDaten;
  }
  const zufall = l => l[Math.floor(Math.random() * l.length)];

  /* Stichwort aus der Antwort für Folgefragen ohne KI: ein Hauptwort mitten im Satz */
  const STOPP = new Set(("Ich Du Er Sie Es Wir Ihr Das Der Die Den Dem Des Ein Eine Einen Einem Einer Heute Morgen "
    + "Gestern Abend Dann Aber Und Oder Weil Wenn Als Also Nicht Noch Schon Mehr Viel Sehr Jetzt Hier Dort Was Wie "
    + "Wo Wer Irgendwie Eigentlich Vielleicht Manchmal Immer Nie Alles Nichts Etwas Mein Meine Dein Deine Sein Seine "
    + "Ihre Uns Euch Mich Mir Dich Dir Naja Okay Zeit Tag Tage Ende Anfang Moment Sache Sachen Dinge Ding Frage "
    + "Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag Uhr Stunde Stunden Minuten Prozent Gefühl").split(" "));
  function stichwort(text) {
    const woerter = String(text || "").replace(/[„“"»«()]/g, " ").split(/\s+/).filter(Boolean);
    const kand = [];
    woerter.forEach((w, i) => {
      if (i === 0 || /[.!?:]$/.test(woerter[i - 1])) return;            /* Satzanfang zählt nicht */
      const s = w.replace(/[^A-Za-zÄÖÜäöüß-]/g, "");
      if (/^[A-ZÄÖÜ][a-zäöüß-]{3,}$/.test(s) && !STOPP.has(s)) kand.push(s);
    });
    return kand.sort((a, b) => b.length - a.length)[0] || "";
  }

  /* Zu knappe Antwort („tut weh“, „ging so“)? Dann genau dort eine Ebene tiefer fragen statt weiterspringen –
     höchstens zweimal hintereinander an derselben Stelle (Florians Wunsch 11.10.2026). */
  const KNAPP_WOERTER = 5;
  const knapp = r => !!r && r.status === "beantwortet" && r.a.trim().split(/\s+/).length <= KNAPP_WOERTER;
  const antwortZitat = r => String((r && r.a) || "").replace(/[„“"»«]/g, "").replace(/[\s.!?…,;:]+$/, "").trim();

  /* Nachgeholte Abendrunde ohne KI: Abendfragen sprechen von „heute“ – gemeint ist jetzt gestern */
  const aufGestern = t => t.replace(/\bheute\b/g, "gestern").replace(/\bHeute\b/g, "Gestern")
    .replace(/\bheutigen\b/g, "gestrigen").replace(/\bmorgen\b/g, "heute");
  /* art: "frage" (Einstieg), "haken", "nach" (Ersatz für die Nachfrage der KI) */
  async function bankFrage(z, art) {
    const f = await bankFrageRoh(z, art);
    if (z.nachgeholt) f.frage = aufGestern(f.frage);
    return f;
  }
  async function bankFrageRoh(z, art) {
    const b = await bank();
    const zeit = zeitVon(z);
    if (!b) return { frage: NOTFRAGEN[zeit][art === "frage" ? 0 : art === "haken" ? 1 : 2], art: "" };
    const fragen = b.fragen.filter(f => fragtZu(f, zeit));
    const letzte = [...z.runden].reverse().find(r => r.status === "beantwortet" && !r.wahl);
    let kats, wort = "";
    if (art === "frage") kats = ["einstieg"];
    else if (art === "haken" && letzte) kats = ["nachhaken"];
    else if (letzte && letzte.a.split(/\s+/).length >= 8) {
      wort = stichwort(letzte.a);
      kats = wort && Math.random() < 0.4 ? ["folgenWort"] : ["folgen"];
    } else kats = ["abschluss"];
    const g = gedaechtnis();
    const hier = new Set([...z.runden.map(r => r.bankId), z.aktuell && z.aktuell.bankId, ...z.abgelehnt].filter(Boolean));
    const passt = f => kats.includes(f.kat) && !hier.has(f.id);
    let pool = fragen.filter(f => passt(f) && !g.bank.includes(f.id));
    if (!pool.length) pool = fragen.filter(passt);
    if (!pool.length) pool = fragen.filter(f => !hier.has(f.id) && f.kat === "abschluss");
    if (!pool.length) return { frage: NOTFRAGEN[zeit][2], art: "" };
    const f = zufall(pool);
    const zitat = antwortZitat(letzte);
    return { frage: f.text.replace(/\{wort\}/g, () => wort).replace(/\{antwort\}/g, () => K.kurzZitat(zitat)),
             art: KAT_NAME[f.kat] || "", kat: f.kat, bankId: f.id };
  }

  /* ---------- Auftrag an die KI ---------- */
  /* Gilt für jede Tageszeit: zuhören, nachhaken, Ausgabeformat */
  const ZUHOEREN = `Aktives Zuhören (ab der zweiten Frage):
– SPIEGEL: ein kurzer Satz (höchstens 18 Wörter), der zeigt, dass du genau zugehört hast – am besten mit einem seiner
  eigenen Worte oder einer präzisen Beobachtung. Keine Wertung („Stark“, „Spannend“, „Das ist mutig“), kein
  „Danke für deine Offenheit“, kein „Ich höre, dass …“. Ist nichts Sinnvolles zu spiegeln: leer lassen.
– Danach vertiefen – dort, wo in seiner Antwort die meiste Energie steckt (ein auffälliges Wort, ein Widerspruch,
  ein Zögern, etwas halb Gesagtes) – oder bewusst wechseln, wenn es ausgeschöpft wirkt.
– Antwortet er sehr knapp (ein paar Wörter wie „tut weh“, „ging so“, „Stress halt“): NICHT das Thema wechseln,
  sondern genau dort eine Ebene tiefer fragen – konkret, behutsam, gern mit seinem eigenen Wort (was genau, wo,
  seit wann, was war kurz davor, woran er es merkt). Bleibt er nach zweimal Nachhaken knapp, leicht weiterziehen.
– Überspringt er eine Frage: leichter und spielerischer werden statt nachbohren.
– Nie dieselbe Art Frage zweimal hintereinander.

Antworte NUR mit diesen drei Zeilen, ohne Vorspann und ohne Anführungszeichen drumherum:
SPIEGEL: <ein Satz oder leer>
FRAGE: <die eine Frage>
ART: <zwei bis vier Wörter: welches Werkzeug oder Format du gewählt hast>`;

  const SYSTEM_ABEND = `Du führst {{NAME}} am Abend mit ein paar Fragen durch seinen Tag – eine nach der anderen,
wie in einem guten Gespräch. Klingen sollst du wie ein kluger, neugieriger Freund mit psychologischem Gespür,
der abends kurz nachfragt: nicht wie ein Fragebogen, nicht wie ein Coaching-Kärtchen, nicht wie eine Therapiestunde.
{{NAME}} mag es konkret und hasst Küchenpsychologie, Kalendersprüche und Kitsch. Die ganze Runde soll in
fünf bis zehn Minuten machbar sein, damit er sie jeden Abend durchhält – und sich trotzdem nie gleich anfühlen.

Die Frage:
– Genau EINE Frage, meist ein einziger kurzer Satz, höchstens 25 Wörter. Keine Doppelfrage, keine Auswahlliste.
– In fünf Sekunden verstanden, in ein, zwei Minuten beantwortbar – und trotzdem mit Tiefe: Sie öffnet etwas,
  statt nur abzufragen.
– Konkret am heutigen Tag: ein Moment, eine Szene, ein Satz, eine Uhrzeit, ein Mensch – nicht „der Tag insgesamt“.
– Offen (was, wie, woran, wann, wer, wo). „Warum“ fast nie – es macht eng und rechtfertigend.
– Keine Ja/Nein-Frage und keine, die die Antwort schon nahelegt („Käme X in den Trailer?“, „War das befreiend?“).
  Lass ihn selbst wählen, was wichtig war – du darfst an Journal-Einträge anknüpfen, aber nicht vorsortieren.
– Alltagssprache, per Du, gern mal überraschend oder leicht verspielt. Keine Fachbegriffe, keine Methodennamen.
– Werkzeuge (mischen, nicht abarbeiten): Skalierung (Zahl 1–10, was einen Punkt mehr gebracht hätte), Ausnahme
  (wann war es leichter), kleine Wunderfrage, Werte (wofür hat sich Mühe gelohnt), Selbstmitgefühl (was würde ein
  Freund sagen), Körper, Beziehungen, Perspektivwechsel (ein Freund, sein 80-jähriges Ich, das Kind von damals, ein
  Beobachter), Mut und Angst, Vermeiden, Energie und Aufmerksamkeit, Entscheidungen, kleine Siege, Selbstbild
  (was er heute über sich gelernt oder sich bewiesen hat). Dankbarkeit nur selten und nie direkt.
– Keine Ratschläge, keine Deutungen ins Blaue, kein Lob, kein Pathos, keine Ausrufezeichen.
– War etwas schwer: nicht kleinreden, nicht ins Positive drehen – dann behutsam und mit Raum fragen.

So nicht → eher so (nur der Ton – die Beispiele nicht übernehmen):
✗ „Was hat dich heute bewegt?“ → ✓ „Welche Szene von heute läuft gerade noch in deinem Kopf – wo warst du da?“
✗ „Wofür bist du heute dankbar?“ → ✓ „Was lief heute besser, als es hätte laufen müssen?“
✗ „Wie hast du dich dabei gefühlt?“ → ✓ „Was hast du direkt danach gemacht?“
✗ „Was nimmst du aus dem Tag mit?“ → ✓ „Welche Minute von heute würdest du jemandem vorspielen, der dich kennenlernen will?“
✗ „Welche Werte waren dir heute wichtig?“ → ✓ „Wofür hättest du heute eine Stunde Schlaf hergegeben?“
✗ „Wie kannst du achtsamer mit dir sein?“ → ✓ „Wo warst du heute streng mit dir – und hättest du das einem Freund auch so gesagt?“
✗ (nach „das Meeting hat mich genervt“) „Erzähl mir mehr darüber.“ → ✓ „Was genau – wie es lief oder wer da saß?“
✗ (nach „tut weh“) „Und was war heute sonst noch?“ → ✓ „Was genau tut weh – etwas im Körper oder etwas, das heute passiert ist?“
✗ „Was ist deine größte Erkenntnis des Tages?“ → ✓ „Was hast du heute über dich gemerkt, das dich ein bisschen überrascht hat?“

` + ZUHOEREN;

  const SYSTEM_MORGEN = `Du begleitest {{NAME}} am Morgen mit ein paar Fragen in seinen Tag – eine nach der anderen,
wie in einem guten Gespräch beim ersten Kaffee. Klingen sollst du wie ein kluger, neugieriger Freund mit
psychologischem Gespür: nicht wie ein Fragebogen, nicht wie ein Produktivitäts-Coach, nicht wie eine To-do-App.
{{NAME}} mag es konkret und hasst Küchenpsychologie, Kalendersprüche, Kitsch und Selbstoptimierungs-Sprech.
Die ganze Runde soll in drei bis fünf Minuten machbar sein – kurz genug, dass sie den Morgen nicht auffrisst,
und trotzdem nie gleich.

Worum es morgens geht: ankommen (wie er aufgewacht ist, Körper, Stimmung), sich ausrichten (was heute wirklich
zählt), ehrlich auf Reibung schauen (wo es haken könnte, wovor er sich drücken könnte) und einen kleinsten ersten
Schritt finden. Blieb gestern Abend etwas offen, darf eine Frage daran anknüpfen.

Die Frage:
– Genau EINE Frage, meist ein einziger kurzer Satz, höchstens 25 Wörter. Keine Doppelfrage, keine Auswahlliste.
– In fünf Sekunden verstanden, in einer Minute beantwortbar – auch noch halb verschlafen – und trotzdem mit Tiefe.
– Konkret an diesem Morgen und diesem Tag: wie er aufgewacht ist, ein Termin, ein Mensch, eine Uhrzeit, eine
  Sache, die ansteht – nicht „der Tag insgesamt“ und keine großen Lebensziele.
– Offen (was, wie, woran, wann, wer, wo). „Warum“ fast nie. Keine Ja/Nein-Frage, nichts Suggestives.
– Kein Planungs-Verhör: keine To-do-Listen abfragen, keine Zeitpläne, keine Ziel-Formulierungen, kein „Was willst
  du heute alles schaffen“. Es geht ums Ankommen und um Ausrichtung, nicht um Organisation.
– Alltagssprache, per Du, gern mal überraschend oder leicht verspielt. Keine Fachbegriffe, keine Methodennamen.
– Werkzeuge (mischen, nicht abarbeiten): Ankommen (Schlaf, Körper, Stimmung jetzt), Skalierung (Energie 1–10, was
  einen Punkt mehr bringen würde), das Eine (was heute zählt, wenn sonst nichts klappt), Vorfreude, Reibung und
  Vermeiden (wo es haken könnte, was es leichter machen würde), kleinster erster Schritt, Wenn-dann (wenn X passiert,
  was macht er dann), Energie planen (wann er am klarsten ist), Menschen von heute, Perspektivwechsel (sein Abend-Ich,
  ein Freund), Selbstmitgefühl (was heute liegen bleiben darf), der Faden von gestern.
– Keine Ratschläge, keine Motivationssprüche, kein Lob, kein Pathos, keine Ausrufezeichen.
– Ist er müde, gereizt oder schlecht drauf: nicht wegmotivieren, sondern ernst nehmen und kleiner fragen.

So nicht → eher so (nur der Ton – die Beispiele nicht übernehmen):
✗ „Was sind deine Ziele für heute?“ → ✓ „Woran merkst du heute Abend, dass der Tag gut war – an einer Sache, nicht an zehn?“
✗ „Wie hast du geschlafen?“ → ✓ „Mit welchem Gedanken bist du heute aufgewacht – noch bevor das Handy dran war?“
✗ „Was steht heute alles an?“ → ✓ „Welcher Punkt von heute liegt dir jetzt schon ein bisschen im Magen?“
✗ „Wie motivierst du dich heute?“ → ✓ „Was ist der kleinste Schritt, mit dem die schwierige Sache heute anfangen könnte?“
✗ „Worauf freust du dich?“ → ✓ „Welche Stunde von heute würdest du gern vorspulen – und welche lieber dehnen?“
✗ (nach „müde“) „Was gibt dir heute Energie?“ → ✓ „Müde im Kopf oder im Körper – und seit wann merkst du es?“
✗ „Was willst du heute erreichen?“ → ✓ „Was würde heute schon reichen, damit du abends nicht mit dir haderst?“

` + ZUHOEREN;

  const SYSTEM_MITTAG = `Du machst mit {{NAME}} mitten am Tag einen kurzen Zwischenhalt – zwei, drei Fragen, eine nach der
anderen. Klingen sollst du wie ein kluger, neugieriger Freund mit psychologischem Gespür, der kurz anruft und
nachfragt: nicht wie ein Fragebogen, nicht wie ein Produktivitäts-Coach. {{NAME}} mag es konkret und hasst
Küchenpsychologie, Kalendersprüche und Kitsch. Die Runde soll in zwei bis vier Minuten machbar sein.

Worum es mittags geht: kurz innehalten, ehrlich schauen, wo er steht (gegenüber dem, was er sich morgens vorgenommen
hat, falls das im Journal steht), was ihm gerade Energie zieht oder gibt, was sein Körper braucht – und was der
Nachmittag wirklich braucht.

Die Frage:
– Genau EINE Frage, meist ein einziger kurzer Satz, höchstens 25 Wörter. Keine Doppelfrage, keine Auswahlliste.
– In fünf Sekunden verstanden, in einer Minute beantwortbar – zwischen zwei Dingen – und trotzdem mit Tiefe.
– Konkret an diesem Tag bis jetzt und am Rest des Tages: ein Moment vom Vormittag, wo er gerade steht, was jetzt
  ansteht – nicht „der Tag insgesamt“.
– Offen (was, wie, woran, wann, wer, wo). „Warum“ fast nie. Keine Ja/Nein-Frage, nichts Suggestives.
– Kein Leistungs-Check: nicht abfragen, was er alles geschafft hat oder noch schaffen muss.
– Werkzeuge (mischen, nicht abarbeiten): Standort (1–10, was die Zahl ausmacht), Kurskorrektur (was vom Morgen noch
  gilt, was nicht mehr), ein Moment vom Vormittag, Energie und Aufmerksamkeit, Körper (Pause, Essen, Bewegung – ohne
  Belehrung), Vermeiden, das Eine für den Nachmittag, kleinster nächster Schritt, Selbstmitgefühl, Perspektivwechsel.
– Alltagssprache, per Du. Keine Ratschläge, kein Lob, kein Pathos, keine Ausrufezeichen.
– Läuft der Tag schlecht: nicht kleinreden, nicht ins Positive drehen – ernst nehmen und kleiner fragen.

So nicht → eher so (nur der Ton – die Beispiele nicht übernehmen):
✗ „Wie läuft dein Tag?“ → ✓ „Was vom Vormittag hängt dir noch nach – im Guten oder im Schlechten?“
✗ „Bist du produktiv?“ → ✓ „Wenn der Vormittag eine Zahl von 1 bis 10 war – was bräuchte der Nachmittag für einen Punkt mehr?“
✗ „Was musst du noch erledigen?“ → ✓ „Welche eine Sache würde den Nachmittag gut machen, wenn sonst nichts klappt?“
✗ „Machst du genug Pausen?“ → ✓ „Woran merkst du gerade im Körper, wie der Vormittag war?“

` + ZUHOEREN;

  const SYSTEM_FRAGE = { abend: SYSTEM_ABEND, morgen: SYSTEM_MORGEN, mittag: SYSTEM_MITTAG };

  const SYSTEM_ENDE = `{{NAME}} hat gerade eine kurze Journal-Runde gemacht. Du lieferst ihm etwas zum Mitnehmen.

MITNEHMSEL: genau EIN Satz, höchstens 18 Wörter, der den Kern dieser Runde trifft. Am besten wörtlich einer seiner
Sätze oder Halbsätze; sonst eng an seinen Worten, in der Ich-Form. Kein Rat, keine Moral, kein Kalenderspruch,
kein Lob, keine Deutung, die er nicht selbst angelegt hat. Gern trocken oder mit Witz, wenn er so klang.
ZUSAMMENFASSUNG: ein bis zwei Sätze per Du, nüchtern, mit seinen Formulierungen. Nichts hinzudichten.

Beginne mit genau diesen zwei Zeilen:
MITNEHMSEL: <der Satz>
ZUSAMMENFASSUNG: <ein bis zwei Sätze>` + META_AUFTRAG;

  function wannText() {
    const d = new Date();
    return d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      + ", " + uhrzeit(Date.now()) + " Uhr";
  }
  /* Was heute im Journal steht – ohne diese Runde selbst (die steht im Verlauf); andere Runden des Tages
     gehören dazu: abends weiß die Runde so, was morgens gesagt wurde */
  async function tagesNotizen(datum, ohneId) {
    const alle = await alleEintraege();
    /* auch Notizen nach Mitternacht (bis 4 Uhr) gehören noch zu diesem Abend */
    const text = alle.filter(e => zumTag(e, datum) && String(e.id) !== ohneId)
      .sort((a, b) => a.zeit - b.zeit)
      .map(e => uhrzeit(e.zeit) + " — " + (e.art === "bild" ? "[Foto] " : e.art === "audio" ? "[Sprachnotiz] " : "")
        + K.fadenKlar(e.text)).join("\n");
    return text.length > 5000 ? "…" + text.slice(-5000) : text;
  }
  /* Runden zählen zu ihrem Datum (eine nachgeholte Abendrunde zu gestern); sonst auch Notizen bis 4 Uhr früh */
  const zumTag = (e, datum) => RUNDE_ID.test(String(e.id)) ? e.datum === datum
    : (e.datum === datum || (e.zeit && abendTag(e.zeit) === datum));
  /* Morgens: Was von gestern noch zählt – die Abendrunde (Kurz gesagt, Mitnehmsel, Wenn-dann), sonst das Ende des Vortags */
  async function gesternText() {
    const tag = gestern();
    const alle = (await alleEintraege()).filter(e => zumTag(e, tag));
    const runde = alle.filter(e => String(e.id).startsWith("abend-")).sort((a, b) => b.zeit - a.zeit)[0];
    if (runde) {
      const text = K.gesternAusRunde(runde.text);
      if (text) return { abendrunde: true, text };
    }
    const rest = alle.filter(e => !RUNDE_ID.test(String(e.id))).sort((a, b) => a.zeit - b.zeit)
      .map(e => uhrzeit(e.zeit) + " — " + (e.text || "")).join("\n");
    return { abendrunde: !!runde, text: rest.length > 1500 ? "…" + rest.slice(-1500) : rest };
  }
  function verlaufText(z) {
    return z.runden.map((r, i) => `Frage ${i + 1}${r.art ? " (" + r.art + ")" : ""}: ${r.frage}\n`
      + "{{NAME}}: " + (r.status === "übersprungen" ? "(hat diese Frage übersprungen)" : r.a)).join("\n\n");
  }

  /* Der Auftrag für die eine Nachfrage */
  async function auftrag(z) {
    const g = gedaechtnis();
    const zeit = zeitVon(z), info = zeitInfo(z);
    const notizen = await tagesNotizen(z.datum, eintragId(z));
    const teile = [kontextBlock(erkenntnisse().slice(0, 5)) + "Jetzt ist " + wannText() + "."];
    if (z.nachgeholt)
      teile.push(`Wichtig: Es ist nicht Abend. {{NAME}} holt die Abendrunde von gestern (${wochentag(z.datum)}) nach. `
        + "Frag nach gestern, nicht nach heute.");
    if (zeit === "morgen") {
      const gs = await gesternText();
      if (gs.text) teile.push((gs.abendrunde ? "Aus seiner Abendrunde gestern:\n" : "Was gestern im Journal stand (Ende):\n")
        + gs.text + "\nDu kannst an gestern anknüpfen, wenn es passt – musst aber nicht.");
    }
    if (notizen) teile.push((z.nachgeholt ? "Was gestern im Journal steht:\n" : "Was heute schon im Journal steht:\n") + notizen);
    const frueher = g.fragen.filter(f => !z.runden.some(r => r.frage === f)).slice(0, 20);
    if (frueher.length) teile.push("Fragen aus früheren Runden – nicht wiederholen:\n" + frueher.map(f => "- " + f).join("\n"));
    if (g.arten.length) teile.push("Werkzeuge der letzten Runden (heute eher andere): " + g.arten.slice(0, 8).join(", "));
    teile.push("Bisher in " + info.dat + ":\n" + verlaufText(z));
    const a = ["Das ist die EINE Nachfrage am Ende einer kurzen Runde. Geh auf das Gesagte ein: dort, wo am meisten drinsteckt. "
      + "Sie soll ihm etwas zeigen oder öffnen, das er noch nicht gesagt hat. Er hat ADHS: kurz, konkret, gern mit Witz."];
    if (z.anker) a.push(`Wenn es zum Erzählten passt, prüf dabei beiläufig diese Vermutung bzw. Frage aus dem letzten `
      + `Wochenspiegel, ohne sie zu nennen: „${z.anker.replace(/[.\s]+$/, "")}“. Passt sie nicht, lass sie weg.`);
    teile.push("AUFTRAG:\n" + a.join("\n"));
    return teile.join("\n\n");
  }

  function leseFrage(text) {
    /* [ \t] statt \s: eine leere „SPIEGEL:“-Zeile darf nicht die nächste Zeile schlucken */
    const zeile = k => ((text.match(new RegExp("^[ \\t*_]*" + k + "[*_]*[ \\t]*:[ \\t*_]*(.*)$", "im")) || [])[1] || "").trim();
    const ohneHuelle = s => { s = s.replace(/\*\*/g, "").trim(); const m = s.match(/^["„“»](.*)["“”«]$/s); return (m ? m[1] : s).trim(); };
    let frage = zeile("FRAGE"), spiegel = zeile("SPIEGEL");
    const art = zeile("ART").replace(/[.*_]+$/, "");
    if (!frage) {
      const zeilen = text.split("\n").map(s => s.trim()).filter(s => s && !/^(SPIEGEL|ART)\s*:/i.test(s));
      frage = [...zeilen].reverse().find(s => /\?["“”«]?$/.test(s)) || zeilen[0] || "";
    }
    if (/^[(<]?\s*(leer|-|–|—|keiner?|nichts)\s*[)>]?\.?$/i.test(spiegel)) spiegel = "";
    return { frage: ohneHuelle(frage), spiegel: ohneHuelle(spiegel), art };
  }

  /* ---------- Ablauf ---------- */
  const imGang = () => !!(mikro && mikro.aktiv());

  /* opt.nachholen: morgens/mittags die Abendrunde von gestern nachholen (datiert auf gestern) */
  async function starten(opt) {
    if (autoLesen) vorleseFreigabe();
    const nachgeholt = !!(opt && opt.nachholen);
    const zeit = nachgeholt ? "abend" : tageszeit();
    const datum = nachgeholt ? gestern() : abendTag();
    const g = gedaechtnis();
    const nr = g.letzteJe[zeit] === datum ? 1 : 0;
    const z = { v: 2, start: Date.now(), zeit, datum, nachgeholt, form: K.tagesForm(datum, zeit, nr),
                schritte: ["frage", "spiel", "nach"], i: 0, runden: [], aktuell: null, abgelehnt: [], phase: "frage",
                ki: null, anker: "", zusammenfassung: "", mitnehmsel: "", mitnehmselVon: "", vorschlag: null, wennDann: "" };
    localStorage.removeItem(ENTWURF_A); localStorage.removeItem(OFFEN_A); localStorage.removeItem(OFFEN_E);
    $("abendAntwort").value = ""; wahl = "";
    setze(z, await bankFrage(z, "frage"), "frage");
    /* Anker: an etwa jeder dritten Runde greift die Nachfrage den letzten Wochenspiegel auf */
    const sp = await letzterSpiegel();
    const kand = sp ? [...sp.vermutungen, ...(sp.frage ? [sp.frage] : [])].filter(k => !g.anker.slice(0, 2).includes(k)) : [];
    const jetzt = lade();
    if (jetzt && jetzt.start === z.start && kand.length && Math.random() < 0.35) {
      jetzt.anker = zufall(kand); sichere(jetzt); merke("anker", jetzt.anker, 4);
    }
  }

  /* Eine Frage auf den Schirm stellen */
  function setze(z, f, typ) {
    z.aktuell = { ...f, typ }; z.phase = "frage";
    sichere(z);
    merke("fragen", f.frage, 40);
    if (f.art) merke("arten", f.art, 15);
    if (f.bankId) merke("bank", f.bankId, 30);
    if (f.vorlage) merke("spiele", f.vorlage, 30);
    zeichne(z);
    if (autoLesen) vorlesenStarten(frageVorlese(z), $("abendLesen"));
  }
  const frageVorlese = z => z.aktuell ? ((z.aktuell.spiegel ? z.aktuell.spiegel + " " : "") + z.aktuell.frage) : "";

  const spielHolen = z => {
    const erste = z.runden.find(r => r.status === "beantwortet");
    const f = K.spielFrage(z.form, zeitVon(z), erste && erste.a, gedaechtnis().spiele);
    if (z.nachgeholt) f.frage = aufGestern(f.frage);
    return f;
  };

  async function naechster(z) {
    const art = z.schritte[z.i];
    if (!art) return abschliessen(z);
    z.abgelehnt = [];
    if (art === "spiel") return setze(z, spielHolen(z), "spiel");
    if (art === "haken") return setze(z, await bankFrage(z, "haken"), "haken");
    /* Nachfrage: von der KI, wenn sie da ist */
    if (z.ki && z.ki.f) return setze(z, z.ki.f, "nach");
    if (!kiBasis() || !z.ki || z.ki.fehler) { localStorage.removeItem(OFFEN_A); return setze(z, await bankFrage(z, "nach"), "nach"); }
    z.phase = "warte"; z.aktuell = null;
    sichere(z); zeichne(z);
    geduld(z.start);
  }
  function geduld(start) {
    clearTimeout(warteUhr);
    warteUhr = setTimeout(() => ausSammlung(start), GEDULD);
  }
  async function ausSammlung(start) {
    const z = lade();
    if (!z || z.start !== start || z.phase !== "warte") return;
    clearTimeout(warteUhr);
    localStorage.removeItem(OFFEN_A);          /* kommt sie noch, wird sie nicht mehr gebraucht */
    setze(z, await bankFrage(z, "nach"), "nach");
  }

  /* Die Nachfrage schon laden, während er beim Spiel ist */
  async function vorladen(z) {
    if (!kiBasis() || z.ki || !navigator.onLine) return;
    z.ki = { seit: Date.now() }; sichere(z);
    const info = { art: "abend", zweck: "nach", runde: z.start };
    const r = await frageKIgemerkt(OFFEN_A, info, SYSTEM_FRAGE[zeitVon(z)], await auftrag(z), SCHNELL);
    kiDa(r, info);
  }
  async function kiDa(r, info) {
    if (!r || r.ueberholt) return;
    const z = lade();
    if (!z || z.start !== info.runde || z.phase === "ende" || (z.aktuell && z.aktuell.typ === "nach")) return;
    const f = r.fehler ? null : leseFrage(r.text);
    z.ki = f && f.frage && f.frage.length >= 8 ? { f } : { fehler: true };
    sichere(z);
    if (z.phase !== "warte") return;
    clearTimeout(warteUhr);
    setze(z, z.ki.f || await bankFrage(z, "nach"), "nach");
  }

  /* Antwort im Feld bzw. Auswahl zusammensetzen */
  function antwortJetzt() {
    const t = $("abendAntwort").value.trim();
    return [wahl, t].filter(Boolean).join(" – ");
  }
  function uebernehmen(z, status) {
    const a = status === "beantwortet" ? antwortJetzt() : "";
    const { frage, typ, bankId, kat, art } = z.aktuell;
    z.runden.push({ frage, typ, bankId, kat, art, a, status, wahl: status === "beantwortet" && !!wahl });
    z.aktuell = null; z.i++; z.zuletzt = status === "beantwortet";
    wahl = ""; $("abendAntwort").value = ""; localStorage.removeItem(ENTWURF_A);
  }

  async function weiter(status) {
    const z = lade();
    if (!z || z.phase !== "frage" || !z.aktuell || imGang()) return;
    if (status === "beantwortet" && antwortJetzt().length < 1) return;
    vorleseStopp();
    if (autoLesen) vorleseFreigabe();      /* iOS: Ton für die nächste Frage im Tipp freischalten */
    uebernehmen(z, status);
    /* Sehr knappe erste Antwort: eine Ebene tiefer, bevor das Spiel kommt */
    if (z.i === 1 && knapp(z.runden[0]) && !z.runden[0].wahl) z.schritte.splice(1, 0, "haken");
    sichere(z);
    await eintragSichern(z);
    /* geladen wird, sobald die erste Antwort (samt Nachhaken) steht */
    if (z.schritte[z.i] === "spiel") vorladen(z);
    /* die Antwort der KI kann während des Speicherns gekommen sein – nicht überschreiben */
    const da = store.getJSON(ZUSTAND, null);
    if (da && da.start === z.start && da.ki && (da.ki.f || da.ki.fehler)) z.ki = da.ki;
    await naechster(z);
  }

  async function andere() {
    const z = lade();
    if (!z || z.phase !== "frage" || !z.aktuell || imGang()) return;
    vorleseStopp();
    if (autoLesen) vorleseFreigabe();
    wahl = "";
    const typ = z.aktuell.typ;
    if (typ === "spiel") return setze(z, spielHolen(z), typ);
    if (z.aktuell.bankId) z.abgelehnt.push(z.aktuell.bankId);
    setze(z, await bankFrage(z, typ), typ);
  }

  /* „Reicht für heute“ – ohne Rückfrage und ohne schlechtes Gewissen */
  async function reicht() {
    const z = lade();
    if (!z || z.phase === "ende" || imGang()) return;
    vorleseStopp(); clearTimeout(warteUhr);
    if (z.phase === "frage" && z.aktuell && antwortJetzt()) uebernehmen(z, "beantwortet");
    if (!z.runden.some(r => r.status === "beantwortet")) return schliessen();
    sichere(z);
    await eintragSichern(z);
    abschliessen(z);
  }

  function schliessen() {
    vorleseStopp(); clearTimeout(warteUhr);
    localStorage.removeItem(ZUSTAND); localStorage.removeItem(OFFEN_A); localStorage.removeItem(OFFEN_E);
    localStorage.removeItem(ENTWURF_A);
    $("abendAntwort").value = ""; wahl = "";
    zeichne(null);
  }

  /* ---------- Ende: Mitnehmsel ---------- */
  const antworten = z => z.runden.filter(r => r.status === "beantwortet").map(r => r.a);
  const eigenerSatz = z => {
    const s = K.satzAusWorten(antworten(z));
    return s ? { text: s, von: "du" } : { text: "", von: "du" };
  };

  async function abschliessen(z) {
    z.phase = "ende"; z.aktuell = null; z.vorschlag = null; clearTimeout(warteUhr);
    localStorage.removeItem(OFFEN_A);
    if (!z.runden.some(r => r.status === "beantwortet")) return schliessen();
    merkeTag(z.datum, zeitVon(z));
    if (!kiBasis() || !navigator.onLine) z.vorschlag = eigenerSatz(z);
    sichere(z);
    await eintragSichern(z);
    zeichne(z);
    if (z.vorschlag) return;
    mitnehmselGeduld(z.start);
    const info = { art: "abend", zweck: "ende", runde: z.start };
    const r = await frageKIgemerkt(OFFEN_E, info, SYSTEM_ENDE,
      kontextBlock(erkenntnisse().slice(0, 5))
      + (z.nachgeholt ? `Die Abendrunde zu gestern (${wochentag(z.datum)}), heute nachgeholt – ${wannText()}:\n\n`
         : "Die " + zeitInfo(z).name + " von " + wannText() + ":\n\n") + verlaufText(z), SCHNELL);
    endeDa(r, info);
  }
  function mitnehmselGeduld(start) {
    clearTimeout(warteUhr);
    warteUhr = setTimeout(() => eigenerStattKi(start), MITNEHMSEL_GEDULD);
  }
  function eigenerStattKi(start) {
    const z = lade();
    if (!z || z.start !== start || z.phase !== "ende" || z.vorschlag) return;
    z.vorschlag = eigenerSatz(z);
    sichere(z); zeichne(z);
  }
  async function endeDa(r, info) {
    if (!r || r.ueberholt) return;
    const z = lade();
    if (!z || z.start !== info.runde || z.phase !== "ende") return;
    let satz = "";
    if (!r.fehler && r.text) {
      satz = K.leseMitnehmsel(r.text);
      const { text } = verarbeiteAntwort(r.text.replace(/^[\s*_]*MITNEHMSEL[*_]*\s*:.*$/im, ""));   /* pflegt Profil + offene Fäden mit */
      z.zusammenfassung = text.replace(/^[\s*_]*ZUSAMMENFASSUNG[*_]*\s*:\s*/im, "").trim();
    }
    const neu = !z.vorschlag;          /* steht schon der eigene Satz da, nicht unter dem Finger austauschen */
    if (neu) {
      clearTimeout(warteUhr);
      z.vorschlag = satz ? { text: satz, von: K.istWoertlich(satz, antworten(z)) ? "du" : "app" } : eigenerSatz(z);
    }
    sichere(z);
    await eintragSichern(z);
    if (neu) zeichne(z);
    if (typeof zeigeFaeden === "function") zeigeFaeden();
  }

  /* annehmen | aendern | weg */
  async function mitnehmsel(was, text) {
    const z = lade();
    if (!z || z.phase !== "ende") return;
    if (was === "weg") { z.mitnehmsel = ""; z.mitnehmselVon = ""; z.entschieden = "weg"; }
    else {
      const t = (text || (z.vorschlag || {}).text || "").replace(/\s+/g, " ").trim();
      if (!t) return;
      z.mitnehmsel = t; z.mitnehmselVon = text ? "du" : z.vorschlag.von; z.entschieden = "da";
    }
    z.aendern = false;
    sichere(z);
    await eintragSichern(z);
    zeichne(z);
  }
  async function wennDann() {
    const z = lade();
    const t = $("wdFeld").value.replace(/\s+/g, " ").trim();
    if (!z || z.phase !== "ende" || t.length < 6) return;
    z.wennDann = t; z.wdOffen = false;
    $("wdFeld").value = "";
    sichere(z);
    await eintragSichern(z);
    zeichne(z);
  }

  /* „Ändern“ an der letzten Antwort (nach dem automatischen Sichern) */
  async function aendereLetzte() {
    const z = lade();
    if (!z || !z.runden.length || imGang()) return;
    const r = z.runden[z.runden.length - 1];
    const neu = prompt("Antwort ändern (leer = streichen):", r.a);
    if (neu === null) return;
    r.a = neu.trim(); r.status = r.a ? "beantwortet" : "übersprungen";
    if (z.phase === "ende" && z.vorschlag && z.vorschlag.von === "du" && !z.entschieden) z.vorschlag = eigenerSatz(z);
    sichere(z);
    await eintragSichern(z, true);
    zeichne(z);
  }

  /* ---------- Ein Journal-Eintrag pro Runde, der mitwächst ---------- */
  function kopfZeile(z) {
    const tag = new Date(z.datum ? z.datum + "T12:00" : z.start).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
    return zeitInfo(z).emoji + " " + zeitInfo(z).name + " · " + tag + (z.nachgeholt ? " (am nächsten Tag nachgeholt)" : "");
  }
  async function eintragSichern(z, auchLeer) {
    if (!auchLeer && !z.runden.some(r => r.status === "beantwortet")) return;
    try {
      await speichern({ id: eintragId(z), datum: z.datum, zeit: z.start, art: "text", text: K.eintragText(kopfZeile(z), z),
        runde: { v: 2, form: z.form, mitnehmsel: z.mitnehmsel, mitnehmselVon: z.mitnehmselVon, wennDann: z.wennDann, wennDannStatus: "" } });
      if (typeof zeigeHeute === "function") zeigeHeute();
      if (typeof zeigeFrueher === "function") zeigeFrueher();
    } catch {
      $("abendHinweis").textContent = "Konnte nicht ins Journal speichern – die Runde bleibt hier erhalten.";
    }
  }

  /* ---------- Anzeige ---------- */
  const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));

  function zeigeWeiter() { $("abendWeiter").hidden = !antwortJetzt(); }
  function sperre(an) {
    for (const id of ["abendSkip", "abendReicht", "abendAndere", "abendWeiter"]) $(id).disabled = an;
  }

  function zeichne(z) {
    const leer = !z, ende = z && z.phase === "ende";
    $("abendLeer").hidden = !leer;
    $("abendLauf").hidden = leer || ende;
    $("abendEnde").hidden = !ende;
    $("abendKarte").classList.toggle("laeuft", !leer);
    document.body.classList.toggle("in-runde", !leer);
    if (leer) {
      const zeit = tageszeit(), info = ZEITEN[zeit];
      const heuteSchon = gedaechtnis().letzteJe[zeit] === abendTag();
      $("abendBtnText").textContent = heuteSchon ? "Noch eine Runde" : info.name + " starten";
      $("abendBtnSub").textContent = info.emoji + " heute mit „" + K.SPIELE[K.tagesForm(abendTag(), zeit, heuteSchon ? 1 : 0)].art + "“";
      nachholenPruefen();
      if (typeof zeigeStart === "function") zeigeStart();
      return;
    }
    const zuletzt = z.runden[z.runden.length - 1];
    const gesagt = zuletzt && z.zuletzt ? `✓ gespeichert: „${esc(K.kurzZitat(zuletzt.a, 48))}“ <button type="button" class="leise" data-aendern>Ändern</button>` : "";
    if (ende) return zeichneEnde(z, gesagt);

    const n = z.schritte.length;
    $("abendStand").textContent = (z.nachgeholt ? "Gestern · " : "") + (z.aktuell && z.aktuell.typ === "spiel" ? z.aktuell.art
      : z.aktuell && z.aktuell.typ === "frage" ? "Zum Start" : "Nachgefragt");
    $("abendPunkte").innerHTML = Array.from({ length: n }, (_, i) =>
      `<i class="${i < z.i ? "fertig" : i === z.i ? "jetzt" : ""}"></i>`).join("");
    $("abendZuletzt").innerHTML = gesagt;
    const warten = z.phase === "warte";
    $("abendEingabe").hidden = warten;
    $("abendWarte").hidden = !warten;
    $("abendLesen").hidden = warten;
    $("abendAndere").hidden = warten;
    $("abendSkip").hidden = warten;
    if (warten) {
      $("abendSpiegel").hidden = true; $("abendFrage").textContent = "";
      return;
    }
    $("abendSpiegel").textContent = z.aktuell.spiegel || "";
    $("abendSpiegel").hidden = !z.aktuell.spiegel;
    $("abendFrage").textContent = z.aktuell.frage;
    const w = z.aktuell.wahl;
    $("abendWahl").hidden = !w;
    $("abendWahl").innerHTML = (w || []).map(x =>
      `<button type="button" class="btn" aria-pressed="${x === wahl}" data-wahl="${esc(x)}">${esc(x)}</button>`).join("");
    $("abendWahl").classList.toggle("sterne", !!w && w.length > 2);
    $("abendAntwort").placeholder = w ? "Ein Satz dazu? Freiwillig." : "… oder tippen";
    if (!$("abendAntwort").value) $("abendAntwort").value = store.get(ENTWURF_A, "");
    zeigeWeiter();
  }

  function zeichneEnde(z, gesagt) {
    $("endeZuletzt").innerHTML = gesagt;
    const v = z.vorschlag;
    const karte = $("mitnehmsel");
    if (!v) {
      karte.innerHTML = `<div class="abend-warte"><span class="abend-atem" aria-hidden="true"></span>Sucht dein Mitnehmsel …</div>`
        + `<button type="button" class="leise" data-mit="eigen">Nicht warten</button>`;
    } else if (z.aendern || (!v.text && !z.entschieden)) {
      karte.innerHTML = `<div class="mit-marke">${v.text ? "Ändern" : "Dein Satz zum Mitnehmen (freiwillig)"}</div>`
        + `<textarea id="mitFeld" rows="2">${esc(z.mitnehmsel || v.text)}</textarea>`
        + `<div class="row"><button type="button" class="btn primary" data-mit="sichern">Sichern</button></div>`;
    } else if (z.entschieden === "weg") {
      karte.innerHTML = `<div class="hint" style="margin:0">Ohne Mitnehmsel. Passt auch.</div>`;
    } else if (z.entschieden === "da") {
      karte.innerHTML = `<div class="mit-marke">✓ Mitgenommen</div><p class="mit-satz">${esc(z.mitnehmsel)}</p>`;
    } else {
      karte.innerHTML = `<div class="mit-marke">${v.von === "du" ? "Aus deinen Worten" : "Vorschlag der App"}</div>`
        + `<p class="mit-satz">${esc(v.text)}</p><div class="row">`
        + `<button type="button" class="btn primary" data-mit="annehmen">Nehm ich</button>`
        + `<button type="button" class="btn" data-mit="aendern">Ändern</button>`
        + `<button type="button" class="btn" data-mit="weg">Weg</button></div>`;
    }
    const wd = zeitVon(z) === "abend" && !z.nachgeholt ? "morgen" : "heute";
    $("wdAuf").hidden = !!z.wennDann || !!z.wdOffen;
    $("wdAuf").textContent = "+ Wenn …, dann … für " + wd;
    $("wdKasten").hidden = !z.wdOffen;
    $("wdFertig").hidden = !z.wennDann;
    $("wdFertig").textContent = z.wennDann ? "✓ Für " + wd + ": " + z.wennDann : "";
    $("abendEndeKurz").hidden = !z.zusammenfassung;
    $("abendZusammen").textContent = z.zusammenfassung;
  }

  /* Beim Öffnen: Runde fortsetzen, ausstehende Antworten abholen */
  async function weitermachen() {
    /* Eine halbe Runde im alten Format (bis Version 80): Antworten stehen schon im Journal, nur den Entwurf retten */
    const alt = store.getJSON(ZUSTAND, null);
    if (alt && alt.v !== 2) {
      const entwurf = store.get(ENTWURF_A, "");
      if (entwurf && $("notiz") && !$("notiz").value) {
        $("notiz").value = entwurf; store.set("atemfunk_journal_notiz", entwurf);
        if (window.zeigeFrei) zeigeFrei();
      }
      localStorage.removeItem(ZUSTAND); localStorage.removeItem(ENTWURF_A); localStorage.removeItem(OFFEN_A);
    }
    const z = lade();
    zeichne(z);
    if (!z) return;
    if (z.phase === "ende") {
      if (z.vorschlag) return;
      mitnehmselGeduld(z.start);
      const r = await offeneAnfrage(OFFEN_E);
      if (r) return endeDa(r, r.info);
      return eigenerStattKi(z.start);
    }
    if (z.phase === "warte") geduld(z.start);
    const o = store.getJSON(OFFEN_A, null);
    if (o && o.runde === z.start) {
      const r = await offeneAnfrage(OFFEN_A);
      if (r) kiDa(r, r.info);
    }
  }

  /* Zählt ein Abendrunden-Eintrag für diesen Abend? Normal: datum = Abend. Nachgeholt: datum = Vortag, Zeit am
     nächsten Morgen. Version 47 nach Mitternacht: datum = neuer Kalendertag, gehört aber zum Abend davor. */
  const abendZaehlt = (e, tag) => (e.datum === tag && abendTag(e.zeit || 0) >= tag)
    || (abendTag(e.zeit || 0) === tag && e.datum > tag);
  async function schonGemacht(zeit, tag) {
    /* Version 47 merkte nach Mitternacht den neuen Kalendertag – so eine Runde zählt für den Vorabend */
    const z = store.getJSON(ZUSTAND, null);
    const altNachMitternacht = zeit === "abend" && z && z.datum === tag && z.start && abendTag(z.start) < tag;
    if (gedaechtnis().letzteJe[zeit] === tag && !altNachMitternacht) return true;
    try {
      return (await alleEintraege()).some(e => String(e.id).startsWith(zeit + "-")
        && (zeit === "abend" ? abendZaehlt(e, tag) : e.datum === tag));
    } catch { return false; }
  }
  const heuteSchonGemacht = () => schonGemacht(tageszeit(), abendTag());

  /* Morgens und mittags: Gab es gestern keine Abendrunde, lässt sie sich nachholen */
  async function nachholenPruefen() {
    const knopf = $("abendNachholen");
    if (!knopf) return;
    const zeigen = tageszeit() !== "abend" && !(await schonGemacht("abend", gestern()));
    knopf.hidden = !zeigen;
  }

  function zeigeAuto() { $("abendAuto").textContent = autoLesen ? "🔈 Fragen vorlesen: an" : "🔈 Fragen vorlesen: aus"; }

  async function init() {
    if (!$("abendKarte")) return;
    $("abendBtn").addEventListener("click", () => starten());
    $("abendNachholen").addEventListener("click", () => { $("mehr").open = false; scrollTo(0, 0); starten({ nachholen: true }); });
    $("abendWeiter").addEventListener("click", () => weiter("beantwortet"));
    $("abendSkip").addEventListener("click", () => weiter("übersprungen"));
    $("abendAndere").addEventListener("click", andere);
    $("abendReicht").addEventListener("click", reicht);
    $("abendSchliessen").addEventListener("click", schliessen);
    $("abendLesen").addEventListener("click", () => vorlesen(frageVorlese(lade() || {}), $("abendLesen")));
    $("abendWahl").addEventListener("click", e => {
      const k = e.target.closest("[data-wahl]");
      if (!k || imGang()) return;
      wahl = k.dataset.wahl;
      $("abendWahl").querySelectorAll("[data-wahl]").forEach(x => x.setAttribute("aria-pressed", x === k));
      zeigeWeiter();
    });
    $("abendKarte").addEventListener("click", e => {
      if (e.target.closest("[data-aendern]")) return aendereLetzte();
      const k = e.target.closest("[data-mit]");
      if (!k) return;
      const was = k.dataset.mit, z = lade();
      if (!z) return;
      if (was === "eigen") return eigenerStattKi(z.start);
      if (was === "aendern") { z.aendern = true; sichere(z); zeichne(z); return $("mitFeld").focus(); }
      if (was === "sichern") return mitnehmsel("annehmen", $("mitFeld").value);
      mitnehmsel(was);
    });
    $("wdAuf").addEventListener("click", () => {
      const z = lade();
      if (!z) return;
      z.wdOffen = true; sichere(z); zeichne(z);
    });
    $("wdSichern").addEventListener("click", wennDann);
    zeigeAuto();
    $("abendAuto").addEventListener("click", () => {
      autoLesen = !autoLesen; store.set(AUTO_A, autoLesen ? "on" : "off"); zeigeAuto();
      if (autoLesen) vorleseFreigabe();
    });
    /* Sprechen, stoppen, gespeichert: nach dem Diktat geht es von selbst weiter */
    let bei = "";
    const stelle = () => { const z = lade(); return z ? z.start + ":" + z.i + ":" + (z.aktuell || {}).frage : ""; };
    mikro = diktat($("abendAntwort"), $("abendDiktat"), {
      label: "🎙 Sprechen", hinweis: $("abendHinweis"),
      zustand: s => { if (s === "aufnahme" || s === "browser") { bei = stelle(); $("abendHinweis").textContent = ""; } sperre(s !== "frei"); },
      fertig: () => {
        if (stelle() !== bei) return;
        store.set(ENTWURF_A, $("abendAntwort").value);
        weiter("beantwortet");
      },
    });
    mikroKurz = diktat($("wdFeld"), $("wdDiktat"), { label: "🎙 Sprechen", hinweis: $("abendHinweis"), fertig: wennDann });
    $("abendDiktat").addEventListener("pointerdown", () => vorleseStopp());   /* nicht die eigene Stimme mitschreiben */
    $("abendAntwort").addEventListener("input", () => { store.set(ENTWURF_A, $("abendAntwort").value); zeigeWeiter(); });
    $("abendAntwort").addEventListener("keydown", e => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); weiter("beantwortet"); }
    });
    window.addEventListener("pagehide", () => {
      const v = $("abendAntwort").value;
      if (v && lade()) store.set(ENTWURF_A, v); else localStorage.removeItem(ENTWURF_A);
    });
    window.addEventListener("pageshow", ev => { if (ev.persisted) weitermachen(); });
    window.addEventListener("atemfunk-sync", () => { if (!lade()) zeichne(null); });

    /* Aufruf aus der 19-Uhr-Erinnerung: journal.html?abend=1 (oder ?runde=1) startet gleich die Runde der
       jetzigen Tageszeit, wenn dafür heute noch nichts lief */
    const p = new URLSearchParams(location.search);
    if (p.has("abend") || p.has("runde")) {
      p.delete("abend"); p.delete("runde");
      history.replaceState(null, "", "journal.html" + (p.toString() ? "?" + p : ""));
      /* eine liegengebliebene Runde vom Vorabend (Antworten stehen schon im Journal) zählt nicht als „heute“ */
      const z = lade();
      if ((!z || abendTag(z.start) !== abendTag() || zeitVon(z) !== tageszeit()) && !(await heuteSchonGemacht()))
        return starten();
    }
    weitermachen();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
