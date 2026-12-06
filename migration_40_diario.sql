-- TutorIngles — migración 40: el diario de estudio (6-dic-2026)
--
-- Lo mismo que la agenda impresa (tools/contenido/agenda.py), en la app: una
-- fila por día, una por semana y una por mes. Las palabras del turno se guardan
-- aparte y, al apuntarlas, entran en `words` y en la cola del SRS (diario_palabras.word_id).
-- Idempotente.

BEGIN;

CREATE TABLE IF NOT EXISTS diario_dias (
  profile_id      INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  fecha           DATE NOT NULL,
  turno_ini       VARCHAR(5),
  turno_fin       VARCHAR(5),
  dia_libre       BOOLEAN NOT NULL DEFAULT FALSE,
  sueno_h         NUMERIC(3,1) CHECK (sueno_h IS NULL OR sueno_h BETWEEN 0 AND 24),
  animo           SMALLINT CHECK (animo IS NULL OR animo BETWEEN 1 AND 5),
  energia         SMALLINT CHECK (energia IS NULL OR energia BETWEEN 1 AND 5),
  anki            BOOLEAN NOT NULL DEFAULT FALSE,
  min_en          INTEGER NOT NULL DEFAULT 0 CHECK (min_en BETWEEN 0 AND 1440),
  min_de          INTEGER NOT NULL DEFAULT 0 CHECK (min_de BETWEEN 0 AND 1440),
  min_hablar      INTEGER NOT NULL DEFAULT 0 CHECK (min_hablar BETWEEN 0 AND 1440),
  conversaciones  SMALLINT NOT NULL DEFAULT 0 CHECK (conversaciones BETWEEN 0 AND 50),
  frase_en        TEXT,
  frase_de        TEXT,
  aprendido       TEXT,
  costado         TEXT,
  sentido         TEXT,
  manana          TEXT,
  actualizado     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (profile_id, fecha)
);

CREATE TABLE IF NOT EXISTS diario_palabras (
  id          SERIAL PRIMARY KEY,
  profile_id  INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  fecha       DATE NOT NULL,
  lang        VARCHAR(2) NOT NULL CHECK (lang IN ('en', 'de')),
  texto       VARCHAR(200) NOT NULL,
  figurada    VARCHAR(200),
  significado VARCHAR(400) NOT NULL,
  word_id     INTEGER REFERENCES words(id) ON DELETE SET NULL,
  creada      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS diario_palabras_fecha_idx ON diario_palabras(profile_id, fecha);

-- La semana se nombra por su lunes.
CREATE TABLE IF NOT EXISTS diario_semanas (
  profile_id  INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  lunes       DATE NOT NULL,
  mejor       TEXT,
  costado     TEXT,
  cambio      TEXT,
  para_claude TEXT,
  actualizado TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (profile_id, lunes)
);

-- El mes se nombra por su primer día.
CREATE TABLE IF NOT EXISTS diario_meses (
  profile_id    INTEGER NOT NULL DEFAULT 1 REFERENCES profiles(id) ON DELETE CASCADE,
  mes           DATE NOT NULL,
  mis_metas     TEXT,
  conseguido    TEXT,
  no_funciono   TEXT,
  cambio        TEXT,
  nivel_en      VARCHAR(3),
  nivel_de      VARCHAR(3),
  actualizado   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (profile_id, mes)
);

COMMIT;
