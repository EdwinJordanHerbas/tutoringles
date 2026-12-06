-- TutorIngles — migración 42: en TRABAJO, primero la cocina (6-dic-2026)
--
-- Las situaciones de inglés y alemán para trabajar (migración 37) empezaban por
-- la entrevista, que ya pasó: desde el 11-dic lo que toca es la cocina. Como la
-- sesión de 5 minutos coge la primera situación sin terminar, el orden decide
-- qué se practica cada día. Se buscan por sector y título (los id pueden no
-- coincidir entre bases). Idempotente.

BEGIN;

UPDATE situations s SET order_index = v.n
  FROM (VALUES
    ('hotel-oesterreich', 'Cuando no entiendes', 1),
    ('hotel-oesterreich', 'Tu primer día en la cocina', 2),
    ('hotel-oesterreich', 'Horarios y compañeros', 3),
    ('hotel-oesterreich', 'Presentarte en la entrevista', 4),
    ('hotel-oesterreich', 'Responder a las preguntas del jefe', 5),
    ('hotel-oesterreich', 'Preguntar por habitación, comida y contrato', 6),
    ('trabajo-fuera', 'Primer turno en la cocina', 1),
    ('trabajo-fuera', 'Turnos, días libres y compañeros', 2),
    ('trabajo-fuera', 'Limpiar habitaciones de hotel', 3),
    ('trabajo-fuera', 'Entrevista por teléfono', 4),
    ('trabajo-fuera', 'Preguntar por las condiciones', 5),
    ('trabajo-fuera', 'Primer día en la fábrica', 6)
  ) AS v(slug, titulo, n), tracks t
 WHERE t.slug = v.slug AND s.track_id = t.id AND s.title_es = v.titulo;

COMMIT;
