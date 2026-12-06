// TutorIngles — lib/palacio.js
// El palacio de la memoria (método de los lugares): plantillas para empezar,
// limpieza de lo que llega por la API y el resumen de un recorrido.
// Las rutas están en lib/rutas-palacio.js.

// Plantillas para empezar. Son sitios que se recorren en orden sin pensar: el
// palacio funciona porque el ORDEN ya lo sabes, y sólo tienes que aprender qué
// hay en cada sitio. Diez lugares es un buen tamaño para empezar; se pueden
// cambiar, quitar y añadir.
const PLANTILLAS = [
  {
    clave: 'casa',
    nombre: 'Mi casa de siempre',
    descripcion: 'La casa que mejor conoces. Entras por la puerta y la recorres siempre en el mismo sentido.',
    lugares: ['La puerta de entrada', 'El felpudo', 'El perchero', 'El sofá', 'La tele',
      'La mesa del comedor', 'La nevera', 'Los fogones', 'El fregadero', 'La ducha'],
  },
  {
    clave: 'restaurante',
    nombre: 'La cocina del restaurante',
    descripcion: 'Tu turno en orden, desde que llegas hasta que te vas. Lo recorres cada día, así que se refuerza solo.',
    lugares: ['La puerta de personal', 'El vestuario', 'El tablón del cuadrante', 'La cámara frigorífica',
      'El almacén', 'La mesa de preparación', 'Los fogones', 'La freidora', 'El lavavajillas', 'El mostrador'],
  },
  {
    clave: 'oficina',
    nombre: 'Una oficina que conozcas',
    descripcion: 'Una oficina, un colegio o cualquier sitio de trabajo que recuerdes bien, de la entrada hacia dentro.',
    lugares: ['La puerta de cristal', 'La recepción', 'El ascensor', 'El pasillo', 'La máquina de café',
      'Tu mesa', 'La silla', 'La impresora', 'La sala de reuniones', 'La ventana'],
  },
  {
    clave: 'bloque',
    nombre: 'Tu bloque de pisos',
    descripcion: 'El edificio entero, de la calle hacia arriba. Da para muchos sitios: cuando llenes uno, sigue por el siguiente piso.',
    lugares: ['La acera de enfrente', 'El portal', 'Los buzones', 'La escalera', 'El primer rellano',
      'La puerta del vecino', 'Tu puerta', 'El tejado', 'El trastero', 'El garaje'],
  },
  {
    clave: 'camino',
    nombre: 'El camino al trabajo',
    descripcion: 'Del alojamiento a la cocina. Sirve para repasar andando, sin libreta.',
    lugares: ['La puerta del alojamiento', 'La primera curva', 'La parada del bus', 'El asiento del bus',
      'La estación del telecabina', 'La cabina subiendo', 'La llegada arriba', 'La entrada del restaurante'],
  },
];

// Cómo se usa, en cuatro pasos. Los ejemplos llevan su figurada (regla del
// proyecto: nada en inglés o alemán sin cómo suena). El alemán, con *: lo
// escribe una IA y conviene que lo mire un nativo.
const GUIA = [
  { titulo: 'Elige un recorrido que ya sepas', texto: 'Tu casa, la cocina del turno o el camino al trabajo. Lo importante es que el orden de los sitios te salga solo, sin pensar.' },
  { titulo: 'Busca un gancho que suene parecido', texto: 'Una palabra en español que se parezca al SONIDO de la nueva. Mira la figurada, no cómo se escribe.' },
  { titulo: 'Hazla imagen, y exagerada', texto: 'Junta el sitio, el gancho y el significado en una escena rara, grande, que se mueva o que huela. Cuanto más absurda, mejor se queda.' },
  { titulo: 'Recórrelo de cabeza', texto: 'Por la noche o andando: sitio por sitio, di la palabra EN VOZ ALTA antes de mirarla. Lo que no recuerdes vuelve hoy al repaso de PALABRAS.' },
];
const EJEMPLOS = [
  { lugar: 'El fregadero', lang: 'en', palabra: 'sink', figurada: 'SINGK', significado: 'fregadero',
    clave: 'cinco', imagen: 'Cinco platos gigantes se hunden en el fregadero haciendo «singk, singk».' },
  { lugar: 'El fregadero', lang: 'de', palabra: 'die Spüle*', figurada: 'di SHPÜ-le', significado: 'el fregadero',
    clave: 'espuela', imagen: 'Un vaquero frota los platos del fregadero con la espuela de su bota.' },
];

const MAX = { nombre: 80, detalle: 300, clave: 120, imagen: 500, descripcion: 300 };

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const entero = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };

function limpiarPalacio(b = {}) {
  const nombre = texto(b.nombre, MAX.nombre);
  if (!nombre) return null;
  return { nombre, descripcion: texto(b.descripcion, MAX.descripcion) };
}

function limpiarLugar(b = {}) {
  const nombre = texto(b.nombre, MAX.nombre);
  if (!nombre) return null;
  return { nombre, detalle: texto(b.detalle, MAX.detalle) };
}

function limpiarColocacion(b = {}) {
  const word_id = entero(b.word_id);
  if (!word_id) return null;
  return { word_id, clave: texto(b.clave, MAX.clave), imagen: texto(b.imagen, MAX.imagen) };
}

/** Resultados de un recorrido: [{ id, ok }] → sólo los válidos, sin repetidos. */
function limpiarRecorrido(b = {}) {
  const vistos = new Set();
  const out = [];
  for (const r of Array.isArray(b.resultados) ? b.resultados : []) {
    const id = entero(r?.id);
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    out.push({ id, ok: r.ok === true });
  }
  return out;
}

function plantilla(clave) {
  return PLANTILLAS.find((p) => p.clave === clave) || null;
}

/** Una frase para el final del recorrido. Sin adornos: lo que hay que hacer. */
function veredicto(aciertos, fallos) {
  const total = aciertos + fallos;
  if (!total) return 'Aún no hay palabras en este palacio. Coloca dos o tres y vuelve a recorrerlo.';
  const pct = Math.round((aciertos / total) * 100);
  if (pct === 100) return 'Todas. Mañana recórrelo otra vez sin mirar, y añade dos sitios nuevos.';
  if (pct >= 70) return `${pct} %. Las que fallaste vuelven hoy a PALABRAS. Retoca su imagen: más grande, más rara.`;
  return `${pct} %. Pocas palabras por sitio (una, como mucho dos) y una imagen que se mueva o que huela.`;
}

module.exports = { PLANTILLAS, GUIA, EJEMPLOS, MAX, limpiarPalacio, limpiarLugar, limpiarColocacion,
  limpiarRecorrido, plantilla, veredicto };
