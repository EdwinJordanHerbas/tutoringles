#!/usr/bin/env python3
"""TutorIngles — tools/contenido/palacio.py

El palacio de la memoria en papel (A4): una página que explica el método, con
ejemplos y las plantillas de la app, y planos en blanco para rellenar a boli
(10 sitios por plano). Lo mismo que la sección PALACIO de la app.

    python3 tools/contenido/palacio.py [salida.pdf] [--planos 6]

Las plantillas y los ejemplos salen de lib/palacio.js (con node), para que el
papel y la app digan lo mismo.
"""
import json, os, subprocess, sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
sys.path.insert(0, os.path.dirname(__file__))
import libro  # fuentes S, SB, SI, M y la paleta

RAIZ = os.path.join(os.path.dirname(__file__), '..', '..')
W, H = A4
M = 15 * mm
TINTA, GRIS, AZUL, ROJO = libro.TINTA, colors.HexColor('#6B7785'), libro.COLOR['en'], libro.COLOR['de']
AMBAR, VERDE = colors.HexColor('#C27803'), colors.HexColor('#2F7D57')
FONDO = {AZUL: libro.FONDO['en'], ROJO: libro.FONDO['de'], AMBAR: colors.HexColor('#FCF0D9'),
         VERDE: colors.HexColor('#E2F2E9'), TINTA: colors.HexColor('#ECEEF1')}


def datos():
    js = "const p=require('./lib/palacio');console.log(JSON.stringify({plantillas:p.PLANTILLAS,guia:p.GUIA,ejemplos:p.EJEMPLOS}))"
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=RAIZ))


def banda(c):
    # dentro de los márgenes, no a sangre: la impresora de casa no llega al borde
    c.setFillColor(AZUL); c.rect(M, H - 9 * mm, W / 2 - M, 2 * mm, fill=1, stroke=0)
    c.setFillColor(ROJO); c.rect(W / 2, H - 9 * mm, W / 2 - M, 2 * mm, fill=1, stroke=0)
    c.setFillColor(colors.black)


def pie(c, txt):
    banda(c)
    c.setFont('SI', 7); c.setFillColor(GRIS); c.drawCentredString(W / 2, 8 * mm, txt); c.setFillColor(colors.black)


def titulo(c, y, txt, color=AZUL, t=10.5):
    c.setFillColor(FONDO[color]); c.rect(M, y - 1.8 * mm, W - 2 * M, 6 * mm, fill=1, stroke=0)
    c.setFillColor(color); c.rect(M, y - 1.8 * mm, 1.5 * mm, 6 * mm, fill=1, stroke=0)
    c.setFont('SB', t); c.setFillColor(TINTA); c.drawString(M + 4 * mm, y, txt); c.setFillColor(colors.black)
    return y - 5 * mm


def parrafo(c, html, x, y, ancho, t=9.2, fuente='S', color=TINTA):
    p = Paragraph(html, ParagraphStyle('p', fontName=fuente, fontSize=t, leading=t * 1.35, textColor=color))
    _, h = p.wrap(ancho, 999)
    p.drawOn(c, x, y - h)
    return y - h


def guia(c, d):
    y = H - M - 6 * mm
    c.setFont('SB', 22); c.setFillColor(AZUL); c.drawString(M, y, 'El palacio de la memoria'); y -= 7 * mm
    y = parrafo(c, 'Guardas cada palabra en un sitio de un recorrido que ya conoces. Al recorrerlo de cabeza, '
                   'cada sitio te devuelve su palabra. Es lo mismo que la sección PALACIO de TutorInglés: '
                   'lo que apuntes aquí, pásalo allí y te lo repasa.', M, y, W - 2 * M, t=10, color=GRIS) - 6 * mm
    y = titulo(c, y, 'Cómo se hace, en cuatro pasos')
    for i, g in enumerate(d['guia'], 1):
        c.setFillColor(AZUL); c.circle(M + 3.5 * mm, y - 2.2 * mm, 3 * mm, fill=1, stroke=0)
        c.setFillColor(colors.white); c.setFont('SB', 9); c.drawCentredString(M + 3.5 * mm, y - 3.3 * mm, str(i))
        y = parrafo(c, f'<b>{libro.x(g["titulo"])}.</b> {libro.x(g["texto"])}', M + 10 * mm, y, W - 2 * M - 10 * mm) - 3 * mm
    y -= 2 * mm
    y = titulo(c, y, 'Dos ejemplos en el mismo sitio: el fregadero', color=AMBAR)
    for e in d['ejemplos']:
        col = ROJO if e['lang'] == 'de' else AZUL
        c.setFillColor(FONDO[col]); alto = 17 * mm
        c.roundRect(M, y - alto, W - 2 * M, alto, 2 * mm, fill=1, stroke=0)
        c.setFillColor(col); c.setFont('SB', 7); c.drawString(M + 3 * mm, y - 5 * mm, 'EN' if e['lang'] == 'en' else 'DE')
        c.setFillColor(TINTA); c.setFont('SB', 11); c.drawString(M + 11 * mm, y - 5 * mm, e['palabra'])
        c.setFont('M', 9.5); c.setFillColor(col)
        c.drawString(M + 11 * mm + c.stringWidth(e['palabra'], 'SB', 11) + 4 * mm, y - 5 * mm, e['figurada'])
        c.setFillColor(GRIS); c.setFont('S', 9); c.drawRightString(W - M - 3 * mm, y - 5 * mm, '= ' + e['significado'])
        parrafo(c, f'Gancho: <b>«{libro.x(e["clave"])}»</b>. <i>{libro.x(e["imagen"])}</i>', M + 11 * mm, y - 7.5 * mm,
                W - 2 * M - 14 * mm, t=9)
        y -= alto + 3 * mm
    c.setFont('SI', 7.5); c.setFillColor(GRIS)
    c.drawString(M, y, '* El alemán lo ha escrito una IA: si puedes, que lo mire un compañero nativo.'); y -= 7 * mm
    y = titulo(c, y, 'Lo que te recomiendo', color=VERDE)
    for t in ('<b>Un palacio por tema</b>: la casa para la cocina, la oficina para el banco y los papeles, '
              'el bloque para el día a día. Así no se mezclan.',
              '<b>Unos 10 sitios</b>, siempre en el mismo orden, de la puerta hacia dentro. Cuando llenes uno, sigue en el siguiente piso.',
              '<b>Una o dos palabras por sitio</b>, no más. Mejor 10 bien puestas que 30 a medias.',
              '<b>Cada noche, un recorrido de cabeza en voz alta</b> (15 minutos). El día libre, todos los palacios. '
              'Lo que no salga, al repaso del día siguiente.'):
        y = parrafo(c, '• ' + t, M + 2 * mm, y, W - 2 * M - 2 * mm) - 2 * mm
    y -= 3 * mm
    y = titulo(c, y, 'Para empezar: sitios que ya tienes en la cabeza', color=TINTA)
    ancho = (W - 2 * M - 4 * mm) / 2
    yy = [y, y]
    for i, p in enumerate(d['plantillas']):
        k = i % 2
        x0 = M + k * (ancho + 4 * mm)
        yy[k] = parrafo(c, f'<b>{libro.x(p["nombre"])}</b> · ' + ' → '.join(libro.x(l) for l in p['lugares']),
                        x0, yy[k], ancho, t=8) - 3 * mm
    pie(c, 'Palacio de la memoria · Tirol')
    c.showPage()


def plano(c, n, total):
    y = H - M - 6 * mm
    c.setFont('SB', 15); c.setFillColor(AZUL); c.drawString(M, y, 'Mi palacio:')
    c.setStrokeColor(GRIS); c.setLineWidth(0.5); c.line(M + 35 * mm, y - 1 * mm, W - M - 55 * mm, y - 1 * mm)
    c.setFont('S', 9); c.setFillColor(TINTA); c.drawString(W - M - 50 * mm, y, 'Tema:')
    c.line(W - M - 38 * mm, y - 1 * mm, W - M, y - 1 * mm)
    y -= 6 * mm
    c.setFont('SI', 8); c.setFillColor(GRIS)
    c.drawString(M, y, 'Escribe primero los 10 sitios en orden. Luego, una o dos palabras por sitio, con cómo suena, el gancho y la imagen.')
    y -= 6 * mm
    cols = [('Sitio', 38 * mm), ('Palabra (EN / DE)', 38 * mm), ('Cómo suena', 30 * mm), ('Gancho e imagen', None)]
    x = M + 10 * mm
    xs = []
    for _, w in cols:
        xs.append(x); x += w or 0
    c.setFillColor(TINTA); c.rect(M, y - 5.5 * mm, W - 2 * M, 7 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white); c.setFont('SB', 8.5)
    for (et, _), x0 in zip(cols, xs):
        c.drawString(x0 + 1.5 * mm, y - 3 * mm, et)
    y -= 5.5 * mm
    alto = (y - 16 * mm) / 10
    for i in range(10):
        y0 = y - (i + 1) * alto
        if i % 2 == 0:
            c.setFillColor(colors.HexColor('#F5F8FC')); c.rect(M, y0, W - 2 * M, alto, fill=1, stroke=0)
        # el camino: puntos unidos por una línea
        cx, cy = M + 5 * mm, y0 + alto / 2
        if i < 9:
            c.setStrokeColor(AZUL); c.setLineWidth(1.2); c.line(cx, cy, cx, cy - alto)
        c.setFillColor(AZUL); c.circle(cx, cy, 3.4 * mm, fill=1, stroke=0)
        c.setFillColor(colors.white); c.setFont('SB', 9); c.drawCentredString(cx, cy - 1.1 * mm, str(i + 1))
        # dos renglones por fila: dos palabras como mucho
        c.setStrokeColor(colors.HexColor('#C9D1DA')); c.setLineWidth(0.4)
        for k in (1, 2):
            yl = y0 + alto * (1 - k / 2.6)
            c.line(xs[1] + 1 * mm, yl, W - M, yl)
        c.line(xs[0] + 1 * mm, y0 + alto * 0.35, xs[1] - 2 * mm, y0 + alto * 0.35)
        for x0 in xs[1:]:
            c.line(x0, y0 + 1.5 * mm, x0, y0 + alto - 1.5 * mm)
        c.setStrokeColor(colors.HexColor('#D5DAE0')); c.line(M, y0, W - M, y0)
    c.setFont('S', 8); c.setFillColor(TINTA)
    yb = 13 * mm
    c.drawString(M, yb, 'Recorridos (marca uno por noche):')
    for i in range(14):
        c.setLineWidth(0.6); c.setStrokeColor(TINTA); c.rect(M + 52 * mm + i * 5.5 * mm, yb - 0.6 * mm, 3.6 * mm, 3.6 * mm)
    pie(c, f'Palacio de la memoria · plano {n} de {total}')
    c.showPage()


if __name__ == '__main__':
    a = sys.argv[1:]
    planos = 6
    if '--planos' in a:
        i = a.index('--planos'); planos = int(a[i + 1]); del a[i:i + 2]
    salida = a[0] if a else 'salidas/tirol-palacio-A4.pdf'
    os.makedirs(os.path.dirname(salida) or '.', exist_ok=True)
    c = canvas.Canvas(salida, pagesize=A4)
    c.setTitle('El palacio de la memoria · Tirol')
    guia(c, datos())
    for n in range(1, planos + 1):
        plano(c, n, planos)
    c.save()
    print('hecho:', salida)
