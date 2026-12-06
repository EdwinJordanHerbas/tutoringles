// TutorIngles — lib/diario.js
//
// Lo que no toca la base del diario de estudio: limpiar lo que llega del
// cliente, sumar la semana contra sus metas y leer el plan de contenido/agenda/
// (el mismo que imprime tools/contenido/agenda.py, para que el papel y la app
// digan lo mismo).

const fs = require('fs');
const path = require('path');

// El primer día en el Tirol: la semana 1 va de aquí al domingo, y sus metas
// se reparten sólo entre los días que tiene.
const INICIO = '2026-12-10';

// Metas por semana completa (plan del 6-dic-2026): Anki los 7 días, unas 17 h
// de idioma, 20 tarjetas nuevas al día y 3 conversaciones en alemán.
const META = { horas: 17, tarjetas_dia: 20, conversaciones: 3 };

const DIR_AGENDA = path.join(__dirname, '..', 'contenido', 'agenda');

const esFecha = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && !Number.isNaN(Date.parse(s + 'T00:00:00Z'))
  && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

function sumarDias(fecha, n) {
  const d = new Date(fecha + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** El lunes de la semana de `fecha` (AAAA-MM-DD). */
function lunesDe(fecha) {
  const d = new Date(fecha + 'T00:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  return sumarDias(fecha, -dow);
}

/** Semana número N desde la llegada (la de INICIO es la 1). */
function numeroSemana(fecha) {
  const dias = (Date.parse(lunesDe(fecha)) - Date.parse(lunesDe(INICIO))) / 86400000;
  return Math.floor(dias / 7) + 1;
}

// ── limpiar lo que llega ──
const texto = (v, max = 2000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const hora = (v) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
function entero(v, min, max, porDefecto) {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || !Number.isFinite(n)) return porDefecto;
  return Math.min(max, Math.max(min, Math.round(n)));
}
function escala(v) {
  const n = entero(v, 1, 5, null);
  return n;
}

/** Deja un día listo para la base: nada que no sea de la tabla y todo en su rango. */
function limpiarDia(b = {}) {
  const sueno = Number(b.sueno_h);
  return {
    turno_ini: hora(b.turno_ini),
    turno_fin: hora(b.turno_fin),
    dia_libre: b.dia_libre === true,
    sueno_h: b.sueno_h === '' || b.sueno_h == null || !Number.isFinite(sueno)
      ? null : Math.min(24, Math.max(0, Math.round(sueno * 2) / 2)),
    animo: escala(b.animo),
    energia: escala(b.energia),
    anki: b.anki === true,
    min_en: entero(b.min_en, 0, 1440, 0),
    min_de: entero(b.min_de, 0, 1440, 0),
    min_hablar: entero(b.min_hablar, 0, 1440, 0),
    conversaciones: entero(b.conversaciones, 0, 50, 0),
    frase_en: texto(b.frase_en, 300),
    frase_de: texto(b.frase_de, 300),
    aprendido: texto(b.aprendido),
    costado: texto(b.costado),
    sentido: texto(b.sentido),
    manana: texto(b.manana),
  };
}
const CAMPOS_DIA = Object.keys(limpiarDia());

function limpiarPalabra(b = {}) {
  const lang = b.lang === 'de' ? 'de' : b.lang === 'en' ? 'en' : null;
  const t = texto(b.texto, 200);
  const s = texto(b.significado, 400);
  if (!lang || !t || !s) return null;
  return { lang, texto: t, figurada: texto(b.figurada, 200), significado: s };
}

function limpiarSemana(b = {}) {
  return { mejor: texto(b.mejor), costado: texto(b.costado), cambio: texto(b.cambio), para_claude: texto(b.para_claude) };
}
const CAMPOS_SEMANA = Object.keys(limpiarSemana());

const NIVELES_EN = ['A2', 'B1', 'B1+', 'B2'];
const NIVELES_DE = ['A0', 'A1', 'A2', 'B1'];
function limpiarMes(b = {}) {
  return {
    mis_metas: texto(b.mis_metas), conseguido: texto(b.conseguido), no_funciono: texto(b.no_funciono),
    cambio: texto(b.cambio),
    nivel_en: NIVELES_EN.includes(b.nivel_en) ? b.nivel_en : null,
    nivel_de: NIVELES_DE.includes(b.nivel_de) ? b.nivel_de : null,
  };
}
const CAMPOS_MES = Object.keys(limpiarMes());

/** Una palabra de varias va como frase hecha en el SRS; una sola, como palabra del trabajo. */
const categoriaDe = (t) => (/\s/.test(t.trim()) ? 'chunk' : 'work');

/**
 * La semana sumada contra sus metas.
 * dias: filas de diario_dias de esa semana (fecha AAAA-MM-DD o Date).
 * palabras: número de palabras apuntadas esa semana.
 */
function resumenSemana(lunes, dias, palabras) {
  const desde = lunes < INICIO && sumarDias(lunes, 6) >= INICIO ? INICIO : lunes;
  const n = (Date.parse(sumarDias(lunes, 6)) - Date.parse(desde)) / 86400000 + 1;
  const iso = (f) => (f instanceof Date ? f.toISOString().slice(0, 10) : String(f).slice(0, 10));
  const porDia = new Map(dias.map((d) => [iso(d.fecha), d]));
  const animo = [];
  for (let i = 0; i < 7; i++) {
    const d = porDia.get(sumarDias(lunes, i));
    animo.push(d && d.animo != null ? Number(d.animo) : null);
  }
  const minutos = dias.reduce((s, d) => s + (Number(d.min_en) || 0) + (Number(d.min_de) || 0) + (Number(d.min_hablar) || 0), 0);
  return {
    lunes, domingo: sumarDias(lunes, 6), semana: numeroSemana(lunes), dias_semana: n,
    hecho: {
      dias_anki: dias.filter((d) => d.anki === true).length,
      horas: Math.round(minutos / 6) / 10,
      min_en: dias.reduce((s, d) => s + (Number(d.min_en) || 0), 0),
      min_de: dias.reduce((s, d) => s + (Number(d.min_de) || 0), 0),
      min_hablar: dias.reduce((s, d) => s + (Number(d.min_hablar) || 0), 0),
      palabras,
      conversaciones: dias.reduce((s, d) => s + (Number(d.conversaciones) || 0), 0),
      dias_apuntados: dias.length,
    },
    meta: {
      dias_anki: n,
      horas: Math.round(META.horas * n / 7),
      tarjetas: META.tarjetas_dia * n,
      conversaciones: META.conversaciones,
    },
    animo,
  };
}

// ── el plan: contenido/agenda/*.tsv ──
function leerTsv(fichero) {
  const lineas = fs.readFileSync(fichero, 'utf8').split('\n').filter((l) => l.trim());
  const cab = lineas.shift().split('\t');
  return lineas.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [cab[i], v])));
}

let _plan = null;
function cargarPlan(dir = DIR_AGENDA) {
  if (_plan && dir === DIR_AGENDA) return _plan;
  const p = { hitos: leerTsv(path.join(dir, 'hitos.tsv')), meses: leerTsv(path.join(dir, 'meses.tsv')) };
  p.hitos.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  if (dir === DIR_AGENDA) _plan = p;
  return p;
}

/** Lo que toca en `fecha`: las metas del mes y las tres fechas importantes siguientes. */
function planPara(fecha, plan = cargarPlan()) {
  const mes = fecha.slice(0, 7);
  return {
    mes,
    metas: plan.meses.find((m) => m.mes === mes) || null,
    hoy: plan.hitos.filter((h) => h.fecha === fecha).map((h) => h.texto),
    proximos: plan.hitos.filter((h) => h.fecha >= fecha).slice(0, 3),
    semana: numeroSemana(fecha),
    meta_semana: { horas: META.horas, tarjetas: META.tarjetas_dia * 7, conversaciones: META.conversaciones },
  };
}

module.exports = {
  INICIO, META, esFecha, sumarDias, lunesDe, numeroSemana,
  limpiarDia, CAMPOS_DIA, limpiarPalabra, limpiarSemana, CAMPOS_SEMANA, limpiarMes, CAMPOS_MES,
  NIVELES_EN, NIVELES_DE, categoriaDe, resumenSemana, cargarPlan, planPara,
};
