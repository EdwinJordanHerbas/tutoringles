# Base única de vocabulario

Fuente de todo el material de estudio: las tarjetas de Anki, el libro en PDF, la chuleta
de bolsillo y (más adelante) el contenido de la app. Una palabra se corrige **aquí** y se
regeneran las salidas.

| Fichero | Qué es |
|---|---|
| `vocabulario/en.tsv`, `vocabulario/de.tsv` | Una entrada por línea, separada por tabuladores. Se abre con Excel. |
| `temas.tsv` | Los temas, con su fase y su orden de estudio. |
| `fases.tsv` | 1 urgente (cocina) · 2 vida diaria · 3 universidad · 4 nivel nativo. |
| `dialogos/capN.tsv` | Los diálogos cortos de cada capítulo del libro. |

**Campos**: `id` (no se cambia nunca: Anki lo usa para actualizar en vez de duplicar) ·
`idioma` · `tema` · `fase` · `nivel` (MCER) · `tipo` (palabra/frase) · `es` · `texto` ·
`figurada` · `ipa` · `ejemplo` · `ejemplo_figurada` · `ejemplo_es` · `notas` ·
`revisado_nativo` (`no`/`sí`; en inglés `motor` = la figurada la dio el motor de la app).

**Notación** (no se cambia):
- Inglés: la del motor de la app (`lib/pronunciacion.js`). `tools/contenido/completar.js`
  rellena la que falte y nunca pisa una escrita a mano.
- Alemán: escrita a mano. Sílaba fuerte en MAYÚSCULAS, monosílabos en minúscula,
  ei→ai, ie→i, eu/äu→oi, w→v, v→f, z→ts, j→y, sch→sh, st-/sp-→sht-/shp-, ä→e,
  -er final→a, ch→j, g→gue/gui. La h inicial es un soplo.

## Comandos

```
npm run lexico                                   # diccionario (una vez)
node tools/contenido/completar.js                # figurada inglesa que falte
node tools/contenido/validar.js --avisos         # comprobar la base (también va en npm test)
pip install genanki reportlab pypdf
python3 tools/contenido/anki.py salidas/anki --fase 1
python3 tools/contenido/libro.py chuleta salidas/libro
python3 tools/contenido/libro.py capitulo 1 salidas/libro
```

`salidas/` no va al repo. El repo es público: aquí no entran datos personales.
