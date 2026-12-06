#!/usr/bin/env python3
"""TutorIngles — tools/contenido/agenda.py

Agenda de estudio para rellenar a boli: una página por día, una revisión por semana y una
página de metas y otra de cierre por mes. Sale en A5 y en cuadernillo (A4 apaisado, a doble
cara, se dobla y se grapa), un fichero por mes para imprimir mes a mes.

    python3 tools/contenido/agenda.py 2026-12 [hasta 2027-03] [--desde 2026-12-10] [--hitos FICHERO] [salida]

Los hitos y las metas salen de contenido/agenda/. --hitos añade otro fichero con el mismo
formato que NO va al repo (lo personal: el repo es público).
"""
import csv, os, sys, datetime as dt
from reportlab.lib.pagesizes import A5
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
sys.path.insert(0, os.path.dirname(__file__))
import libro  # registra las fuentes S, SB, SI, M y trae cuadernillo()

RAIZ = os.path.join(os.path.dirname(__file__), '..', '..', 'contenido', 'agenda')
W, H = A5
M = 10 * mm
GRIS = colors.Color(0.55, 0.55, 0.55)
CLARO = colors.Color(0.9, 0.9, 0.9)
DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
         'septiembre', 'octubre', 'noviembre', 'diciembre']
LLEGADA = dt.date(2026, 12, 10)

def leer(f):
    with open(f, encoding='utf8') as fh:
        return list(csv.DictReader(fh, delimiter='\t', quoting=csv.QUOTE_NONE))

def corta(d):
    return f'{d.day} {MESES[d.month - 1][:3]}'

# ── piezas de dibujo ──
def titulo(c, y, txt, t=8.5):
    c.setFont('SB', t); c.setFillColor(colors.black); c.drawString(M, y, txt)
    return y - 1.2 * mm

def lineas(c, y, n, paso=6.3 * mm, x0=M, x1=None):
    x1 = x1 or W - M
    c.setStrokeColor(GRIS); c.setLineWidth(0.35)
    for _ in range(n):
        y -= paso
        c.line(x0, y, x1, y)
    c.setStrokeColor(colors.black)
    return y

def caja(c, x, y, lado=3 * mm):
    c.setLineWidth(0.6); c.rect(x, y, lado, lado)

def escala(c, x, y, etiqueta, izq, der):
    c.setFont('S', 7.5); c.drawString(x, y, etiqueta)
    x += c.stringWidth(etiqueta, 'S', 7.5) + 2 * mm
    c.setFont('SI', 6); c.drawString(x, y, izq); x += c.stringWidth(izq, 'SI', 6) + 1.5 * mm
    for i in range(1, 6):
        c.setLineWidth(0.6); c.circle(x + 2 * mm, y + 1.1 * mm, 1.9 * mm)
        c.setFont('S', 5.5); c.drawCentredString(x + 2 * mm, y + 0.4 * mm, str(i))
        x += 5 * mm
    c.setFont('SI', 6); c.drawString(x + 0.5 * mm, y, der)

def parrafo(c, txt, x, y, ancho, t=7.5, fuente='S'):
    p = Paragraph(txt, ParagraphStyle('p', fontName=fuente, fontSize=t, leading=t * 1.3))
    _, h = p.wrap(ancho, 999)
    p.drawOn(c, x, y - h)
    return y - h

def pie(c, txt):
    c.setFont('SI', 6); c.setFillColor(GRIS)
    c.drawCentredString(W / 2, 6 * mm, txt); c.setFillColor(colors.black)

# ── páginas ──
def portada(c, mes):
    a, m = mes
    c.setFont('SB', 22); c.drawCentredString(W / 2, H * 0.62, MESES[m - 1].capitalize() + f' {a}')
    c.setFont('S', 11); c.drawCentredString(W / 2, H * 0.62 - 10 * mm, 'Agenda de estudio · Tirol')
    c.setFont('SI', 8); c.drawCentredString(W / 2, H * 0.62 - 17 * mm, 'Trabajo e idiomas: inglés para HOK, alemán para vivir.')
    c.showPage()

def como_usar(c):
    y = H - M - 4 * mm
    c.setFont('SB', 13); c.drawString(M, y, 'Cómo usar esta agenda'); y -= 6 * mm
    puntos = [
        '<b>Cada día, una página</b>, en 5 minutos antes de dormir. Lo que no apuntas, no lo puedes mejorar.',
        '<b>Palabras del turno</b>: durante el turno van a la libreta; por la noche las pasas aquí y a Anki. '
        'En «Cómo suena» escribe la figurada con la notación del libro: MAYÚSCULAS = golpe de voz.',
        '<b>Ánimo y energía</b>, del 1 al 5. No hay respuesta buena: sirven para ver, a final de semana, '
        'qué días rindes y cuáles necesitas bajar el ritmo.',
        '<b>Minutos</b>: apunta los de verdad, no los que tocaban. La meta del plan son unas 17 horas a la '
        'semana (2 h y media cada día de trabajo y 4 h el día libre).',
        '<b>La revisión de la semana</b> va en tu día libre: suma los cuatro números, mira tu ánimo y '
        'decide un solo cambio para la semana siguiente.',
        '<b>«Preguntas para Claude»</b>: lo que no entendiste. Pásaselo a Claude (vale una foto '
        'de la página) y te lo explica.',
        '<b>Si un día no puedes</b>, apunta sólo el ánimo y una palabra. Una página medio llena vale más '
        'que una en blanco.',
    ]
    for p in puntos:
        y = parrafo(c, '• ' + p, M, y, W - 2 * M, t=8.2) - 2.5 * mm
    y -= 2 * mm
    c.setFont('SB', 8.5); c.drawString(M, y, 'Metas de cada semana'); y -= 1.5 * mm
    y = parrafo(c, 'Anki los 7 días · unas 17 h de idioma · 140 tarjetas nuevas (20 al día) · '
                   '3 conversaciones en alemán. Si dos semanas seguidas no llegas, baja a 10 tarjetas '
                   'nuevas al día, pero no te saltes ningún día.', M, y, W - 2 * M, t=8.2)
    pie(c, 'Agenda de estudio · Tirol')
    c.showPage()

def pagina_mes(c, mes, meta, hitos, dias):
    a, m = mes
    y = H - M - 4 * mm
    c.setFont('SB', 14); c.drawString(M, y, f'{MESES[m - 1].capitalize()} {a}: metas del mes'); y -= 5 * mm
    for et, k in (('Inglés', 'ingles'), ('Alemán', 'aleman'), ('Prueba del mes', 'prueba')):
        if meta and meta.get(k):
            y = parrafo(c, f'<b>{et}.</b> {libro.x(meta[k])}', M, y, W - 2 * M, t=8) - 1.8 * mm
    y -= 1 * mm
    hm = [(d, t) for d, t in hitos if (d.year, d.month) == mes]
    if hm:
        y -= 3 * mm
        c.setFont('SB', 8.5); c.drawString(M, y, 'Fechas importantes'); y -= 1 * mm
        for d, t in hm:
            y = parrafo(c, f'<b>{corta(d)}</b> · {libro.x(t)}', M, y, W - 2 * M, t=7.8) - 0.8 * mm
        y -= 2 * mm
    y -= 3 * mm
    c.setFont('SB', 8.5); c.drawString(M, y, 'Mis metas para este mes (escríbelas tú)'); y -= 0.5 * mm
    y = lineas(c, y, 3) - 5 * mm
    # registro de hábitos: una casilla por día
    c.setFont('SB', 8.5); c.drawString(M, y, 'Cadena del mes: marca la casilla cada día que lo cumplas'); y -= 4 * mm
    filas = ['Anki', 'Idioma 2 h', 'Alemán hablado', 'Dormí 7 h']
    ancho_et = 22 * mm
    n = len(dias)
    paso = min(5 * mm, (W - 2 * M - ancho_et) / n)
    c.setFont('S', 5.2)
    for i, d in enumerate(dias):
        c.drawCentredString(M + ancho_et + i * paso + paso / 2, y, str(d.day))
    y -= 1 * mm
    for f in filas:
        y -= paso
        c.setFont('S', 7); c.drawString(M, y + 0.6 * mm, f)
        c.setLineWidth(0.4)
        for i in range(n):
            c.rect(M + ancho_et + i * paso, y, paso, paso)
    # cuadrante: una casilla por día para apuntar el turno
    y -= 9 * mm
    c.setFont('SB', 8.5); c.drawString(M, y, 'Mi cuadrante (der Dienstplan): apunta el turno o «libre»'); y -= 4 * mm
    pc = (W - 2 * M) / 7
    c.setFont('S', 6.5)
    for i in range(7):
        c.drawCentredString(M + pc * (i + 0.5), y, DIAS[i][:2].upper())
    y -= 1.5 * mm
    primero = dias[0] - dt.timedelta(days=dias[0].weekday())
    semanas = ((dias[-1] - primero).days) // 7 + 1
    alto = min(11 * mm, (y - 12 * mm) / semanas)
    for sem in range(semanas):
        for i in range(7):
            d = primero + dt.timedelta(days=sem * 7 + i)
            x0, y0 = M + pc * i, y - (sem + 1) * alto
            c.setLineWidth(0.4); c.rect(x0, y0, pc, alto)
            if d in dias:
                c.setFont('S', 6); c.drawString(x0 + 1 * mm, y0 + alto - 2.6 * mm, str(d.day))
            else:
                c.setFillColor(CLARO); c.rect(x0, y0, pc, alto, fill=1, stroke=0); c.setFillColor(colors.black)
    pie(c, f'Agenda de estudio · {MESES[m - 1]} {a}')
    c.showPage()

def pagina_dia(c, d, semana, hitos_dia):
    y = H - M - 5 * mm
    c.setFont('SB', 15); c.drawString(M, y, f'{DIAS[d.weekday()].capitalize()} {d.day}')
    c.setFont('S', 9); c.drawString(M + c.stringWidth(f'{DIAS[d.weekday()].capitalize()} {d.day}', 'SB', 15) + 2 * mm, y,
                                    f'{MESES[d.month - 1]} {d.year}')
    c.setFont('SI', 7); c.setFillColor(GRIS)
    c.drawRightString(W - M, y, f'semana {semana} · día {(d - LLEGADA).days + 1} en el Tirol')
    c.setFillColor(colors.black)
    y -= 2 * mm
    for t in hitos_dia:
        y = parrafo(c, f'★ {libro.x(t)}', M, y, W - 2 * M, t=7.2, fuente='SB')
    y -= 5 * mm
    # turno, sueño, día libre
    c.setFont('S', 7.5)
    c.drawString(M, y, 'Turno  ____:____  a  ____:____'); c.drawString(M + 50 * mm, y, 'Dormí ____ h')
    caja(c, M + 75 * mm, y - 0.4 * mm); c.drawString(M + 79 * mm, y, 'Día libre')
    caja(c, M + 96 * mm, y - 0.4 * mm); c.drawString(M + 100 * mm, y, 'Biblio / pub')
    y -= 6.5 * mm
    escala(c, M, y, 'Ánimo', 'fatal', 'genial')
    escala(c, M + 64 * mm, y, 'Energía', 'nada', 'a tope')
    y -= 6 * mm
    # lo que he hecho
    y = titulo(c, y, 'Hoy he hecho')
    tareas = [('Anki por la mañana', 'nuevas ___'), ('Audio o pódcast', '___ min'),
              ('Inglés en papel', '___ min'), ('Alemán', '___ min'),
              ('Hablar (CONVERSAR, compañeros)', '___ min'), ('Libreta pasada a Anki', ''),
              ('Pronunciación / shadowing', '___ min'), ('10 frases en voz alta', '')]
    col = (W - 2 * M) / 2
    for i, (t, extra) in enumerate(tareas):
        cx = M + (i % 2) * col
        cy = y - 4.6 * mm - (i // 2) * 5 * mm
        caja(c, cx, cy - 0.4 * mm)
        c.setFont('S', 7.2); c.drawString(cx + 4.3 * mm, cy, t)
        if extra:
            c.setFont('S', 6.5); c.drawRightString(cx + col - 2 * mm, cy, extra)
    y -= 4.6 * mm + 4 * 5 * mm
    c.setFont('S', 7.5)
    c.drawString(M, y, 'Total de idioma: ______ min')
    c.drawString(M + 50 * mm, y, 'Conversaciones en alemán')
    for i in range(5):
        c.setLineWidth(0.6); c.circle(W - M - 1.7 * mm - (4 - i) * 4.6 * mm, y + 1.1 * mm, 1.7 * mm)
    y -= 6 * mm
    # palabras del turno
    y = titulo(c, y, 'Palabras nuevas del turno')
    cols = [('', 8 * mm), ('Palabra o frase', 44 * mm), ('Cómo suena', 34 * mm), ('Qué significa', None)]
    xs = [M]
    for _, w in cols[:-1]:
        xs.append(xs[-1] + w)
    c.setFont('SI', 6.2); c.setFillColor(GRIS)
    for (et, _), x0 in zip(cols, xs):
        c.drawString(x0 + 0.8 * mm, y - 2.8 * mm, et)
    c.setFillColor(colors.black)
    y -= 3.6 * mm
    top = y
    filas = 6
    y = lineas(c, y, filas, paso=6.4 * mm)
    c.setStrokeColor(GRIS); c.setLineWidth(0.35)
    for x0 in xs[1:]:
        c.line(x0, top, x0, y)
    c.setStrokeColor(colors.black)
    c.setFont('S', 5.5); c.setFillColor(GRIS)
    for i in range(filas):
        c.drawString(M + 0.6 * mm, top - (i + 1) * 6.4 * mm + 1.3 * mm, 'EN DE')
    c.setFillColor(colors.black)
    y -= 5 * mm
    # frase del día
    y = titulo(c, y, 'Frase del día')
    c.setFont('S', 7); c.drawString(M, y - 4.8 * mm, 'EN'); lineas(c, y, 1, x0=M + 6 * mm)
    y -= 6.3 * mm
    c.drawString(M, y - 4.8 * mm, 'DE'); y = lineas(c, y, 1, x0=M + 6 * mm)
    y -= 4.5 * mm
    for et, n in (('Lo que he aprendido', 2), ('Lo que me ha costado · preguntas para Claude', 2),
                  ('Cómo me he sentido', 3), ('Mañana quiero', 1)):
        y = titulo(c, y, et)
        y = lineas(c, y, n) - 4.2 * mm
    pie(c, f'Agenda de estudio · {corta(d)} {d.year}')
    c.showPage()

def pagina_semana(c, semana, ini, fin):
    y = H - M - 4 * mm
    c.setFont('SB', 13); c.drawString(M, y, f'Semana {semana}: revisión')
    c.setFont('S', 8.5); c.drawRightString(W - M, y, f'{corta(ini)} – {corta(fin)}')
    y -= 3 * mm
    c.setFont('SI', 7); c.drawString(M, y - 2 * mm, 'Rellénala en tu día libre, con las páginas de la semana delante.')
    y -= 7 * mm
    dias = (fin - ini).days + 1
    numeros = [('Días con Anki', f'de {dias}', str(dias)), ('Horas de idioma', 'h', f'{round(17 * dias / 7)}'),
               ('Tarjetas nuevas', '', str(20 * dias)), ('Conversaciones en alemán', '', '3')]
    c.setFont('SI', 6.5); c.setFillColor(GRIS)
    c.drawString(M + 60 * mm, y, 'Lo que he hecho'); c.drawString(M + 95 * mm, y, 'Meta'); c.setFillColor(colors.black)
    for et, ud, meta in numeros:
        y -= 6 * mm
        c.setFont('S', 8); c.drawString(M, y, et)
        c.drawString(M + 60 * mm, y, f'______ {ud}')
        c.setFont('SB', 8); c.drawString(M + 95 * mm, y, meta)
        c.setStrokeColor(CLARO); c.line(M, y - 1.8 * mm, W - M, y - 1.8 * mm); c.setStrokeColor(colors.black)
    y -= 8 * mm
    # gráfica del ánimo
    y = titulo(c, y, 'Mi ánimo esta semana: un punto por día, y únelos')
    alto = 3.8 * mm
    ancho_et = 10 * mm
    paso = (W - 2 * M - ancho_et) / 7
    top = y - 2 * mm
    for k in range(5):
        yy = top - k * alto
        c.setFont('S', 6); c.drawRightString(M + ancho_et - 2 * mm, yy - alto / 2 - 1, str(5 - k))
        c.setStrokeColor(CLARO); c.setLineWidth(0.4)
        c.line(M + ancho_et, yy - alto / 2, W - M, yy - alto / 2); c.setStrokeColor(colors.black)
    yb = top - 5 * alto
    c.setFont('S', 6.5)
    for i in range(7):
        c.drawCentredString(M + ancho_et + paso * (i + 0.5), yb - 1 * mm, DIAS[i][:2].upper())
    y = yb - 6 * mm
    for et, n in (('Lo mejor de la semana', 2), ('Lo que más me ha costado', 2)):
        y = titulo(c, y, et); y = lineas(c, y, n) - 4.2 * mm
    y = titulo(c, y, 'Las palabras que más fallo')
    mitad = M + (W - 2 * M) / 2
    c.setFont('SI', 6.2); c.setFillColor(GRIS)
    c.drawString(M, y - 2.6 * mm, 'Inglés'); c.drawString(mitad + 2 * mm, y - 2.6 * mm, 'Alemán'); c.setFillColor(colors.black)
    y -= 2.6 * mm
    lineas(c, y, 3, x1=mitad - 2 * mm); y = lineas(c, y, 3, x0=mitad + 2 * mm) - 4.2 * mm
    y = titulo(c, y, 'Escribir el día libre')
    y -= 4.5 * mm
    for i, t in enumerate(('10 frases en inglés', '10 frases en alemán', 'Corregidas por Claude')):
        cx = M + i * 40 * mm
        caja(c, cx, y - 0.4 * mm); c.setFont('S', 7.2); c.drawString(cx + 4.3 * mm, y, t)
    y -= 8 * mm
    for et, n in (('Un solo cambio para la semana que viene', 2),
                  ('Para Claude o TutorInglés: qué quiero repasar, qué me ha ido bien', 3)):
        y = titulo(c, y, et); y = lineas(c, y, n) - 4.2 * mm
    pie(c, f'Agenda de estudio · semana {semana}')
    c.showPage()

def cierre_mes(c, mes):
    a, m = mes
    y = H - M - 4 * mm
    c.setFont('SB', 14); c.drawString(M, y, f'Cierre de {MESES[m - 1]}'); y -= 8 * mm
    c.setFont('S', 8)
    caja(c, M, y - 0.4 * mm); c.drawString(M + 4.3 * mm, y, 'Prueba del mes superada')
    caja(c, M + 50 * mm, y - 0.4 * mm); c.drawString(M + 54.3 * mm, y, 'No: el mes que viene repito el tema')
    y -= 8 * mm
    for idioma, niveles in (('Mi inglés hoy', ['A2', 'B1', 'B1+', 'B2']), ('Mi alemán hoy', ['A0', 'A1', 'A2', 'B1'])):
        c.setFont('S', 8); c.drawString(M, y, idioma)
        for i, n in enumerate(niveles):
            caja(c, M + 30 * mm + i * 18 * mm, y - 0.4 * mm); c.drawString(M + 34.3 * mm + i * 18 * mm, y, n)
        y -= 6.5 * mm
    y -= 2 * mm
    for et, n in (('Lo que he conseguido este mes', 3), ('Lo que no ha funcionado', 3),
                  ('Lo que cambio el mes que viene', 3), ('Cómo estoy: trabajo, cuerpo, cabeza', 4),
                  ('Para Claude: lo que quiero que tenga en cuenta en el plan', 3)):
        y = titulo(c, y, et); y = lineas(c, y, n) - 4.2 * mm
    pie(c, f'Agenda de estudio · cierre de {MESES[m - 1]} {a}')
    c.showPage()

def mes_pdf(mes, desde, hitos, metas, fichero, primero):
    a, m = mes
    d0 = dt.date(a, m, 1)
    d1 = (dt.date(a + (m == 12), m % 12 + 1, 1)) - dt.timedelta(days=1)
    d0 = max(d0, desde)
    dias = [d0 + dt.timedelta(days=i) for i in range((d1 - d0).days + 1)]
    c = canvas.Canvas(fichero, pagesize=A5)
    c.setTitle(f'Agenda de estudio · {MESES[m - 1]} {a}')
    portada(c, mes)
    if primero:
        como_usar(c)
    pagina_mes(c, mes, metas.get(f'{a}-{m:02d}'), hitos, dias)
    lunes_llegada = LLEGADA - dt.timedelta(days=LLEGADA.weekday())
    for d in dias:
        semana = (d - lunes_llegada).days // 7 + 1
        pagina_dia(c, d, semana, [t for f, t in hitos if f == d])
        if d.weekday() == 6:
            pagina_semana(c, semana, max(d - dt.timedelta(days=6), LLEGADA), d)
    cierre_mes(c, mes)
    c.save()
    return len(dias)

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        print(__doc__); sys.exit(1)
    opts = {}
    pos = []
    i = 0
    while i < len(a):
        if a[i].startswith('--'):
            opts[a[i][2:]] = a[i + 1]; i += 2
        else:
            pos.append(a[i]); i += 1
    ini = tuple(map(int, pos[0].split('-')))
    fin = tuple(map(int, pos[1].split('-'))) if len(pos) > 1 and pos[1][:2] == '20' else ini
    sal = pos[-1] if len(pos) > 1 and not pos[-1][:2] == '20' else 'salidas/agenda'
    desde = dt.date.fromisoformat(opts.get('desde', '2026-12-10'))
    hitos = [(dt.date.fromisoformat(h['fecha']), h['texto']) for h in leer(os.path.join(RAIZ, 'hitos.tsv'))]
    if 'hitos' in opts:
        hitos += [(dt.date.fromisoformat(h['fecha']), h['texto']) for h in leer(opts['hitos'])]
    hitos.sort()
    metas = {r['mes']: r for r in leer(os.path.join(RAIZ, 'meses.tsv'))}
    os.makedirs(sal, exist_ok=True)
    mes = ini
    primero = True
    while mes <= fin:
        nombre = f'{sal}/agenda-{mes[0]}-{mes[1]:02d}'
        n = mes_pdf(mes, desde, hitos, metas, nombre + '-A5.pdf', primero)
        libro.cuadernillo(nombre + '-A5.pdf', nombre + '-cuadernillo-A4.pdf')
        print(nombre, n, 'días')
        primero = False
        mes = (mes[0] + (mes[1] == 12), mes[1] % 12 + 1)
