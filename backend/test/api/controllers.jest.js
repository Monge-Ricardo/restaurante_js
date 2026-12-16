'use strict';
const { createContext, http } = require('../helpers/context');
const clientes = require('../../src/controllers/api/ClientesApiController');
const categorias = require('../../src/controllers/api/categoriasApiController');
const empresas = require('../../src/controllers/api/EmpresasApiController');
const platos = require('../../src/controllers/api/platosApiController');
const factura = require('../../src/controllers/api/facturacionApiController');
const validCliente = { nombre: 'Ana', apellido: 'Paz', cedula: '0926687856', correo: 'ana@example.test' };
const validPlato = { nombre: 'Sopa', descripcion: 'Caliente', precio: 10, id_categoria: 'CAT001', imagen: 'sopa.png' };
const validEmpresa = { ruc: '0999999999001', nombre: 'Local' };
const validFactura = { idCliente: 'CLI001', idEmpresa: 'LOC001', idEmpleado: 'EMP001', detalles: [{ idPlato: 'PLA001', cantidad: 1 }] };

test.each([[clientes, 'clientes', 'CLI001', validCliente], [categorias, 'categorias', 'CAT001', { nombre: 'Postres' }]])('CRUD devuelve errores de almacenamiento %s', async (controller, key, id, body) => {
  for (const [action, method] of [['listar', 'find'], ['obtenerPorId', 'findOne'], ['crear', 'insertOne'], ['actualizar', 'updateOne'], ['eliminar', 'deleteOne']]) {
    const context = createContext();
    if (key === 'categorias' && action === 'eliminar') await context.platos.deleteMany({});
    const { req, res } = http(context, { params: { id }, body });
    context[key][method].mockImplementation(() => { throw new Error('offline'); });
    await controller[action](req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json.mock.calls[0][0].error.message).toContain('offline');
  }
});
test('cliente actualiza cédula, apellido y correo, respeta unicidad y referencias', async () => {
  const context = createContext();
  const { req, res } = http(context, { params: { id: 'CLI001' }, body: validCliente });
  await clientes.actualizar(req, res);
  expect(res.status).toHaveBeenLastCalledWith(200);
  expect((await context.clientes.findOne({ _id: 'CLI001' })).correo).toBe(validCliente.correo);
  await context.clientes.insertOne({ _id: 'CLI002', cedula: '1710034065' });
  req.body = { cedula: '1710034065' };
  await clientes.actualizar(req, res);
  expect(res.status).toHaveBeenLastCalledWith(409);
  await context.facturas.insertOne({ _id: 'FAC001', cliente: { id_cliente: 'CLI001' } });
  await clientes.eliminar(req, res);
  expect(res.status).toHaveBeenLastCalledWith(409);
  delete context.facturas;
  await clientes.eliminar(req, res);
  expect(res.status).toHaveBeenLastCalledWith(200);
});
test.each([{ categoria: { _id: 'CAT001' } }, { categoria: { id_categoria: 'CAT001' } }, { id_categoria: 'CAT001' }])('categoría protege platos con referencia %j', async (reference) => {
  const context = createContext();
  await context.platos.deleteMany({});
  await context.platos.insertOne({ _id: 'PLA001', ...reference });
  const { req, res } = http(context, { params: { id: 'CAT001' } });
  await categorias.eliminar(req, res);
  expect(res.status).toHaveBeenCalledWith(409);
  expect(await context.categorias.findOne({ _id: 'CAT001' })).not.toBeNull();
  delete context.platos;
  await categorias.eliminar(req, res);
  expect(res.status).toHaveBeenLastCalledWith(200);
});
test('empresas valida contexto, ID, campos y logo; reemplaza logo', async () => {
  const { req, res, next } = http(null);
  await empresas.list(req, res, next);
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 500 }));
  const context = createContext();
  req.app.locals.context = context;
  req.params.id = 'LOC001';
  req.body = { id_empresa: 'otra' };
  await empresas.update(req, res, next);
  expect(next).toHaveBeenLastCalledWith(expect.objectContaining({ status: 400 }));
  req.body = {};
  await empresas.create(req, res, next);
  expect(res.status).toHaveBeenLastCalledWith(400);
  await empresas.update(req, res, next);
  expect(res.status).toHaveBeenLastCalledWith(400);
  await context.empresas.updateOne({ _id: 'LOC001' }, { $set: { logo: null } });
  req.body = { ...validEmpresa, id_empresa: 'LOC001' };
  req.file = { filename: 'nuevo.png' };
  await empresas.update(req, res, next);
  expect((await context.empresas.findOne({ _id: 'LOC001' })).logo).toBe('/Uploads/Logos/nuevo.png');
});
test.each([11000, 1])('empresas maneja errores de escritura %i', async (code) => {
  for (const [action, method] of [['create', 'insertOne'], ['update', 'replaceOne']]) {
    const context = createContext();
    const { req, res, next } = http(context, { params: { id: 'LOC001' }, body: validEmpresa, file: { filename: 'logo.png' } });
    const error = Object.assign(new Error('write'), { code });
    context.empresas[method].mockRejectedValue(error);
    await empresas[action](req, res, next);
    if (code === 11000) expect(res.status).toHaveBeenCalledWith(409);
    else expect(next).toHaveBeenCalledWith(error);
  }
});
test('platos filtra por categoría y valida campos obligatorios', async () => {
  const context = createContext();
  const { req, res, next } = http(context, { query: { categoria: 'CAT001' } });
  await platos.listarPlatos(req, res, next);
  expect(res.json.mock.calls.at(-1)[0].data).toHaveLength(1);
  expect(context.platos.find).toHaveBeenCalledWith({ 'categoria._id': 'CAT001' });
  for (const [body, field] of [[{}, 'nombre'], [{ nombre: 'Sopa' }, 'descripcion'], [{ nombre: 'Sopa', descripcion: 'Caliente' }, 'id_categoria']]) {
    req.body = body;
    await platos.crearPlato(req, res, next);
    expect(res.json.mock.calls.at(-1)[0].field).toBe(field);
  }
  req.body = validPlato;
  await platos.crearPlato(req, res, next);
  expect(res.json.mock.calls.at(-1)[0].data.imagen).toBe('sopa.png');
});
test.each([
  ['MongoNetworkError', undefined, 503], ['MongoServerSelectionError', undefined, 503],
  ['MongoServerError', 50, 504], ['MongoServerError', 1, 500], ['Error', undefined, 500]
])('platos clasifica error %s/%s como %i', async (name, code, status) => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  for (const [action, method] of [['listarPlatos', 'find'], ['obtenerPlatoPorId', 'findOne']]) {
    const context = createContext();
    context.platos[method].mockImplementation(() => { throw Object.assign(new Error('db'), { name, code }); });
    const { req, res, next } = http(context);
    await platos[action](req, res, next);
    expect(res.status).toHaveBeenCalledWith(status);
  }
});
test('platos actualiza todos los campos y valida precio y categoría', async () => {
  const context = createContext();
  const { req, res, next } = http(context, { params: { id: 'PLA001' }, body: validPlato });
  await platos.editarPlato(req, res, next);
  expect(res.json.mock.calls.at(-1)[0].data).toMatchObject({ nombre: 'Sopa', imagen: 'sopa.png' });
  for (const [body, field] of [[{ precio: 0 }, 'precio'], [{ id_categoria: 'missing' }, 'id_categoria']]) {
    req.body = body;
    await platos.editarPlato(req, res, next);
    expect(res.json.mock.calls.at(-1)[0].field).toBe(field);
  }
  req.params.id = 'missing';
  await platos.editarPlato(req, res, next);
  expect(res.status).toHaveBeenLastCalledWith(404);
  await platos.eliminarPlato(req, res, next);
  expect(res.status).toHaveBeenLastCalledWith(404);
});
test('platos propaga errores de escritura', async () => {
  for (const [action, method] of [['crearPlato', 'insertOne'], ['editarPlato', 'updateOne'], ['eliminarPlato', 'deleteOne']]) {
    const context = createContext();
    const error = new Error('db');
    context.platos[method].mockRejectedValue(error);
    const { req, res, next } = http(context, { params: { id: 'PLA001' }, body: validPlato });
    await platos[action](req, res, next);
    expect(next).toHaveBeenCalledWith(error);
  }
});
test.each([
  [{ desde: '' }, 'FECHA_DESDE_INVALIDA'], [{ desde: [] }, 'FECHA_DESDE_INVALIDA'],
  [{ hasta: '2026-02-30' }, 'FECHA_HASTA_INVALIDA'],
  [{ desde: '2026-02-02', hasta: '2026-01-01' }, 'RANGO_FECHAS_INVALIDO'],
  [{ desde: '2026-01-02', hasta: '2026-01-01' }, 'RANGO_FECHAS_INVALIDO']
])('facturas rechaza filtro %j', async (query, apiCode) => {
  const { req, res } = http(undefined, { query });
  await expect(factura.listar(req, res)).rejects.toMatchObject({ apiCode });
});
test.each([
  [{ desde: '2026-01-01' }, { $gte: new Date('2026-01-01') }],
  [{ hasta: '2026-01-01' }, { $lt: new Date('2026-01-02') }],
  [{ desde: '2026-01-01T12:00:00Z', hasta: '2026-01-01T12:00:00Z' }, { $gte: new Date('2026-01-01T12:00:00Z'), $lte: new Date('2026-01-01T12:00:00Z') }]
])('facturas construye rango %j', async (query, range) => {
  const context = createContext();
  const { req, res } = http(context, { query });
  await factura.listar(req, res);
  expect(context.facturas.find).toHaveBeenCalledWith({ fecha: range });
});
test.each([
  [null, 'ID_CLIENTE_REQUERIDO'], ['texto', 'ID_CLIENTE_REQUERIDO'],
  [{ ...validFactura, idCliente: ' ' }, 'ID_CLIENTE_REQUERIDO'],
  [{ ...validFactura, detalles: [] }, 'DETALLES_REQUERIDOS'],
  ...[null, 'texto', []].map(detalle => [{ ...validFactura, detalles: [detalle] }, 'DETALLE_INVALIDO']),
  [{ ...validFactura, detalles: [{}] }, 'ID_PLATO_REQUERIDO'],
  ...[0, 1.5].map(cantidad => [{ ...validFactura, detalles: [{ idPlato: 'PLA001', cantidad }] }, 'CANTIDAD_INVALIDA'])
])('facturas rechaza cuerpo inválido %j', async (body, apiCode) => {
  const { req, res } = http(undefined, { body });
  await expect(factura.emitir(req, res)).rejects.toMatchObject({ apiCode });
});
test.each([['empresas', 'EMPRESA_NO_ENCONTRADA'], ['empleados', 'EMPLEADO_NO_ENCONTRADO'], ['platos', 'PLATO_NO_ENCONTRADO']])('facturas exige referencia %s', async (key, apiCode) => {
  const context = createContext();
  context[key].findOne.mockResolvedValue(null);
  const { req, res } = http(context, { body: validFactura });
  await expect(factura.emitir(req, res)).rejects.toMatchObject({ apiCode });
});
test('facturas rechaza precio negativo y modelo inválido', async () => {
  const context = createContext();
  await context.platos.updateOne({ _id: 'PLA001' }, { $set: { precio: -1 } });
  const { req, res } = http(context, { body: validFactura });
  await expect(factura.emitir(req, res)).rejects.toMatchObject({ apiCode: 'PRECIO_PLATO_INVALIDO' });
  await context.platos.updateOne({ _id: 'PLA001' }, { $set: { precio: 10 } });
  context.clientes.findOne.mockResolvedValue({ nombre: 'cliente sin identificador' });
  await expect(factura.emitir(req, res)).rejects.toMatchObject({ apiCode: 'FACTURA_INVALIDA' });
});
test.each([[0, 0], [0.01, 0.02], [0.05, 0.05], [10, 20]])('facturas conserva centavos con precios %s y %s', async (a, b) => {
  const context = createContext();
  await context.platos.updateOne({ _id: 'PLA001' }, { $set: { precio: a } });
  await context.platos.insertOne({ _id: 'PLA002', precio: b });
  const body = { ...validFactura, detalles: [{ idPlato: 'PLA001', cantidad: 1 }, { idPlato: 'PLA002', cantidad: 1 }] };
  const { req, res } = http(context, { body });
  await factura.emitir(req, res);
  const { data } = res.json.mock.calls[0][0];
  expect(data.totales.subtotal).toBeCloseTo(a + b, 2);
  expect(data.totales.iva).toBe(Math.round((a + b) * 15) / 100);
  expect(data.totales.servicio).toBe(Math.round((a + b) * 10) / 100);
});
test('facturas reintenta duplicados pero termina tras tres intentos', async () => {
  const context = createContext();
  const duplicate = Object.assign(new Error('duplicado'), { code: 11000 });
  const { req, res } = http(context, { body: validFactura });
  context.facturas.insertOne.mockRejectedValueOnce(duplicate);
  await factura.emitir(req, res);
  expect(context.facturas.insertOne).toHaveBeenCalledTimes(2);
  context.facturas.insertOne.mockClear().mockRejectedValue(duplicate);
  await expect(factura.emitir(req, res)).rejects.toBe(duplicate);
  expect(context.facturas.insertOne).toHaveBeenCalledTimes(3);
  context.facturas.insertOne.mockRejectedValue(new Error('offline'));
  await expect(factura.emitir(req, res)).rejects.toThrow('offline');
});

test('anular factura inexistente devuelve 404', async () => {
  const { req, res } = http();
  await expect(factura.anular(req, res)).rejects.toMatchObject({ status: 404 });
});
