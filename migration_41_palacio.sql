-- TutorIngles — migración 41: el palacio de la memoria (6-dic-2026)
--
-- Método de los lugares (loci): un recorrido que conoces de memoria (tu casa,
-- la cocina del restaurante, el camino al trabajo), con sus sitios en orden, y
-- en cada sitio una o dos palabras con una imagen exagerada que las une. Al
-- recorrerlo de cabeza, cada sitio te devuelve su palabra.
--
-- Un palacio tiene lugares en orden; cada lugar, palabras de `words` (las mismas
-- del SRS). Lo que no recuerdas en un recorrido vuelve hoy a la cola del SRS.
-- Idempotente.

BEGIN;

CREATE TABLE IF NOT EXISTS palacios (
  id          SERIAL PRIMARY KEY,
  profile_id  INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  nombre      VARCHAR(80) NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  creado      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS palacio_lugares (
  id          SERIAL PRIMARY KEY,
  palacio_id  INTEGER NOT NULL REFERENCES palacios(id) ON DELETE CASCADE,
  orden       INTEGER NOT NULL DEFAULT 0,
  nombre      VARCHAR(80) NOT NULL,
  detalle     TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS palacio_lugares_palacio ON palacio_lugares (palacio_id, orden);

CREATE TABLE IF NOT EXISTS palacio_palabras (
  id               SERIAL PRIMARY KEY,
  profile_id       INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  lugar_id         INTEGER NOT NULL REFERENCES palacio_lugares(id) ON DELETE CASCADE,
  word_id          INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  clave            VARCHAR(120) NOT NULL DEFAULT '',  -- palabra gancho en español que suena parecido
  imagen           TEXT NOT NULL DEFAULT '',          -- la escena que une el sitio y la palabra
  aciertos         INTEGER NOT NULL DEFAULT 0,
  fallos           INTEGER NOT NULL DEFAULT 0,
  ultimo_recorrido DATE,
  creado           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lugar_id, word_id)
);
CREATE INDEX IF NOT EXISTS palacio_palabras_word ON palacio_palabras (profile_id, word_id);

CREATE TABLE IF NOT EXISTS palacio_recorridos (
  id          SERIAL PRIMARY KEY,
  profile_id  INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  palacio_id  INTEGER NOT NULL REFERENCES palacios(id) ON DELETE CASCADE,
  fecha       DATE NOT NULL,
  aciertos    INTEGER NOT NULL DEFAULT 0,
  fallos      INTEGER NOT NULL DEFAULT 0,
  creado      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
