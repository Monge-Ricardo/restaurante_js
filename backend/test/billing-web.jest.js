'use strict';
const { createContext, http } = require('./helpers/context');
const controller = require('../src/controllers/facturacionController');
const body = { cantidades: { PLA001: '2' }, id_empresa: 'LOC001', cedula_cliente: '1710034065' };
function billing() { return http(createContext(), { body: { ...body }, session: { empleadoId: 'EMP001' } }); }

test('pantalla de facturación carga categorías, clientes y empresas', async () => {
  const { req, res } = billing();
  await controller.crear(req, res);
  expect(res.render).toHaveBeenCalledWith('facturacion/crear', expect.objectContaining({ clientePorDefecto: { id_cliente: 'CLI001', nombre: 'Ana', apellido: 'Paz', cedula: '1710034065', telefono: null, correo: null } }));
  expect(res.render.mock.calls[0][1].categorias[0].platos).toHaveLength(1);
});
test('buscar cliente: identificación ausente, desconocida, encontrada y fallo de BD', async () => {
  const { req, res } = billing();
  await controller.buscarCliente(req, res);
  expect(res.json).toHaveBeenLastCalledWith({ encontrado: false, mensaje: expect.any(String) });
  req.query.cedula = 'missing';
  await controller.buscarCliente(req, res);
  expect(res.json).toHaveBeenLastCalledWith({ encontrado: false });
  req.query.cedula = '1710034065';
  await controller.buscarCliente(req, res);
  expect(res.json).toHaveBeenLastCalledWith(expect.objectContaining({ encontrado: true, nombre: 'Ana' }));
  req.app.locals.context.clientes.findOne.mockRejectedValue(new Error('offline'));
  await controller.buscarCliente(req, res);
  expect(res.json).toHaveBeenLastCalledWith({ encontrado: false, error: 'offline' });
});
test.each([
  undefined, {}, { cantidades: 'texto' },
  { cantidades: { PLA001: 'abc', PLA002: null, PLA003: '0', PLA004: '9'.repeat(400) } }
])('rechaza cantidades ausentes o inválidas %j', async (input) => {
  const { req, res } = billing();
  req.body = input;
  await controller.procesarSeleccion(req, res);
  expect(req.flash).toHaveBeenCalledWith('error', expect.stringContaining('cantidad válida'));
  expect(res.redirect).toHaveBeenCalledWith('/Facturacion/Crear');
});
test.each([
  [{ cantidades: { PLA001: 1 } }, {}, 'empresa válida'],
  [{ cantidades: { PLA001: 1 }, id_empresa: 'LOC001' }, {}, 'mandatoria'],
  [body, {}, 'sesión ha expirado'],
  [body, undefined, 'sesión ha expirado'],
  [body, { empleadoId: 'missing' }, 'emisor'],
  [{ ...body, id_empresa: 'missing' }, { empleadoId: 'EMP001' }, 'emisor'],
  [{ ...body, cantidades: { missing: 1 } }, { empleadoId: 'EMP001' }, 'ya no existen']
])('valida emisor y selección %j %j', async (input, session, message) => {
  const { req, res } = billing();
  req.body = input;
  req.session = session;
  await controller.procesarSeleccion(req, res);
  expect(req.flash).toHaveBeenCalledWith('error', expect.stringContaining(message));
});
test.each([false, true])('crea cliente y factura desde campos planos; datos completos=%s', async (complete) => {
  const { req, res } = billing();
  req.body = { id_empresa: 'LOC001', cedula_cliente: '0926687856', 'cantidades[PLA001]': '2', ignorado: 'x' };
  if (complete) Object.assign(req.body, { nombre_cliente: 'Luis', apellido_cliente: 'Sol', tel_cliente: '0991234567', correo_cliente: 'luis@test.com' });
  await controller.procesarSeleccion(req, res);
  const context = req.app.locals.context;
  const cliente = await context.clientes.findOne({ cedula: '0926687856' });
  expect(cliente).toMatchObject({ nombre: complete ? 'Luis' : 'Consumidor', apellido: complete ? 'Sol' : 'Final' });
  expect(cliente.correo).toBe(complete ? 'luis@test.com' : undefined);
  const factura = await context.facturas.findOne({ _id: 'FAC001' });
  expect(factura.detalleFacturas[0].total.toString()).toBe('25.30');
  expect(res.redirect).toHaveBeenCalledWith('/Facturacion/VerFactura/FAC001');
  req.params.id = 'FAC001';
  await controller.verFactura(req, res);
  expect(res.render.mock.calls.at(-1)[1].resumen.total).toBe(25.3);
  for (const action of ['facturasGuardadas', 'reporte']) {
    await controller[action](req, res);
    expect(res.render.mock.calls.at(-1)[1].facturas).toHaveLength(1);
  }
  req.params.id = 'missing';
  await expect(controller.verFactura(req, res)).rejects.toMatchObject({ status: 404 });
});
test.each(['race', 'duplicate', 'offline'])('resuelve concurrencia al crear cliente: %s', async (scenario) => {
  const { req, res } = billing();
  const context = req.app.locals.context;
  context.clientes.findOne.mockResolvedValue(null);
  const err = Object.assign(new Error('inserción'), { code: scenario === 'offline' ? 1 : 11000 });
  context.clientes.insertOne.mockRejectedValue(err);
  if (scenario === 'race') {
    context.clientes.findOne.mockResolvedValueOnce(null).mockResolvedValue({ _id: 'CLI002', cedula: body.cedula_cliente });
    await controller.procesarSeleccion(req, res);
    expect(res.redirect).toHaveBeenCalledWith('/Facturacion/VerFactura/FAC001');
  } else await expect(controller.procesarSeleccion(req, res)).rejects.toBe(err);
});
test('facturación web reintenta claves duplicadas y propaga otros errores', async () => {
  const { req, res } = billing();
  const col = req.app.locals.context.facturas;
  const err = Object.assign(new Error('duplicado'), { code: 11000 });
  col.insertOne.mockRejectedValueOnce(err);
  await controller.procesarSeleccion(req, res);
  expect(col.insertOne).toHaveBeenCalledTimes(2);
  col.insertOne.mockClear().mockRejectedValue(err);
  await expect(controller.procesarSeleccion(req, res)).rejects.toBe(err);
  expect(col.insertOne).toHaveBeenCalledTimes(3);
  col.insertOne.mockRejectedValue(new Error('offline'));
  await expect(controller.procesarSeleccion(req, res)).rejects.toThrow('offline');
});
