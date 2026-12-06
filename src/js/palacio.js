// TutorIngles — palacio.js
// PALACIO de la memoria (método de los lugares). Cuelga de PALABRAS.
//
//   lista      → tus palacios, o la guía y las plantillas si aún no hay ninguno
//   palacio    → el recorrido con sus sitios en orden y las palabras de cada uno
//   colocar    → hoja de abajo: buscar una palabra y escribir su gancho e imagen
//   recorrido  → sitio por sitio: primero lo dices de cabeza, luego miras
//
// Lo que no recuerdas en un recorrido vuelve HOY a la cola de PALABRAS (el
// servidor lo hace). Todos los nombres globales llevan el prefijo `pal`.

let palDatos = null;        // GET /palacio (lista, plantillas, guía, ejemplos)
let palActual = null;       // GET /palacio/:id
let palRec = null;          // estado del recorrido
let palColocar = null;      // estado de la hoja de colocar
let palBuscaTimer = null;

const palEl = () => document.getElementById('palacio-content');
const palEsc = (s) => escaparHtml(s);

/** La figurada de una palabra: la calculada (inglés) o la escrita (alemán). */
function palFig(w) {
  if (w.pron && typeof pronFrase === 'function') return `<div class="pal-fig">${pronFrase(w.pron)}</div>`;
  if (w.audio_hint) return `<div class="pal-fig pal-fig-texto">${palEsc(w.audio_hint)}</div>`;
  return '';
}
const palBandera = (lang) => `<span class="pal-lang pal-lang-${palEsc(lang)}">${lang === 'de' ? 'DE' : lang === 'fr' ? 'FR' : 'EN'}</span>`;

async function renderPalacio() {
  const el = palEl();
  if (!el) return;
  if (palRec) return palPintarRecorrido();
  if (palActual) return palAbrir(palActual.id);
  el.innerHTML = '<div class="empty-state"><div class="spinner"></div></div>';
  try {
    palDatos = await apiGet('/palacio');
    palPintarLista();
  } catch (e) { el.innerHTML = cajaError(e, 'renderPalacio'); }
}

// ── LISTA ────────────────────────────────────────────────
function palPintarLista() {
  const { palacios, plantillas } = palDatos;
  const vacio = !palacios.length;
  palEl().innerHTML = `
    ${vacio ? palHtmlGuia(true) : ''}
    ${palacios.map((p) => `
      <div class="glass-card pal-tarjeta">
        <div class="pal-tarjeta-cab" onclick="palAbrir(${p.id})">
          <div class="pal-casa">${ico('idea', 22)}</div>
          <div style="flex:1">
            <div class="pal-tarjeta-tit">${palEsc(p.nombre)}</div>
            <div class="pal-tarjeta-sub">${p.lugares} sitios · ${p.palabras} palabras${p.ultimo ? ` · último recorrido ${palFecha(p.ultimo)}` : ''}</div>
          </div>
          <span class="pal-flecha">›</span>
        </div>
        <div class="pal-botones">
          <button class="btn btn-subtle" onclick="palAbrir(${p.id})">ABRIR</button>
          <button class="btn btn-primary" ${p.palabras ? '' : 'disabled'} onclick="palRecorrer(${p.id})">RECORRER</button>
        </div>
      </div>`).join('')}
    <div class="glass-card">
      <div class="card-title">${vacio ? 'Empieza con uno de estos' : 'Otro palacio'}</div>
      <div class="pal-plantillas">
        ${plantillas.map((t, i) => `
          <button class="pal-plantilla" onclick="palCrearDePlantilla(${i})">
            <span class="pal-plantilla-tit">${palEsc(t.nombre)}</span>
            <span class="pal-plantilla-sub">${t.lugares.length} sitios · ${palEsc(t.lugares.slice(0, 3).join(', '))}…</span>
          </button>`).join('')}
        <button class="pal-plantilla" onclick="palCrearVacio()">
          <span class="pal-plantilla-tit">+ Uno mío, vacío</span>
          <span class="pal-plantilla-sub">Tu calle, la casa de tus padres… tú pones los sitios.</span>
        </button>
      </div>
    </div>
    ${vacio ? '' : `<button class="btn btn-ghost" onclick="palVerGuia()">¿CÓMO FUNCIONA?</button>`}`;
}

function palFecha(f) {
  const hoy = hoyLocal();
  if (f === hoy) return 'hoy';
  const d = Math.round((new Date(hoy) - new Date(f)) / 86400000);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

function palHtmlGuia(abierta) {
  const { guia, ejemplos } = palDatos;
  return `
    <div class="glass-card-accent pal-guia">
      <div class="card-title">EL PALACIO DE LA MEMORIA</div>
      <p class="pal-texto">Guardas cada palabra en un sitio de un recorrido que ya conoces. Al recorrerlo de cabeza, cada sitio te devuelve su palabra.</p>
      <ol class="pal-pasos">
        ${guia.map((g) => `<li><b>${palEsc(g.titulo)}.</b> ${palEsc(g.texto)}</li>`).join('')}
      </ol>
      ${abierta ? `
      <div class="pal-ejemplos-tit">Dos ejemplos, en el mismo sitio</div>
      ${ejemplos.map((e) => `
        <div class="pal-ejemplo">
          <div class="pal-ejemplo-lugar">${palEsc(e.lugar)}</div>
          <div class="pal-ejemplo-fila">${palBandera(e.lang)} <b>${palEsc(e.palabra)}</b>
            <span class="pal-fig-texto">${palEsc(e.figurada)}</span> = ${palEsc(e.significado)}</div>
          <div class="pal-ejemplo-fila">Gancho: <b>«${palEsc(e.clave)}»</b></div>
          <div class="pal-ejemplo-img">${palEsc(e.imagen)}</div>
        </div>`).join('')}
      <div class="pal-nota">* El alemán lo ha escrito una IA: si puedes, que lo mire un compañero nativo.</div>` : ''}
    </div>`;
}

function palVerGuia() {
  palEl().insertAdjacentHTML('afterbegin', palHtmlGuia(true));
  palEl().scrollIntoView({ behavior: 'smooth' });
}

async function palCrearDePlantilla(i) {
  const t = palDatos.plantillas[i];
  try {
    const r = await apiPost('/palacio', { plantilla: t.clave });
    toast('Palacio creado. Cambia los sitios por los tuyos de verdad.', 'success');
    palAbrir(r.id);
  } catch (e) { toastError(e); }
}

async function palCrearVacio() {
  const nombre = prompt('¿Cómo se llama tu palacio? (por ejemplo: Casa de mis padres)');
  if (!nombre || !nombre.trim()) return;
  try {
    const r = await apiPost('/palacio', { nombre });
    palAbrir(r.id);
  } catch (e) { toastError(e); }
}

// ── UN PALACIO ───────────────────────────────────────────
async function palAbrir(id) {
  const el = palEl();
  if (!palActual || palActual.id !== id) el.innerHTML = '<div class="empty-state"><div class="spinner"></div></div>';
  try {
    palActual = await apiGet(`/palacio/${id}`);
    palPintarPalacio();
  } catch (e) { palActual = null; el.innerHTML = cajaError(e, 'renderPalacio'); }
}

function palVolverLista() {
  palActual = null;
  renderPalacio();
}

function palPintarPalacio() {
  const p = palActual;
  const total = p.lugares.reduce((n, l) => n + l.palabras.length, 0);
  palEl().innerHTML = `
    <button class="btn btn-subtle btn-sm pal-volver" onclick="palVolverLista()">← MIS PALACIOS</button>
    <div class="pal-cab">
      <div>
        <div class="pal-cab-tit">${palEsc(p.nombre)}</div>
        <div class="pal-cab-sub">${p.lugares.length} sitios · ${total} palabras</div>
      </div>
      <button class="btn-icon" onclick="palRenombrar()" aria-label="Cambiar el nombre">✎</button>
    </div>
    ${p.descripcion ? `<p class="pal-texto">${palEsc(p.descripcion)}</p>` : ''}
    <button class="btn btn-primary" ${total ? '' : 'disabled'} onclick="palRecorrer(${p.id})" style="margin-bottom:12px">
      RECORRER DE CABEZA${total ? ` · ${total}` : ''}
    </button>
    ${total ? '' : `<p class="pal-pista">Toca <b>+ PALABRA</b> en un sitio para guardar la primera. Empieza por una o dos por sitio.</p>`}
    <div class="pal-camino">
      ${p.lugares.map((l, i) => `
        <div class="pal-parada">
          <div class="pal-punto">${i + 1}</div>
          <div class="pal-parada-cuerpo">
            <div class="pal-parada-cab">
              <span class="pal-parada-tit" onclick="palEditarLugar(${i})">${palEsc(l.nombre)}</span>
              <span class="pal-mini">
                <button onclick="palMover(${i}, -1)" ${i ? '' : 'disabled'} aria-label="Subir">↑</button>
                <button onclick="palMover(${i}, 1)" ${i < p.lugares.length - 1 ? '' : 'disabled'} aria-label="Bajar">↓</button>
                <button onclick="palEditarLugar(${i})" aria-label="Editar">✎</button>
              </span>
            </div>
            ${l.detalle ? `<div class="pal-parada-det">${palEsc(l.detalle)}</div>` : ''}
            <div class="pal-chips">
              ${l.palabras.map((w, j) => `
                <button class="pal-chip ${w.lang === 'de' ? 'pal-chip-de' : ''}" onclick="palEditarPalabra(${i}, ${j})">
                  <span class="pal-chip-w">${palEsc(w.word)}</span>
                  <span class="pal-chip-s">${palEsc(w.translation)}</span>
                </button>`).join('')}
              <button class="pal-chip pal-chip-mas" onclick="palAbrirColocar(${l.id})">+ PALABRA</button>
            </div>
          </div>
        </div>`).join('')}
      <div class="pal-parada">
        <div class="pal-punto pal-punto-mas">+</div>
        <div class="pal-parada-cuerpo"><button class="btn btn-ghost" onclick="palNuevoLugar()">AÑADIR UN SITIO AL FINAL</button></div>
      </div>
    </div>
    <button class="btn btn-ghost" onclick="palBorrar()" style="margin-top:18px;color:var(--danger,#b23a3a)">BORRAR ESTE PALACIO</button>`;
}

async function palRenombrar() {
  const n = prompt('Nombre del palacio', palActual.nombre);
  if (!n || !n.trim()) return;
  try { await apiPut(`/palacio/${palActual.id}`, { nombre: n, descripcion: palActual.descripcion }); palAbrir(palActual.id); }
  catch (e) { toastError(e); }
}

async function palBorrar() {
  if (!confirm(`¿Borrar «${palActual.nombre}»? Las palabras siguen en PALABRAS; sólo se pierde dónde estaban.`)) return;
  try { await apiDel(`/palacio/${palActual.id}`); palVolverLista(); } catch (e) { toastError(e); }
}

async function palNuevoLugar() {
  const n = prompt('¿Qué sitio viene después? (por ejemplo: La terraza)');
  if (!n || !n.trim()) return;
  try { await apiPost(`/palacio/${palActual.id}/lugares`, { nombre: n }); palAbrir(palActual.id); }
  catch (e) { toastError(e); }
}

function palEditarLugar(i) {
  const l = palActual.lugares[i];
  palHoja(`
    <div class="modal-title">SITIO ${i + 1}</div>
    <label class="field-label">Nombre</label>
    <input class="field-input" id="pal-l-nombre" maxlength="80" value="${escaparAttr(l.nombre)}">
    <label class="field-label" style="margin-top:10px">Un detalle para verlo (opcional)</label>
    <input class="field-input" id="pal-l-det" maxlength="300" placeholder="Ej.: la puerta roja que chirría" value="${escaparAttr(l.detalle)}">
    <button class="btn btn-primary" style="margin-top:14px" onclick="palGuardarLugar(${i})">GUARDAR</button>
    <button class="btn btn-ghost" onclick="palBorrarLugar(${i})">QUITAR ESTE SITIO</button>`);
}

async function palGuardarLugar(i) {
  const l = palActual.lugares[i];
  try {
    await apiPut(`/palacio/lugares/${l.id}`, {
      nombre: document.getElementById('pal-l-nombre').value, detalle: document.getElementById('pal-l-det').value });
    palCerrarHoja(); palAbrir(palActual.id);
  } catch (e) { toastError(e); }
}

async function palBorrarLugar(i) {
  const l = palActual.lugares[i];
  if (l.palabras.length && !confirm(`«${l.nombre}» tiene ${l.palabras.length} palabra(s). ¿Quitar el sitio igualmente?`)) return;
  try { await apiDel(`/palacio/lugares/${l.id}`); palCerrarHoja(); palAbrir(palActual.id); } catch (e) { toastError(e); }
}

async function palMover(i, d) {
  const ids = palActual.lugares.map((l) => l.id);
  const j = i + d;
  if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  try { await apiPut(`/palacio/${palActual.id}/orden`, { ids }); palAbrir(palActual.id); } catch (e) { toastError(e); }
}

// ── HOJA DE ABAJO ────────────────────────────────────────
function palHoja(html) {
  document.getElementById('pal-hoja')?.remove();   // sin tocar palColocar: la hoja nueva lo usa
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" id="pal-hoja" onclick="if (event.target === this) palCerrarHoja()">
      <div class="modal pal-modal"><div class="modal-handle"></div>${html}</div>
    </div>`);
}
function palCerrarHoja() {
  document.getElementById('pal-hoja')?.remove();
  palColocar = null;
}

// ── COLOCAR UNA PALABRA ──────────────────────────────────
// Desde un sitio (lugarId) se busca la palabra; desde PALABRAS (palDesdeCarta)
// la palabra ya viene y se elige el sitio.
function palAbrirColocar(lugarId) {
  palColocar = { lugarId, palabra: null, resultados: [] };
  palHoja(`
    <div class="modal-title">GUARDAR UNA PALABRA AQUÍ</div>
    <input class="field-input" id="pal-busca" placeholder="Busca en inglés, alemán o español" oninput="palBuscar()" autocomplete="off">
    <div class="pal-idiomas">
      <button class="pal-idioma ${_idioma !== 'de' ? 'sel' : ''}" data-lang="en" onclick="palIdioma('en')">INGLÉS</button>
      <button class="pal-idioma ${_idioma === 'de' ? 'sel' : ''}" data-lang="de" onclick="palIdioma('de')">ALEMÁN</button>
    </div>
    <div id="pal-res" class="pal-res"><div class="empty-state"><div class="spinner"></div></div></div>`);
  palColocar.lang = _idioma === 'de' ? 'de' : 'en';
  palBuscar(true);
  setTimeout(() => document.getElementById('pal-busca')?.focus(), 250);
}

function palIdioma(lang) {
  if (!palColocar) return;
  palColocar.lang = lang;
  document.querySelectorAll('.pal-idioma').forEach((b) => b.classList.toggle('sel', b.dataset.lang === lang));
  palBuscar(true);
}

function palBuscar(ya) {
  clearTimeout(palBuscaTimer);
  palBuscaTimer = setTimeout(async () => {
    if (!palColocar) return;
    const q = document.getElementById('pal-busca')?.value || '';
    try {
      palColocar.resultados = await apiGet(`/palacio/buscar/palabras?lang=${palColocar.lang}&q=${encodeURIComponent(q)}`);
      const res = document.getElementById('pal-res');
      if (!res) return;
      res.innerHTML = palColocar.resultados.length ? palColocar.resultados.map((w, i) => `
        <button class="pal-res-fila" onclick="palElegir(${i})">
          <span class="pal-res-w">${palEsc(w.word)} ${w.colocada ? '<span class="pal-ya">en un palacio</span>' : ''}</span>
          <span class="pal-res-s">${palEsc(w.translation)}</span>
        </button>`).join('') : '<div class="empty-state">Nada con eso. Si es del turno, apúntala primero en el DIARIO.</div>';
    } catch (e) { toastError(e); }
  }, ya ? 0 : 250);
}

function palElegir(i) {
  palColocar.palabra = palColocar.resultados[i];
  palPintarFormulario();
}

function palPintarFormulario(prev = {}) {
  const w = palColocar.palabra;
  const lugar = palActual?.lugares.find((l) => l.id === palColocar.lugarId);
  document.querySelector('#pal-hoja .modal').innerHTML = `
    <div class="modal-handle"></div>
    <div class="modal-title">${lugar ? palEsc(lugar.nombre).toUpperCase() : 'EN EL PALACIO'}</div>
    <div class="pal-elegida">
      <div>${palBandera(w.lang)} <b>${palEsc(w.word)}</b></div>
      ${palFig(w)}
      <div class="pal-res-s">${palEsc(w.translation)}</div>
      <button class="btn-icon" onclick="palOir(this)" aria-label="Escuchar">${ico('listen', 18)}</button>
    </div>
    <label class="field-label">Gancho: algo en español que SUENE parecido</label>
    <input class="field-input" id="pal-clave" maxlength="120" placeholder="Ej.: sink → «cinco»" value="${escaparAttr(prev.clave || '')}">
    <label class="field-label" style="margin-top:10px">La imagen: sitio + gancho + significado, exagerado</label>
    <textarea class="field-input" id="pal-imagen" maxlength="500" placeholder="Ej.: cinco platos gigantes se hunden en el fregadero">${palEsc(prev.imagen || '')}</textarea>
    <p class="pal-pista">Cuanto más rara, grande o ruidosa, mejor se queda. Si no se te ocurre nada, guárdala igual y ponla luego.</p>
    <button class="btn btn-primary" onclick="palGuardarColocacion()">GUARDAR EN EL PALACIO</button>
    <button class="btn btn-ghost" onclick="palCerrarHoja()">CANCELAR</button>`;
}

function palOir(btn) {
  const w = palColocar?.palabra || palRec?.actual;
  if (w && typeof vozDecir === 'function') vozDecir(w.word, { lang: w.lang, btn });
}

async function palGuardarColocacion() {
  const c = palColocar;
  if (!c?.palabra) return;
  if (!c.lugarId) return toast('Elige primero el sitio', 'error');
  try {
    await apiPost(`/palacio/lugares/${c.lugarId}/palabras`, {
      word_id: c.palabra.word_id || c.palabra.id,
      clave: document.getElementById('pal-clave').value,
      imagen: document.getElementById('pal-imagen').value });
    const pid = c.palacioId || palActual?.id;
    palCerrarHoja();
    toast('Guardada en el palacio', 'success');
    if (c.desdeCarta) { if (typeof palCartaRefrescar === 'function') palCartaRefrescar(); return; }
    if (pid) palAbrir(pid);
  } catch (e) { toastError(e); }
}

function palEditarPalabra(i, j) {
  const l = palActual.lugares[i];
  const w = l.palabras[j];
  palColocar = { lugarId: l.id, palabra: w, editando: w.id };
  palHoja('');
  palPintarFormulario(w);
  const m = document.querySelector('#pal-hoja .modal');
  m.querySelector('.btn-primary').setAttribute('onclick', 'palGuardarEdicion()');
  m.querySelector('.btn-primary').textContent = 'GUARDAR';
  m.insertAdjacentHTML('beforeend', `<button class="btn btn-ghost" onclick="palQuitarPalabra()">QUITAR DE ESTE SITIO</button>
    <div class="pal-nota">Recordada ${w.aciertos} · olvidada ${w.fallos}</div>`);
}

async function palGuardarEdicion() {
  try {
    await apiPut(`/palacio/palabras/${palColocar.editando}`, {
      clave: document.getElementById('pal-clave').value, imagen: document.getElementById('pal-imagen').value });
    palCerrarHoja(); palAbrir(palActual.id);
  } catch (e) { toastError(e); }
}

async function palQuitarPalabra() {
  try { await apiDel(`/palacio/palabras/${palColocar.editando}`); palCerrarHoja(); palAbrir(palActual.id); }
  catch (e) { toastError(e); }
}

// ── DESDE UNA TARJETA DE PALABRAS ────────────────────────
// Elige palacio y sitio para la palabra de la tarjeta.
async function palDesdeCarta(carta) {
  try {
    const datos = await apiGet('/palacio');
    if (!datos.palacios.length) {
      toast('Primero crea un palacio: te llevo allí.', '');
      return goTo('palacio');
    }
    const completos = await Promise.all(datos.palacios.map((p) => apiGet(`/palacio/${p.id}`)));
    palColocar = { palabra: { ...carta, id: carta.word_id || carta.id, word_id: carta.word_id || carta.id }, desdeCarta: true };
    palHoja(`
      <div class="modal-title">¿EN QUÉ SITIO LA GUARDAS?</div>
      <div class="pal-elegida"><div>${palBandera(carta.lang)} <b>${palEsc(carta.word)}</b></div>
        <div class="pal-res-s">${palEsc(carta.translation)}</div></div>
      ${completos.map((p) => `
        <div class="pal-elige-pal">${palEsc(p.nombre)}</div>
        <div class="pal-chips">
          ${p.lugares.map((l, i) => `
            <button class="pal-chip" onclick="palElegirSitio(${p.id}, ${l.id})">
              <span class="pal-chip-w">${i + 1}. ${palEsc(l.nombre)}</span>
              <span class="pal-chip-s">${l.palabras.length ? `${l.palabras.length} palabra(s)` : 'libre'}</span>
            </button>`).join('')}
        </div>`).join('')}`);
    palColocar._palacios = completos;
  } catch (e) { toastError(e); }
}

function palElegirSitio(palacioId, lugarId) {
  palColocar.lugarId = lugarId;
  palColocar.palacioId = palacioId;
  palActual = palColocar._palacios.find((p) => p.id === palacioId);
  palPintarFormulario();
}

// ── RECORRIDO ────────────────────────────────────────────
async function palRecorrer(id) {
  try {
    const p = await apiGet(`/palacio/${id}`);
    const paradas = p.lugares.map((l, i) => ({ ...l, n: i + 1 })).filter((l) => l.palabras.length);
    if (!paradas.length) return toast('Este palacio aún no tiene palabras', 'error');
    palActual = p;
    palRec = { palacio: p, paradas, i: 0, visto: false, res: {}, total: p.lugares.length };
    if (_activeSection !== 'palacio') goTo('palacio');
    else palPintarRecorrido();
  } catch (e) { toastError(e); }
}

function palPintarRecorrido() {
  const r = palRec;
  if (r.i >= r.paradas.length) return palFinRecorrido();
  const l = r.paradas[r.i];
  const hechas = l.palabras.filter((w) => r.res[w.id] !== undefined).length;
  palEl().innerHTML = `
    <button class="btn btn-subtle btn-sm pal-volver" onclick="palSalirRecorrido()">← SALIR DEL RECORRIDO</button>
    <div class="pal-rec-puntos">
      ${r.paradas.map((p, k) => `<span class="pal-rec-p ${k < r.i ? 'hecho' : k === r.i ? 'ahora' : ''}"></span>`).join('')}
    </div>
    <div class="glass-card-accent pal-rec anim-slide-up">
      <div class="pal-rec-n">Sitio ${l.n} de ${r.total}</div>
      <div class="pal-rec-lugar">${palEsc(l.nombre)}</div>
      ${l.detalle ? `<div class="pal-parada-det">${palEsc(l.detalle)}</div>` : ''}
      ${r.visto ? '' : `
        <p class="pal-rec-pide">Estás delante. ¿Qué ${l.palabras.length > 1 ? `${l.palabras.length} palabras hay` : 'palabra hay'} aquí?<br>
          <b>Dila en voz alta</b> antes de mirar.</p>
        <button class="btn btn-primary" onclick="palVer()">VER</button>`}
    </div>
    ${r.visto ? l.palabras.map((w) => `
      <div class="glass-card pal-rec-w ${r.res[w.id] === true ? 'ok' : r.res[w.id] === false ? 'ko' : ''}">
        <div class="pal-rec-fila">${palBandera(w.lang)} <span class="pal-rec-word">${palEsc(w.word)}</span>
          <button class="btn-icon" data-w="${escaparAttr(w.word)}" data-l="${escaparAttr(w.lang)}" onclick="palOirBoton(this)" aria-label="Escuchar">${ico('listen', 18)}</button></div>
        ${palFig(w)}
        <div class="pal-res-s">${palEsc(w.translation)}</div>
        ${w.clave || w.imagen ? `<div class="pal-rec-img">${w.clave ? `<b>«${palEsc(w.clave)}»</b> ` : ''}${palEsc(w.imagen)}</div>` : ''}
        <div class="pal-botones">
          <button class="btn ${r.res[w.id] === false ? 'btn-primary' : 'btn-subtle'}" onclick="palMarcar(${w.id}, false)">NO ME SALIÓ</button>
          <button class="btn ${r.res[w.id] === true ? 'btn-primary' : 'btn-subtle'}" onclick="palMarcar(${w.id}, true)">ME ACORDÉ</button>
        </div>
      </div>`).join('') + `
      <button class="btn btn-primary" ${hechas === l.palabras.length ? '' : 'disabled'} onclick="palSiguiente()">
        ${r.i + 1 < r.paradas.length ? 'SIGUIENTE SITIO →' : 'TERMINAR'}</button>` : ''}`;
}

function palOirBoton(btn) {
  if (typeof vozDecir === 'function') vozDecir(btn.dataset.w, { lang: btn.dataset.l, btn });
}

function palVer() {
  palRec.visto = true;
  palPintarRecorrido();
}

function palMarcar(id, ok) {
  palRec.res[id] = ok;
  palPintarRecorrido();
}

function palSiguiente() {
  palRec.i++;
  palRec.visto = false;
  palPintarRecorrido();
  palEl().scrollIntoView({ behavior: 'smooth' });
}

function palSalirRecorrido() {
  if (Object.keys(palRec.res).length && !confirm('¿Salir? Lo marcado hasta ahora se guarda.')) return;
  palFinRecorrido(true);
}

async function palFinRecorrido(saliendo) {
  const r = palRec;
  const resultados = Object.entries(r.res).map(([id, ok]) => ({ id: Number(id), ok }));
  let fin = { aciertos: 0, fallos: 0, veredicto: '' };
  try { if (resultados.length) fin = await apiPost(`/palacio/${r.palacio.id}/recorrido`, { resultados }); }
  catch (e) { toastError(e); }
  palRec = null;
  if (saliendo) { palActual = null; return renderPalacio(); }
  palEl().innerHTML = `
    <div class="glass-card-accent anim-scale-in" style="text-align:center;padding:24px 16px">
      <div class="card-title">RECORRIDO TERMINADO</div>
      <div class="pal-fin-num">${fin.aciertos} <span>de</span> ${fin.aciertos + fin.fallos}</div>
      <p class="pal-texto">${palEsc(fin.veredicto)}</p>
      <div class="pal-botones">
        <button class="btn btn-subtle" onclick="palAbrir(${r.palacio.id})">VER EL PALACIO</button>
        ${fin.fallos ? `<button class="btn btn-primary" onclick="goTo('vocab')">REPASAR LAS FALLADAS</button>` : ''}
      </div>
    </div>`;
  if (typeof updateXpBar === 'function' && typeof _xpTotal !== 'undefined') updateXpBar(_xpTotal + fin.aciertos * 3);
}
