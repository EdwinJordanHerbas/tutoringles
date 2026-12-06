// Tests del diario de estudio (lib/diario.js): limpiar lo que llega, la semana
// contra sus metas y que el plan sale de los mismos ficheros que la agenda impresa.
const test = require('node:test');
const assert = require('node:assert');
const d = require('../lib/diario');

test('lunesDe y numeroSemana: la semana 1 es la de la llegada', () => {
  assert.strictEqual(d.lunesDe('2026-12-10'), '2026-12-07');
  assert.strictEqual(d.lunesDe('2026-12-13'), '2026-12-07');
  assert.strictEqual(d.lunesDe('2026-12-14'), '2026-12-14');
  assert.strictEqual(d.lunesDe('2027-01-01'), '2026-12-28');
  assert.strictEqual(d.numeroSemana('2026-12-10'), 1);
  assert.strictEqual(d.numeroSemana('2026-12-14'), 2);
  assert.strictEqual(d.numeroSemana('2027-03-14'), 14);
});

test('esFecha rechaza lo que no es una fecha real', () => {
  assert.ok(d.esFecha('2026-12-10'));
  for (const f of ['2026-02-30', '2026-13-01', 'hoy', '2026-1-1', '', null, "2026-12-10'; --"]) {
    assert.ok(!d.esFecha(f), f);
  }
});

test('limpiarDia: sólo los campos de la tabla y cada uno en su rango', () => {
  const x = d.limpiarDia({
    turno_ini: '08:30', turno_fin: '25:00', animo: 9, energia: '3', sueno_h: '7.3', min_en: '-5',
    min_de: '45', conversaciones: 300, anki: 'true', dia_libre: true, aprendido: '  Kühlhaus  ',
    sentido: '   ', profile_id: 99, fecha: '2000-01-01',
  });
  assert.deepStrictEqual(Object.keys(x), d.CAMPOS_DIA);
  assert.strictEqual(x.turno_ini, '08:30');
  assert.strictEqual(x.turno_fin, null);
  assert.strictEqual(x.animo, 5);
  assert.strictEqual(x.energia, 3);
  assert.strictEqual(x.sueno_h, 7.5);
  assert.strictEqual(x.min_en, 0);
  assert.strictEqual(x.min_de, 45);
  assert.strictEqual(x.conversaciones, 50);
  assert.strictEqual(x.anki, false, 'sólo true cuenta como true');
  assert.strictEqual(x.dia_libre, true);
  assert.strictEqual(x.aprendido, 'Kühlhaus');
  assert.strictEqual(x.sentido, null);
  assert.strictEqual(d.limpiarDia({ animo: '' }).animo, null, 'quitar el ánimo lo deja vacío, no en 1');
});

test('limpiarPalabra exige idioma, palabra y significado', () => {
  assert.strictEqual(d.limpiarPalabra({ lang: 'fr', texto: 'a', significado: 'b' }), null);
  assert.strictEqual(d.limpiarPalabra({ lang: 'de', texto: ' ', significado: 'b' }), null);
  assert.deepStrictEqual(d.limpiarPalabra({ lang: 'de', texto: 'das Kühlhaus', figurada: '', significado: 'cámara' }),
    { lang: 'de', texto: 'das Kühlhaus', figurada: null, significado: 'cámara' });
  assert.strictEqual(d.categoriaDe('Kühlhaus'), 'work');
  assert.strictEqual(d.categoriaDe('Wo kommt das hin?'), 'chunk');
});

test('limpiarMes sólo acepta los niveles de la lista', () => {
  assert.strictEqual(d.limpiarMes({ nivel_en: 'B2' }).nivel_en, 'B2');
  assert.strictEqual(d.limpiarMes({ nivel_en: 'C2' }).nivel_en, null);
  assert.strictEqual(d.limpiarMes({ nivel_de: 'A1' }).nivel_de, 'A1');
});

test('resumenSemana: suma, reparte el ánimo por día y ajusta la meta de la semana 1', () => {
  const dias = [
    { fecha: '2026-12-10', animo: 3, anki: true, min_en: 30, min_de: 0, min_hablar: 0, conversaciones: 0 },
    { fecha: '2026-12-12', animo: 5, anki: true, min_en: 60, min_de: 45, min_hablar: 30, conversaciones: 2 },
  ];
  const r = d.resumenSemana('2026-12-07', dias, 9);
  assert.strictEqual(r.semana, 1);
  assert.strictEqual(r.dias_semana, 4, 'del jueves 10 al domingo 13');
  assert.deepStrictEqual(r.animo, [null, null, null, 3, null, 5, null]);
  assert.strictEqual(r.hecho.dias_anki, 2);
  assert.strictEqual(r.hecho.horas, 2.8);
  assert.strictEqual(r.hecho.palabras, 9);
  assert.strictEqual(r.hecho.conversaciones, 2);
  assert.deepStrictEqual(r.meta, { dias_anki: 4, horas: 10, tarjetas: 80, conversaciones: 3 });
  const llena = d.resumenSemana('2026-12-14', [], 0);
  assert.deepStrictEqual(llena.meta, { dias_anki: 7, horas: 17, tarjetas: 140, conversaciones: 3 });
});

test('el plan sale de contenido/agenda, el mismo que la agenda impresa', () => {
  const p = d.planPara('2026-12-11');
  assert.ok(p.metas && p.metas.ingles, 'diciembre tiene metas');
  assert.ok(p.hoy.length >= 1, 'el 11-dic tiene su hito');
  assert.ok(p.proximos.every((h) => h.fecha >= '2026-12-11'));
  assert.strictEqual(p.proximos.length, 3);
  const marzo = d.planPara('2027-03-01');
  assert.ok(marzo.proximos.some((h) => h.fecha === '2027-03-02'), 'el plazo de HOK del 2-mar');
});
