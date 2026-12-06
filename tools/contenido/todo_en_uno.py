#!/usr/bin/env python3
"""TutorIngles — tools/contenido/todo_en_uno.py

Lo imprimible en dos PDF A4, cada uno con su portada e índice:
  · tirol-vocabulario-A4.pdf: chuleta (para recortar), capítulo 1 y capítulo 2.
  · tirol-agenda-A4.pdf: la agenda de diciembre a marzo (las páginas A5 se amplían a A4).
Cada parte empieza en página impar, para que a doble cara ninguna comparta hoja con la anterior.

    python3 tools/contenido/todo_en_uno.py [salidas]
Antes: libro.py capitulo 1 y 2, libro.py chuleta y agenda.py 2026-12 2027-03.
"""
import io, os, sys
from pypdf import PdfReader, PdfWriter, Transformation, PageObject
from reportlab.lib.pagesizes import A4, A6
from reportlab.pdfgen import canvas
sys.path.insert(0, os.path.dirname(__file__))
import libro  # registra las fuentes

W, H = A4
sal = sys.argv[1] if len(sys.argv) > 1 else 'salidas'
L, AG = f'{sal}/libro', f'{sal}/agenda'

def a4(p):
    """Una página A5 o A6 ampliada a A4."""
    w, h = float(p.mediabox.width), float(p.mediabox.height)
    if round(w) == round(W) and round(h) == round(H):
        return p
    k = min(W / w, H / h)
    hoja = PageObject.create_blank_page(width=W, height=H)
    hoja.merge_transformed_page(p, Transformation().scale(k, k).translate((W - w * k) / 2, (H - h * k) / 2))
    return hoja

def chuleta_4():
    """Las páginas de la chuleta A6, cuatro distintas por hoja, para recortar."""
    r = PdfReader(f'{L}/chuleta-cocina-A6.pdf')
    w6, h6 = A6
    hojas = []
    for i in range(0, len(r.pages), 4):
        hoja = PageObject.create_blank_page(width=W, height=H)
        for j, p in enumerate(r.pages[i:i + 4]):
            hoja.merge_transformed_page(p, Transformation().translate((j % 2) * w6, (1 - j // 2) * h6))
        hojas.append(hoja)
    return hojas

from reportlab.lib import colors
AZUL, ROJO, GRIS = colors.HexColor('#2563A8'), colors.HexColor('#B23A3A'), colors.HexColor('#6B7785')

def portada(titulo, sub, partes, inicio, total, consejos):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setFillColor(AZUL); c.rect(0, H - 14, W / 2, 14, stroke=0, fill=1)
    c.setFillColor(ROJO); c.rect(W / 2, H - 14, W / 2, 14, stroke=0, fill=1)
    c.setFillColor(colors.HexColor('#1F2933'))
    y = H - 150
    c.setFont('SB', 30); c.drawString(60, y, titulo); y -= 30
    c.setFont('S', 13); c.setFillColor(GRIS); c.drawString(60, y, sub); y -= 60
    c.setFillColor(colors.HexColor('#1F2933'))
    c.setFont('SB', 12); c.drawString(60, y, 'Qué hay y en qué página'); y -= 8
    for (t, ps), ini in zip(partes, inicio):
        y -= 24
        c.setStrokeColor(colors.HexColor('#D5DAE0')); c.line(60, y - 7, W - 60, y - 7)
        c.setFont('S', 11.5); c.drawString(60, y, t)
        c.setFont('SB', 11.5); c.drawRightString(W - 60, y, f'{ini}–{ini + len(ps) - 1}')
    y -= 50
    c.setFillColor(colors.HexColor('#E3EEF9')); c.rect(50, y - 16 * len(consejos) + 4, W - 100, 16 * len(consejos) + 18, stroke=0, fill=1)
    c.setFillColor(AZUL); c.rect(50, y - 16 * len(consejos) + 4, 4, 16 * len(consejos) + 18, stroke=0, fill=1)
    c.setFillColor(colors.HexColor('#1F2933')); c.setFont('S', 10)
    for l in consejos:
        c.drawString(66, y, l); y -= 16
    c.setFont('SI', 8); c.setFillColor(GRIS)
    c.drawString(60, 50, f'{total} páginas.' + (' Lo alemán con * aún no lo ha revisado un nativo.' if 'Vocabulario' in titulo else ''))
    c.showPage(); c.save()
    return PdfReader(io.BytesIO(buf.getvalue())).pages[0]

def libro_pdf(fich, titulo, sub, partes, consejos):
    inicio, pag = [], 3
    for _, ps in partes:
        inicio.append(pag)
        pag += len(ps) + (len(ps) % 2)
    total = pag - 1
    out = PdfWriter()
    out.add_page(portada(titulo, sub, partes, inicio, total, [l % {'fin1': inicio[1] - 1, 'fin2': inicio[2] - 1 if len(inicio) > 2 else total} if '%(' in l else l for l in consejos]))
    out.add_blank_page(width=W, height=H)
    for _, ps in partes:
        for p in ps:
            out.add_page(p)
        if len(ps) % 2:
            out.add_blank_page(width=W, height=H)
    with open(fich, 'wb') as fh:
        out.write(fh)
    print(fich, len(out.pages), 'páginas', inicio)

libro_pdf(f'{sal}/tirol-vocabulario-A4.pdf', 'Vocabulario del Tirol', 'Inglés y alemán para el trabajo y la vida diaria', [
    ('Chuleta de bolsillo (recorta las tarjetas)', chuleta_4()),
    ('Capítulo 1: la cocina', [a4(p) for p in PdfReader(f'{L}/cap1-A4.pdf').pages]),
    ('Capítulo 2: vida diaria en Austria', [a4(p) for p in PdfReader(f'{L}/cap2-A4.pdf').pages]),
], ['Imprime en A4, a doble cara y en blanco y negro.',
    'La chuleta: recorta las tarjetas y llévalas en el bolsillo del delantal.',
    'Cada capítulo: vocabulario con su pronunciación, diálogos, ejercicios y soluciones al final.',
    'Para irte, basta con las páginas 1 a %(fin2)d (chuleta y capítulo 1).'])

libro_pdf(f'{sal}/tirol-agenda-A4.pdf', 'Agenda de estudio', 'Diciembre 2026 a marzo 2027 · para rellenar a boli', [
    ('Diciembre 2026', [a4(p) for p in PdfReader(f'{AG}/agenda-2026-12-A5.pdf').pages]),
    ('Enero 2027', [a4(p) for p in PdfReader(f'{AG}/agenda-2027-01-A5.pdf').pages]),
    ('Febrero 2027', [a4(p) for p in PdfReader(f'{AG}/agenda-2027-02-A5.pdf').pages]),
    ('Marzo 2027', [a4(p) for p in PdfReader(f'{AG}/agenda-2027-03-A5.pdf').pages]),
], ['Imprime en A4, a doble cara. Puedes imprimir mes a mes: elige «Páginas» en la impresora.',
    'Cada día, una página, en 5 minutos antes de dormir.',
    'Cada domingo, la revisión de la semana; al final de cada mes, el cierre.',
    'Para irte, basta con diciembre: páginas 1 a %(fin1)d.'])
