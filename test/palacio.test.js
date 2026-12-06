// Tests del palacio de la memoria (lib/palacio.js) y de su API contra el
// servidor local si está arrancado (como los demás tests de API).
const test = require('node:test');
const assert = require('node:assert');
const P = require('../lib/palacio');

test('plantillas: cada una con nombre, descripción y sitios sin repetir', () => {
  assert.ok(P.PLANTILLAS.length >= 3);
  for (const t of P.PLANTILLAS) {
    assert.ok(t.clave && t.nombre && t.descripcion, t.clave);
    assert.ok(t.lugares.length >= 8 && t.lugares.length <= 12, t.clave);
    assert.strictEqual(new Set(t.lugares).size, t.lugares.length, `${t.clave}: sitios repetidos`);
    for (const l of t.lugares) assert.ok(l.length <= P.MAX.nombre);
  }
  assert.strictEqual(P.plantilla('restaurante').nombre, 'La cocina del restaurante');
  assert.strictEqual(P.plantilla('constructor'), null);
});

test('los ejemplos llevan figurada, y el alemán va marcado para revisar', () => {
  for (const e of P.EJEMPLOS) {
    assert.ok(e.figurada && e.clave && e.imagen, e.palabra);
    if (e.lang === 'de') assert.ok(e.palabra.endsWith('*'), 'el alemán lo escribió una IA');
  }
});

test('limpiar: recorta, exige nombre y descarta lo que no toca', () => {
  assert.strictEqual(P.limpiarPalacio({ nombre: '   ' }), null);
  assert.deepStrictEqual(P.limpiarPalacio({ nombre: '  Casa ', descripcion: 5, profile_id: 9 }), { nombre: 'Casa', descripcion: '' });
  assert.strictEqual(P.limpiarLugar({ nombre: 'x'.repeat(200) }).nombre.length, P.MAX.nombre);
  assert.strictEqual(P.limpiarColocacion({ word_id: 'abc' }), null);
  assert.strictEqual(P.limpiarColocacion({ word_id: -3 }), null);
  assert.deepStrictEqual(P.limpiarColocacion({ word_id: '12', clave: ' cinco ', imagen: 7 }), { word_id: 12, clave: 'cinco', imagen: '' });
});

test('limpiarRecorrido: sin repetidos, sólo ids válidos, ok sólo si es true', () => {
  const r = P.limpiarRecorrido({ resultados: [{ id: 3, ok: true }, { id: 3, ok: false }, { id: 'x', ok: true }, { id: 4, ok: 'true' }, null] });
  assert.deepStrictEqual(r, [{ id: 3, ok: true }, { id: 4, ok: false }]);
  assert.deepStrictEqual(P.limpiarRecorrido({}), []);
});

test('veredicto según el porcentaje', () => {
  assert.match(P.veredicto(0, 0), /Aún no hay palabras/);
  assert.match(P.veredicto(5, 0), /Todas/);
  assert.match(P.veredicto(7, 3), /^70 %/);
  assert.match(P.veredicto(1, 3), /^25 %/);
});

// ── API (se salta si no hay servidor en :3400) ──
const BASE = process.env.TEST_URL || 'http://127.0.0.1:3400';
async function hayServidor() {
  try { return (await fetch(`${BASE}/ping`)).ok; } catch { return false; }
}
const json = (r) => r.json();
const api = (ruta, metodo = 'GET', cuerpo) => fetch(`${BASE}${ruta}`, {
  method: metodo, headers: { 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });

test('API: crear desde plantilla, colocar, recorrer y que lo fallado vuelva hoy al repaso', async (t) => {
  if (!(await hayServidor())) return t.skip('sin servidor');
  const { id } = await api('/palacio', 'POST', { plantilla: 'casa', nombre: 'Test palacio' }).then(json);
  try {
    const p = await api(`/palacio/${id}`).then(json);
    assert.strictEqual(p.lugares.length, P.plantilla('casa').lugares.length);
    assert.deepStrictEqual(p.lugares.map((l) => l.orden), p.lugares.map((_, i) => i + 1));
    const [w] = await api('/palacio/buscar/palabras?lang=de&q=Spüle').then(json);
    assert.strictEqual(w.lang, 'de');
    const r = await api(`/palacio/lugares/${p.lugares[8].id}/palabras`, 'POST', { word_id: w.id, clave: 'espuela', imagen: 'x' });
    assert.strictEqual(r.status, 200);
    // colocar otra vez la misma en el mismo sitio actualiza, no duplica
    await api(`/palacio/lugares/${p.lugares[8].id}/palabras`, 'POST', { word_id: w.id, clave: 'espuela 2' });
    const p2 = await api(`/palacio/${id}`).then(json);
    assert.strictEqual(p2.lugares[8].palabras.length, 1);
    assert.strictEqual(p2.lugares[8].palabras[0].clave, 'espuela 2');
    assert.ok(p2.lugares[8].palabras[0].audio_hint, 'el alemán trae su figurada escrita');
    const donde = await api(`/palacio/palabra/${w.id}`).then(json);
    assert.ok(donde.some((d) => d.palacio === 'Test palacio'));
    // reordenar: el último pasa a primero
    const ids = p2.lugares.map((l) => l.id);
    await api(`/palacio/${id}/orden`, 'PUT', { ids: [ids.at(-1), ...ids.slice(0, -1)] });
    const p3 = await api(`/palacio/${id}`).then(json);
    assert.strictEqual(p3.lugares[0].id, ids.at(-1));
    // recorrido con un fallo
    const fin = await api(`/palacio/${id}/recorrido`, 'POST', { resultados: [{ id: p2.lugares[8].palabras[0].id, ok: false }, { id: 999999, ok: true }] }).then(json);
    assert.deepStrictEqual([fin.aciertos, fin.fallos], [0, 1]);
    const due = await api('/user-words?due=1&lang=de').then(json);
    assert.ok(due.some((x) => x.word_id === w.id), 'lo fallado vuelve hoy a PALABRAS');
    // ids ajenos o inexistentes no se tocan
    assert.strictEqual((await api('/palacio/lugares/999999', 'PUT', { nombre: 'x' })).status, 404);
    assert.strictEqual((await api('/palacio', 'POST', { nombre: ' ' })).status, 400);
  } finally {
    await api(`/palacio/${id}`, 'DELETE');
  }
  assert.strictEqual((await api(`/palacio/${id}`)).status, 404);
});

test('API: las frases de HABLAR son frases enteras y no pasan de B1', async (t) => {
  if (!(await hayServidor())) return t.skip('sin servidor');
  for (const lang of ['en', 'de']) {
    const f = await api(`/hablar/frases?lang=${lang}`).then(json);
    assert.ok(f.length > 20, lang);
    for (const x of f) {
      assert.ok(['A1', 'A2', 'B1'].includes(x.level), x.word);
      assert.match(x.word, /[.?!]$/);
      assert.ok(x.translation);
      if (lang === 'de') assert.ok(x.audio_hint, `${x.word} sin figurada`);
      else assert.ok(x.pron, `${x.word} sin figurada`);
    }
  }
});
