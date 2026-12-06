#!/usr/bin/env node
// TutorIngles — tools/contenido/migracion.js
// Pasa una parte de la base de vocabulario (contenido/) a la app: escribe una
// migración idempotente que mete las entradas en `words` y las pone en la cola
// del SRS (`user_words`) por delante de lo que ya había, en el orden de estudio.
//
//   node tools/contenido/migracion.js 39 tirol_cocina --fase 1
//
// - No duplica: si la palabra ya está en `words` para ese idioma, no la toca.
// - Frases → categoría `chunk`; palabras → `work`. El MCER de la base tiene A1 y
//   la tabla empieza en A2: A1 entra como A2.
// - En alemán la figurada va a `audio_hint` (la app no la calcula). En inglés la
//   calcula el motor al vuelo, como siempre.
// - Una migración aplicada no se vuelve a aplicar: para cargar más contenido,
//   generar otra con el número siguiente.
const fs = require('fs');
const path = require('path');
const { entradas, temas, idiomas } = require('./base');
const { validar } = require('./validar');

const [num, nombre, ...resto] = process.argv.slice(2);
if (!/^\d+$/.test(num || '') || !/^[a-z0-9_]+$/.test(nombre || '')) {
  console.error('Uso: node tools/contenido/migracion.js <número> <nombre_en_minúsculas> [--fase N] [--lang en,de]');
  process.exit(1);
}
const opt = (k) => { const i = resto.indexOf(k); return i >= 0 ? resto[i + 1] : null; };
const fase = opt('--fase');
const langs = (opt('--lang') || idiomas().join(',')).split(',');
const FECHA_COLA = opt('--cola') || '2025-12-01';

const { errores } = validar({ conMotor: false });
if (errores.length) { console.error('La base tiene errores; corrígelos antes:\n' + errores.join('\n')); process.exit(1); }

const q = (s) => (s == null || s === '' ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);
const orden = Object.fromEntries(temas().map((t) => [t.id, Number(t.fase) * 100 + Number(t.orden)]));
const nivel = (n) => (['A2', 'B1', 'B2', 'C1'].includes(n) ? n : (n === 'C2' ? 'C1' : 'A2'));

let sql = `-- TutorIngles — migración ${num}: ${nombre.replace(/_/g, ' ')}\n`
  + `-- GENERADA por tools/contenido/migracion.js desde contenido/ (${new Date().toISOString().slice(0, 10)}).\n`
  + '-- No se edita a mano: se corrige la base y se genera otra migración. Idempotente.\n\nBEGIN;\n';
let total = 0;
for (const lang of langs) {
  const filas = entradas(lang)
    .filter((f) => !fase || f.fase === fase)
    .map((f, i) => ({ ...f, _o: orden[f.tema] * 10000 + i }))
    .sort((a, b) => a._o - b._o)
    // la misma palabra en dos temas entra una vez (en el primero que se estudia)
    .filter((f, i, arr) => arr.findIndex((g) => g.texto.toLowerCase() === f.texto.toLowerCase()) === i);
  if (!filas.length) continue;
  total += filas.length;
  const t = `m${num}_${lang}`;
  sql += `\n-- ── ${lang}: ${filas.length} entradas ──\n`
    + `CREATE TEMP TABLE ${t} (word TEXT, translation TEXT, example TEXT, level TEXT, category TEXT, hint TEXT, ord INT) ON COMMIT DROP;\n`
    + `INSERT INTO ${t} VALUES\n`
    + filas.map((f, i) => `  (${[q(f.texto), q(f.es), q(f.ejemplo), q(nivel(f.nivel)), q(f.tipo === 'frase' ? 'chunk' : 'work'),
      q(lang === 'en' ? null : f.figurada), i + 1].join(', ')})`).join(',\n') + ';\n\n'
    + `INSERT INTO words (word, translation, example_sentence, level, category, audio_hint, lang)\n`
    + `SELECT v.word, v.translation, v.example, v.level, v.category, v.hint, '${lang}'\n  FROM ${t} v\n`
    + ` WHERE NOT EXISTS (SELECT 1 FROM words w WHERE w.lang = '${lang}' AND lower(w.word) = lower(v.word))\n ORDER BY v.ord;\n\n`
    + `-- En la cola por delante de lo anterior, en el orden de estudio de la base.\n`
    + `INSERT INTO user_words (profile_id, word_id, next_review_date)\n`
    + `SELECT 1, w.id, DATE '${FECHA_COLA}'\n  FROM words w JOIN ${t} v ON lower(v.word) = lower(w.word)\n`
    + ` WHERE w.lang = '${lang}'\n   AND NOT EXISTS (SELECT 1 FROM user_words uw WHERE uw.profile_id = 1 AND uw.word_id = w.id)\n ORDER BY v.ord;\n`;
}
sql += '\nCOMMIT;\n';
const destino = path.join(__dirname, '..', '..', `migration_${num}_${nombre}.sql`);
fs.writeFileSync(destino, sql);
console.log(`${destino}: ${total} entradas`);
