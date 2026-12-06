#!/usr/bin/env python3
"""TutorIngles — tools/contenido/todo_en_uno.py

Junta todo lo imprimible en un solo PDF A4, en el orden en que se usa: índice, chuleta (para
recortar), capítulo 1, agenda de diciembre, capítulo 2 y agenda de enero a marzo. Las páginas
A5 de la agenda se amplían a A4 (más sitio para escribir). Cada parte empieza en página impar,
para que al imprimir a doble cara ninguna comparta hoja con la anterior.

    python3 tools/contenido/todo_en_uno.py [salidas] → salidas/tirol-todo-en-uno-A4.pdf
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

partes = [
    ('Chuleta de bolsillo (recorta las tarjetas)', chuleta_4()),
    ('Capítulo 1: la cocina', [a4(p) for p in PdfReader(f'{L}/cap1-A4.pdf').pages]),
    ('Agenda de diciembre 2026', [a4(p) for p in PdfReader(f'{AG}/agenda-2026-12-A5.pdf').pages]),
    ('Capítulo 2: vida diaria en Austria', [a4(p) for p in PdfReader(f'{L}/cap2-A4.pdf').pages]),
    ('Agenda de enero 2027', [a4(p) for p in PdfReader(f'{AG}/agenda-2027-01-A5.pdf').pages]),
    ('Agenda de febrero 2027', [a4(p) for p in PdfReader(f'{AG}/agenda-2027-02-A5.pdf').pages]),
    ('Agenda de marzo 2027', [a4(p) for p in PdfReader(f'{AG}/agenda-2027-03-A5.pdf').pages]),
]

# Páginas: índice (1) + hueco hasta impar, y cada parte empieza en impar.
inicio, pag = [], 3
for _, ps in partes:
    inicio.append(pag)
    pag += len(ps) + (len(ps) % 2)
total = pag - 1

buf = io.BytesIO()
c = canvas.Canvas(buf, pagesize=A4)
y = H - 70
c.setFont('SB', 22); c.drawString(60, y, 'Tirol: todo para imprimir'); y -= 26
c.setFont('S', 11); c.drawString(60, y, 'Inglés y alemán · diciembre 2026 a marzo 2027'); y -= 40
c.setFont('SB', 12); c.drawString(60, y, 'Qué hay y en qué página'); y -= 22
for (t, ps), ini in zip(partes, inicio):
    c.setFont('S', 11); c.drawString(70, y, t)
    c.drawRightString(W - 60, y, f'págs. {ini}–{ini + len(ps) - 1}'); y -= 20
y -= 20
consejos = [
    'Imprime en A4, a doble cara y en blanco y negro.',
    'No hace falta imprimirlo todo de golpe: en la impresora elige «Páginas» y pon el',
    'rango de la tabla. Para empezar basta con las páginas 1 a %d (hasta diciembre).' % (inicio[3] - 1),
    'La chuleta: recorta las tarjetas y llévalas en el bolsillo del delantal.',
    'La agenda: una página por día, una revisión cada domingo y el cierre de cada mes.',
    'Las páginas en blanco están puestas a propósito, para que cada parte empiece en hoja nueva.',
]
c.setFont('S', 10)
for l in consejos:
    c.drawString(60, y, l); y -= 16
c.setFont('SI', 8); c.drawString(60, 50, f'{total} páginas en total. Lo alemán con * aún no lo ha revisado un nativo.')
c.showPage(); c.save()

out = PdfWriter()
out.add_page(PdfReader(io.BytesIO(buf.getvalue())).pages[0])
out.add_blank_page(width=W, height=H)
for _, ps in partes:
    for p in ps:
        out.add_page(p)
    if len(ps) % 2:
        out.add_blank_page(width=W, height=H)
fich = f'{sal}/tirol-todo-en-uno-A4.pdf'
with open(fich, 'wb') as fh:
    out.write(fh)
print(fich, len(out.pages), 'páginas', list(zip([t for t, _ in partes], inicio)))
