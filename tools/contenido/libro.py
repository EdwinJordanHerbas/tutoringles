#!/usr/bin/env python3
"""TutorIngles — tools/contenido/libro.py

Genera desde la base única el libro en PDF (A4 y A5) y la chuleta de bolsillo (A6).

    pip install reportlab pypdf
    python3 tools/contenido/libro.py capitulo N [salida]   → capN-A4.pdf, capN-A5.pdf, capN-cuadernillo-A4.pdf (N = 1 o 2)
    python3 tools/contenido/libro.py chuleta [salida]      → chuleta-cocina-A6.pdf (+ 4 por hoja A4)

Todo en blanco y negro. La figurada va en letra de máquina para distinguirla de un
vistazo, y lo alemán que no ha revisado un nativo lleva un asterisco.
"""
import csv, os, sys, random, re
from reportlab.lib.pagesizes import A4, A5, A6, landscape
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, KeepTogether, CondPageBreak)
from xml.sax.saxutils import escape

RAIZ = os.path.join(os.path.dirname(__file__), '..', '..', 'contenido')
F = '/usr/share/fonts/truetype/dejavu/'
pdfmetrics.registerFont(TTFont('S', F + 'DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('SB', F + 'DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('SI', '/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf'))
pdfmetrics.registerFont(TTFont('M', F + 'DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('MB', F + 'DejaVuSansMono-Bold.ttf'))
from reportlab.lib.fonts import addMapping
addMapping('S', 0, 0, 'S'); addMapping('S', 1, 0, 'SB'); addMapping('S', 0, 1, 'SI'); addMapping('S', 1, 1, 'SB')
addMapping('M', 0, 0, 'M'); addMapping('M', 1, 0, 'MB'); addMapping('M', 0, 1, 'M'); addMapping('M', 1, 1, 'MB')

NOMBRE = {'en': 'Inglés', 'de': 'Alemán'}

# Paleta (la misma que la rutina): oscuros para texto y cabeceras, claros para fondos.
# En blanco y negro se ven como grises distintos y el texto sigue negro sobre claro.
TINTA = colors.HexColor('#1F2933')
GRIS = colors.HexColor('#6B7785')
LINEA = colors.HexColor('#D5DAE0')
COLOR = {'en': colors.HexColor('#2563A8'), 'de': colors.HexColor('#B23A3A'), None: colors.HexColor('#2F3B48')}
FONDO = {'en': colors.HexColor('#EEF4FB'), 'de': colors.HexColor('#FBEFEE'), None: colors.HexColor('#F1F3F5')}
hexc = lambda c: '#' + c.hexval()[2:]

def leer(f):
    with open(f, encoding='utf8') as fh:
        return list(csv.DictReader(fh, delimiter='\t', quoting=csv.QUOTE_NONE))

def base():
    temas = {t['id']: t for t in leer(os.path.join(RAIZ, 'temas.tsv'))}
    vocab = {l: leer(os.path.join(RAIZ, 'vocabulario', f'{l}.tsv')) for l in ('en', 'de')}
    return temas, vocab

def x(s):
    return escape(s or '')

# ── estilos (escalan con el tamaño de página) ──
def estilos(t):
    s = lambda name, **kw: ParagraphStyle(name, fontName='S', fontSize=t, leading=t * 1.3, **kw)
    return dict(
        p=s('p', spaceAfter=t * 0.5),
        pc=s('pc', alignment=TA_CENTER),
        h1=ParagraphStyle('h1', fontName='SB', fontSize=t * 2.0, leading=t * 2.4, spaceAfter=t * 0.8),
        h2=ParagraphStyle('h2', fontName='SB', fontSize=t * 1.45, leading=t * 1.8, spaceBefore=t * 0.6, spaceAfter=t * 0.4),
        h3=ParagraphStyle('h3', fontName='SB', fontSize=t * 1.1, leading=t * 1.4, spaceBefore=t * 0.7, spaceAfter=t * 0.3, keepWithNext=1),
        cel=s('cel'), celb=ParagraphStyle('celb', fontName='SB', fontSize=t, leading=t * 1.25),
        fig=ParagraphStyle('fig', fontName='M', fontSize=t * 0.95, leading=t * 1.25, textColor=colors.HexColor('#3E4A57')),
        peq=ParagraphStyle('peq', fontName='SI', fontSize=t * 0.82, leading=t * 1.1),
        caja=ParagraphStyle('caja', fontName='S', fontSize=t * 0.9, leading=t * 1.2),
    )

def tabla(filas, anchos, t, cabecera=True, zebra=True, lang=None):
    tb = Table(filas, colWidths=anchos, repeatRows=1 if cabecera else 0)
    st = [('VALIGN', (0, 0), (-1, -1), 'TOP'),
          ('LINEBELOW', (0, 0), (-1, -1), 0.4, LINEA),
          ('TOPPADDING', (0, 0), (-1, -1), t * 0.3), ('BOTTOMPADDING', (0, 0), (-1, -1), t * 0.35),
          ('LEFTPADDING', (0, 0), (-1, -1), t * 0.4), ('RIGHTPADDING', (0, 0), (-1, -1), t * 0.4)]
    if cabecera:
        st += [('BACKGROUND', (0, 0), (-1, 0), COLOR[lang]), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
               ('LINEBELOW', (0, 0), (-1, 0), 0, COLOR[lang])]
    if zebra:
        for i in range(1 if cabecera else 0, len(filas), 2):
            st.append(('BACKGROUND', (0, i), (-1, i), FONDO[lang]))
    tb.setStyle(TableStyle(st))
    if cabecera:
        # el texto de la cabecera va en blanco: se pinta encima del fondo de color
        # (se rehace el Paragraph: cambiar sólo .style no basta si el estilo traía su propio color)
        for j, c in enumerate(filas[0]):
            if isinstance(c, Paragraph):
                filas[0][j] = Paragraph(c.text, ParagraphStyle(c.style.name + 'w', parent=c.style, textColor=colors.white))
        tb = Table(filas, colWidths=anchos, repeatRows=1)
        tb.setStyle(TableStyle(st))
    return tb

def titulo_tema(texto, E, ancho, lang=None):
    """Título de sección con una barra de color a la izquierda y fondo claro."""
    tb = Table([[Paragraph(texto, E['h2'])]], colWidths=[ancho])
    tb.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), FONDO[lang]), ('LINEBEFORE', (0, 0), (0, -1), 4, COLOR[lang]),
                            ('LEFTPADDING', (0, 0), (-1, -1), 8), ('TOPPADDING', (0, 0), (-1, -1), 5),
                            ('BOTTOMPADDING', (0, 0), (-1, -1), 1)]))
    return tb

def casillas_repaso(E, ancho):
    celdas = [Paragraph('Repaso:', E['celb'])] + [Paragraph(f'☐ día {d}', E['caja']) for d in (1, 3, 7, 14, 30)]
    tb = Table([celdas], colWidths=[ancho * 0.2] + [ancho * 0.16] * 5)
    tb.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 0.6, LINEA), ('BACKGROUND', (0, 0), (-1, -1), FONDO[None]),
                            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                            ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]))
    return tb

# ── guía de pronunciación ──
GUIA_EN = [
    ('MAYÚSCULAS', 'la sílaba con golpe de voz', 'receipt → ri-SIIT'),
    ('minúsculas', 'palabra pequeña que se dice floja', 'Can you…? → kən yu…?'),
    ('ii uu aa oo ëë', 'vocal larga: alárgala', 'cheese → CHIIS'),
    ('ə', 'sonido neutro, flojo, entre e y a', 'sugar → SHU-gə'),
    ('æ', 'entre a y e, boca abierta', 'cat → KÆT'),
    ('ëë', 'como una e con los labios redondos', 'work → UËËK'),
    ('z', 'la z de «zapato» (lengua entre los dientes)', 'three → ZRII'),
    ('d (the)', 'la d suave de «cada»', 'the → də'),
    ('sh', 'como pidiendo silencio: shh', 'shift → SHIFT'),
    ('dj', 'una ll/y fuerte, como en «yo» argentino', 'jam → DJÆM'),
    ('v', 'labio de abajo con los dientes: no es b', 'oven → A-vən'),
    ('h', 'un soplo, nunca una jota', 'hot → HOT'),
    ('ng', 'la n de «tengo», sin decir la g', 'washing → UO-shing'),
    ('r', 'suave, sin vibrar; al final no suena', 'rice → RAIS · fryer → FRAI-ə'),
]
GUIA_DE = [
    ('MAYÚSCULAS', 'la sílaba fuerte (los monosílabos, en minúscula)', 'Arbeit → AR-bait'),
    ('ei → ai', '', 'heiß → hais'),
    ('ie → i', '', 'Dienstplan → DINST-plan'),
    ('eu, äu → oi', '', 'neu → noi'),
    ('w → v · v → f', '', 'Vorsicht → FOR-sijt'),
    ('z → ts', '', 'Zimmer → TSI-ma'),
    ('j → y', '', 'ja → ya'),
    ('sch → sh', '', 'schnell → shnel'),
    ('st-, sp- (al empezar) → sht-, shp-', '', 'spülen → SHPÜ-len'),
    ('ä → e', '', 'Käse → KE-se'),
    ('-er al final → a', '', 'Teller → TE-la'),
    ('ch → j', 'suave tras e/i; fuerte tras a/o/u', 'ich → ij · noch → noj'),
    ('h al empezar', 'un soplo, no una jota', 'heiß → hais'),
    ('ü, ö', 'se quedan igual: di «i» o «e» con los labios en «u» u «o»', 'Küche → KÜ-je'),
    ('g → gue, gui', 'para que no se lea jota', 'Morgen → MOR-guen'),
    ('-ig al final', 'en Austria suena casi -ik', 'fertig → FER-tij (FER-tik)'),
]

class Doc(BaseDocTemplate):
    def __init__(self, fichero, size, margen, pie, **kw):
        super().__init__(fichero, pagesize=size, leftMargin=margen, rightMargin=margen,
                         topMargin=margen, bottomMargin=margen * 1.3, **kw)
        fr = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id='f', leftPadding=0, rightPadding=0,
                   topPadding=0, bottomPadding=0)
        self.pie = pie
        self.addPageTemplates([PageTemplate('p', [fr], onPage=self._pie)])

    def _pie(self, canv, doc):
        canv.saveState()
        w, h = self.pagesize
        franja = 2.2 * mm if w > 400 else 1.4 * mm
        # la franja va dentro de los márgenes, no a sangre: la impresora de casa no llega al borde
        l, r, y = self.leftMargin, w - self.rightMargin, h - self.topMargin / 2 - franja / 2
        canv.setFillColor(COLOR['en']); canv.rect(l, y, w / 2 - l, franja, stroke=0, fill=1)
        canv.setFillColor(COLOR['de']); canv.rect(w / 2, y, r - w / 2, franja, stroke=0, fill=1)
        canv.setFillColor(GRIS)
        canv.setFont('S', 7)
        canv.drawCentredString(self.pagesize[0] / 2, self.bottomMargin * 0.45, f'{self.pie} · {doc.page}')
        canv.restoreState()

def fila_vocab(f, E):
    marca = ' *' if f['revisado_nativo'] == 'no' else ''
    nota = f'<br/><font name="SI" size="{E["peq"].fontSize}">{x(f["notas"])}</font>' if f['notas'] else ''
    return [Paragraph(x(f['es']), E['cel']), Paragraph(f'<b>{x(f["texto"])}</b>{marca}{nota}', E['cel']),
            Paragraph(x(f['figurada']), E['fig'])]

def bloque_idioma(lang, filas, E, ancho):
    out = []
    pal = [f for f in filas if f['tipo'] == 'palabra']
    fra = [f for f in filas if f['tipo'] == 'frase']
    cab = [Paragraph('<b>Español</b>', E['cel']), Paragraph(f'<b>{NOMBRE[lang]}</b>', E['cel']),
           Paragraph('<b>Pronunciación</b>', E['cel'])]
    anchos = [ancho * 0.31, ancho * 0.36, ancho * 0.33]
    if pal:
        out.append(Paragraph(f'<font color="{hexc(COLOR[lang])}">{NOMBRE[lang]}</font> · palabras', E['h3']))
        out.append(tabla([cab] + [fila_vocab(f, E) for f in pal], anchos, E['cel'].fontSize, lang=lang))
    if fra:
        out.append(Paragraph(f'<font color="{hexc(COLOR[lang])}">{NOMBRE[lang]}</font> · frases útiles', E['h3']))
        out.append(tabla([cab] + [fila_vocab(f, E) for f in fra], anchos, E['cel'].fontSize, lang=lang))
    return out

# ── ejercicios (deterministas: la misma base da el mismo libro) ──
def ejercicios(temas_cap, temas, vocab, E, ancho):
    rnd = random.Random(2026)
    ej, sol = [], []
    n = 0
    for tid in temas_cap:
        en = [f for f in vocab['en'] if f['tema'] == tid]
        de = [f for f in vocab['de'] if f['tema'] == tid]
        titulo = temas[tid]['titulo']
        bloque, bsol = [Paragraph(titulo, E['h3'])], []
        # 1. Empareja (inglés): 6 palabras
        pal = [f for f in en if f['tipo'] == 'palabra']
        if len(pal) >= 4:
            n += 1
            sel = rnd.sample(pal, min(6, len(pal)))
            letras = 'abcdef'[:len(sel)]
            mezcla = sel[:]; rnd.shuffle(mezcla)
            filas = [[Paragraph(f'{i + 1}. {x(f["texto"])}', E['cel']), Paragraph('____', E['cel']),
                      Paragraph(f'{letras[i]}) {x(mezcla[i]["es"])}', E['cel'])] for i, f in enumerate(sel)]
            bloque.append(Paragraph(f'<b>{n}.</b> Une cada palabra inglesa con su significado.', E['p']))
            bloque.append(tabla(filas, [ancho * 0.42, ancho * 0.12, ancho * 0.46], E['cel'].fontSize, cabecera=False, zebra=False))
            bsol.append(f'<b>{n}.</b> ' + ' · '.join(f'{i + 1}-{letras[mezcla.index(f)]}' for i, f in enumerate(sel)))
        # 2. Completa la frase (inglés): una palabra con golpe de voz tapada
        fra = [f for f in en if f['tipo'] == 'frase' and len(f['texto'].split()) >= 3]
        if fra:
            n += 1
            sel = rnd.sample(fra, min(4, len(fra)))
            bloque.append(Paragraph(f'<b>{n}.</b> Completa la frase en inglés.', E['p']))
            ls = []
            for i, f in enumerate(sel):
                palabras = re.findall(r"[A-Za-z']+", f['texto'])
                cand = [p for p in palabras if len(p) > 3] or palabras
                tapada = rnd.choice(cand)
                hueco = re.sub(r'\b' + re.escape(tapada) + r'\b', '________', f['texto'], count=1)
                ls.append(f'{chr(97 + i)}) {x(hueco)} <i>({x(f["es"])})</i>')
                bsol_i = f'{chr(97 + i)}) {x(tapada)}'
                ls_sol = bsol_i
                bsol.append((n, ls_sol))
            for l in ls:
                bloque.append(Paragraph(l, E['p']))
        # 3. Dilo en alemán: 4 entradas
        if de:
            n += 1
            sel = rnd.sample(de, min(4, len(de)))
            bloque.append(Paragraph(f'<b>{n}.</b> ¿Cómo se dice en alemán? Escríbelo y dilo en voz alta.', E['p']))
            for i, f in enumerate(sel):
                bloque.append(Paragraph(f'{chr(97 + i)}) {x(f["es"])} → ______________________', E['p']))
            bsol.append(f'<b>{n}.</b> ' + ' · '.join(f'{chr(97 + i)}) {x(f["texto"])} <font name="M">[{x(f["figurada"])}]</font>' for i, f in enumerate(sel)))
        ej.append(KeepTogether(bloque[:3]))
        ej.extend(bloque[3:])
        # soluciones: agrupar las del ejercicio de completar
        comp = [s for s in bsol if isinstance(s, tuple)]
        resto = [s for s in bsol if not isinstance(s, tuple)]
        lineas = []
        if resto: lineas.append(resto[0])
        if comp: lineas.append(f'<b>{comp[0][0]}.</b> ' + ' · '.join(c[1] for c in comp))
        lineas += resto[1:]
        sol.append((titulo, lineas))
    return ej, sol

def dialogos(cap, E, ancho):
    filas = leer(os.path.join(RAIZ, 'dialogos', f'cap{cap}.tsv'))
    out, actual, titulo = [], None, None
    for f in filas:
        if f['dialogo'] != actual:
            actual = f['dialogo']
            titulo = Paragraph(f'{x(f["titulo"])} ({NOMBRE[f["idioma"]].lower()})', E['h3'])
        marca = ' *' if f['revisado_nativo'] == 'no' else ''
        # el título nunca se queda solo al pie de una página: va pegado a la primera línea
        cabeza = [titulo] if titulo else []
        titulo = None
        out.append(KeepTogether(cabeza + [tabla([[Paragraph(f'<b>{x(f["quien"])}:</b>', E['cel']),
                                         Paragraph(f'<b>{x(f["texto"])}</b>{marca}<br/><font name="M">{x(f["figurada"])}</font>'
                                                   f'<br/><font name="SI">{x(f["es"])}</font>', E['cel'])]],
                                       [ancho * 0.17, ancho * 0.83], E['cel'].fontSize, cabecera=False, zebra=True,
                                       lang=f['idioma'])]))
    return out

CAPITULOS = {
    1: ('La cocina', ['cocina-sitios', 'cocina-utensilios', 'cocina-acciones', 'ordenes-turno', 'preguntas-turno',
                      'seguridad-higiene', 'alergenos', 'alimentos', 'platos']),
    2: ('Vida diaria en Austria', ['contrato-papeles', 'banco-dinero', 'compras', 'transporte', 'salud', 'ocio']),
}

def capitulo(cap, fichero, size, t, margen):
    temas, vocab = base()
    titulo, temas_cap = CAPITULOS[cap]
    E = estilos(t)
    doc = Doc(fichero, size, margen, f'Tirol · Capítulo {cap}: {titulo}', title=f'Capítulo {cap}: {titulo}',
              author='TutorIngles')
    W = doc.width
    h = []
    h.append(Spacer(1, t * 5))
    h.append(Paragraph(f'<font color="{hexc(GRIS)}">Inglés y alemán para el Tirol</font>', E['h3']))
    h.append(Paragraph(f'Capítulo {cap}', ParagraphStyle('cn', parent=E['h1'], fontSize=t * 1.4, leading=t * 1.8,
                                                         textColor=COLOR['en'])))
    h.append(Paragraph(titulo, ParagraphStyle('ct', parent=E['h1'], fontSize=t * 2.8, leading=t * 3.2)))
    temas_tit = ' · '.join(x(temas[tid]['titulo']) for tid in temas_cap)
    h.append(Paragraph(f'<font color="{hexc(GRIS)}">{temas_tit}</font>', E['p']))
    h.append(Spacer(1, t))
    h.append(Spacer(1, t * 2))
    h.append(titulo_tema('Cómo usar este capítulo', E, W))
    h.append(Spacer(1, t * 0.5))
    for l in [
        'Cada tema tiene sus palabras y sus frases en inglés y en alemán, con la pronunciación al lado. Léelas <b>en voz alta</b>: '
        'la pronunciación se aprende con la boca, no con los ojos.',
        'Marca la casilla de <b>repaso</b> cuando lo repases: el mismo día, a los 3 días, a los 7, a los 14 y a los 30. Es el mismo '
        'ritmo que usa Anki.',
        'Los <b>ejercicios</b> están detrás de los diálogos, y las <b>soluciones</b>, al final.',
        'Lo marcado con <b>*</b> es alemán escrito por una IA que todavía no ha revisado un nativo. Si un compañero te lo dice de otra '
        'forma, apúntalo al margen: manda lo que oigas allí.',
        'Si una palabra se te atasca dos o tres veces, sáltala y vuelve a ella al final.',
    ]:
        h.append(Paragraph('• ' + l, E['p']))
    h.append(PageBreak())
    # guía
    h.append(titulo_tema('Guía de pronunciación', E, W))
    h.append(Paragraph(f'<font color="{hexc(COLOR["en"])}">Inglés (británico)</font>', E['h3']))
    h.append(tabla([[Paragraph('<b>Se escribe</b>', E['cel']), Paragraph('<b>Cómo suena</b>', E['cel']), Paragraph('<b>Ejemplo</b>', E['cel'])]] +
                   [[Paragraph(x(a), E['fig']), Paragraph(x(b), E['cel']), Paragraph(x(c), E['fig'])] for a, b, c in GUIA_EN],
                   [W * 0.24, W * 0.44, W * 0.32], t, lang='en'))
    h.append(Paragraph(f'<font color="{hexc(COLOR["de"])}">Alemán (estándar, como en Austria)</font>', E['h3']))
    h.append(tabla([[Paragraph('<b>Se escribe</b>', E['cel']), Paragraph('<b>Nota</b>', E['cel']), Paragraph('<b>Ejemplo</b>', E['cel'])]] +
                   [[Paragraph(x(a), E['fig']), Paragraph(x(b), E['cel']), Paragraph(x(c), E['fig'])] for a, b, c in GUIA_DE],
                   [W * 0.34, W * 0.34, W * 0.32], t, lang='de'))
    h.append(Spacer(1, t * 0.6))
    h.append(Paragraph('<i>Las mayúsculas marcan la sílaba fuerte. Si no sabes cómo leer algo, pulsa ESCUCHAR en TutorInglés: '
                       'la figurada es una ayuda para leer, el oído manda.</i>', E['p']))
    # temas
    for tid in temas_cap:
        h.append(PageBreak())
        h.append(titulo_tema(x(temas[tid]['titulo']), E, W))
        h.append(Spacer(1, t * 0.6))
        h.append(casillas_repaso(E, W))
        for lang in ('en', 'de'):
            filas = [f for f in vocab[lang] if f['tema'] == tid]
            if filas:
                h.extend(bloque_idioma(lang, filas, E, W))
    # diálogos
    h.append(PageBreak())
    h.append(titulo_tema('Diálogos cortos', E, W))
    h.append(Paragraph('Léelos en voz alta haciendo los dos papeles. Después, tapa la columna de tu papel y dilo de memoria.', E['p']))
    h.extend(dialogos(cap, E, W))
    # ejercicios y soluciones
    ej, sol = ejercicios(temas_cap, temas, vocab, E, W)
    h.append(PageBreak())
    h.append(titulo_tema('Ejercicios', E, W))
    h.extend(ej)
    h.append(PageBreak())
    h.append(titulo_tema('Soluciones', E, W))
    for titulo_t, lineas in sol:
        h.append(Paragraph(x(titulo_t), E['h3']))
        for l in lineas:
            h.append(Paragraph(l, E['p']))
    doc.build(h)

def cuadernillo(a5, salida):
    """Impone un PDF A5 en A4 apaisado, 2 por cara, en orden de cuadernillo grapado."""
    from pypdf import PdfReader, PdfWriter, Transformation, PageObject
    r = PdfReader(a5)
    pags = list(r.pages)
    while len(pags) % 4:
        pags.append(None)
    n = len(pags)
    w5, h5 = A5
    out = PdfWriter()
    orden = []
    for i in range(n // 2):
        if i % 2 == 0:
            orden.append((n - 1 - i, i))
        else:
            orden.append((i, n - 1 - i))
    for izq, der in orden:
        hoja = PageObject.create_blank_page(width=2 * w5, height=h5)
        for k, idx in enumerate((izq, der)):
            if pags[idx] is not None:
                hoja.merge_transformed_page(pags[idx], Transformation().translate(tx=k * w5, ty=0))
        out.add_page(hoja)
    with open(salida, 'wb') as fh:
        out.write(fh)

# ── chuleta A6 ──
CHULETA = [
    # (inglés, alemán): la misma idea en los dos idiomas, en una sola fila
    ('Si no entiendes', [('Sorry, could you repeat that, please?', 'Noch einmal, bitte.'),
                          ('Can you speak more slowly, please?', 'Langsam, bitte.'),
                          ('Can you show me how, please?', 'Kannst du es mir zeigen?'),
                          (None, 'Ich verstehe nicht.'),
                          ('How do you say this in German?', 'Wie sagt man das auf Deutsch?')]),
    ('Avisos: ¡atento!', [('Behind you!', 'Hinter dir!'), ('Hot! Careful!', 'Achtung, heiß!'),
                          ('wet floor', 'nass'), ('Hurry up, please!', 'Schnell!'),
                          (None, 'Vorsicht!'), (None, 'Fertig!'), (None, 'Feierabend!')]),
    ('Lo que te pedirán', [('Can you peel the potatoes, please?', 'Kannst du die Erdäpfel schälen?'),
                           ('Wash these pots, please.', 'Spül die Töpfe.'),
                           ('Fill up the fridge, please.', 'Füll den Kühlschrank auf.'),
                           ('Put it in the cold store.', 'Stell es ins Kühlhaus.'),
                           ('to take out the rubbish', 'Bring den Müll raus.'),
                           ('Take your break now.', 'Jetzt machst du Pause.'),
                           ('Check the date first.', None), ('Clean as you go.', None)]),
    ('Lo que preguntas tú', [('What should I do next?', 'Was soll ich jetzt machen?'),
                             ('Where does this go?', 'Wo kommt das hin?'),
                             ('Is this OK?', 'Passt das so?'),
                             ("I've finished. What's next?", 'Ich bin fertig.'),
                             ('Can I take my break now?', 'Kann ich jetzt Pause machen?')]),
    ('En el mostrador', [('Hi! What would you like?', "Was darf's sein?"),
                         ('Anything else?', 'Sonst noch etwas?'), ('Here you are.', 'Bitte schön.'),
                         ('Enjoy your meal!', 'Guten Appetit!'),
                         ("Sorry, we've run out of soup.", 'Tut mir leid, das ist aus.'),
                         ("I don't know. I'll ask the chef.", 'Ich frage in der Küche.')]),
]

def cuatro_por_hoja(paginas):
    """Hasta 4 páginas A6 en una hoja A4, para recortar. Van algo reducidas (94 %) para dejar
    un margen que cualquier impresora respeta y un pasillo con líneas de corte entre ellas;
    el conjunto queda centrado en la hoja."""
    import io
    from pypdf import PdfReader, Transformation, PageObject
    from reportlab.pdfgen import canvas as cv
    W4, H4 = A4
    w6, h6 = A6
    k, pasillo = 0.94, 4 * mm
    bw, bh = w6 * k, h6 * k
    x0 = (W4 - 2 * bw - pasillo) / 2
    y0 = (H4 - 2 * bh - pasillo) / 2
    # líneas de corte, a trazos y en gris claro, por el centro del pasillo
    buf = io.BytesIO()
    c = cv.Canvas(buf, pagesize=A4)
    c.setStrokeColor(colors.HexColor('#B8BFC7')); c.setLineWidth(0.4); c.setDash(3, 3)
    c.line(W4 / 2, y0, W4 / 2, H4 - y0)
    c.line(x0, H4 / 2, W4 - x0, H4 / 2)
    c.showPage(); c.save()
    hoja = PdfReader(io.BytesIO(buf.getvalue())).pages[0]
    for j, p in enumerate(paginas):
        tx = x0 + (j % 2) * (bw + pasillo)
        ty = y0 + (1 - j // 2) * (bh + pasillo)
        hoja.merge_transformed_page(p, Transformation().scale(k, k).translate(tx, ty))
    return hoja

def chuleta(fichero, hoja=None):
    temas, vocab = base()
    idx = {(l, f['texto']): f for l in vocab for f in vocab[l]}
    t = 7.4
    E = estilos(t)
    E['h2'] = ParagraphStyle('h2c', fontName='SB', fontSize=8.6, leading=10, spaceBefore=3, spaceAfter=2)
    m = 5 * mm
    doc = Doc(fichero, A6, m, 'Chuleta de cocina · TutorIngles', title='Chuleta de cocina', author='TutorIngles')
    doc.bottomMargin = 7 * mm
    W = doc.width
    h = [Paragraph('<b>Chuleta de cocina</b> · inglés y alemán', ParagraphStyle('t', fontName='SB', fontSize=10, leading=12)),
         Paragraph('<font name="M">MAYÚS</font> = golpe de voz · * = alemán sin revisar por nativo', E['peq']), Spacer(1, 2)]
    for titulo, items in CHULETA:
        h.append(CondPageBreak(30 * mm))
        h.append(titulo_tema(titulo, E, W))
        filas = []
        for par in items:
            celdas, es = [], None
            for lang, texto in zip(('en', 'de'), par):
                if not texto:
                    continue
                f = idx.get((lang, texto))
                if not f:
                    raise SystemExit(f'La chuleta pide «{texto}» ({lang}) y no está en la base')
                es = es or f['es']
                marca = '*' if f['revisado_nativo'] == 'no' else ''
                celdas.append(f'<font name="SB" size="6">{lang.upper()}</font> <b>{x(f["texto"])}</b>{marca}'
                              f'<br/><font name="M">{x(f["figurada"])}</font>')
            filas.append([Paragraph(f'<i>{x(es)}</i>', E['peq'])] + [Paragraph('<br/>'.join(celdas), E['cel'])])
        h.append(tabla(filas, [W * 0.27, W * 0.73], t, cabecera=False, zebra=True))
    # alérgenos
    h.append(PageBreak())
    h.append(titulo_tema('Los 14 alérgenos (letras de la carta)', E, W))
    de = {f['es'][:1]: f for f in vocab['de'] if f['tema'] == 'alergenos' and re.match(r'^[A-R]:', f['texto'])}
    en = {f['es'][:1]: f for f in vocab['en'] if f['tema'] == 'alergenos' and re.match(r'^[A-R] · ', f['es'])}
    filas = [[Paragraph('<b></b>', E['cel']), Paragraph('<b>Español</b>', E['peq']), Paragraph('<b>Alemán</b>', E['peq']),
              Paragraph('<b>Inglés</b>', E['peq'])]]
    for letra in 'ABCDEFGHLMNOPR':
        fd, fe = de[letra], en[letra]
        filas.append([Paragraph(f'<b>{letra}</b>', E['celb']), Paragraph(x(fe['es'][4:]), E['peq']),
                      Paragraph(f'{x(fd["texto"][3:])}*<br/><font name="M">{x(fd["figurada"].split(": ", 1)[-1])}</font>', E['peq']),
                      Paragraph(f'{x(fe["texto"])}<br/><font name="M">{x(fe["figurada"])}</font>', E['peq'])])
    h.append(tabla(filas, [W * 0.07, W * 0.25, W * 0.34, W * 0.34], t * 0.8))
    h.append(Spacer(1, 3))
    fe, fd = idx[('en', "I don't know. I'll ask the chef.")], idx[('de', 'Ich frage in der Küche.')]
    h.append(Paragraph('Si no sabes si un plato lleva un alérgeno, <b>no adivines</b>: '
                       f'«{x(fe["texto"])}» <font name="M">{x(fe["figurada"])}</font> · '
                       f'«{x(fd["texto"])}»* <font name="M">{x(fd["figurada"])}</font>', E['peq']))
    doc.build(h)
    if hoja:
        # 4 chuletas A6 en una hoja A4 (para imprimir y recortar): cada cara de la chuleta en una hoja
        from pypdf import PdfReader, PdfWriter
        r = PdfReader(fichero)
        out = PdfWriter()
        for p in r.pages:
            out.add_page(cuatro_por_hoja([p] * 4))
        with open(hoja, 'wb') as fh:
            out.write(fh)
    return

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        print(__doc__); sys.exit(1)
    if a[0] == 'capitulo':
        cap = int(a[1]); sal = a[2] if len(a) > 2 else 'salidas/libro'
        os.makedirs(sal, exist_ok=True)
        capitulo(cap, f'{sal}/cap{cap}-A4.pdf', A4, 10.5, 18 * mm)
        capitulo(cap, f'{sal}/cap{cap}-A5.pdf', A5, 8.6, 11 * mm)
        cuadernillo(f'{sal}/cap{cap}-A5.pdf', f'{sal}/cap{cap}-cuadernillo-A4.pdf')
        print('hecho:', sal)
    elif a[0] == 'chuleta':
        sal = a[1] if len(a) > 1 else 'salidas/libro'
        os.makedirs(sal, exist_ok=True)
        chuleta(f'{sal}/chuleta-cocina-A6.pdf', f'{sal}/chuleta-cocina-4-por-hoja-A4.pdf')
        print('hecho:', sal)
