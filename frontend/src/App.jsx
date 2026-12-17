import { useEffect, useMemo, useState } from 'react';
import { apiGet, apiJson, apiForm, unwrap, assetUrl, formatMoney, formatDate } from './api.js';

const PAGES = [
  { id: 'dashboard', label: 'Inicio' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'categorias', label: 'Categorías' },
  { id: 'platos', label: 'Platos' },
  { id: 'empresas', label: 'Empresas' },
  { id: 'facturacion', label: 'Nueva factura' },
  { id: 'facturas', label: 'Facturas' }
];

function Alert({ kind = 'info', children }) {
  if (!children) return null;
  return <div className={`alert alert-${kind}`}>{children}</div>;
}
function Loading({ text = 'Cargando...' }) { return <div className="loading">{text}</div>; }
function Empty({ text = 'No hay registros.' }) { return <div className="empty">{text}</div>; }

function useAsync(asyncFn, deps = []) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const run = async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await asyncFn();
      setState({ loading: false, error: '', data });
      return data;
    } catch (e) {
      setState({ loading: false, error: e.message || String(e), data: null });
      throw e;
    }
  };
  useEffect(() => { run().catch(() => {}); }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: run };
}

function errMsg(e) {
  if (!e) return 'Error desconocido';
  if (e.data?.errors && Array.isArray(e.data.errors)) {
    const parts = e.data.errors.map((x) => (x.field ? `${x.field}: ${x.message}` : x.message)).filter(Boolean);
    if (parts.length) return parts.join(' | ');
  }
  return e.message || String(e);
}

export default function App() {
  const [page, setPage] = useState('dashboard');
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <h1>Restaurante</h1>
          <p>Panel de gestión (API real)</p>
        </div>
        {PAGES.map((p) => (
          <button key={p.id} className={`nav-btn ${page === p.id ? 'active' : ''}`} onClick={() => setPage(p.id)}>
            {p.label}
          </button>
        ))}
        <div className="sidebar-footer">
          Frontend conectado a endpoints reales del backend.<br />
          Base API: <span className="mono">{import.meta.env.VITE_API_BASE_URL || '/api/v1'}</span>
        </div>
      </aside>
      <main className="main">
        {page === 'dashboard' && <Dashboard go={setPage} />}
        {page === 'clientes' && <ClientesPage />}
        {page === 'categorias' && <CategoriasPage />}
        {page === 'platos' && <PlatosPage />}
        {page === 'empresas' && <EmpresasPage />}
        {page === 'facturacion' && <FacturacionPage onDone={() => setPage('facturas')} />}
        {page === 'facturas' && <FacturasPage />}
      </main>
    </div>
  );
}

/* ------------------------- Dashboard ------------------------- */
function Dashboard({ go }) {
  const health = useAsync(() => apiGet('/health'), []);
  const [counts, setCounts] = useState({ clientes: '-', categorias: '-', platos: '-', empresas: '-', facturas: '-' });
  const [countErr, setCountErr] = useState('');

  const loadCounts = async () => {
    setCountErr('');
    const keys = ['clientes', 'categorias', 'platos', 'empresas', 'facturas'];
    const results = await Promise.allSettled(keys.map((k) => apiGet(`/${k}`)));
    const next = {};
    results.forEach((r, i) => {
      const k = keys[i];
      if (r.status === 'fulfilled') {
        const data = unwrap(r.value);
        next[k] = Array.isArray(data) ? data.length : 0;
      } else {
        next[k] = '—';
      }
    });
    if (results.some((r) => r.status === 'rejected')) {
      setCountErr('Algunos conteos no se pudieron cargar (verifica que el backend y MongoDB estén activos).');
    }
    setCounts((s) => ({ ...s, ...next }));
  };

  useEffect(() => { loadCounts().catch(() => {}); }, []);

  const cards = [
    { id: 'clientes', label: 'Clientes', value: counts.clientes },
    { id: 'categorias', label: 'Categorías', value: counts.categorias },
    { id: 'platos', label: 'Platos', value: counts.platos },
    { id: 'empresas', label: 'Empresas', value: counts.empresas },
    { id: 'facturas', label: 'Facturas', value: counts.facturas }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Inicio</h2>
          <p>Resumen general del sistema. Los datos se obtienen en tiempo real desde la API.</p>
        </div>
        <button className="btn" onClick={() => { health.reload().catch(() => {}); loadCounts().catch(() => {}); }}>Actualizar</button>
      </div>

      {health.error && <Alert kind="error">No se pudo conectar con la API: {health.error}</Alert>}
      {countErr && <Alert kind="error">{countErr}</Alert>}
      {health.data && (
        <Alert kind="success">
          API disponible: <strong>{health.data?.data?.status || 'OK'}</strong> · {health.data?.data?.timestamp ? formatDate(health.data.data.timestamp) : ''}
        </Alert>
      )}

      <div className="grid-4" style={{ marginBottom: 20 }}>
        {cards.map((c) => (
          <div className="card stat" key={c.id} onClick={() => go(c.id)} style={{ cursor: 'pointer' }}>
            <div className="stat-label">{c.label}</div>
            <div className="stat-value">{c.value}</div>
            <div className="stat-note">Ver módulo</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Flujo recomendado</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          1) Crea categorías y empresas. 2) Registra platos y clientes. 3) Emite facturas desde "Nueva factura". 4) Revisa o anula facturas en "Facturas".
        </p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => go('facturacion')}>Crear factura</button>
          <button className="btn" onClick={() => go('platos')}>Gestionar platos</button>
          <button className="btn" onClick={() => go('clientes')}>Gestionar clientes</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Clientes ------------------------- */
function ClientesPage() {
  const [qCedula, setQCedula] = useState('');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null); // null | {} | cliente
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ nombre: '', apellido: '', cedula: '', telefono: '', correo: '' });

  const load = async (cedula = qCedula) => {
    setLoading(true); setError('');
    try {
      const qs = cedula.trim() ? `?cedula=${encodeURIComponent(cedula.trim())}` : '';
      const res = await apiGet(`/clientes${qs}`);
      setList(unwrap(res) || []);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(''); }, []); // eslint-disable-line

  const startNew = () => { setEditing({}); setForm({ nombre: '', apellido: '', cedula: '', telefono: '', correo: '' }); setNotice(''); setError(''); };
  const startEdit = (c) => { setEditing(c); setForm({ nombre: c.nombre || '', apellido: c.apellido || '', cedula: c.cedula || '', telefono: c.telefono || '', correo: c.correo || '' }); setNotice(''); setError(''); };
  const cancel = () => { setEditing(null); };

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const payload = { nombre: form.nombre, apellido: form.apellido, cedula: form.cedula, telefono: form.telefono || null, correo: form.correo || null };
      if (editing?.id_cliente) {
        await apiJson(`/clientes/${editing.id_cliente}`, 'PUT', payload);
        setNotice('Cliente actualizado correctamente.');
      } else {
        await apiJson('/clientes', 'POST', payload);
        setNotice('Cliente creado correctamente.');
      }
      setEditing(null);
      await load('');
      setQCedula('');
    } catch (e2) { setError(errMsg(e2)); }
    finally { setSaving(false); }
  };

  const remove = async (c) => {
    if (!window.confirm(`¿Eliminar al cliente ${c.nombre} ${c.apellido} (${c.id_cliente})?`)) return;
    setError(''); setNotice('');
    try {
      await apiJson(`/clientes/${c.id_cliente}`, 'DELETE');
      setNotice('Cliente eliminado.');
      await load('');
    } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Clientes</h2>
          <p>Registro y mantenimiento de clientes (API: <span className="mono">/api/v1/clientes</span>).</p>
        </div>
        <button className="btn btn-primary" onClick={startNew}>Nuevo cliente</button>
      </div>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {editing && (
        <div className="card">
          <h3>{editing.id_cliente ? `Editar cliente ${editing.id_cliente}` : 'Nuevo cliente'}</h3>
          <form onSubmit={save}>
            <div className="grid-3">
              <div className="field"><label>Nombre *</label><input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></div>
              <div className="field"><label>Apellido *</label><input value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} required /></div>
              <div className="field"><label>Cédula (10 dígitos) *</label><input value={form.cedula} onChange={(e) => setForm({ ...form, cedula: e.target.value })} required maxLength={10} /></div>
              <div className="field"><label>Teléfono</label><input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} /></div>
              <div className="field"><label>Correo</label><input type="email" value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} /></div>
            </div>
            <div className="actions">
              <button className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
              <button type="button" className="btn" onClick={cancel}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>Listado</h3>
          <div className="actions">
            <input placeholder="Buscar por cédula" value={qCedula} onChange={(e) => setQCedula(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8 }} />
            <button className="btn" onClick={() => load(qCedula)}>Buscar</button>
            <button className="btn btn-ghost" onClick={() => { setQCedula(''); load(''); }}>Limpiar</button>
          </div>
        </div>
        {loading ? <Loading /> : list.length === 0 ? <Empty text="No se encontraron clientes." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Nombre</th><th>Cédula</th><th>Teléfono</th><th>Correo</th><th>Acciones</th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id_cliente}>
                    <td className="mono">{c.id_cliente}</td>
                    <td>{c.nombre} {c.apellido}</td>
                    <td className="mono">{c.cedula}</td>
                    <td>{c.telefono || '-'}</td>
                    <td>{c.correo || '-'}</td>
                    <td className="actions">
                      <button className="btn btn-sm" onClick={() => startEdit(c)}>Editar</button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(c)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
/* ------------------------- Categorías ------------------------- */
function CategoriasPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [nombre, setNombre] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const res = await apiGet('/categorias'); setList(unwrap(res) || []); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const startNew = () => { setEditing({}); setNombre(''); setNotice(''); setError(''); };
  const startEdit = (c) => { setEditing(c); setNombre(c.nombre || ''); setNotice(''); setError(''); };
  const cancel = () => setEditing(null);

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      if (editing?.id_categoria) {
        await apiJson(`/categorias/${editing.id_categoria}`, 'PUT', { nombre });
        setNotice('Categoría actualizada.');
      } else {
        await apiJson('/categorias', 'POST', { nombre });
        setNotice('Categoría creada.');
      }
      setEditing(null); setNombre(''); await load();
    } catch (e2) { setError(errMsg(e2)); }
    finally { setSaving(false); }
  };

  const remove = async (c) => {
    if (!window.confirm(`¿Eliminar la categoría "${c.nombre}" (${c.id_categoria})?`)) return;
    setError(''); setNotice('');
    try { await apiJson(`/categorias/${c.id_categoria}`, 'DELETE'); setNotice('Categoría eliminada.'); await load(); }
    catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Categorías</h2>
          <p>Clasificación de platos del menú (API: <span className="mono">/api/v1/categorias</span>).</p>
        </div>
        <button className="btn btn-primary" onClick={startNew}>Nueva categoría</button>
      </div>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {editing && (
        <div className="card">
          <h3>{editing.id_categoria ? `Editar categoría ${editing.id_categoria}` : 'Nueva categoría'}</h3>
          <form onSubmit={save} className="inline-form">
            <div className="field" style={{ minWidth: 280 }}>
              <label>Nombre *</label>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} maxLength={50} />
            </div>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
            <button type="button" className="btn" onClick={cancel}>Cancelar</button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header"><h3>Listado</h3><button className="btn" onClick={load}>Recargar</button></div>
        {loading ? <Loading /> : list.length === 0 ? <Empty /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Nombre</th><th>Acciones</th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id_categoria}>
                    <td className="mono">{c.id_categoria}</td>
                    <td>{c.nombre}</td>
                    <td className="actions">
                      <button className="btn btn-sm" onClick={() => startEdit(c)}>Editar</button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(c)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
/* ------------------------- Platos ------------------------- */
function PlatosPage() {
  const [list, setList] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [filterCat, setFilterCat] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ nombre: '', descripcion: '', precio: '', id_categoria: '', imagen: '' });

  const loadCats = async () => {
    try { const res = await apiGet('/categorias'); setCategorias(unwrap(res) || []); } catch { /* se mostrará al usar */ }
  };
  const load = async (cat = filterCat) => {
    setLoading(true); setError('');
    try {
      const qs = cat ? `?categoria=${encodeURIComponent(cat)}` : '';
      const res = await apiGet(`/platos${qs}`);
      setList(unwrap(res) || []);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadCats(); load(''); }, []); // eslint-disable-line

  const startNew = () => { setEditing({}); setForm({ nombre: '', descripcion: '', precio: '', id_categoria: categorias[0]?.id_categoria || '', imagen: '' }); setNotice(''); setError(''); };
  const startEdit = (p) => { setEditing(p); setForm({ nombre: p.nombre || '', descripcion: p.descripcion || '', precio: p.precio ?? '', id_categoria: p.categoria?.id_categoria || '', imagen: p.imagen || '' }); setNotice(''); setError(''); };
  const cancel = () => setEditing(null);

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const payload = {
        nombre: form.nombre,
        descripcion: form.descripcion,
        precio: Number(form.precio),
        id_categoria: form.id_categoria,
        imagen: form.imagen || null
      };
      if (editing?.id_plato) {
        await apiJson(`/platos/${editing.id_plato}`, 'PUT', payload);
        setNotice('Plato actualizado.');
      } else {
        await apiJson('/platos', 'POST', payload);
        setNotice('Plato creado.');
      }
      setEditing(null); await load(filterCat);
    } catch (e2) { setError(errMsg(e2)); }
    finally { setSaving(false); }
  };

  const remove = async (p) => {
    if (!window.confirm(`¿Eliminar el plato "${p.nombre}" (${p.id_plato})?`)) return;
    setError(''); setNotice('');
    try { await apiJson(`/platos/${p.id_plato}`, 'DELETE'); setNotice('Plato eliminado.'); await load(filterCat); }
    catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Platos</h2>
          <p>Gestión del menú (API: <span className="mono">/api/v1/platos</span>).</p>
        </div>
        <button className="btn btn-primary" onClick={startNew}>Nuevo plato</button>
      </div>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {editing && (
        <div className="card">
          <h3>{editing.id_plato ? `Editar plato ${editing.id_plato}` : 'Nuevo plato'}</h3>
          {categorias.length === 0 && <Alert kind="info">No hay categorías cargadas. Crea una categoría antes de registrar platos.</Alert>}
          <form onSubmit={save}>
            <div className="grid-3">
              <div className="field"><label>Nombre *</label><input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></div>
              <div className="field"><label>Precio (USD) *</label><input type="number" step="0.01" min="0.01" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} required /></div>
              <div className="field">
                <label>Categoría *</label>
                <select value={form.id_categoria} onChange={(e) => setForm({ ...form, id_categoria: e.target.value })} required>
                  <option value="">Seleccione...</option>
                  {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre} ({c.id_categoria})</option>)}
                </select>
              </div>
            </div>
            <div className="field"><label>Descripción *</label><textarea rows={2} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required /></div>
            <div className="field"><label>Imagen (URL o ruta, opcional)</label><input value={form.imagen} onChange={(e) => setForm({ ...form, imagen: e.target.value })} placeholder="https://... o /Uploads/Platos/..." />
              <small>El API de platos acepta una cadena de imagen (no subida de archivo).</small>
            </div>
            <div className="actions">
              <button className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
              <button type="button" className="btn" onClick={cancel}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>Listado</h3>
          <div className="actions">
            <select value={filterCat} onChange={(e) => { setFilterCat(e.target.value); load(e.target.value); }}>
              <option value="">Todas las categorías</option>
              {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
            </select>
            <button className="btn" onClick={() => load(filterCat)}>Recargar</button>
          </div>
        </div>
        {loading ? <Loading /> : list.length === 0 ? <Empty text="No hay platos para mostrar." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Descripción</th><th>Acciones</th></tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id_plato}>
                    <td className="mono">{p.id_plato}</td>
                    <td><strong>{p.nombre}</strong></td>
                    <td>{p.categoria?.nombre || p.categoria?.id_categoria || '-'}</td>
                    <td>${formatMoney(p.precio)}</td>
                    <td className="small muted" style={{ maxWidth: 320 }}>{p.descripcion}</td>
                    <td className="actions">
                      <button className="btn btn-sm" onClick={() => startEdit(p)}>Editar</button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(p)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
/* ------------------------- Empresas ------------------------- */
function EmpresasPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ruc: '', nombre: '', logo: null });

  const load = async () => {
    setLoading(true); setError('');
    try { const res = await apiGet('/empresas'); setList(unwrap(res) || []); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const startNew = () => { setEditing({}); setForm({ ruc: '', nombre: '', logo: null }); setNotice(''); setError(''); };
  const startEdit = (e) => { setEditing(e); setForm({ ruc: e.ruc || '', nombre: e.nombre || '', logo: null }); setNotice(''); setError(''); };
  const cancel = () => setEditing(null);

  const save = async (ev) => {
    ev.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const fd = new FormData();
      fd.append('ruc', form.ruc);
      fd.append('nombre', form.nombre);
      if (form.logo) fd.append('logo', form.logo);
      // Para edición sin logo nuevo no se envía logo (backend conserva el existente).

      if (editing?.id_empresa) {
        await apiForm(`/empresas/${editing.id_empresa}`, 'PUT', fd);
        setNotice('Empresa actualizada.');
      } else {
        if (!form.logo) { setError('El logo es obligatorio al crear una empresa.'); setSaving(false); return; }
        await apiForm('/empresas', 'POST', fd);
        setNotice('Empresa creada.');
      }
      setEditing(null); setForm({ ruc: '', nombre: '', logo: null }); await load();
    } catch (e2) { setError(errMsg(e2)); }
    finally { setSaving(false); }
  };

  const remove = async (emp) => {
    if (!window.confirm(`¿Eliminar la empresa "${emp.nombre}" (${emp.id_empresa})?`)) return;
    setError(''); setNotice('');
    try { await apiJson(`/empresas/${emp.id_empresa}`, 'DELETE'); setNotice('Empresa eliminada.'); await load(); }
    catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Empresas</h2>
          <p>Datos de la empresa/restaurante para facturación (API: <span className="mono">/api/v1/empresas</span>, multipart).</p>
        </div>
        <button className="btn btn-primary" onClick={startNew}>Nueva empresa</button>
      </div>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {editing && (
        <div className="card">
          <h3>{editing.id_empresa ? `Editar empresa ${editing.id_empresa}` : 'Nueva empresa'}</h3>
          <form onSubmit={save}>
            <div className="grid-3">
              <div className="field"><label>RUC (13 dígitos) *</label><input value={form.ruc} onChange={(e) => setForm({ ...form, ruc: e.target.value })} required maxLength={13} /></div>
              <div className="field"><label>Nombre comercial *</label><input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></div>
              <div className="field">
                <label>Logo {editing.id_empresa ? '(opcional para mantener el actual)' : '*'}</label>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setForm({ ...form, logo: e.target.files?.[0] || null })} />
                <small>Formatos permitidos: JPG, PNG, WEBP, GIF. Máx. 5 MB.</small>
              </div>
            </div>
            {editing.id_empresa && editing.logo && (
              <div style={{ marginBottom: 12 }}>
                <span className="muted small">Logo actual: </span>
                <img src={assetUrl(editing.logo)} alt="Logo actual" className="thumb" style={{ verticalAlign: 'middle' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              </div>
            )}
            <div className="actions">
              <button className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
              <button type="button" className="btn" onClick={cancel}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header"><h3>Listado</h3><button className="btn" onClick={load}>Recargar</button></div>
        {loading ? <Loading /> : list.length === 0 ? <Empty text="No hay empresas registradas." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Logo</th><th>RUC</th><th>Nombre</th><th>Acciones</th></tr></thead>
              <tbody>
                {list.map((emp) => (
                  <tr key={emp.id_empresa}>
                    <td className="mono">{emp.id_empresa}</td>
                    <td>{emp.logo ? <img src={assetUrl(emp.logo)} alt={emp.nombre} className="thumb" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <span className="muted">-</span>}</td>
                    <td className="mono">{emp.ruc}</td>
                    <td>{emp.nombre}</td>
                    <td className="actions">
                      <button className="btn btn-sm" onClick={() => startEdit(emp)}>Editar</button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(emp)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
/* ------------------------- Nueva Factura ------------------------- */
function FacturacionPage({ onDone }) {
  const [clientes, setClientes] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [platos, setPlatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);

  const [idCliente, setIdCliente] = useState('');
  const [idEmpresa, setIdEmpresa] = useState('');
  const [idEmpleado, setIdEmpleado] = useState('EMP001');
  const [lineas, setLineas] = useState([]); // {idPlato, cantidad}
  const [platoSel, setPlatoSel] = useState('');
  const [cantidadSel, setCantidadSel] = useState(1);
  const [cedulaBuscar, setCedulaBuscar] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [cRes, eRes, pRes] = await Promise.all([apiGet('/clientes'), apiGet('/empresas'), apiGet('/platos')]);
      setClientes(unwrap(cRes) || []);
      setEmpresas(unwrap(eRes) || []);
      setPlatos(unwrap(pRes) || []);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const platosById = useMemo(() => Object.fromEntries(platos.map((p) => [p.id_plato, p])), [platos]);

  const addLinea = () => {
    setError('');
    if (!platoSel) { setError('Selecciona un plato.'); return; }
    const cant = Number(cantidadSel);
    if (!Number.isInteger(cant) || cant <= 0) { setError('La cantidad debe ser un entero positivo.'); return; }
    setLineas((prev) => {
      const idx = prev.findIndex((l) => l.idPlato === platoSel);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], cantidad: copy[idx].cantidad + cant };
        return copy;
      }
      return [...prev, { idPlato: platoSel, cantidad: cant }];
    });
    setCantidadSel(1);
  };

  const removeLinea = (idPlato) => setLineas((prev) => prev.filter((l) => l.idPlato !== idPlato));
  const changeCantidad = (idPlato, val) => {
    const n = Number(val);
    setLineas((prev) => prev.map((l) => l.idPlato === idPlato ? { ...l, cantidad: n } : l));
  };

  const preview = useMemo(() => {
    let subtotal = 0;
    const items = lineas.map((l) => {
      const p = platosById[l.idPlato];
      const precio = Number(p?.precio || 0);
      const sub = precio * (Number(l.cantidad) || 0);
      subtotal += sub;
      return { ...l, nombre: p?.nombre || l.idPlato, precio, sub };
    });
    const iva = subtotal * 0.15;
    const servicio = subtotal * 0.10;
    const total = subtotal + iva + servicio;
    return { items, subtotal, iva, servicio, total };
  }, [lineas, platosById]);

  const buscarClientePorCedula = async () => {
    const ced = cedulaBuscar.trim();
    if (!ced) return;
    setError(''); setNotice('');
    try {
      const res = await apiGet(`/clientes?cedula=${encodeURIComponent(ced)}`);
      const found = unwrap(res) || [];
      if (found.length === 0) { setNotice('No se encontró cliente con esa cédula.'); return; }
      setIdCliente(found[0].id_cliente);
      setNotice(`Cliente seleccionado: ${found[0].nombre} ${found[0].apellido} (${found[0].id_cliente}).`);
    } catch (e) { setError(errMsg(e)); }
  };

  const submit = async (e) => {
    e.preventDefault(); setError(''); setNotice(''); setCreated(null);
    if (!idCliente) { setError('Selecciona un cliente.'); return; }
    if (!idEmpresa) { setError('Selecciona una empresa.'); return; }
    if (!idEmpleado.trim()) { setError('Ingresa el ID del empleado.'); return; }
    if (lineas.length === 0) { setError('Agrega al menos un plato al detalle.'); return; }
    for (const l of lineas) {
      if (!Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) <= 0) { setError(`Cantidad inválida para ${l.idPlato}.`); return; }
    }
    setSaving(true);
    try {
      const payload = {
        idCliente,
        idEmpresa,
        idEmpleado: idEmpleado.trim(),
        detalles: lineas.map((l) => ({ idPlato: l.idPlato, cantidad: Number(l.cantidad) }))
      };
      const res = await apiJson('/facturas', 'POST', payload);
      const factura = unwrap(res);
      setCreated(factura);
      setNotice(`Factura ${factura?.id_factura || ''} emitida correctamente.`);
      setLineas([]);
    } catch (e2) { setError(errMsg(e2)); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Nueva factura</h2>
          <p>Emite una factura usando el endpoint real <span className="mono">POST /api/v1/facturas</span>.</p>
        </div>
        {onDone && <button className="btn" onClick={onDone}>Ver facturas</button>}
      </div>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {loading ? <Loading /> : (
        <form onSubmit={submit}>
          <div className="grid-2">
            <div className="card">
              <h3>Datos de la factura</h3>
              <div className="field">
                <label>Empresa *</label>
                <select value={idEmpresa} onChange={(e) => setIdEmpresa(e.target.value)} required>
                  <option value="">Seleccione una empresa...</option>
                  {empresas.map((emp) => <option key={emp.id_empresa} value={emp.id_empresa}>{emp.nombre} ({emp.ruc})</option>)}
                </select>
              </div>
              <div className="field">
                <label>Cliente *</label>
                <select value={idCliente} onChange={(e) => setIdCliente(e.target.value)} required>
                  <option value="">Seleccione un cliente...</option>
                  {clientes.map((c) => <option key={c.id_cliente} value={c.id_cliente}>{c.nombre} {c.apellido} - {c.cedula}</option>)}
                </select>
              </div>
              <div className="field-row" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label>Buscar cliente por cédula</label>
                  <input value={cedulaBuscar} onChange={(e) => setCedulaBuscar(e.target.value)} placeholder="Ej: 1710034065" />
                </div>
                <button type="button" className="btn" onClick={buscarClientePorCedula}>Buscar</button>
              </div>
              <div className="field">
                <label>ID Empleado *</label>
                <input value={idEmpleado} onChange={(e) => setIdEmpleado(e.target.value)} placeholder="EMP001" required />
                <small>El API de facturación requiere el ID de empleado. Ejemplo sembrado por el backend: <span className="mono">EMP001</span>.</small>
              </div>
            </div>

            <div className="card">
              <h3>Agregar platos</h3>
              <div className="field">
                <label>Plato</label>
                <select value={platoSel} onChange={(e) => setPlatoSel(e.target.value)}>
                  <option value="">Seleccione un plato...</option>
                  {platos.map((p) => <option key={p.id_plato} value={p.id_plato}>{p.nombre} - ${formatMoney(p.precio)}</option>)}
                </select>
              </div>
              <div className="field-row">
                <div className="field" style={{ maxWidth: 140 }}>
                  <label>Cantidad</label>
                  <input type="number" min="1" step="1" value={cantidadSel} onChange={(e) => setCantidadSel(e.target.value)} />
                </div>
                <button type="button" className="btn" onClick={addLinea}>Agregar</button>
              </div>
              <div className="divider"></div>
              <p className="small muted" style={{ marginTop: 0 }}>Disponibles: {platos.length} platos. Si falta alguno, créalo en el módulo Platos.</p>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3>Detalle de la factura</h3>
              <span className="muted small">{lineas.length} ítem(s)</span>
            </div>
            {lineas.length === 0 ? <Empty text="Aún no has agregado platos." /> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Plato</th><th>Precio</th><th>Cantidad</th><th>Subtotal (previo)</th><th></th></tr></thead>
                  <tbody>
                    {preview.items.map((l) => (
                      <tr key={l.idPlato}>
                        <td>{l.nombre} <span className="mono muted">({l.idPlato})</span></td>
                        <td>${formatMoney(l.precio)}</td>
                        <td style={{ maxWidth: 120 }}>
                          <input type="number" min="1" step="1" value={l.cantidad} onChange={(e) => changeCantidad(l.idPlato, e.target.value)} style={{ width: 90, padding: '6px 8px', border: '1px solid #d1d5db', borderRadius: 8 }} />
                        </td>
                        <td>${formatMoney(l.sub)}</td>
                        <td><button type="button" className="btn btn-sm btn-danger" onClick={() => removeLinea(l.idPlato)}>Quitar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="totals" style={{ marginTop: 16 }}>
              <div className="totals-row"><span>Subtotal (vista previa)</span><span>${formatMoney(preview.subtotal)}</span></div>
              <div className="totals-row"><span>IVA 15% (vista previa)</span><span>${formatMoney(preview.iva)}</span></div>
              <div className="totals-row"><span>Servicio 10% (vista previa)</span><span>${formatMoney(preview.servicio)}</span></div>
              <div className="totals-row total"><span>Total (vista previa)</span><span>${formatMoney(preview.total)}</span></div>
              <p className="small muted" style={{ margin: '8px 0 0' }}>Los valores oficiales se calculan y guardan en el backend.</p>
            </div>
            <div className="actions" style={{ marginTop: 16 }}>
              <button className="btn btn-primary" disabled={saving}>{saving ? 'Emitiendo...' : 'Emitir factura'}</button>
              <button type="button" className="btn" onClick={() => { setLineas([]); setCreated(null); setNotice(''); setError(''); }}>Limpiar detalle</button>
            </div>
          </div>
        </form>
      )}

      {created && (
        <div className="card">
          <div className="card-header">
            <h3>Factura emitida (respuesta real del backend)</h3>
            <span className={`badge ${created.estado === 'ANULADA' ? 'off' : 'ok'}`}>{created.estado || 'EMITIDA'}</span>
          </div>
          <FacturaDetalle factura={created} />
        </div>
      )}
    </div>
  );
}
/* ------------------------- Facturas ------------------------- */
function FacturasPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = async (d = desde, h = hasta) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams();
      if (d) params.set('desde', d);
      if (h) params.set('hasta', h);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await apiGet(`/facturas${qs}`);
      setList(unwrap(res) || []);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load('', ''); }, []); // eslint-disable-line

  const view = async (id) => {
    setDetailLoading(true); setError('');
    try {
      const res = await apiGet(`/facturas/${id}`);
      setSelected(unwrap(res));
    } catch (e) { setError(errMsg(e)); }
    finally { setDetailLoading(false); }
  };

  const anular = async (id) => {
    if (!window.confirm(`¿Anular la factura ${id}? Esta acción marcará la factura como ANULADA.`)) return;
    setError(''); setNotice('');
    try {
      const res = await apiJson(`/facturas/${id}`, 'DELETE');
      const updated = unwrap(res);
      setNotice(`Factura ${id} anulada.`);
      if (selected?.id_factura === id) setSelected(updated);
      await load();
    } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Facturas</h2>
          <p>Consulta, detalle y anulación de facturas (API: <span className="mono">/api/v1/facturas</span>).</p>
        </div>
      </div>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      <div className="card">
        <div className="card-header">
          <h3>Filtros</h3>
        </div>
        <div className="inline-form">
          <div className="field">
            <label>Desde</label>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div className="field">
            <label>Hasta</label>
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </div>
          <button className="btn" onClick={() => load(desde, hasta)}>Aplicar</button>
          <button className="btn btn-ghost" onClick={() => { setDesde(''); setHasta(''); load('', ''); }}>Limpiar</button>
        </div>
        <p className="section-note">El backend acepta los filtros <span className="mono">desde</span> y <span className="mono">hasta</span> (YYYY-MM-DD).</p>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-header"><h3>Listado</h3><button className="btn" onClick={() => load()}>Recargar</button></div>
          {loading ? <Loading /> : list.length === 0 ? <Empty text="No hay facturas para el filtro seleccionado." /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
                <tbody>
                  {list.map((f) => (
                    <tr key={f.id_factura}>
                      <td className="mono">{f.id_factura}</td>
                      <td>{formatDate(f.fecha)}</td>
                      <td>{f.cliente?.nombre} {f.cliente?.apellido}</td>
                      <td>${formatMoney(f.totales?.total)}</td>
                      <td><span className={`badge ${f.estado === 'ANULADA' ? 'off' : 'ok'}`}>{f.estado || 'EMITIDA'}</span></td>
                      <td className="actions">
                        <button className="btn btn-sm" onClick={() => view(f.id_factura)}>Ver</button>
                        {f.estado !== 'ANULADA' && <button className="btn btn-sm btn-danger" onClick={() => anular(f.id_factura)}>Anular</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Detalle</h3>
            {selected && selected.estado !== 'ANULADA' && <button className="btn btn-sm btn-danger" onClick={() => anular(selected.id_factura)}>Anular</button>}
          </div>
          {detailLoading ? <Loading text="Cargando detalle..." /> : !selected ? <Empty text="Selecciona una factura para ver su detalle." /> : <FacturaDetalle factura={selected} />}
        </div>
      </div>
    </div>
  );
}

function FacturaDetalle({ factura }) {
  if (!factura) return null;
  const d = factura;
  return (
    <div>
      <div className="grid-2" style={{ marginBottom: 12 }}>
        <dl className="kv">
          <dt>ID</dt><dd className="mono">{d.id_factura}</dd>
          <dt>Fecha</dt><dd>{formatDate(d.fecha)}</dd>
          <dt>Estado</dt><dd><span className={`badge ${d.estado === 'ANULADA' ? 'off' : 'ok'}`}>{d.estado || '-'}</span></dd>
        </dl>
        <dl className="kv">
          <dt>Empresa</dt><dd>{d.empresa?.nombre || '-'} {d.empresa?.ruc ? <span className="muted">({d.empresa.ruc})</span> : ''}</dd>
          <dt>Cliente</dt><dd>{d.cliente?.nombre} {d.cliente?.apellido} {d.cliente?.cedula ? <span className="muted">({d.cliente.cedula})</span> : ''}</dd>
          <dt>Empleado</dt><dd>{d.empleado?.nombre} {d.empleado?.apellido} {d.empleado?.cargo ? <span className="muted">- {d.empleado.cargo}</span> : ''}</dd>
        </dl>
      </div>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Plato</th><th>Cant.</th><th>Precio</th><th>Subtotal</th><th>IVA</th><th>Serv.</th><th>Total</th></tr></thead>
          <tbody>
            {(d.detalleFacturas || []).map((item, idx) => (
              <tr key={idx}>
                <td>{item.plato?.nombre || item.plato?.id_plato || '-'}</td>
                <td>{item.cantidad}</td>
                <td>${formatMoney(item.plato?.precio)}</td>
                <td>${formatMoney(item.subtotal_sin_iva)}</td>
                <td>${formatMoney(item.valor_iva)}</td>
                <td>${formatMoney(item.tarifa_servicio)}</td>
                <td>${formatMoney(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="totals" style={{ marginTop: 14 }}>
        <div className="totals-row"><span>Subtotal</span><span>${formatMoney(d.totales?.subtotal)}</span></div>
        <div className="totals-row"><span>IVA</span><span>${formatMoney(d.totales?.iva)}</span></div>
        <div className="totals-row"><span>Servicio</span><span>${formatMoney(d.totales?.servicio)}</span></div>
        <div className="totals-row total"><span>Total</span><span>${formatMoney(d.totales?.total)}</span></div>
      </div>
    </div>
  );
}
