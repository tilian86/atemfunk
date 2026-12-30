/* Bausteine für Tagesfrage, Reflexion, Monatsspiegel und Jahresrückblick (ohne Oberfläche, mit Node prüfbar:
   tools/journal-test.js). Seit Version 83. */
"use strict";
(function (ziel) {
  /* ---------- Akute Not ----------
     Greift VOR jeder Analyse, auch ohne Verbindung. Bewusst eng: Traurigkeit, Stress oder „ich sterbe vor
     Langeweile“ lösen nichts aus. Die KI prüft zusätzlich selbst (Antwort „NOTFALL“). */
  const NOT = [
    /suizid|selbstmord|lebensmüde?\b|\bfreitod/i,
    /\b(mich|selbst) (\w+ ){0,3}(umbringen|umzubringen|töten|zu töten)\b|\bbringe? mich (\w+ )?um\b/i,
    /\b(mir|das) (\w+ ){0,2}das leben (\w+ )?(nehmen|zu nehmen)\b|\bmein(em)? leben (ein ende|beenden)\b/i,
    /\bnicht mehr (weiter ?)?leben\b|\bnicht mehr (am leben sein|da sein) (will|möchte|wollen)\b|\b(will|möchte) nicht mehr (am leben sein|da sein|aufwachen)\b/i,
    /\b(ich )?(will|möchte) (einfach |nur noch |am liebsten |lieber )?(sterben|tot sein)\b(?! vor)/i,
    /\b(wäre|wär) (ich )?(lieber|besser) tot\b|\bohne mich (wäre|wär|ginge es) (\w+ )?(alle[ns]? )?besser\b|\bbesser,? wenn (es mich|ich) nicht (mehr )?(gäbe|da wäre)\b/i,
    /\b(mir|selbst) (etwas|was) an(tun|zutun)\b|\bmich (selbst )?(verletzen|zu verletzen|geritzt|ritze)\b/i,
    /\b(keinen|kein|keine) (sinn|grund|kraft|lust) mehr,? (\w+ )?(weiter ?)?(zu leben|weiterzuleben|weiterzumachen mit dem leben)\b/i,
    /\b(am liebsten|lieber)\b[^.!?\n]{0,15}\btot\b(?! ?(um|müde))/i,
    /\bwünsch\w*[^.!?\n]{0,12}\bich (wäre|wär) (\w+ )?tot\b|\bwär(e)? ich (doch|nur|bloß|endlich) (\w+ )?tot\b/i,
    /\b(nicht mehr|nie wieder|nie mehr) aufwachen\b|\b(nicht mehr|nie wieder|nie mehr) aufzuwachen\b/i,
    /\bnehme? mir das leben(?=\s*([.,;!?]|$))|\bmich (\w+ ){0,2}(erhängen|zu erhängen)\b|\bmich vor (den|einen) zug\b/i,
    /\b(das|mein) leben (\w+ ){0,3}(keinen|kein) sinn( mehr)?\b/i,
  ];
  const notfall = text => NOT.some(re => re.test(String(text || "")));
  const NOTFALL_TEXT = "Das klingt nach sehr viel, und damit sollst du nicht allein bleiben. "
    + "Ruf bitte jetzt jemanden an. Die Telefonseelsorge ist Tag und Nacht da, kostenlos und ohne deinen Namen. "
    + "Wenn du in Gefahr bist, dir etwas anzutun, wähle den Notruf. "
    + "Und wenn jemand in der Nähe ist, dem du traust, sag ihm einen Satz davon.";

  /* ---------- Frage aus dem Vorrat, ohne Wiederholung und mit Themenwechsel ---------- */
  function alleVorrat(vorrat) {
    return Object.entries((vorrat || {}).themen || {}).flatMap(([k, t]) =>
      t.fragen.map((frage, i) => ({ id: k + "-" + (i + 1), thema: k, art: t.name, frage })));
  }
  /* benutzt: Kennungen, neueste zuerst */
  function waehleFrage(vorrat, benutzt = [], zufall = Math.random) {
    const alle = alleVorrat(vorrat);
    if (!alle.length) return null;
    let frei = alle.filter(f => !benutzt.includes(f.id));
    if (!frei.length) {                       /* alles durch: nur das am längsten Zurückliegende */
      const alt = new Set(benutzt.slice(Math.floor(alle.length / 2)));
      frei = alle.filter(f => alt.has(f.id));
      if (!frei.length) frei = alle;
    }
    const zuletzt = new Set(benutzt.slice(0, 5).map(id => id.replace(/-\d+$/, "")));
    const anders = frei.filter(f => !zuletzt.has(f.thema));
    const pool = anders.length ? anders : frei;
    return pool[Math.floor(zufall() * pool.length)];
  }

  /* ---------- Antworten der KI lesen ---------- */
  /* gerade Anführungszeichen der KI in deutsche wandeln */
  const deutsch = t => String(t || "").replace(/"([^"\n]+)"/g, "„$1“");
  const huelle = s => { s = deutsch(String(s || "").replace(/\*\*/g, "").trim());
    const m = s.match(/^["„“»](.*)["“”«]$/s); return (m ? m[1] : s).trim(); };
  const feld = (text, name) => huelle(((String(text || "").match(
    new RegExp("^[ \\t*_#]*" + name + "[*_]*[ \\t]*:[ \\t*_]*(.*)$", "im")) || [])[1]) || "");
  const istNotfall = text => /^[\s*_#]*NOTFALL\b/.test(String(text || ""));
  /* Abschnitt: alles von „NAME:“ bis zur nächsten GROSS geschriebenen Marke */
  function block(text, name) {
    const m = String(text || "").replace(/\*\*/g, "").match(
      new RegExp("(?:^|\\n)[ \\t#_]*" + name + "[ \\t]*:[ \\t]*([\\s\\S]*?)(?=\\n[ \\t#_]*[A-ZÄÖÜ_]{4,}[ \\t]*:|$)"));
    return m ? deutsch(m[1].trim()) : "";
  }
  /* „FRAGE: …“ + „ART: …“, mehrfach */
  function leseFragen(text) {
    const raus = [];
    for (const z of String(text || "").split("\n")) {
      const f = z.match(/^[\s*_#\d.)]*FRAGE\s*\d*[*_]*\s*:[\s*_]*(.+)$/i);
      if (f) { const frage = huelle(f[1]); if (frage.length >= 12 && frage.length <= 240) raus.push({ frage, art: "" }); continue; }
      const a = z.match(/^[\s*_#\d.)]*ART\s*\d*[*_]*\s*:[\s*_]*(.+)$/i);
      if (a && raus.length) raus[raus.length - 1].art = huelle(a[1]).replace(/[.*_]+$/, "").slice(0, 40);
    }
    return raus.slice(0, 3);
  }
  function leseNachfrage(text) {
    if (istNotfall(text)) return { notfall: true };
    if (/^[\s*_]*FERTIG\b/.test(String(text || ""))) return { fertig: true };
    let spiegel = feld(text, "SPIEGEL");
    if (/^[(<]?\s*(leer|-|–|—|keiner?|nichts)\s*[)>]?\.?$/i.test(spiegel)) spiegel = "";
    const frage = feld(text, "FRAGE");
    return frage.length >= 8 ? { spiegel, frage } : null;
  }

  /* ---------- Passende Meditation ---------- */
  const MEDITATIONEN = {
    "innehalten-5": { name: "Innehalten", min: 5, wofuer: "kurz ankommen, wenn viel los war" },
    "runterkommen-5": { name: "Runterkommen", min: 5, wofuer: "aufgedreht, gestresst, Kopf läuft" },
    "gefuehl-5": { name: "Gefühl im Körper spüren", min: 5, wofuer: "ein starkes Gefühl (Ärger, Traurigkeit, Angst)" },
    "anlass-3": { name: "Anfangen", min: 3, wofuer: "etwas vor sich herschieben" },
    "anlass-5": { name: "Vor dem Termin", min: 5, wofuer: "Nervosität vor Gespräch oder Termin" },
    "anlass-7": { name: "Feierabend", min: 7, wofuer: "Arbeit nicht loslassen können" },
    "anlass-10": { name: "Freundlichkeit", min: 10, wofuer: "hart mit sich selbst, Ärger über andere" },
    "staerken-5": { name: "Stärken", min: 5, wofuer: "Selbstzweifel, Mut brauchen" },
    "schlafen-10": { name: "Einschlafen", min: 10, wofuer: "abends nicht abschalten, schlecht schlafen" },
  };
  function leseReflexion(text) {
    if (istNotfall(text)) return { notfall: true };
    const med = (feld(text, "MEDITATION").match(/[a-z]+-\d+/) || [])[0] || "";
    return {
      reflexion: block(text, "REFLEXION").replace(/^\s*[-•*]\s+/gm, ""),
      meditation: Object.prototype.hasOwnProperty.call(MEDITATIONEN, med) ? med : "",
    };
  }

  /* ---------- Spiegel und Rückblick ---------- */
  /* 🎚 = Stimmungswert (stimmung-kern.js): eine Zahl, kein Text – zählt nicht als Eintrag und ist kein Stoff für die KI */
  const SPIEGELARTIG = /^(🪞|Wochenspiegel|Wochenrückblick|Journal-Gespräch|💬|🎚)/;
  const eigene = liste => liste.filter(e => !SPIEGELARTIG.test(String(e.text || "")) && String(e.text || "").trim());
  const tagKurz = d => d.slice(8, 10) + "." + d.slice(5, 7) + ".";
  function material(liste, max) {
    /* Äußerungen akuter Not werden nie als Stoff für Fragen oder Spiegel weitergegeben */
    const sortiert = eigene(liste).filter(e => !notfall(e.text)).sort((a, b) => a.zeit - b.zeit);
    if (!sortiert.length) return "";
    const je = Math.max(280, Math.floor(max / sortiert.length));
    const t = sortiert.map(e => "[" + tagKurz(String(e.datum)) + "] "
      + String(e.text).replace(/^Faden für (?:morgen|heute):/gm, "Offene Frage der App (nicht seine Worte):")
        .replace(/^Reflexion:/gm, "Rückmeldung der App (nicht seine Worte):").slice(0, je)).join("\n\n");
    return t.length > max ? "…" + t.slice(-max) : t;
  }
  /* In den ersten sieben Tagen gilt der Spiegel noch dem Vormonat */
  function monatZiel(d = new Date()) {
    const z = new Date(d.getFullYear(), d.getMonth() - (d.getDate() <= 7 ? 1 : 0), 1);
    return z.getFullYear() + "-" + String(z.getMonth() + 1).padStart(2, "0");
  }
  const monatName = m => new Date(m + "-15T12:00").toLocaleDateString("de-DE", { month: "long", year: "numeric" });
  const imMonat = (liste, m) => eigene(liste).filter(e => String(e.datum).startsWith(m));
  /* Der letzte Monatsspiegel VOR diesem Monat: seine Übung wird nachgefragt */
  const letzteUebung = (liste, m) => liste.filter(e => e.monat && e.monat.uebung && e.monat.monat < m)
    .sort((a, b) => a.monat.monat < b.monat.monat ? 1 : -1)[0] || null;
  function leseMonat(text) {
    if (istNotfall(text)) return { notfall: true };
    const uebung = block(text, "UEBUNG") || block(text, "ÜBUNG");
    const muster = block(text, "MUSTER");
    return muster && uebung ? { muster, veraendert: block(text, "VERAENDERT") || block(text, "VERÄNDERT"),
      nachgefragt: block(text, "NACHGEFRAGT"), uebung: huelle(uebung) } : null;
  }

  /* Welches Jahr wird zurückgeblickt, und soll das Angebot oben stehen? (28.12. bis 10.01.) */
  function saison(d = new Date()) {
    const m = d.getMonth(), t = d.getDate();
    if (m === 0) return { jahr: d.getFullYear() - 1, oben: t <= 10 };
    return { jahr: d.getFullYear(), oben: m === 11 && t >= 28 };
  }
  const JAHRESFRAGEN = [
    { titel: "Bilder", frage: j => `Wenn du an ${j} denkst: Welche drei Momente kommen dir als Erstes, ganz ungeordnet?` },
    { titel: "Stolz", frage: () => "Was hast du dieses Jahr hinbekommen, das dir Anfang Januar noch nicht sicher war?" },
    { titel: "Menschen", frage: () => "Welcher Mensch hat dein Jahr am meisten geprägt, und wodurch?" },
    { titel: "Schwer", frage: () => "Was war richtig schwer, und was hat dich da durchgetragen?" },
    { titel: "Energie", frage: () => "Wobei warst du dieses Jahr am lebendigsten, und wobei hast du dich leer gefühlt?" },
    { titel: "Gelernt", frage: () => "Was weißt du jetzt über dich, das du vor einem Jahr noch nicht wusstest?" },
    { titel: "Loslassen", frage: j => `Was soll in ${j} bleiben und nicht mit ins neue Jahr kommen?` },
    { titel: "Nach vorn", frage: j => `Stell dir vor, es ist Silvester ${j + 1} und du bist zufrieden: Was ist anders als heute?` },
  ];
  function jahresEintragText(jahr, r) {
    const teile = [r.ergebnis ? "🪞 Dein " + jahr : "🪞 Jahresrückblick " + jahr + " (angefangen)"];
    if (r.ergebnis) teile.push(r.ergebnis);
    JAHRESFRAGEN.forEach((f, i) => { const a = (r.antworten || [])[i]; if (a) teile.push(f.frage(jahr) + "\n→ " + a); });
    return teile.join("\n\n");
  }
  function leseJahr(text) {
    if (istNotfall(text)) return { notfall: true };
    const r = { hoehepunkte: block(text, "HOEHEPUNKTE") || block(text, "HÖHEPUNKTE"), schwer: block(text, "SCHWER"),
      gelernt: block(text, "GELERNT"), vorsatz: huelle(block(text, "VORSATZ")) };
    return r.hoehepunkte && r.vorsatz ? r : null;
  }
  const jahrZuText = (j, r) => ["Höhepunkte\n" + r.hoehepunkte, r.schwer && "Was schwer war\n" + r.schwer,
    r.gelernt && "Was du gelernt hast\n" + r.gelernt, "Eine Sache für " + (j + 1) + "\n" + r.vorsatz].filter(Boolean).join("\n\n");

  const J = { block, notfall, NOTFALL_TEXT, alleVorrat, waehleFrage, leseFragen, leseNachfrage, leseReflexion, MEDITATIONEN,
    material, eigene, monatZiel, monatName, imMonat, letzteUebung, leseMonat, saison, JAHRESFRAGEN, jahresEintragText,
    leseJahr, jahrZuText, SPIEGELARTIG };
  if (typeof module === "object" && module.exports) module.exports = J;
  else ziel.JournalKern = J;
})(this);
