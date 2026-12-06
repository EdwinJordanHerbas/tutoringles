// TutorIngles — src/js/diario.js
//
// El diario de estudio: lo mismo que la agenda impresa (tools/contenido/agenda.py)
// pero en el móvil. Tres vistas: DÍA (lo que has hecho, las palabras del turno y
// cómo te has sentido), SEMANA (los cuatro números contra la meta y la revisión)
// y MES (las metas del plan, las tuyas y el cierre).
//
// Se guarda solo, sin botón: cada cambio espera un momento y se manda. Las
// palabras del turno entran además en el repaso de PALABRAS (servidor).
// Todos los nombres globales llevan el prefijo `diario` (los scripts comparten ámbito).

let diarioFecha = null;      // AAAA-MM-DD del día que se ve
let diarioHoy = null;        // AAAA-MM-DD de hoy según el servidor
let diarioVista = 'dia';
let diarioDia = null;        // fila de diario_dias (o un objeto vacío)
let diarioReloj = null;
let diarioIdiomaPalabra = 'de';

const DIARIO_DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIARIO_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

function diarioSumar(f, n) {
  const d = new Date(f + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// Antes de llegar decía «semana 0» (o negativa): ahora, cuántos días faltan.
function diarioSubDia(fecha, semana) {
  if (semana >= 1) return `semana ${semana} en el Tirol`;
  const n = Math.round((Date.parse('2026-12-10') - Date.parse(fecha)) / 86400000);
  return n > 0 ? `faltan ${n} día${n === 1 ? '' : 's'} para el Tirol` : '';
}

function diarioNombreDia(f) {
  const d = new Date(f + 'T00:00:00Z');
  const dia = DIARIO_DIAS[(d.getUTCDay() + 6) % 7];
  return `${dia[0].toUpperCase()}${dia.slice(1)} ${d.getUTCDate()} de ${DIARIO_MESES[d.getUTCMonth()]}`;
}
const diarioCorta = (f) => {
  const d = new Date(f + 'T00:00:00Z');
  return `${d.getUTCDate()} ${DIARIO_MESES[d.getUTCMonth()].slice(0, 3)}`;
};
const diarioEsc = (s) => escaparAttr(s ?? '');

async function renderDiario() {
  const caja = document.getElementById('diario-content');
  if (!caja) return;
  if (!diarioFecha) diarioFecha = 'hoy';
  caja.innerHTML = '<div class="empty-state">Cargando…</div>';
  try {
    if (diarioVista === 'semana') return await diarioPintarSemana(caja);
    if (diarioVista === 'mes') return await diarioPintarMes(caja);
    return await diarioPintarDia(caja);
  } catch (e) {
    caja.innerHTML = '<div class="empty-state">No se ha podido abrir el diario. ¿Hay conexión?</div>';
  }
}

function diarioCambiarVista(v) {
  diarioGuardarYa();
  // Volver del mes o de la semana a un día cae en hoy si hoy está dentro.
  if (diarioHoy && diarioFecha !== 'hoy' && v !== 'mes') {
    const mismoMes = diarioFecha.slice(0, 7) === diarioHoy.slice(0, 7);
    const enSemana = diarioFecha <= diarioHoy && diarioHoy <= diarioSumar(diarioFecha, 6);
    if ((diarioVista === 'mes' && mismoMes) || (diarioVista === 'semana' && enSemana)) diarioFecha = diarioHoy;
  }
  diarioVista = v;
  renderDiario();
}

function diarioMover(n) {
  diarioGuardarYa();
  const base = diarioFecha === 'hoy' ? diarioHoy : diarioFecha;
  if (!base) return;
  const salto = diarioVista === 'semana' ? 7 * n : diarioVista === 'mes' ? 0 : n;
  if (diarioVista === 'mes') {
    const d = new Date(base.slice(0, 7) + '-01T00:00:00Z');
    d.setUTCMonth(d.getUTCMonth() + n);
    diarioFecha = d.toISOString().slice(0, 10);
  } else {
    diarioFecha = diarioSumar(base, salto);
  }
  renderDiario();
}

function diarioIrHoy() { diarioGuardarYa(); diarioFecha = 'hoy'; renderDiario(); }

function diarioCabecera(titulo, sub) {
  const pest = [['dia', 'DÍA'], ['semana', 'SEMANA'], ['mes', 'MES']]
    .map(([v, t]) => `<button class="diario-pest${diarioVista === v ? ' activa' : ''}" onclick="diarioCambiarVista('${v}')">${t}</button>`)
    .join('');
  const esHoy = diarioFecha === 'hoy' || diarioFecha === diarioHoy;
  return `
    <div class="diario-pests">${pest}</div>
    <div class="diario-nav">
      <button class="diario-flecha" onclick="diarioMover(-1)" aria-label="Anterior">‹</button>
      <div class="diario-nav-tit"><div>${diarioEsc(titulo)}</div><div class="diario-nav-sub">${diarioEsc(sub)}</div></div>
      <button class="diario-flecha" onclick="diarioMover(1)" aria-label="Siguiente">›</button>
    </div>
    ${esHoy || diarioVista !== 'dia' ? '' : '<button class="btn btn-subtle diario-hoy" onclick="diarioIrHoy()">IR A HOY</button>'}
    <div class="diario-estado" id="diario-estado"></div>`;
}

// ── DÍA ─────────────────────────────────────────────────
async function diarioPintarDia(caja) {
  const r = await apiGet(`/diario/dia/${diarioFecha}`);
  if (!r) return;
  diarioHoy = r.hoy;
  diarioFecha = r.fecha;
  diarioDia = r.dia || {};
  const d = diarioDia;
  const plan = r.plan || {};
  const v = (k) => diarioEsc(d[k] ?? '');
  const hitos = (plan.hoy || []).map((t) => `<div class="diario-hito">★ ${diarioEsc(t)}</div>`).join('');
  const escalaHtml = (campo, izq, der) => `
    <div class="diario-escala" data-campo="${campo}">
      <span class="diario-escala-et">${izq}</span>
      ${[1, 2, 3, 4, 5].map((n) => `<button class="diario-punto${Number(d[campo]) === n ? ' sel' : ''}" onclick="diarioElegir('${campo}', ${n})">${n}</button>`).join('')}
      <span class="diario-escala-et">${der}</span>
    </div>`;
  const min = (campo, et) => `
    <label class="diario-min"><span>${et}</span>
      <input class="field-input" type="number" inputmode="numeric" min="0" max="1440" step="5" data-campo="${campo}" value="${v(campo) === '0' ? '' : v(campo)}" placeholder="0" oninput="diarioCambio(this)"> min</label>`;
  const texto = (campo, et, filas = 2, ph = '') => `
    <div class="field"><label>${et}</label>
      <textarea class="field-input diario-txt" rows="${filas}" data-campo="${campo}" placeholder="${ph}" oninput="diarioCambio(this)">${v(campo)}</textarea></div>`;

  caja.innerHTML = `
    ${diarioCabecera(diarioNombreDia(r.fecha), diarioSubDia(r.fecha, plan.semana))}
    ${hitos}
    <div class="glass-card">
      <div class="diario-fila">
        <label class="diario-campo">Turno
          <input class="field-input" type="time" data-campo="turno_ini" value="${v('turno_ini')}" onchange="diarioCambio(this)">
          a <input class="field-input" type="time" data-campo="turno_fin" value="${v('turno_fin')}" onchange="diarioCambio(this)"></label>
      </div>
      <div class="diario-fila">
        <label class="diario-campo">Dormí
          <input class="field-input diario-corto" type="number" inputmode="decimal" min="0" max="24" step="0.5" data-campo="sueno_h" value="${v('sueno_h')}" oninput="diarioCambio(this)"> h</label>
        <label class="diario-check"><input type="checkbox" data-campo="dia_libre" ${d.dia_libre ? 'checked' : ''} onchange="diarioCambio(this)"> Día libre</label>
      </div>
      <div class="card-title diario-sub">Ánimo</div>${escalaHtml('animo', 'fatal', 'genial')}
      <div class="card-title diario-sub">Energía</div>${escalaHtml('energia', 'nada', 'a tope')}
    </div>

    <div class="glass-card">
      <div class="card-title">Hoy he hecho</div>
      <label class="diario-check"><input type="checkbox" data-campo="anki" ${d.anki ? 'checked' : ''} onchange="diarioCambio(this)"> Anki por la mañana</label>
      ${min('min_en', 'Inglés')}${min('min_de', 'Alemán')}${min('min_hablar', 'Hablar')}
      <div class="diario-total" id="diario-total"></div>
      <div class="diario-fila diario-conv">
        <span>Conversaciones en alemán</span>
        <button class="diario-mas" onclick="diarioConv(-1)" aria-label="Una menos">−</button>
        <span class="diario-conv-n" id="diario-conv-n">${Number(d.conversaciones) || 0}</span>
        <button class="diario-mas" onclick="diarioConv(1)" aria-label="Una más">+</button>
      </div>
    </div>

    <div class="glass-card">
      <div class="card-title">Palabras nuevas del turno</div>
      <div class="diario-ayuda">Entran solas en tu repaso de PALABRAS, las primeras de la cola.</div>
      <div id="diario-palabras">${diarioListaPalabras(r.palabras)}</div>
      <div class="diario-idiomas">
        <button class="diario-pest${diarioIdiomaPalabra === 'de' ? ' activa' : ''}" data-lang="de" onclick="diarioIdioma('de')">ALEMÁN</button>
        <button class="diario-pest${diarioIdiomaPalabra === 'en' ? ' activa' : ''}" data-lang="en" onclick="diarioIdioma('en')">INGLÉS</button>
      </div>
      <input class="field-input" id="diario-p-texto" placeholder="Palabra o frase" autocapitalize="off">
      <input class="field-input diario-fig" id="diario-p-fig" placeholder="Cómo suena (MAYÚSCULAS = golpe de voz)" autocapitalize="off">
      <input class="field-input" id="diario-p-sig" placeholder="Qué significa">
      <button class="btn" onclick="diarioAnadirPalabra()">AÑADIR AL REPASO</button>
    </div>

    <div class="glass-card">
      <div class="card-title">Frase del día</div>
      <div class="field"><label>Inglés</label><input class="field-input" data-campo="frase_en" value="${v('frase_en')}" oninput="diarioCambio(this)"></div>
      <div class="field"><label>Alemán</label><input class="field-input" data-campo="frase_de" value="${v('frase_de')}" oninput="diarioCambio(this)"></div>
    </div>

    <div class="glass-card">
      <div class="card-title">Cómo ha ido</div>
      ${texto('aprendido', 'Lo que he aprendido')}
      ${texto('costado', 'Lo que me ha costado · preguntas para Claude')}
      ${texto('sentido', 'Cómo me he sentido', 3, 'Cansado, contento, perdido, orgulloso…')}
      ${texto('manana', 'Mañana quiero', 1)}
    </div>`;
  diarioPintarTotal();
}

function diarioListaPalabras(lista) {
  if (!lista || !lista.length) return '<div class="diario-vacio">Aún nada hoy.</div>';
  return lista.map((p) => `
    <div class="diario-palabra">
      <span class="diario-lang">${p.lang === 'de' ? 'DE' : 'EN'}</span>
      <div class="diario-palabra-txt"><b>${diarioEsc(p.texto)}</b>${p.figurada ? ` <span class="diario-fig-txt">${diarioEsc(p.figurada)}</span>` : ''}
        <div class="diario-sig">${diarioEsc(p.significado)}</div></div>
      <button class="diario-quitar" onclick="diarioQuitarPalabra(${Number(p.id)})" aria-label="Quitar del diario">✕</button>
    </div>`).join('');
}

function diarioIdioma(l) {
  diarioIdiomaPalabra = l === 'en' ? 'en' : 'de';
  document.querySelectorAll('.diario-idiomas .diario-pest').forEach((b) => b.classList.toggle('activa', b.dataset.lang === diarioIdiomaPalabra));
}

async function diarioAnadirPalabra() {
  const t = document.getElementById('diario-p-texto');
  const f = document.getElementById('diario-p-fig');
  const s = document.getElementById('diario-p-sig');
  if (!t.value.trim() || !s.value.trim()) { toast('Escribe la palabra y lo que significa.'); return; }
  try {
    await apiPost(`/diario/dia/${diarioFecha}/palabras`,
      { lang: diarioIdiomaPalabra, texto: t.value, figurada: f.value, significado: s.value });
    t.value = ''; f.value = ''; s.value = '';
    const r = await apiGet(`/diario/dia/${diarioFecha}`);
    if (r) document.getElementById('diario-palabras').innerHTML = diarioListaPalabras(r.palabras);
    toast('Añadida a tu repaso', 'success');
    t.focus();
  } catch (e) { toastError(e); }
}

async function diarioQuitarPalabra(id) {
  try {
    await apiDel(`/diario/palabras/${id}`);
    const r = await apiGet(`/diario/dia/${diarioFecha}`);
    if (r) document.getElementById('diario-palabras').innerHTML = diarioListaPalabras(r.palabras);
  } catch (e) { toastError(e); }
}

function diarioElegir(campo, n) {
  diarioDia[campo] = Number(diarioDia[campo]) === n ? null : n;
  document.querySelectorAll(`.diario-escala[data-campo="${campo}"] .diario-punto`)
    .forEach((b, i) => b.classList.toggle('sel', diarioDia[campo] === i + 1));
  diarioProgramar();
}

function diarioConv(n) {
  diarioDia.conversaciones = Math.max(0, Math.min(50, (Number(diarioDia.conversaciones) || 0) + n));
  document.getElementById('diario-conv-n').textContent = diarioDia.conversaciones;
  diarioProgramar();
}

function diarioCambio(el) {
  const c = el.dataset.campo;
  diarioDia[c] = el.type === 'checkbox' ? el.checked : el.value;
  if (c.startsWith('min_')) diarioPintarTotal();
  diarioProgramar();
}

function diarioPintarTotal() {
  const t = ['min_en', 'min_de', 'min_hablar'].reduce((s, k) => s + (Number(diarioDia[k]) || 0), 0);
  const el = document.getElementById('diario-total');
  if (el) el.textContent = t ? `Total: ${Math.floor(t / 60)} h ${t % 60} min` : '';
}

function diarioProgramar(fn = diarioGuardarDia) {
  const e = document.getElementById('diario-estado');
  if (e) e.textContent = '…';
  clearTimeout(diarioReloj);
  diarioReloj = setTimeout(fn, 900);
  diarioReloj._fn = fn;
}

// Al cambiar de día o de vista no se pierde lo que estaba a punto de guardarse.
function diarioGuardarYa() {
  if (!diarioReloj) return;
  const fn = diarioReloj._fn;
  clearTimeout(diarioReloj);
  diarioReloj = null;
  if (fn) fn();
}

async function diarioGuardarDia() {
  diarioReloj = null;
  const fecha = diarioFecha;
  const datos = { ...diarioDia };
  try {
    await apiPut(`/diario/dia/${fecha}`, datos);
    const e = document.getElementById('diario-estado');
    if (e) e.textContent = 'Guardado ✓';
  } catch (err) { toastError(err); }
}

// ── SEMANA ──────────────────────────────────────────────
let diarioSemana = null;

async function diarioPintarSemana(caja) {
  const r = await apiGet(`/diario/semana/${diarioFecha}`);
  if (!r) return;
  if (diarioFecha === 'hoy') diarioFecha = r.lunes;
  diarioSemana = { ...(r.revision || {}) };
  const h = r.hecho, m = r.meta;
  const barra = (et, hecho, meta, ud = '') => {
    const pct = meta ? Math.min(100, Math.round(100 * hecho / meta)) : 0;
    return `<div class="diario-num">
      <div class="diario-num-et"><span>${et}</span><span><b>${hecho}</b>${ud} / ${meta}${ud}</span></div>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;
  };
  const v = (k) => diarioEsc(diarioSemana[k] ?? '');
  const texto = (campo, et, filas = 2) => `
    <div class="field"><label>${et}</label>
      <textarea class="field-input diario-txt" rows="${filas}" data-campo="${campo}" oninput="diarioCambioSemana(this)">${v(campo)}</textarea></div>`;
  const fallos = (r.fallos || []).length
    ? r.fallos.map((f) => `<span class="diario-fallo">${f.lang === 'de' ? 'DE' : 'EN'} · ${diarioEsc(f.word)} <small>×${Number(f.times_wrong)}</small></span>`).join('')
    : '<div class="diario-vacio">Ninguna palabra del diario fallada todavía.</div>';

  caja.innerHTML = `
    ${diarioCabecera(`Semana ${r.semana}`, `${diarioCorta(r.lunes)} – ${diarioCorta(r.domingo)}`)}
    <div class="glass-card">
      <div class="card-title">Lo que he hecho · meta</div>
      ${barra('Días con Anki', h.dias_anki, m.dias_anki)}
      ${barra('Horas de idioma', h.horas, m.horas, ' h')}
      ${barra('Conversaciones en alemán', h.conversaciones, m.conversaciones)}
      <div class="diario-ayuda">Inglés ${Math.round(h.min_en / 6) / 10} h · alemán ${Math.round(h.min_de / 6) / 10} h · hablar ${Math.round(h.min_hablar / 6) / 10} h · ${h.dias_apuntados} días apuntados · ${h.palabras} palabras del turno.
        La meta de tarjetas nuevas (${m.tarjetas}) se mira en Anki.</div>
    </div>
    <div class="glass-card">
      <div class="card-title">Mi ánimo esta semana</div>
      ${diarioGrafica(r.animo)}
    </div>
    <div class="glass-card">
      <div class="card-title">Las palabras del diario que más fallo</div>
      <div class="diario-fallos">${fallos}</div>
    </div>
    <div class="glass-card">
      <div class="card-title">Revisión (en tu día libre)</div>
      ${texto('mejor', 'Lo mejor de la semana')}
      ${texto('costado', 'Lo que más me ha costado')}
      ${texto('cambio', 'Un solo cambio para la semana que viene')}
      ${texto('para_claude', 'Para Claude: qué quiero repasar, qué me ha ido bien', 3)}
      <button class="btn btn-subtle" onclick="diarioCopiarSemana()">COPIAR LA SEMANA PARA CLAUDE</button>
    </div>`;
  diarioSemana._resumen = r;
}

function diarioGrafica(animo) {
  const w = 300, h = 110, iz = 18, ab = 18;
  const x = (i) => iz + (i + 0.5) * (w - iz) / 7;
  const y = (n) => 8 + (5 - n) * (h - ab - 8) / 4;
  const lineas = [1, 2, 3, 4, 5].map((n) => `<line x1="${iz}" x2="${w}" y1="${y(n)}" y2="${y(n)}" class="diario-g-linea"/><text x="2" y="${y(n) + 3}" class="diario-g-txt">${n}</text>`).join('');
  const pts = animo.map((n, i) => (n ? [x(i), y(n)] : null));
  let camino = '';
  pts.forEach((p, i) => { if (p) camino += `${camino && pts[i - 1] ? 'L' : 'M'}${p[0]},${p[1]} `; });
  const dias = ['LU', 'MA', 'MI', 'JU', 'VI', 'SÁ', 'DO'].map((t, i) => `<text x="${x(i)}" y="${h - 4}" text-anchor="middle" class="diario-g-txt">${t}</text>`).join('');
  const puntos = pts.map((p) => (p ? `<circle cx="${p[0]}" cy="${p[1]}" r="4" class="diario-g-punto"/>` : '')).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="diario-grafica" role="img" aria-label="Ánimo de cada día">${lineas}${dias}<path d="${camino}" class="diario-g-camino"/>${puntos}</svg>`;
}

function diarioCambioSemana(el) {
  diarioSemana[el.dataset.campo] = el.value;
  diarioProgramar(diarioGuardarSemana);
}

async function diarioGuardarSemana() {
  diarioReloj = null;
  const { _resumen, ...datos } = diarioSemana;
  try {
    await apiPut(`/diario/semana/${diarioFecha}`, datos);
    const e = document.getElementById('diario-estado');
    if (e) e.textContent = 'Guardado ✓';
  } catch (err) { toastError(err); }
}

// Lo que hay que pegarle a Claude para que ajuste el plan: los números y la revisión.
async function diarioCopiarSemana() {
  const r = diarioSemana._resumen;
  if (!r) return;
  const h = r.hecho, m = r.meta, s = diarioSemana;
  const lineas = [
    `Mi semana ${r.semana} en el Tirol (${diarioCorta(r.lunes)} – ${diarioCorta(r.domingo)}):`,
    `- Días con Anki: ${h.dias_anki} de ${m.dias_anki}`,
    `- Horas de idioma: ${h.horas} (meta ${m.horas}): inglés ${Math.round(h.min_en / 6) / 10}, alemán ${Math.round(h.min_de / 6) / 10}, hablar ${Math.round(h.min_hablar / 6) / 10}`,
    `- Palabras apuntadas del turno: ${h.palabras}`,
    `- Conversaciones en alemán: ${h.conversaciones} (meta ${m.conversaciones})`,
    `- Ánimo (L a D, 1-5): ${r.animo.map((n) => n ?? '–').join(' ')}`,
  ];
  if ((r.fallos || []).length) lineas.push(`- Palabras que más fallo: ${r.fallos.map((f) => f.word).join(', ')}`);
  for (const [k, t] of [['mejor', 'Lo mejor'], ['costado', 'Lo que más me ha costado'], ['cambio', 'Cambio para la semana que viene'], ['para_claude', 'Para ti']]) {
    if (s[k]) lineas.push(`${t}: ${s[k]}`);
  }
  lineas.push('¿Qué ajustarías del plan para la semana que viene?');
  try {
    await navigator.clipboard.writeText(lineas.join('\n'));
    toast('Copiado: pégaselo a Claude', 'success');
  } catch {
    toast('No se ha podido copiar en este móvil.');
  }
}

// ── MES ─────────────────────────────────────────────────
let diarioMes = null;

async function diarioPintarMes(caja) {
  const r = await apiGet(`/diario/mes/${diarioFecha}`);
  if (!r) return;
  if (diarioFecha === 'hoy') diarioFecha = r.mes;
  diarioMes = { ...(r.cierre || {}) };
  const p = r.plan || {};
  const metas = p.metas;
  const [a, mm] = r.mes.split('-').map(Number);
  const v = (k) => diarioEsc(diarioMes[k] ?? '');
  const texto = (campo, et, filas = 3) => `
    <div class="field"><label>${et}</label>
      <textarea class="field-input diario-txt" rows="${filas}" data-campo="${campo}" oninput="diarioCambioMes(this)">${v(campo)}</textarea></div>`;
  const niveles = (campo, lista) => `<div class="diario-niveles" data-campo="${campo}">${lista.map((n) =>
    `<button class="diario-punto diario-nivel${diarioMes[campo] === n ? ' sel' : ''}" onclick="diarioNivel('${campo}', '${n}')">${n}</button>`).join('')}</div>`;
  const t = r.totales || {};
  const proximos = (p.proximos || []).map((h) => `<div class="diario-proximo"><b>${diarioCorta(h.fecha)}</b> · ${diarioEsc(h.texto)}</div>`).join('');

  caja.innerHTML = `
    ${diarioCabecera(`${DIARIO_MESES[mm - 1][0].toUpperCase()}${DIARIO_MESES[mm - 1].slice(1)} ${a}`, 'metas y cierre')}
    <div class="glass-card-accent">
      <div class="card-title">El plan para este mes</div>
      ${metas ? `
        <p><b>Inglés.</b> ${diarioEsc(metas.ingles)}</p>
        <p><b>Alemán.</b> ${diarioEsc(metas.aleman)}</p>
        <p><b>Prueba del mes.</b> ${diarioEsc(metas.prueba)}</p>` : '<div class="diario-vacio">Este mes aún no tiene metas en el plan.</div>'}
      ${proximos ? `<div class="card-title diario-sub">Próximas fechas</div>${proximos}` : ''}
    </div>
    <div class="glass-card">
      ${texto('mis_metas', 'Mis metas para este mes (las tuyas)')}
    </div>
    <div class="glass-card">
      <div class="card-title">Lo apuntado este mes</div>
      <div class="diario-ayuda">${t.dias || 0} días apuntados · ${t.dias_anki || 0} con Anki · ${Math.round((t.minutos || 0) / 6) / 10} h de idioma · ${t.conversaciones || 0} conversaciones en alemán</div>
    </div>
    <div class="glass-card">
      <div class="card-title">Cierre del mes</div>
      <div class="field"><label>Mi inglés hoy</label>${niveles('nivel_en', r.niveles_en)}</div>
      <div class="field"><label>Mi alemán hoy</label>${niveles('nivel_de', r.niveles_de)}</div>
      ${texto('conseguido', 'Lo que he conseguido')}
      ${texto('no_funciono', 'Lo que no ha funcionado')}
      ${texto('cambio', 'Lo que cambio el mes que viene')}
    </div>`;
}

function diarioNivel(campo, n) {
  diarioMes[campo] = diarioMes[campo] === n ? null : n;
  document.querySelectorAll(`.diario-niveles[data-campo="${campo}"] .diario-punto`)
    .forEach((b) => b.classList.toggle('sel', b.textContent === diarioMes[campo]));
  diarioProgramar(diarioGuardarMes);
}

function diarioCambioMes(el) {
  diarioMes[el.dataset.campo] = el.value;
  diarioProgramar(diarioGuardarMes);
}

async function diarioGuardarMes() {
  diarioReloj = null;
  try {
    await apiPut(`/diario/mes/${diarioFecha}`, diarioMes);
    const e = document.getElementById('diario-estado');
    if (e) e.textContent = 'Guardado ✓';
  } catch (err) { toastError(err); }
}
