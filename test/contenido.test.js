// La base única de vocabulario (contenido/) pasa el validador, y la notación
// del alemán se comprueba de verdad.
const test = require('node:test');
const assert = require('node:assert');
const { validar, erroresNotacionDe } = require('../tools/contenido/validar');

test('la base de vocabulario no tiene errores', () => {
  const { errores, resumen } = validar({ conMotor: false });
  assert.deepStrictEqual(errores, []);
  assert.ok(resumen.en > 0 && resumen.de > 0);
});

test('notación del alemán: una sílaba fuerte y monosílabos en minúscula', () => {
  assert.deepStrictEqual(erroresNotacionDe('ij fer-SHTE-e nijt'), []);
  assert.deepStrictEqual(erroresNotacionDe('der KÜL-shrank'), []);
  assert.strictEqual(erroresNotacionDe('ij FER-SHTE-e nijt').length, 1);
  assert.strictEqual(erroresNotacionDe('DER KÜL-shrank').length, 1);
  assert.strictEqual(erroresNotacionDe('der kül-shrank').length, 1);
});
