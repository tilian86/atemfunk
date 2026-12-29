#!/usr/bin/env python3
"""Baut „Für jetzt“ audio/prog/anlass/{3,5,7,10}-1.mp3 aus anlass_texte.py — Bella, Zen, Ela, Elion — mit dem Gerüst aus
programm_bauen.py. 3 = Anfangen, 5 = Vor dem Termin, 7 = Feierabend, 10 = Freundlichkeit (jede Länge ist eine eigene Meditation).
Am Ende druckt das Skript PROG_ATEM für index.html.

Aufruf: python3 tools/anlass_bauen.py [3 5 7 10] [--zeichen] [--schaetzen] [--stimmen w,zen,ela,eli]
"""
import os, sys

sys.path.insert(0, os.path.dirname(__file__))
import programm_bauen as pb
from anlass_texte import S, ZUEGE, TEXTE

pb.S, pb.ZUEGE, pb.TEXTE, pb.NAME = S, ZUEGE, TEXTE, "anlass"
pb.FASSUNG = "-1"          # index.html PROG_FASSUNG.anlass

if __name__ == "__main__":
    pb.main()
