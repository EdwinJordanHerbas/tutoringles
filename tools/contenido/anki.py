#!/usr/bin/env python3
"""TutorIngles — tools/contenido/anki.py

Genera los mazos de Anki desde la base única (contenido/vocabulario/*.tsv).

    pip install genanki
    python3 tools/contenido/anki.py [carpeta_salida] [--fase 1]

Un .apkg por idioma, con un submazo por tema numerado en el orden de estudio
(Tirol::Inglés::01 Cuando no entiendes…). Cada nota da DOS tarjetas, que es el
«repaso doble»: español → idioma (la difícil: producir) e idioma → español.
Los ids de nota salen del id de la base: al regenerar e importar otra vez, Anki
actualiza las tarjetas en vez de duplicarlas y conserva el progreso.
"""
import csv, os, sys, html, hashlib
import genanki

RAIZ = os.path.join(os.path.dirname(__file__), '..', '..', 'contenido')
NOMBRE = {'en': 'Inglés', 'de': 'Alemán', 'fr': 'Francés'}
VOZ = {'en': 'en_GB', 'de': 'de_DE', 'fr': 'fr_FR'}

def leer(f):
    with open(f, encoding='utf8') as fh:
        return list(csv.DictReader(fh, delimiter='\t', quoting=csv.QUOTE_NONE))

def num(s):
    # id estable de 31 bits a partir de un texto
    return int(hashlib.sha1(s.encode()).hexdigest()[:8], 16) & 0x7FFFFFFF

CSS = """
.card { font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; font-size: 22px;
        text-align: center; color: #111; background: #fff; line-height: 1.35; padding: 8px; }
.night_mode .card, .nightMode .card { color: #eee; background: #1c1c1e; }
.tema { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #888; margin-bottom: 14px; }
.es { font-size: 24px; }
.texto { font-size: 28px; font-weight: 700; margin-top: 6px; }
.fig { font-size: 22px; margin-top: 8px; font-family: Menlo, "Courier New", monospace; color: #0a5c9e; }
.night_mode .fig, .nightMode .fig { color: #7cc4ff; }
.ipa { font-size: 14px; color: #888; margin-top: 4px; }
.ej { font-size: 17px; margin-top: 14px; color: #333; }
.night_mode .ej, .nightMode .ej { color: #ccc; }
.nota { font-size: 15px; margin-top: 14px; color: #555; font-style: italic; }
.night_mode .nota, .nightMode .nota { color: #aaa; }
.aviso { font-size: 12px; margin-top: 16px; color: #a15c00; }
.pista { font-size: 13px; color: #999; margin-top: 10px; }
hr#answer { margin: 14px 0; }
"""

def modelo(lang):
    voz = VOZ[lang]
    detras = (
        '<div class="texto">{{Texto}}</div>'
        '<div class="fig">{{Figurada}}</div>'
        '{{#IPA}}<div class="ipa">{{IPA}}</div>{{/IPA}}'
        '{{#Ejemplo}}<div class="ej"><b>{{Ejemplo}}</b><br><span class="fig" style="font-size:16px">{{EjemploFigurada}}</span><br>{{EjemploEs}}</div>{{/Ejemplo}}'
        '{{#Notas}}<div class="nota">{{Notas}}</div>{{/Notas}}'
        '{{#Aviso}}<div class="aviso">{{Aviso}}</div>{{/Aviso}}'
        f'<div style="display:none">{{{{tts {voz}:Texto}}}}</div>'
    )
    return genanki.Model(
        num(f'tutoringles-modelo-{lang}-v1'),
        f'TutorIngles {NOMBRE[lang]} (repaso doble)',
        fields=[{'name': n} for n in ['Id', 'Español', 'Texto', 'Figurada', 'IPA', 'Ejemplo', 'EjemploFigurada',
                                      'EjemploEs', 'Notas', 'Tema', 'Aviso']],
        templates=[
            {'name': f'Español → {NOMBRE[lang]}',
             'qfmt': '<div class="tema">{{Tema}}</div><div class="es">{{Español}}</div>'
                     f'<div class="pista">¿Cómo se dice en {NOMBRE[lang].lower()}? Dilo en voz alta.</div>',
             'afmt': '<div class="tema">{{Tema}}</div><div class="es">{{Español}}</div><hr id="answer">' + detras},
            {'name': f'{NOMBRE[lang]} → Español',
             'qfmt': '<div class="tema">{{Tema}}</div><div class="texto">{{Texto}}</div>'
                     '<div class="pista">¿Qué significa?</div>',
             'afmt': '<div class="tema">{{Tema}}</div><div class="texto">{{Texto}}</div><hr id="answer">'
                     '<div class="es">{{Español}}</div><div class="fig">{{Figurada}}</div>'
                     '{{#Notas}}<div class="nota">{{Notas}}</div>{{/Notas}}'
                     '{{#Aviso}}<div class="aviso">{{Aviso}}</div>{{/Aviso}}'},
        ],
        css=CSS,
        sort_field_index=1,
    )

def main():
    args = [a for a in sys.argv[1:]]
    fase = None
    if '--fase' in args:
        i = args.index('--fase'); fase = args[i + 1]; del args[i:i + 2]
    salida = args[0] if args else 'salidas/anki'
    os.makedirs(salida, exist_ok=True)
    temas = {t['id']: t for t in leer(os.path.join(RAIZ, 'temas.tsv'))}
    resumen = []
    for fich in sorted(os.listdir(os.path.join(RAIZ, 'vocabulario'))):
        lang = fich[:-4]
        filas = leer(os.path.join(RAIZ, 'vocabulario', fich))
        if fase: filas = [f for f in filas if f['fase'] == fase]
        if not filas: continue
        m = modelo(lang)
        mazos = {}
        for f in filas:
            t = temas[f['tema']]
            nombre = f"Tirol::{NOMBRE[lang]}::F{t['fase']}-{int(t['orden']):02d} {t['titulo']}"
            if nombre not in mazos:
                mazos[nombre] = genanki.Deck(num('mazo-' + nombre), nombre)
            aviso = 'Escrito por IA: pendiente de que lo revise un nativo.' if f['revisado_nativo'] == 'no' else ''
            e = lambda k: html.escape(f[k] or '')
            nota = genanki.Note(
                model=m,
                fields=[e('id'), e('es'), e('texto'), e('figurada'), e('ipa'), e('ejemplo'), e('ejemplo_figurada'),
                        e('ejemplo_es'), e('notas'), html.escape(t['titulo']), aviso],
                guid=genanki.guid_for('tutoringles', f['id']),
                tags=[f"tema::{f['tema']}", f"fase{f['fase']}", f['nivel']] + (['sin-revisar'] if aviso else []),
            )
            mazos[nombre].add_note(nota)
        destino = os.path.join(salida, f"tirol-{lang}{'-fase' + fase if fase else ''}.apkg")
        genanki.Package(list(mazos.values())).write_to_file(destino)
        resumen.append(f"{destino}: {len(filas)} notas, {2 * len(filas)} tarjetas, {len(mazos)} temas")
    print('\n'.join(resumen))

if __name__ == '__main__':
    main()
