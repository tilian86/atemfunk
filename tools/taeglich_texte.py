"""Texte der festen Meditation „Täglich" (3, 5, 7, 10 Min) — für jeden Tag, fertig gemischt
mit Waldkulisse. Freigegeben von Florian am 20.10.2026 (Entwurf: taeglich_entwurf.md).

Jede Länge ist ein eigener, vollständiger Ablauf — nichts wird gekürzt oder abgeschnitten,
kürzer heißt nur: weniger Stationen, kürzere Stillen. Immer gleicher Bogen, damit es ein
Ritual wird:
  1. Ankommen   — Haltung, Kontakt, Augen
  2. Atem       — Seufzer (4 · 1,5 · 8), dann 4 · 6 im Takt, dann frei
  3. Körper     — Scan von den Füßen bis zum Kopf, immer komplett (3 Min: ein ruhiger Blick auf den
                  ganzen Körper, Florian 05.11.2026: der Scan war in 3 Minuten zu schnell)
  4. Präsenz    — Geräusche und Gedanken kommen und gehen
  5. Loslassen  — mit dem Ausatmen
  6. Schluss    — (7/10: Freundlichkeit, nächster Schritt) zurück in den Raum

Einträge: ("sag", schlüssel), ("still", s) oder ("still", s, "dehnbar") — dehnbare Stillen
nehmen die Restzeit auf. ("seufzer"|"takt", n_mit_stimme, n_runden) sind Atemrunden;
ein ("sag", …) zwischen zwei Atemrunden liegt über dem Ausatmen der letzten angesagten
Runde und schiebt den Takt nicht. ("teil", name) setzt eine Zeitmarke, die für beide
Stimmen gleich ist; seufzer/seufzer_ende und takt/takt_ende steuern die Kugel.
"""

ZUEGE = {
    "s_ein": "Einatmen durch die Nase.",
    "s_nach": "Noch ein Zug.",
    "s_aus": "Und lang aus.",
    "r_ein": "Ein.",
    "r_aus": "Und langsam aus.",
}

S = {
    # Ankommen
    "a1": "Schön, dass du da bist. Setz dich aufrecht und bequem hin.",
    "a2k": "Spür, wo du aufliegst. Die Füße am Boden, das Gewicht auf dem Sitz. Und schließ die Augen, oder lass den Blick weich nach unten sinken.",
    "a2": "Spür, wo du aufliegst. Die Füße am Boden, das Gewicht auf dem Sitz. Du wirst getragen, du musst dich nicht selbst halten.",
    "a3": "Lass den Blick einmal langsam durch den Raum wandern, nach links und nach rechts. Der Körper darf wissen, wo er ist.",
    "a4": "Dann schließ die Augen, oder lass den Blick weich nach unten sinken.",
    "a5": "Lass die Schultern sinken. Den Kiefer locker. Die Hände liegen einfach da.",
    # Atem
    "b1": "Wir beginnen mit zwei tiefen Seufzern. Durch die Nase einatmen, oben noch einen kleinen Zug drauf, und dann lang durch den Mund aus. Ich zähle mit.",
    "b1l": "Wir beginnen mit ein paar tiefen Seufzern. Durch die Nase einatmen, oben noch einen kleinen Zug drauf, und dann lang durch den Mund aus. Ich zähle mit.",
    "b1w1": "Und noch einmal allein, in deinem Tempo.",
    "b1w2": "Noch zwei allein, in deinem Tempo.",
    "b0k": "Jetzt atme ruhig durch die Nase, und lass das Ausatmen etwas länger sein als das Einatmen.",
    "b2k": "Jetzt vier ein, sechs aus. Ich zähle wieder mit.",
    "b2": "Jetzt ruhiger: vier ein, sechs aus. Ein langes Ausatmen sagt deinem Körper: Es ist gerade nichts zu tun. Ich zähle die ersten Runden mit.",
    "b2w": "Allein weiter.",
    "b3": "Lass den Atem jetzt wieder von allein gehen. Du musst nichts mehr steuern. Spür nur, wo er sich am deutlichsten zeigt: am Bauch, an der Brust oder an der Nase.",
    "b4": "Wenn die Aufmerksamkeit abwandert, ist das kein Fehler. Der Moment, in dem du es bemerkst, ist der Moment, in dem du übst. Dann zurück zum nächsten Atemzug.",
    # Körper
    "k0": "Geh jetzt mit der Aufmerksamkeit einmal durch den Körper, von unten nach oben. Nichts verändern, nur bemerken.",
    "k3_1": "Die Füße und die Beine.",
    "k3_2": "Der Bauch, der Rücken, die Brust.",
    "k3_3": "Die Hände, die Arme, die Schultern.",
    "kg": "Der Nacken. Das Gesicht. Die Stirn wird glatt, der Kiefer locker.",
    "kz": "Und jetzt der ganze Körper auf einmal.",
    # 3 Min (seit Version 69): ein ruhiger Blick auf den ganzen Körper statt eines schnellen Scans
    "k3k": "Spür jetzt einmal den ganzen Körper. Die Füße am Boden, das Gewicht auf dem Sitz, die Schultern, das Gesicht. Nichts verändern, nur bemerken.",
    "k5_1": "Die Füße. Wie sie den Boden berühren.",
    "k5_2": "Die Beine, schwer und ruhig.",
    "k5_3": "Der Bauch, der sich mit dem Atem hebt und senkt. Der Rücken. Die Brust.",
    "k5_4": "Die Hände, die Arme, die Schultern. Wo etwas festhält, darf es weicher werden.",
    "k7_1": "Die Füße. Die Fersen, die Sohlen, die Zehen. Wie sie den Boden berühren.",
    "k7_2": "Die Unterschenkel, die Knie, die Oberschenkel. Schwer und ruhig.",
    "k7_3": "Das Becken. Der Bauch, der sich mit dem Atem hebt und senkt.",
    "k7_4": "Der Rücken, von unten nach oben. Breit und lang. Die Brust.",
    "kg7": "Der Nacken. Das Gesicht. Die Stirn wird glatt, die Augen ruhig, der Kiefer locker.",
    "kz7": "Und jetzt der ganze Körper auf einmal. Sitzend, atmend, da.",
    "k10_1": "Die Füße. Die Fersen, die Sohlen, die Zehen. Vielleicht Wärme, Kribbeln, Druck. Oder gar nichts. Beides ist in Ordnung.",
    "k10_2": "Die Unterschenkel, die Knie, die Oberschenkel. Lass die Beine schwer werden.",
    "k10_3": "Das Becken, da, wo du aufliegst.",
    "k10_4": "Der Bauch, der sich mit dem Atem hebt und senkt. Lass ihn ruhig weich sein.",
    "k10_5": "Der Rücken, Wirbel für Wirbel nach oben. Breit und lang.",
    "k10_6": "Die Brust. Das Herz, das schlägt, ganz ohne dein Zutun.",
    "k10_7": "Die Hände, die Finger, die Arme. Die Schultern. Wo etwas festhält, darf es weicher werden.",
    "k10_8": "Der Nacken. Das Gesicht: die Stirn glatt, die Augen ruhig, der Kiefer locker, die Zunge weich im Mund.",
    "k10_9": "Der ganze Kopf, bis zum Scheitel.",
    # Präsenz
    "p0": "Gedanken und Geräusche dürfen kommen und gehen. Du musst nichts davon festhalten.",
    "p1": "Jetzt öffne die Aufmerksamkeit. Geräusche kommen und gehen. Gedanken kommen und gehen. Du musst nichts festhalten und nichts wegschicken.",
    "p2": "Wenn du merkst, dass du in Gedanken warst: Das ist kein Fehler. Genau das Bemerken ist die Übung. Dann zurück zum nächsten Atemzug.",
    "p3": "Du kannst einen Gedanken kurz benennen. Planen. Erinnern. Sorgen. Und ihn dann weiterziehen lassen, wie eine Wolke.",
    "p4": "Du bist nicht deine Gedanken. Du bemerkst sie. Das ist ein großer Unterschied.",
    "p5": "Nur da sein. Sitzen und atmen.",
    # Loslassen
    "l0": "Und lass mit jedem Ausatmen ein wenig mehr los.",
    "l1": "Lass mit jedem Ausatmen ein wenig mehr los. Die Anspannung. Das Wollen. Das Richtigmachen.",
    "l2": "Und wenn etwas nicht loslassen will, lass es einfach da sein. Auch das ist Loslassen: aufhören, dagegen anzukämpfen.",
    "l3": "Für die nächsten Atemzüge gibt es nichts zu tun. Nichts zu erreichen. Nur diesen Moment.",
    # Schluss
    "f0": "Wenn du magst, leg eine Hand auf die Brust. Und wünsch dir, ganz schlicht: Möge ich heute freundlich mit mir sein.",
    "f1": "Nimm noch einen tiefen Atemzug. Und spür nach, wie es dir jetzt geht.",
    "f2": "Was ist als Nächstes dran? Nur der nächste Schritt, nicht der ganze Tag.",
    "f3": "Beweg die Finger und Zehen, roll die Schultern. Und wenn du so weit bist, öffne die Augen.",
}

D = "dehnbar"

TEXTE = {
    3: [
        ("teil", "ankommen"), ("still", 2),
        ("sag", "a1"), ("still", 2),
        ("sag", "a2k"), ("still", 3),
        ("sag", "b1"), ("still", 1),
        ("teil", "seufzer"), ("seufzer", 2, 2),
        ("teil", "seufzer_ende"),
        ("sag", "b2k"), ("still", 1),
        ("teil", "takt"), ("takt", 2, 2), ("sag", "b2w"), ("takt", 0, 1),
        ("teil", "takt_ende"),
        ("sag", "b3"), ("still", 6, D),
        ("sag", "k3k"), ("still", 12, D),
        ("sag", "l0"), ("still", 8, D),
        ("teil", "schluss"),
        ("sag", "f1"), ("still", 4),
        ("sag", "f3"),
    ],
    5: [
        ("teil", "ankommen"), ("still", 3),
        ("sag", "a1"), ("still", 3),
        ("sag", "a2"), ("still", 4),
        ("sag", "a4"), ("still", 2),
        ("sag", "a5"), ("still", 4),
        ("sag", "b1"), ("still", 1),
        ("teil", "seufzer"), ("seufzer", 2, 2),
        ("teil", "seufzer_ende"),
        ("sag", "b2k"), ("still", 1),
        ("teil", "takt"), ("takt", 2, 2), ("sag", "b2w"), ("takt", 0, 2),
        ("teil", "takt_ende"),
        ("sag", "b3"), ("still", 10, D),
        ("sag", "k0"), ("still", 2),
        ("sag", "k5_1"), ("still", 5),
        ("sag", "k5_2"), ("still", 5),
        ("sag", "k5_3"), ("still", 6),
        ("sag", "k5_4"), ("still", 6),
        ("sag", "kg"), ("still", 5),
        ("sag", "kz"), ("still", 8, D),
        ("sag", "p1"), ("still", 6),
        ("sag", "p2"), ("still", 10, D),
        ("sag", "l1"), ("still", 10, D),
        ("teil", "schluss"),
        ("sag", "f1"), ("still", 5),
        ("sag", "f3"),
    ],
    7: [   # Pausen in Ankommen + Körper 4 statt 5 s: Zen und Ela sprechen langsamer (Version 69)
        ("teil", "ankommen"), ("still", 3),
        ("sag", "a1"), ("still", 3),
        ("sag", "a2"), ("still", 4),
        ("sag", "a3"), ("still", 4),
        ("sag", "a4"), ("still", 3),
        ("sag", "a5"), ("still", 4),
        ("sag", "b1l"), ("still", 1),
        ("teil", "seufzer"), ("seufzer", 2, 2), ("sag", "b1w1"), ("seufzer", 0, 1),
        ("teil", "seufzer_ende"),
        ("sag", "b2"), ("still", 1),
        ("teil", "takt"), ("takt", 3, 3), ("sag", "b2w"), ("takt", 0, 2),
        ("teil", "takt_ende"),
        ("sag", "b3"), ("still", 15, D),
        ("sag", "k0"), ("still", 2),
        ("sag", "k7_1"), ("still", 4),
        ("sag", "k7_2"), ("still", 4),
        ("sag", "k7_3"), ("still", 4),
        ("sag", "k7_4"), ("still", 4),
        ("sag", "k5_4"), ("still", 4),
        ("sag", "kg7"), ("still", 4),
        ("sag", "kz7"), ("still", 12, D),
        ("sag", "p1"), ("still", 6),
        ("sag", "p2"), ("still", 8),
        ("sag", "p5"), ("still", 20, D),
        ("sag", "l1"), ("still", 8),
        ("sag", "l2"), ("still", 15, D),
        ("teil", "schluss"),
        ("sag", "f0"), ("still", 6),
        ("sag", "f1"), ("still", 5),
        ("sag", "f2"), ("still", 5),
        ("sag", "f3"),
    ],
    # 10 Min: feste Pausen am Anfang, bei Freundlichkeit und Schluss gekürzt (Zen/Ela sprechen
    # langsamer); die Körperscan-Pausen bleiben bei 6–7 s.
    10: [
        ("teil", "ankommen"), ("still", 3),
        ("sag", "a1"), ("still", 3),
        ("sag", "a2"), ("still", 5),
        ("sag", "a3"), ("still", 6),
        ("sag", "a4"), ("still", 3),
        ("sag", "a5"), ("still", 5),
        ("sag", "b1l"), ("still", 1),
        ("teil", "seufzer"), ("seufzer", 2, 2), ("sag", "b1w2"), ("seufzer", 0, 2),
        ("teil", "seufzer_ende"),
        ("sag", "b2"), ("still", 1),
        ("teil", "takt"), ("takt", 3, 3), ("sag", "b2w"), ("takt", 0, 5),
        ("teil", "takt_ende"),
        ("sag", "b3"), ("still", 15, D),
        ("sag", "b4"), ("still", 15, D),
        ("sag", "k0"), ("still", 2),
        ("sag", "k10_1"), ("still", 7),
        ("sag", "k10_2"), ("still", 7),
        ("sag", "k10_3"), ("still", 6),
        ("sag", "k10_4"), ("still", 7),
        ("sag", "k10_5"), ("still", 7),
        ("sag", "k10_6"), ("still", 7),
        ("sag", "k10_7"), ("still", 7),
        ("sag", "k10_8"), ("still", 7),
        ("sag", "k10_9"), ("still", 6),
        ("sag", "kz7"), ("still", 15, D),
        ("sag", "p1"), ("still", 8),
        ("sag", "p3"), ("still", 15, D),
        ("sag", "p4"), ("still", 8),
        ("sag", "p5"), ("still", 30, D),
        ("sag", "l1"), ("still", 9),
        ("sag", "l2"), ("still", 9),
        ("sag", "l3"), ("still", 20, D),
        ("teil", "schluss"),
        ("sag", "f0"), ("still", 6),
        ("sag", "f1"), ("still", 5),
        ("sag", "f2"), ("still", 6),
        ("sag", "f3"),
    ],
}


# ---------- Varianten B und C (Version 80, Florian 25.12.2026: „Ja mach“) ----------
# „Täglich“ hatte jeden Tag denselben Wortlaut und wenig Stille. Rahmen bleibt (Ankommen → Atemübung → Mitte →
# Schluss, damit es ein Ritual bleibt), die Mitte ist eine andere. Die App wechselt reihum A → B → C.
#   A „Körper“: wie oben, mit Körperreise.
#   B „Stille“: nur 4 · 6, Ausatmen zählen bis fünf, dann lange stille Strecken – angekündigt, damit niemand
#     glaubt, der Ton sei weg.
#   C „Gutes bemerken“: Seufzer und 4 · 6, eine angenehme Stelle im Körper, ein kleiner guter Moment, nachspüren.
S.update({
    # B – Stille
    "tb1": "Setz dich so hin, dass du eine Weile nichts mehr ändern musst. Aufrecht, aber ohne Anstrengung.",
    "tb2": "Heute wird es stiller. Ich sage wenig, und dazwischen ist viel Zeit. Wenn lange nichts kommt, ist alles in Ordnung.",
    "tb3": "Spür das Gewicht des Körpers. Du musst dich nicht halten. Der Sitz trägt dich.",
    "tb4": "Zuerst der Atem. Vier ein, sechs aus. Ich zähle ein paar Runden mit.",
    "tb5": "Jetzt lass den Atem los. Er findet sein eigenes Tempo.",
    "tb6": "Zähl still beim Ausatmen. Eins. Beim nächsten Mal zwei. Bis fünf, und dann wieder von vorn.",
    "tb7": "Wenn du plötzlich bei acht bist oder gar nicht mehr weißt, wo du warst: Du hast es bemerkt. Fang einfach wieder bei eins an.",
    "tb8": "Du kannst das Zählen jetzt weglassen. Bleib einfach beim Atem.",
    "tb9": "Vielleicht ist es unruhig in dir, vielleicht ruhig. Beides darf hier sitzen.",
    "tb10": "Wo ist deine Aufmerksamkeit gerade? Hol sie ohne Vorwurf zurück, so wie man ein Kind an die Hand nimmt.",
    "tb11": "Gerade musst du nirgendwohin.",
    "tb12": "Noch ein Stück Stille. Ich melde mich, wenn es Zeit ist.",
    "tb13": "Das war die Stille für heute. Lass den Atem noch einmal tiefer werden.",
    "tb14": "Nimm ein wenig davon mit. Es reicht, wenn du heute ein einziges Mal bewusst ausatmest.",
    # C – Gutes bemerken
    "tc1": "Schön, dass du dir die Zeit nimmst. Setz dich bequem hin, und lass die Hände einfach liegen.",
    "tc3": "Lass den Atem wieder von allein gehen. Und bemerk, ob sich schon etwas verändert hat.",
    "tc4": "Such jetzt eine Stelle im Körper, die sich gut anfühlt. Oder wenigstens neutral. Vielleicht die Hände, vielleicht die Füße.",
    "tc5": "Bleib dort. Wie fühlt sich das an? Warm, weich, ruhig, schwer?",
    "tc6": "Der Kopf sucht gern nach Problemen. Das kann er gut. Heute üben wir, auch das andere zu sehen.",
    "tc7": "Denk an etwas Kleines aus den letzten Tagen, das gut war. Ein Lachen, ein Geschmack, Sonne im Gesicht.",
    "tc8": "Geh noch einmal hinein. Was hast du gesehen? Was hast du gehört?",
    "tc9": "Und wo im Körper spürst du das jetzt? Du musst es nicht größer machen. Bleib nur ein paar Atemzüge dabei.",
    "tc10": "Wenn dir nichts einfällt, ist das auch in Ordnung. Dann nimm diesen Atemzug. Er ist gerade da, und er reicht.",
    "tc11": "Gedanken kommen dazwischen, das ist normal. Geh einfach zurück zu dem, was angenehm war.",
    "tc12": "Es muss nicht alles gut sein, damit etwas gut sein darf.",
    "tc13": "Jetzt lass auch das Bild los. Nur sitzen, und spüren, was davon geblieben ist.",
    "tc14": "Bleib noch eine Weile so. Ohne Aufgabe.",
    "tc15": "Halt heute einmal kurz an, wenn etwas schön ist. Drei Sekunden reichen.",
})


def _takt(mit, allein):
    return [("teil", "takt"), ("takt", mit, mit), ("sag", "b2w"), ("takt", 0, allein), ("teil", "takt_ende")]


def _satz(k, pause, *d):
    return [("sag", k), ("still", pause, *d)]


def _b(minuten):
    """B „Stille“: wenig Sätze, die langen Stillen nehmen die Zeit auf."""
    an = [("teil", "ankommen"), ("still", 3)] + _satz("tb1", 4)
    if minuten >= 5:
        an += _satz("tb2", 4)
    if minuten >= 7:
        an += _satz("tb3", 5)
    an += _satz("a4", 4) + _satz("tb4", 1) + _takt(2 if minuten <= 5 else 3, {3: 1, 5: 2, 7: 3, 10: 5}[minuten])
    mitte = {
        3: _satz("tb5", 5) + _satz("tb6", 25, D) + _satz("tb11", 15, D),
        5: _satz("tb5", 6) + _satz("tb6", 30, D) + _satz("tb7", 35, D) + _satz("tb9", 40, D),
        7: _satz("tb5", 8) + _satz("tb6", 35, D) + _satz("tb7", 45, D) + _satz("tb8", 40, D) + _satz("tb12", 65, D),
        10: _satz("tb5", 10) + _satz("tb6", 40, D) + _satz("tb7", 60, D) + _satz("tb8", 45, D)
            + _satz("tb9", 55, D) + _satz("tb10", 50, D) + _satz("tb12", 90, D),
    }[minuten]
    ende = [("teil", "schluss")] + _satz("tb13", 7) + (_satz("tb14", 5) if minuten >= 5 else []) + [("sag", "f3")]
    return an + mitte + ende


def _c(minuten):
    """C „Gutes bemerken“: erst der Körper, dann ein kleiner guter Moment, dann nur sitzen."""
    an = [("teil", "ankommen"), ("still", 3)] + _satz("tc1", 4)
    if minuten >= 7:
        an += _satz("a2", 5)
    an += _satz("a4", 4)
    if minuten >= 5:
        an += _satz("b1", 1) + [("teil", "seufzer"), ("seufzer", 2, 2), ("teil", "seufzer_ende")]
    an += _satz("b2k", 1) + _takt(2, {3: 1, 5: 1, 7: 3, 10: 4}[minuten])
    mitte = {
        3: _satz("tc3", 6, D) + _satz("tc7", 14, D) + _satz("tc9", 18, D) + _satz("tc12", 10, D),
        5: _satz("tc3", 8, D) + _satz("tc7", 16, D) + _satz("tc8", 16, D) + _satz("tc10", 10, D) + _satz("tc9", 25, D) + _satz("tc12", 16, D),
        7: _satz("tc3", 8, D) + _satz("tc4", 12, D) + _satz("tc5", 18, D) + _satz("tc7", 18, D) + _satz("tc8", 18, D)
           + _satz("tc10", 14, D) + _satz("tc9", 28, D) + _satz("tc12", 10, D) + _satz("tc13", 35, D),
        10: _satz("tc3", 12, D) + _satz("tc4", 14, D) + _satz("tc5", 28, D) + _satz("tc6", 10) + _satz("tc7", 20, D)
            + _satz("tc8", 24, D) + _satz("tc10", 18, D) + _satz("tc9", 35, D) + _satz("tc11", 35, D)
            + _satz("tc12", 14, D) + _satz("tc13", 40, D) + _satz("tc14", 60, D),
    }[minuten]
    ende = [("teil", "schluss")] + _satz("f1", 6) + (_satz("tc15", 5) if minuten >= 5 else []) + [("sag", "f3")]
    return an + mitte + ende


TEXTE_B = {m: _b(m) for m in (3, 5, 7, 10)}
TEXTE_C = {m: _c(m) for m in (3, 5, 7, 10)}
