// TutorIngles — tools/contenido/figurar-en.js
// La figurada inglesa sin base de datos: lee data/lexicon.tsv (lo genera
// tools/generar-lexico.js) y las correcciones a mano de la migración 16
// (pron_overrides), igual que cargarIpa() en server.js. Así los generadores
// de Anki y del PDF sacan exactamente la figurada que enseña la app.
const fs = require('fs');
const path = require('path');
const pron = require('../../lib/pronunciacion');

const RAIZ = path.join(__dirname, '..', '..');
let _mapa = null;

function cargar() {
  if (_mapa) return _mapa;
  const lex = path.join(RAIZ, 'data', 'lexicon.tsv');
  if (!fs.existsSync(lex)) throw new Error('Falta data/lexicon.tsv: ejecuta antes `npm run lexico`');
  const mapa = new Map();
  for (const linea of fs.readFileSync(lex, 'utf8').split('\n')) {
    const [w, ipa] = linea.split('\t');
    if (w && ipa && !mapa.has(w)) mapa.set(w, { ipa, nota: null });
  }
  // pron_overrides: filas ('word', 'ipa', 'nota'|NULL, 'motivo') de la migración 16.
  const sql = fs.readFileSync(path.join(RAIZ, 'migration_16_pronunciacion.sql'), 'utf8');
  const bloque = sql.slice(sql.indexOf('INSERT INTO pron_overrides'));
  const fin = bloque.indexOf('ON CONFLICT');
  const re = /\(\s*'((?:[^']|'')*)'\s*,\s*'((?:[^']|'')*)'\s*,\s*(NULL|'((?:[^']|'')*)')/g;
  let m;
  while ((m = re.exec(bloque.slice(0, fin)))) {
    const un = (s) => (s == null ? null : s.replace(/''/g, "'"));
    mapa.set(un(m[1]), { ipa: un(m[2]), nota: un(m[4]) });
  }
  _mapa = mapa;
  return mapa;
}

const buscar = (k) => cargar().get(k) || null;

/** Figurada de un texto inglés. Devuelve { texto, ipa, cobertura, faltan }. */
function figurarEn(texto) {
  const r = pron.figurarTexto(texto, buscar);
  const palabras = r.piezas.filter((p) => p.tipo === 'palabra');
  return {
    texto: r.texto,
    ipa: palabras.length === 1 && palabras[0].ipa ? `/${String(palabras[0].ipa).replace(/\//g, '')}/` : '',
    cobertura: r.cobertura,
    faltan: palabras.filter((p) => !p.fig).map((p) => p.original),
  };
}

module.exports = { figurarEn, buscar };

if (require.main === module) {
  for (const t of process.argv.slice(2)) {
    const r = figurarEn(t);
    console.log(`${t}\t${r.texto}\t${r.ipa}${r.faltan.length ? '\tFALTAN: ' + r.faltan.join(',') : ''}`);
  }
}
