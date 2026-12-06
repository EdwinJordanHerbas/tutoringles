#!/usr/bin/env node
// TutorIngles — tools/contenido/completar.js
// Rellena en contenido/vocabulario/en.tsv la figurada y el AFI que falten,
// con el motor de la app. NUNCA pisa una figurada escrita: la de la base manda.
// En alemán no hace nada: la figurada alemana se escribe a mano.
const { entradas, escribirTsv, ficheroDe } = require('./base');
const { figurarEn } = require('./figurar-en');

const filas = entradas('en');
let fig = 0, ipa = 0;
const faltan = [];
for (const f of filas) {
  if (!f.figurada) {
    const r = figurarEn(f.texto);
    if (r.faltan.length) faltan.push(`${f.id}: ${f.texto} (sin diccionario: ${r.faltan.join(', ')})`);
    else { f.figurada = r.texto; fig++; }
  }
  if (!f.ipa && f.tipo === 'palabra') {
    const r = figurarEn(f.texto);
    if (r.ipa) { f.ipa = r.ipa; ipa++; }
  }
  if (f.ejemplo && !f.ejemplo_figurada) {
    const r = figurarEn(f.ejemplo);
    if (!r.faltan.length) f.ejemplo_figurada = r.texto;
  }
}
escribirTsv(ficheroDe('en'), filas);
console.log(`figurada añadida: ${fig} · AFI añadido: ${ipa}`);
if (faltan.length) { console.log('Escribir a mano:'); faltan.forEach((x) => console.log('  ' + x)); }
