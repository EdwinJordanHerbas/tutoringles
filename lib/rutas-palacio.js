// TutorIngles — lib/rutas-palacio.js
// Rutas del palacio de la memoria (/palacio/*) y de las frases de HABLAR
// (/hablar/frases). Se montan desde server.js con sus dependencias, para no
// alargar más ese fichero.
const P = require('./palacio');

module.exports = function montarPalacio(app, { db, pool, PROFILE_ID, todayStr, fallo, figurarSi, idiomaDe }) {
  const id = (v) => parseInt(v, 10) || 0;

  // ¿Es mío este palacio / lugar / colocación? Todo cuelga del perfil.
  const palacioMio = async (pid) =>
    (await db('SELECT id FROM palacios WHERE id=$1 AND profile_id=$2', [pid, PROFILE_ID])).rows[0];
  const lugarMio = async (lid) =>
    (await db(`SELECT l.id, l.palacio_id FROM palacio_lugares l JOIN palacios p ON p.id = l.palacio_id
                WHERE l.id=$1 AND p.profile_id=$2`, [lid, PROFILE_ID])).rows[0];

  // Lista de palacios, con plantillas y la guía para la primera vez.
  app.get('/palacio', async (req, res) => {
    try {
      const { rows } = await db(
        `SELECT p.id, p.nombre, p.descripcion,
                (SELECT count(*)::int FROM palacio_lugares l WHERE l.palacio_id = p.id) AS lugares,
                (SELECT count(*)::int FROM palacio_palabras pp JOIN palacio_lugares l ON l.id = pp.lugar_id
                  WHERE l.palacio_id = p.id) AS palabras,
                (SELECT max(fecha) FROM palacio_recorridos r WHERE r.palacio_id = p.id)::text AS ultimo
           FROM palacios p WHERE p.profile_id=$1 ORDER BY p.id`, [PROFILE_ID]);
      res.json({ palacios: rows, plantillas: P.PLANTILLAS, guia: P.GUIA, ejemplos: P.EJEMPLOS });
    } catch (e) { fallo(res, e); }
  });

  // Crear: vacío, desde una plantilla o con una lista de lugares.
  app.post('/palacio', async (req, res) => {
    const pl = req.body?.plantilla ? P.plantilla(req.body.plantilla) : null;
    const datos = P.limpiarPalacio(pl ? { nombre: req.body.nombre || pl.nombre, descripcion: pl.descripcion } : req.body);
    if (!datos) return res.status(400).json({ error: 'Ponle un nombre al palacio' });
    const lugares = (pl ? pl.lugares : Array.isArray(req.body?.lugares) ? req.body.lugares : [])
      .map((n) => P.limpiarLugar({ nombre: n })).filter(Boolean).slice(0, 60);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const { rows } = await c.query(
        'INSERT INTO palacios (profile_id, nombre, descripcion) VALUES ($1,$2,$3) RETURNING id',
        [PROFILE_ID, datos.nombre, datos.descripcion]);
      for (const [i, l] of lugares.entries()) {
        await c.query('INSERT INTO palacio_lugares (palacio_id, orden, nombre) VALUES ($1,$2,$3)', [rows[0].id, i + 1, l.nombre]);
      }
      await c.query('COMMIT');
      res.json({ id: rows[0].id });
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      fallo(res, e);
    } finally { c.release(); }
  });

  app.put('/palacio/:id', async (req, res) => {
    const d = P.limpiarPalacio(req.body);
    if (!d) return res.status(400).json({ error: 'Ponle un nombre al palacio' });
    try {
      const { rowCount } = await db('UPDATE palacios SET nombre=$1, descripcion=$2 WHERE id=$3 AND profile_id=$4',
        [d.nombre, d.descripcion, id(req.params.id), PROFILE_ID]);
      res.json({ ok: rowCount > 0 });
    } catch (e) { fallo(res, e); }
  });

  // Borrar el palacio no borra las palabras del SRS: sólo dónde estaban.
  app.delete('/palacio/:id', async (req, res) => {
    try {
      const { rowCount } = await db('DELETE FROM palacios WHERE id=$1 AND profile_id=$2', [id(req.params.id), PROFILE_ID]);
      res.json({ ok: rowCount > 0 });
    } catch (e) { fallo(res, e); }
  });

  // Un palacio entero: lugares en orden y, en cada uno, sus palabras con la figurada.
  app.get('/palacio/:id', async (req, res) => {
    try {
      const { rows: p } = await db('SELECT id, nombre, descripcion FROM palacios WHERE id=$1 AND profile_id=$2',
        [id(req.params.id), PROFILE_ID]);
      if (!p.length) return res.status(404).json({ error: 'Ese palacio no existe' });
      const { rows: lugares } = await db(
        'SELECT id, orden, nombre, detalle FROM palacio_lugares WHERE palacio_id=$1 ORDER BY orden, id', [p[0].id]);
      const { rows: pal } = await db(
        `SELECT pp.id, pp.lugar_id, pp.word_id, pp.clave, pp.imagen, pp.aciertos, pp.fallos,
                w.word, w.translation, w.lang, w.level, w.audio_hint
           FROM palacio_palabras pp JOIN palacio_lugares l ON l.id = pp.lugar_id
           JOIN words w ON w.id = pp.word_id
          WHERE l.palacio_id=$1 ORDER BY pp.id`, [p[0].id]);
      // La figurada del inglés se calcula; la del alemán va escrita en audio_hint.
      const en = await figurarSi('en', pal.filter((x) => x.lang === 'en'), 'word');
      const todas = [...en, ...pal.filter((x) => x.lang !== 'en')];
      for (const l of lugares) l.palabras = todas.filter((x) => x.lugar_id === l.id).sort((a, b) => a.id - b.id);
      res.json({ ...p[0], lugares });
    } catch (e) { fallo(res, e); }
  });

  app.post('/palacio/:id/lugares', async (req, res) => {
    const l = P.limpiarLugar(req.body);
    if (!l) return res.status(400).json({ error: 'Ponle un nombre al sitio' });
    try {
      if (!(await palacioMio(id(req.params.id)))) return res.status(404).json({ error: 'Ese palacio no existe' });
      const { rows } = await db(
        `INSERT INTO palacio_lugares (palacio_id, orden, nombre, detalle)
         VALUES ($1, COALESCE((SELECT max(orden) FROM palacio_lugares WHERE palacio_id=$1), 0) + 1, $2, $3)
         RETURNING id, orden, nombre, detalle`, [id(req.params.id), l.nombre, l.detalle]);
      res.json(rows[0]);
    } catch (e) { fallo(res, e); }
  });

  // Reordenar: la lista completa de ids en el orden nuevo.
  app.put('/palacio/:id/orden', async (req, res) => {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(id).filter(Boolean);
    try {
      if (!(await palacioMio(id(req.params.id)))) return res.status(404).json({ error: 'Ese palacio no existe' });
      await db(`UPDATE palacio_lugares l SET orden = o.n
                  FROM unnest($1::int[]) WITH ORDINALITY AS o(lid, n)
                 WHERE l.id = o.lid AND l.palacio_id = $2`, [ids, id(req.params.id)]);
      res.json({ ok: true });
    } catch (e) { fallo(res, e); }
  });

  app.put('/palacio/lugares/:id', async (req, res) => {
    const l = P.limpiarLugar(req.body);
    if (!l) return res.status(400).json({ error: 'Ponle un nombre al sitio' });
    try {
      if (!(await lugarMio(id(req.params.id)))) return res.status(404).json({ error: 'Ese sitio no existe' });
      await db('UPDATE palacio_lugares SET nombre=$1, detalle=$2 WHERE id=$3', [l.nombre, l.detalle, id(req.params.id)]);
      res.json({ ok: true });
    } catch (e) { fallo(res, e); }
  });

  app.delete('/palacio/lugares/:id', async (req, res) => {
    try {
      if (!(await lugarMio(id(req.params.id)))) return res.status(404).json({ error: 'Ese sitio no existe' });
      await db('DELETE FROM palacio_lugares WHERE id=$1', [id(req.params.id)]);
      res.json({ ok: true });
    } catch (e) { fallo(res, e); }
  });

  // Colocar una palabra en un sitio (o cambiar su gancho e imagen si ya estaba).
  app.post('/palacio/lugares/:id/palabras', async (req, res) => {
    const c = P.limpiarColocacion(req.body);
    if (!c) return res.status(400).json({ error: 'Falta la palabra' });
    try {
      if (!(await lugarMio(id(req.params.id)))) return res.status(404).json({ error: 'Ese sitio no existe' });
      const { rows: w } = await db('SELECT id FROM words WHERE id=$1', [c.word_id]);
      if (!w.length) return res.status(404).json({ error: 'Esa palabra no existe' });
      const { rows } = await db(
        `INSERT INTO palacio_palabras (profile_id, lugar_id, word_id, clave, imagen) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (lugar_id, word_id) DO UPDATE SET clave = EXCLUDED.clave, imagen = EXCLUDED.imagen
         RETURNING id`, [PROFILE_ID, id(req.params.id), c.word_id, c.clave, c.imagen]);
      // Si la palabra no estaba en el SRS, entra: lo que guardas en el palacio también se repasa.
      await db(`INSERT INTO user_words (profile_id, word_id, next_review_date) VALUES ($1, $2, $3)
                ON CONFLICT DO NOTHING`, [PROFILE_ID, c.word_id, todayStr()]);
      res.json({ id: rows[0].id });
    } catch (e) { fallo(res, e); }
  });

  app.put('/palacio/palabras/:id', async (req, res) => {
    const b = req.body || {};
    try {
      const { rowCount } = await db(
        'UPDATE palacio_palabras SET clave=$1, imagen=$2 WHERE id=$3 AND profile_id=$4',
        [String(b.clave || '').trim().slice(0, P.MAX.clave), String(b.imagen || '').trim().slice(0, P.MAX.imagen),
         id(req.params.id), PROFILE_ID]);
      res.json({ ok: rowCount > 0 });
    } catch (e) { fallo(res, e); }
  });

  // Quitarla del palacio no la quita del SRS.
  app.delete('/palacio/palabras/:id', async (req, res) => {
    try {
      const { rowCount } = await db('DELETE FROM palacio_palabras WHERE id=$1 AND profile_id=$2', [id(req.params.id), PROFILE_ID]);
      res.json({ ok: rowCount > 0 });
    } catch (e) { fallo(res, e); }
  });

  // Dónde está una palabra (para enseñarlo en la tarjeta de PALABRAS).
  app.get('/palacio/palabra/:wordId', async (req, res) => {
    try {
      const { rows } = await db(
        `SELECT pp.id, pp.clave, pp.imagen, l.nombre AS lugar, l.orden, p.id AS palacio_id, p.nombre AS palacio
           FROM palacio_palabras pp JOIN palacio_lugares l ON l.id = pp.lugar_id JOIN palacios p ON p.id = l.palacio_id
          WHERE pp.profile_id=$1 AND pp.word_id=$2 ORDER BY pp.id`, [PROFILE_ID, id(req.params.wordId)]);
      res.json(rows);
    } catch (e) { fallo(res, e); }
  });

  // Buscar palabras para colocar: por la palabra o por lo que significa, del
  // idioma pedido (o el activo). Primero las que ya estás repasando.
  app.get('/palacio/buscar/palabras', async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 60);
    try {
      const lang = await idiomaDe(req);
      const { rows } = await db(
        `SELECT w.id, w.word, w.translation, w.lang, w.level, w.audio_hint,
                (uw.id IS NOT NULL) AS en_repaso,
                EXISTS (SELECT 1 FROM palacio_palabras pp WHERE pp.word_id = w.id AND pp.profile_id = $1) AS colocada
           FROM words w LEFT JOIN user_words uw ON uw.word_id = w.id AND uw.profile_id = $1
          WHERE w.lang = $2 AND ($3 = '' OR w.word ILIKE '%' || $3 || '%' OR w.translation ILIKE '%' || $3 || '%')
          ORDER BY (lower(w.word) = lower($3)) DESC,
                   -- primero lo que EMPIEZA por lo buscado, también detrás del artículo («der Kühlschrank»)
                   ($3 <> '' AND (w.word ILIKE $3 || '%' OR w.word ILIKE '% ' || $3 || '%' OR w.translation ILIKE $3 || '%')) DESC,
                   (uw.id IS NOT NULL) DESC, length(w.word), w.id
          LIMIT 20`, [PROFILE_ID, lang, q]);
      res.json(await figurarSi(lang, rows, 'word'));
    } catch (e) { fallo(res, e); }
  });

  // Fin de un recorrido. Lo que no recordaste vuelve HOY a la cola de PALABRAS:
  // el palacio no sustituye al repaso, lo alimenta.
  app.post('/palacio/:id/recorrido', async (req, res) => {
    const resultados = P.limpiarRecorrido(req.body);
    const pid = id(req.params.id);
    const hoy = todayStr();
    const c = await pool.connect();
    try {
      if (!(await palacioMio(pid))) return res.status(404).json({ error: 'Ese palacio no existe' });
      await c.query('BEGIN');
      let aciertos = 0, fallos = 0;
      for (const r of resultados) {
        const { rows } = await c.query(
          `UPDATE palacio_palabras pp SET aciertos = aciertos + $1, fallos = fallos + $2, ultimo_recorrido = $3
             FROM palacio_lugares l
            WHERE pp.id = $4 AND pp.profile_id = $5 AND l.id = pp.lugar_id AND l.palacio_id = $6
           RETURNING pp.word_id`, [r.ok ? 1 : 0, r.ok ? 0 : 1, hoy, r.id, PROFILE_ID, pid]);
        if (!rows.length) continue;
        if (r.ok) aciertos++;
        else {
          fallos++;
          await c.query(`UPDATE user_words SET next_review_date = LEAST(next_review_date, $1::date)
                          WHERE profile_id = $2 AND word_id = $3`, [hoy, PROFILE_ID, rows[0].word_id]);
        }
      }
      if (aciertos + fallos) {
        await c.query('INSERT INTO palacio_recorridos (profile_id, palacio_id, fecha, aciertos, fallos) VALUES ($1,$2,$3,$4,$5)',
          [PROFILE_ID, pid, hoy, aciertos, fallos]);
      }
      await c.query('COMMIT');
      res.json({ aciertos, fallos, veredicto: P.veredicto(aciertos, fallos) });
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      fallo(res, e);
    } finally { c.release(); }
  });

  // ── HABLAR: frases a tu nivel ─────────────────────────────
  // La frase del día salía de una lista fija pensada para el C1 («In my opinion,
  // this raises a number of concerns»), con un nivel real A2-B1. Ahora sale de
  // las frases que ya estudias (las de la cocina del Tirol entre ellas), hasta B1.
  app.get('/hablar/frases', async (req, res) => {
    try {
      const lang = await idiomaDe(req);
      const { rows } = await db(
        `SELECT w.id, w.word, w.translation, w.level, w.audio_hint, w.lang
           FROM words w JOIN user_words uw ON uw.word_id = w.id AND uw.profile_id = $1
          WHERE w.lang = $2 AND w.category = 'chunk' AND w.level IN ('A1', 'A2', 'B1')
            AND length(w.word) BETWEEN 12 AND 90 AND w.word ~ '[.?!]$'   -- frases enteras, no trozos («the last gondola»)
          ORDER BY w.id`, [PROFILE_ID, lang]);
      res.json(await figurarSi(lang, rows, 'word'));
    } catch (e) { fallo(res, e); }
  });
};
