#!/usr/bin/env node
// TutorIngles — tools/contenido/validar.js
// Comprueba la base de vocabulario. Errores (paran el test y los generadores):
// columnas, ids, campos obligatorios, tema/fase/nivel válidos, duplicados en un
// mismo tema y la notación del alemán. Avisos (sólo informan): la misma palabra
// en dos temas, letras del alemán escrito que un español leería mal, y la
// figurada inglesa que no coincide con la del motor (la de la base manda).
const { COLUMNAS, idiomas, entradas, temas } = require('./base');

const NIVELES = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const TIPOS = new Set(['palabra', 'frase']);
const REVISADO = { de: new Set(['no', 'sí']), en: new Set(['motor', 'no', 'sí']), fr: new Set(['no', 'sí']) };

/** Quita la puntuación de un token de figurada. */
const limpio = (t) => t.replace(/^[^\p{L}əæëÆËƏ]+|[^\p{L}əæëÆËƏ]+$/gu, '');
const esMayus = (s) => s === s.toUpperCase() && s !== s.toLowerCase();

/**
 * Notación del alemán (la de Stark): sílabas con guion, la fuerte en
 * MAYÚSCULAS, una por palabra; los monosílabos en minúscula. Un nombre propio
 * (Edwin) puede ir con inicial mayúscula.
 */
function erroresNotacionDe(fig) {
  const err = [];
  for (const bruto of fig.split(/[\s/]+/)) {
    const t = limpio(bruto);
    if (!t || /^[a-zA-Z]$/.test(t)) continue;
    if (t.includes('-')) {
      const sil = t.split('-').filter(Boolean);
      const fuertes = sil.filter(esMayus).length;
      const mixtas = sil.filter((s) => !esMayus(s) && s !== s.toLowerCase());
      if (fuertes !== 1) err.push(`«${t}» tiene ${fuertes} sílabas fuertes (debe tener una)`);
      if (mixtas.length) err.push(`«${t}» mezcla mayúsculas y minúsculas en una sílaba`);
    } else if (t !== t.toLowerCase() && !/^\p{Lu}\p{Ll}+$/u.test(t)) {
      err.push(`«${t}» es monosílabo: va en minúscula`);
    }
  }
  return err;
}

/** Letras que, leídas en español, suenan mal (avisos, no errores). */
function avisosLetrasDe(fig) {
  const f = fig.toLowerCase();
  const av = [];
  if (/z/.test(f)) av.push('lleva «z» (en alemán es ts)');
  if (/g[ei]/.test(f)) av.push('lleva «ge/gi» (se leería jota: escribe gue/gui)');
  if (/c(?!h)/.test(f)) av.push('lleva «c» sin h');
  if (/[ßäw]|sch|ie|eu|äu/.test(f)) av.push('lleva letras alemanas sin adaptar (ß ä w sch ie eu)');
  if (/ei/.test(f)) av.push('lleva «ei» (en alemán suena ai)');
  return av;
}

function validar({ conMotor = true } = {}) {
  const errores = [];
  const avisos = [];
  const ts = temas();
  const temaIds = new Set(ts.map((t) => t.id));
  const faseDeTema = Object.fromEntries(ts.map((t) => [t.id, t.fase]));
  let figurarEn = null;
  if (conMotor) { try { ({ figurarEn } = require('./figurar-en')); figurarEn('test'); } catch { figurarEn = null; } }

  const resumen = {};
  for (const lang of idiomas()) {
    const filas = entradas(lang);
    resumen[lang] = filas.length;
    const ids = new Set();
    const porTema = new Map();
    const porTexto = new Map();
    for (const f of filas) {
      const donde = `${lang}.tsv:${f._linea} (${f.id || 'sin id'})`;
      const e = (m) => errores.push(`${donde}: ${m}`);
      const a = (m) => avisos.push(`${donde}: ${m}`);
      if (f._columnas !== COLUMNAS.length) e(`tiene ${f._columnas} columnas y deben ser ${COLUMNAS.length}`);
      if (!f.id) e('falta el id');
      else if (ids.has(f.id)) e('id repetido');
      ids.add(f.id);
      if (f.idioma !== lang) e(`idioma «${f.idioma}» en el fichero de ${lang}`);
      if (!temaIds.has(f.tema)) e(`tema desconocido «${f.tema}» (añádelo a temas.tsv)`);
      else if (String(faseDeTema[f.tema]) !== String(f.fase)) e(`la fase ${f.fase} no es la del tema (${faseDeTema[f.tema]})`);
      if (!NIVELES.has(f.nivel)) e(`nivel «${f.nivel}» no es del MCER`);
      if (!TIPOS.has(f.tipo)) e(`tipo «${f.tipo}» (palabra o frase)`);
      for (const k of ['es', 'texto', 'figurada']) if (!f[k]) e(`falta «${k}»`);
      if (f.ejemplo && (!f.ejemplo_es || !f.ejemplo_figurada)) e('un ejemplo necesita su figurada y su traducción');
      if (REVISADO[lang] && !REVISADO[lang].has(f.revisado_nativo)) e(`revisado_nativo «${f.revisado_nativo}» no vale aquí`);

      const clave = `${f.tema}|${f.texto.toLowerCase()}`;
      if (porTema.has(clave)) e(`repetida en el mismo tema (también en la línea ${porTema.get(clave)})`);
      porTema.set(clave, f._linea);
      const k2 = f.texto.toLowerCase();
      if (porTexto.has(k2)) a(`«${f.texto}» también está en ${porTexto.get(k2)}`);
      else porTexto.set(k2, f.tema);

      if (lang === 'en' && /Ə/.test(f.figurada)) e('figurada con «Ə»: la ə va siempre en minúscula (regla de la app)');
      if (lang === 'de' && f.figurada) {
        for (const m of erroresNotacionDe(f.figurada)) e(`figurada: ${m}`);
        for (const m of avisosLetrasDe(f.figurada)) a(`figurada ${m}: «${f.figurada}»`);
        if (f.ejemplo_figurada) for (const m of erroresNotacionDe(f.ejemplo_figurada)) e(`figurada del ejemplo: ${m}`);
      }
      if (lang === 'en' && figurarEn && f.figurada) {
        const r = figurarEn(f.texto);
        if (!r.faltan.length && r.texto !== f.figurada) a(`la figurada difiere del motor: base «${f.figurada}» · motor «${r.texto}»`);
      }
    }
  }
  return { errores, avisos, resumen };
}

module.exports = { validar, erroresNotacionDe, avisosLetrasDe };

if (require.main === module) {
  const { errores, avisos, resumen } = validar();
  console.log('Entradas:', Object.entries(resumen).map(([k, v]) => `${k} ${v}`).join(' · '));
  if (process.argv.includes('--avisos')) avisos.forEach((x) => console.log('aviso  ' + x));
  else console.log(`${avisos.length} avisos (verlos con --avisos)`);
  errores.forEach((x) => console.log('ERROR  ' + x));
  console.log(errores.length ? `${errores.length} errores` : 'Sin errores.');
  process.exit(errores.length ? 1 : 0);
}
