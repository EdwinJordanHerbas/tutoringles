// TutorIngles — tools/contenido/base.js
// Lee y escribe la base única de vocabulario (contenido/vocabulario/<idioma>.tsv).
// TSV con cabecera, una entrada por línea, sin comillas: se abre con Excel o
// cualquier editor. Ningún campo puede llevar tabuladores ni saltos de línea.
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..', 'contenido');
const COLUMNAS = ['id', 'idioma', 'tema', 'fase', 'nivel', 'tipo', 'es', 'texto', 'figurada', 'ipa',
  'ejemplo', 'ejemplo_figurada', 'ejemplo_es', 'notas', 'revisado_nativo'];

function leerTsv(fichero) {
  const lineas = fs.readFileSync(fichero, 'utf8').replace(/\r/g, '').split('\n').filter((l) => l.length);
  const cab = lineas.shift().split('\t');
  return lineas.map((l, i) => {
    const c = l.split('\t');
    const o = { _linea: i + 2 };
    cab.forEach((k, j) => { o[k] = (c[j] ?? '').trim(); });
    o._columnas = c.length;
    return o;
  });
}

function escribirTsv(fichero, filas, columnas = COLUMNAS) {
  const limpia = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const txt = [columnas.join('\t'), ...filas.map((f) => columnas.map((k) => limpia(f[k])).join('\t'))].join('\n') + '\n';
  fs.writeFileSync(fichero, txt);
}

const idiomas = () => fs.readdirSync(path.join(RAIZ, 'vocabulario'))
  .filter((f) => f.endsWith('.tsv')).map((f) => f.replace('.tsv', ''));

const ficheroDe = (lang) => path.join(RAIZ, 'vocabulario', `${lang}.tsv`);
const entradas = (lang) => leerTsv(ficheroDe(lang));
const temas = () => leerTsv(path.join(RAIZ, 'temas.tsv'));
const fases = () => leerTsv(path.join(RAIZ, 'fases.tsv'));

module.exports = { RAIZ, COLUMNAS, leerTsv, escribirTsv, idiomas, ficheroDe, entradas, temas, fases };
