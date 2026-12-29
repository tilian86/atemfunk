"""Texte für „Für jetzt“ – vier kurze Meditationen für einen bestimmten Moment (Version 82, 29.12.2026).

Florian: „noch ein paar gute, fertige Meditationen einfügen, die wirklich perfekt sind“. Eine Kachel je Moment,
nicht mehrere Längen – die App hat schon viel Auswahl:
   3 Min  Anfangen        die Aufgabe, die man vor sich herschiebt: Gefühl benennen, auf den ersten Handgriff verkleinern,
                          ihn einmal vor sich sehen, nach dem Gong genau das tun (Wenn-dann-Plan nach Gollwitzer)
   5 Min  Vor dem Termin  Gespräch, Anruf, Prüfung: langes Ausatmen, Aufregung als Kraft lesen (Brooks 2014), worum es geht,
                          der erste Satz, Pausen sind erlaubt
   7 Min  Feierabend      Offenes bemerken und auf morgen legen, eine geschaffte Sache, Körper von oben nach unten loslassen
  10 Min  Freundlichkeit  die klassische Metta-Übung (jemand Liebes, du selbst, ein Fremder, jemand Schwieriges, alle),
                          in einfachem Deutsch, ohne Lehre; man muss dabei nichts fühlen
Kein Vorab-Entwurf (Regel für Atemfunk-Texte seit 26.10.2026). Einträge wie in programm_bauen.py.
"""

ZUEGE = {
    "r_ein": "Ein.",
    "r_aus": "Und langsam aus.",
}

S = {
    # schon vertont (Stärken, Täglich)
    "c3": "Zuerst ein paar ruhige Atemzüge. Vier ein, sechs aus. Ich zähle mit.",
    "b2w": "Allein weiter, im gleichen Takt.",

    # 3 Min – Anfangen
    "a1": "Da ist etwas, das du gerade vor dir herschiebst. Das kennt jeder. Wir machen jetzt nur den Anfang leichter.",
    "a2": "Stell beide Füße auf den Boden. Atme einmal tief ein, und lang wieder aus.",
    "a3": "Denk kurz an die Aufgabe. Was spürst du dabei? Vielleicht Druck im Bauch, Unlust, Müdigkeit. "
          "Das ist nur ein Gefühl. Es muss nicht erst verschwinden. Es darf einfach mitkommen.",
    "a4": "Und jetzt mach die Aufgabe klein. Nicht das Ganze, nur der allererste Handgriff. "
          "Die Datei öffnen. Das Blatt hinlegen. Die Nummer heraussuchen.",
    "a5": "Was ist dein erster Handgriff?",
    "a6": "Sieh dir zu, wie du ihn machst. Wo bist du? Was nimmst du in die Hand?",
    "a7": "Zwei Minuten reichen. Danach darfst du aufhören, oder weitermachen, wenn du schon dabei bist.",
    "a8": "Es muss nicht gut werden. Es muss nur anfangen.",
    "a9": "Noch ein ruhiger Atemzug.",
    "a10": "Gleich kommt der Gong. Dann machst du genau diesen einen Handgriff. Und nichts anderes davor.",

    # 5 Min – Vor dem Termin
    "t1": "Gleich steht etwas an. Ein Gespräch, ein Anruf, ein Termin. Diese paar Minuten gehören noch dir.",
    "t2": "Setz dich aufrecht hin, oder bleib stehen. Spür beide Füße auf dem Boden. "
          "Lass die Schultern sinken, den Kiefer locker, die Hände weich.",
    "t3": "Lass den Atem wieder von allein gehen. Vielleicht klopft dein Herz. Das ist keine Schwäche. "
          "Dein Körper stellt dir gerade Kraft bereit.",
    "t4": "Du musst nicht völlig ruhig sein, um es gut zu machen. Ein bisschen Aufregung macht wach.",
    "t5": "Frag dich: Worum geht es mir heute wirklich? Ein Satz genügt.",
    "t6": "Und jetzt erinner dich an ein Gespräch, das gut gelaufen ist. Wie du da warst. Das bist du auch heute.",
    "t7": "Stell dir den Anfang vor. Du atmest aus. Und dann sagst du deinen ersten Satz, in Ruhe.",
    "t8": "Wenn du ins Stocken kommst, mach eine Pause. Von außen wirkt sie viel kürzer, als sie sich für dich anfühlt.",
    "t9": "Du musst nicht allen gefallen. Hör gut zu, und sag, was stimmt. Das reicht.",
    "t10": "Spür noch einmal die Füße. Atme ein. Und lang aus. So, wie du jetzt bist, kannst du hineingehen.",

    # 7 Min – Feierabend
    "e1": "Der Tag war lang genug. Er darf jetzt aufhören. Setz oder leg dich so hin, wie es bequem ist.",
    "e2": "In den nächsten Minuten musst du nichts lösen.",
    "e3": "Lass den Atem wieder von allein gehen. Und lass den Tag einmal an dir vorbeiziehen, vom Aufstehen bis eben. "
          "Ganz locker, wie der Blick aus einem Zugfenster.",
    "e4": "Was ist noch offen? Lass es ruhig auftauchen. Zu jeder Sache sagst du nur: Ich habe dich gesehen. Morgen.",
    "e5": "Und wenn etwas nicht locker lässt, schreib es nachher auf. Dann merkt es sich das Papier, und du musst es nicht mehr.",
    "e6": "Jetzt das, was heute ging. Eine Sache, die du gemacht hast, obwohl sie Mühe gekostet hat. "
          "Auch wenn sie klein war.",
    "e7": "Das zählt.",
    "e8": "Dein Körper hat den ganzen Tag mitgemacht. Er darf jetzt loslassen. Die Stirn. Die Augen. Der Kiefer.",
    "e9": "Die Schultern. Die Arme. Die Hände, sie müssen nichts mehr halten.",
    "e10": "Der Rücken. Der Bauch wird weich. Die Beine werden schwer, bis hinunter in die Füße.",
    "e11": "Für eine Weile gibt es jetzt nichts zu tun. Nur atmen, und merken, wie es stiller wird.",
    "e12": "Überleg dir noch eine Kleinigkeit, auf die du dich heute Abend freust. Etwas Warmes. Musik. Ein paar Schritte an der Luft.",
    "e13": "Nimm einen tiefen Atemzug. Und beim Ausatmen lass die Arbeit dort, wo sie ist. Du hast Feierabend.",

    # 10 Min – Freundlichkeit
    "f1": "Setz dich bequem hin, und schließ die Augen, wenn du magst.",
    "f2": "Das hier ist eine sehr alte und sehr einfache Übung. Du schickst ein paar gute Wünsche los. "
          "Erst an jemanden, den du gern hast, dann an dich selbst, und dann weiter hinaus. "
          "Du musst dabei nichts Bestimmtes fühlen. Es reicht, wenn du die Sätze ernst meinst.",
    "f3": "Spür zuerst deinen Atem. Wie sich die Brust hebt, und wieder senkt.",
    "f4": "Denk jetzt an jemanden, den du gern hast, und bei dem es ganz einfach ist. Ein Mensch, oder ein Tier. "
          "Sieh ihn vor dir, so wie er schaut, wenn es ihm gut geht.",
    "f5": "Und dann wünsch ihm innerlich, langsam:",
    "w1": "Mögest du gesund sein.",
    "w2": "Mögest du dich sicher fühlen.",
    "w3": "Mögest du Freude haben.",
    "w4": "Mögest du es leicht haben.",
    "f6": "Sag die Sätze noch einmal für dich, in deinem Tempo. Und spür, was dabei in der Brust passiert. "
          "Vielleicht wird es warm. Vielleicht passiert nichts. Beides ist in Ordnung.",
    "f7": "Jetzt bist du dran. Das fällt oft schwerer. Stell dir vor, der, den du eben vor dir hattest, wünscht dir dasselbe.",
    "i1": "Möge ich gesund sein.",
    "i2": "Möge ich mich sicher fühlen.",
    "i3": "Möge ich Freude haben.",
    "i4": "Möge ich es leicht haben.",
    "f8": "Wenn etwas in dir widerspricht, macht das nichts. Lass den Satz trotzdem einen Moment stehen.",
    "f9": "Denk jetzt an jemanden, den du kaum kennst. Die Frau an der Kasse. Den Nachbarn im Treppenhaus. "
          "Auch dieser Mensch hat gute und schlechte Tage, so wie du.",
    "f10": "Und wenn du magst, nimm jemanden, über den du dich manchmal ärgerst. Nicht den schwersten Fall. "
           "Du musst nichts gutheißen und nichts vergessen. Nur für diesen Moment ist da ein Mensch mit eigenen Sorgen.",
    "w5": "Mögest du Frieden finden.",
    "f11": "Wenn das heute nicht geht, kehr einfach zu dem zurück, den du gern hast.",
    "f12": "Und jetzt mach den Kreis weit. Alle in deinem Haus. In deiner Straße. In deiner Stadt. "
           "Alle, die gerade wach sind, und alle, die schlafen.",
    "w6": "Möge es uns allen gut gehen.",
    "f13": "Lass die Sätze ausklingen. Bleib noch einen Moment sitzen, und spür, wie es jetzt in dir ist.",
    "f14": "Vielleicht gibst du einen dieser Wünsche wirklich weiter. Mit einem Blick, einem Satz, einer Nachricht.",
    "f15": "Nimm einen tiefen Atemzug. Und wenn du so weit bist, öffne langsam die Augen.",
}

D = "dehnbar"

TEXTE = {
    3: [
        ("teil", "anfang"), ("still", 1.5),
        ("sag", "a1"), ("still", 3),
        ("sag", "a2"), ("still", 9, D),
        ("sag", "a3"), ("still", 11, D),
        ("sag", "a4"), ("still", 4),
        ("sag", "a5"), ("still", 14, D),
        ("sag", "a6"), ("still", 12, D),
        ("sag", "a7"), ("still", 5, D),
        ("sag", "a8"), ("still", 6, D),
        ("sag", "a9"), ("still", 9, D),
        ("sag", "a10"),
    ],
    5: [
        ("teil", "ankommen"), ("still", 2),
        ("sag", "t1"), ("still", 3),
        ("sag", "t2"), ("still", 6, D),
        ("sag", "c3"), ("still", 1),
        ("teil", "takt"), ("takt", 3, 3), ("sag", "b2w"), ("takt", 0, 3),
        ("teil", "takt_ende"),
        ("sag", "t3"), ("still", 8, D),
        ("sag", "t4"), ("still", 8, D),
        ("sag", "t5"), ("still", 17, D),
        ("sag", "t6"), ("still", 17, D),
        ("sag", "t7"), ("still", 14, D),
        ("sag", "t8"), ("still", 8, D),
        ("sag", "t9"), ("still", 9, D),
        ("sag", "t10"),
    ],
    7: [
        ("teil", "ankommen"), ("still", 2),
        ("sag", "e1"), ("still", 5),
        ("sag", "e2"), ("still", 5),
        ("sag", "c3"), ("still", 1),
        ("teil", "takt"), ("takt", 3, 3), ("sag", "b2w"), ("takt", 0, 3),
        ("teil", "takt_ende"),
        ("sag", "e3"), ("still", 22, D),
        ("sag", "e4"), ("still", 26, D),
        ("sag", "e5"), ("still", 9, D),
        ("sag", "e6"), ("still", 18, D),
        ("sag", "e7"), ("still", 7, D),
        ("sag", "e8"), ("still", 11, D),
        ("sag", "e9"), ("still", 12, D),
        ("sag", "e10"), ("still", 16, D),
        ("sag", "e11"), ("still", 38, D),
        ("sag", "e12"), ("still", 13, D),
        ("sag", "e13"),
    ],
    10: [
        ("teil", "anfang"), ("still", 2),
        ("sag", "f1"), ("still", 5),
        ("sag", "f2"), ("still", 5),
        ("sag", "f3"), ("still", 20, D),
        ("sag", "f4"), ("still", 13, D),
        ("sag", "f5"), ("still", 2),
        ("sag", "w1"), ("still", 8, D),
        ("sag", "w2"), ("still", 8, D),
        ("sag", "w3"), ("still", 8, D),
        ("sag", "w4"), ("still", 9, D),
        ("sag", "f6"), ("still", 28, D),
        ("sag", "f7"), ("still", 9, D),
        ("sag", "i1"), ("still", 9, D),
        ("sag", "i2"), ("still", 9, D),
        ("sag", "i3"), ("still", 9, D),
        ("sag", "i4"), ("still", 9, D),
        ("sag", "f8"), ("still", 24, D),
        ("sag", "f9"), ("still", 9, D),
        ("sag", "w1"), ("still", 8, D),
        ("sag", "w4"), ("still", 16, D),
        ("sag", "f10"), ("still", 9, D),
        ("sag", "w5"), ("still", 9, D),
        ("sag", "f11"), ("still", 18, D),
        ("sag", "f12"), ("still", 7, D),
        ("sag", "w6"), ("still", 28, D),
        ("sag", "f13"), ("still", 28, D),
        ("sag", "f14"), ("still", 10, D),
        ("sag", "f15"),
    ],
}
