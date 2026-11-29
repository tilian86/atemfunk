# -*- coding: utf-8 -*-
"""Achtsamkeitskarte „Notbremse“ (A5 hoch) mit QR-Code zur geführten Fassung in Atemfunk."""
import sys
from reportlab.lib.pagesizes import A5
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

ZIEL = sys.argv[1]
URL = "https://tilian86.github.io/atemfunk/?prog=notbremse-3"

def schrift(name, pfad, idx):
    pdfmetrics.registerFont(TTFont(name, pfad, subfontIndex=idx))
AV = "/System/Library/Fonts/Avenir Next.ttc"
from fontTools.ttLib import TTCollection  # nur zum Finden der Schnitte
namen = {}
for i, f in enumerate(TTCollection(AV).fonts):
    namen[f["name"].getDebugName(4)] = i
schrift("N", AV, namen["Avenir Next Regular"]); schrift("M", AV, namen["Avenir Next Medium"])
schrift("B", AV, namen["Avenir Next Demi Bold"]); schrift("H", AV, namen["Avenir Next Bold"])
pdfmetrics.registerFontFamily("N", normal="N", bold="B", italic="N", boldItalic="B")

W, H = A5
NACHT, TINTE, GRAU = HexColor("#1d2a44"), HexColor("#22304d"), HexColor("#5d6880")
KORALLE, SAND, LINIE = HexColor("#e2725b"), HexColor("#f6f1ea"), HexColor("#e3dccf")
c = canvas.Canvas(ZIEL, pagesize=A5)
c.setTitle("Notbremse – Achtsamkeitsübung"); c.setAuthor("Florian")

# Kopf
kopf = 47 * mm
c.setFillColor(NACHT); c.rect(0, H - kopf, W, kopf, stroke=0, fill=1)
c.setFillColor(KORALLE); c.rect(0, H - kopf - 1.6 * mm, W, 1.6 * mm, stroke=0, fill=1)
x0 = 14 * mm
c.setFillColor(HexColor("#f3b8a9")); c.setFont("B", 8.5)
c.drawString(x0, H - 13 * mm, "ACHTSAMKEIT FÜR DEN ERNSTFALL", charSpace=1.6)
c.setFillColor(white); c.setFont("H", 34); c.drawString(x0, H - 27.5 * mm, "Notbremse")
c.setFont("M", 11.5); c.setFillColor(HexColor("#dfe6f3"))
c.drawString(x0, H - 35.6 * mm, "3 Minuten, wenn du auf hundert bist –")
c.drawString(x0, H - 41 * mm, "bei Wut oder Überreizung.")

# Schritte
st = ParagraphStyle("s", fontName="N", fontSize=10.4, leading=14, textColor=TINTE)
schritte = [
    ("Drücken.", "Füße fest in den Boden, Handflächen fest gegeneinander. Halten – loslassen. Zweimal."),
    ("Seufzer-Atmung.", "Durch die Nase ein, oben noch ein kleiner Zug drauf, dann lang durch den Mund aus. Etwa eine Minute."),
    ("Benennen.", "Sag innerlich: „Das ist Wut.“ Oder: „Das ist gerade zu viel.“ Nur benennen, nicht wegmachen."),
    ("Ruhig atmen.", "Durch die Nase, das Ausatmen länger als das Einatmen – etwa 4 ein, 6 aus."),
    ("Einschätzen.", "Wo stehst du jetzt zwischen 0 und 100? Es muss nicht null sein. Ein gutes Stück runter reicht – sonst eine zweite Runde."),
]
y = H - kopf - 11 * mm
tx, tb = x0 + 13 * mm, W - x0 - 13 * mm - x0
for i, (fett, text) in enumerate(schritte, 1):
    p = Paragraph(f'<font name="B" color="#1d2a44">{fett}</font> {text}', st)
    _, ph = p.wrap(tb, 100 * mm)
    c.setFillColor(KORALLE); c.circle(x0 + 4.2 * mm, y - 4.0 * mm, 4.2 * mm, stroke=0, fill=1)
    c.setFillColor(white); c.setFont("H", 11.5); c.drawCentredString(x0 + 4.2 * mm, y - 5.45 * mm, str(i))
    p.drawOn(c, tx, y - ph + 0.4 * mm)
    y -= max(ph, 9 * mm) + 4.6 * mm

# Merksatz
ms = ParagraphStyle("m", fontName="M", fontSize=9.8, leading=13.4, textColor=GRAU)
p = Paragraph("Wer auf hundert ist, kann nicht still sitzen. Darum erst Druck ablassen, dann atmen. "
              "In diesen drei Minuten musst du nichts sagen, nichts schreiben und nichts entscheiden.", ms)
_, ph = p.wrap(W - 2 * x0, 40 * mm); y -= 1.5 * mm; p.drawOn(c, x0, y - ph); y -= ph

# Kasten mit QR-Code
kh, ku = 40 * mm, 11.5 * mm
c.setFillColor(SAND); c.setStrokeColor(LINIE); c.setLineWidth(0.6)
c.roundRect(x0, ku, W - 2 * x0, kh, 3.2 * mm, stroke=1, fill=1)
qr = QrCodeWidget(URL, barLevel="M", barBorder=2)
b = qr.getBounds(); kante = 29.5 * mm
d = Drawing(kante, kante, transform=[kante / (b[2] - b[0]), 0, 0, kante / (b[3] - b[1]), 0, 0]); d.add(qr)
c.setFillColor(white); c.roundRect(x0 + 3.5 * mm, ku + (kh - kante) / 2 - 0.5 * mm, kante + 1 * mm, kante + 1 * mm, 1.5 * mm, stroke=0, fill=1)
renderPDF.draw(d, c, x0 + 4 * mm, ku + (kh - kante) / 2)
qx = x0 + kante + 10 * mm
c.setFillColor(NACHT); c.setFont("B", 11.5); c.drawString(qx, ku + kh - 8.5 * mm, "Zum Anhören")
qs = ParagraphStyle("q", fontName="N", fontSize=9.6, leading=13, textColor=TINTE)
p = Paragraph("Die Notbremse gibt es auch geführt, mit Stimme: in Atemfunk, meiner kleinen Meditations-App. "
              "Code scannen und den Startknopf antippen. Kostenlos, ohne Anmeldung.", qs)
_, ph = p.wrap(W - x0 - qx - 4 * mm, 30 * mm); p.drawOn(c, qx, ku + kh - 11 * mm - ph)
c.setFont("M", 8.2); c.setFillColor(GRAU); c.drawString(qx, ku + 4.2 * mm, "tilian86.github.io/atemfunk")

c.setFont("M", 8.6); c.setFillColor(GRAU); c.drawCentredString(W / 2, 5.2 * mm, "Lieblingsübung von Florian")
c.showPage(); c.save()
print("y nach Merksatz (mm):", round(y / mm, 1), "· Kasten-Oberkante (mm):", round((ku + kh) / mm, 1))
