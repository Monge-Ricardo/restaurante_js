'use strict';
const { createContext, http } = require('./helpers/context');
const empresas = require('../src/controllers/empresasController');
const platos = require('../src/controllers/platosController');
const clientes = require('../src/controllers/clientesController');
const home = require('../src/controllers/homeController');
const validEmpresa = { ruc: '0999999999001', nombre: 'Local' };
const validPlato = { nombre: 'Sopa', descripcion: 'Caliente', id_categoria: 'CAT001', precioTexto: '10' };
const file = { filename: 'test.png' };

test('listados web renderizan datos y errores de lectura', async () => {
  const context = createContext();
  const { req, res } = http(context);
  await home.index(req, res);
  expect(res.render).toHaveBeenCalledWith('home/index', { title: 'Panel Principal' });
  for (const [controller, collection] of [[empresas, 'empresas'], [clientes, 'clientes'], [platos, 'platos']]) {
    await controller.index(req, res);
    expect(res.render.mock.calls.at(-1)[1][collection]).toHaveLength(1);
    if (controller !== platos) {
      context[collection].find.mockImplementation(() => { throw new Error('lectura'); });
      await controller.index(req, res);
      expect(res.render.mock.calls.at(-1)[1]).toMatchObject({ [collection]: [], error: expect.stringContaining('lectura') });
    }
  }
});
test.each([[empresas, 'empresas', 'LOC001', 'nextEmpresaId'], [platos, 'platos', 'PLA001', 'nextPlatoId']])('formularios, IDs y eliminación web %s', async (controller, key, id, nextId) => {
  const context = createContext();
  const { req, res, next } = http(context, { params: { id } });
  await controller.showCrear(req, res);
  expect(res.render).toHaveBeenLastCalledWith(`${key}/crear`, expect.objectContaining({ errors: [] }));
  for (const action of ['showEditar', 'showEliminar']) {
    await controller[action](req, res);
    expect(res.render.mock.calls.at(-1)[0]).toBe(`${key}/${action === 'showEditar' ? 'editar' : 'eliminar'}`);
  }
  await controller.prepararSiguienteId(req, res, next);
  expect(req[nextId]).toBe(id.slice(0, 3) + '002');
  context[key].find.mockImplementationOnce(() => { throw new Error('id'); });
  await controller.prepararSiguienteId(req, res, next);
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'id' }));
  context[key].deleteOne.mockRejectedValueOnce(new Error('restricción'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await controller.eliminar(req, res);
  expect(req.flash).toHaveBeenLastCalledWith('error', expect.any(String));
  await controller.eliminar(req, res);
  expect(req.flash).toHaveBeenLastCalledWith('success', expect.any(String));
  expect(await context[key].findOne({ _id: id })).toBeNull();
  for (const action of ['showEditar', 'showEliminar', 'eliminar', 'editar']) {
    await expect(controller[action](req, res)).rejects.toMatchObject({ status: 404 });
  }
});
test('crear empresa valida, guarda logo y comunica éxito', async () => {
  const context = createContext();
  const { req, res } = http(context, { nextEmpresaId: 'LOC002' });
  await empresas.crear(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors).toHaveLength(3);
  req.body = validEmpresa;
  req.file = file;
  await empresas.crear(req, res);
  expect(await context.empresas.findOne({ _id: 'LOC002' })).toMatchObject({ ...validEmpresa, logo: '/Uploads/Logos/test.png' });
  expect(res.redirect).toHaveBeenCalledWith('/Empresas');
});
test.each(['sin-flash', 'flash', 'flash-error', 'duplicado', 'error'])('crear empresa maneja %s', async (scenario) => {
  const context = createContext();
  const { req, res } = http(context, { nextEmpresaId: 'LOC002', body: validEmpresa, file });
  jest.spyOn(console, 'debug').mockImplementation(() => {});
  if (scenario === 'sin-flash') req.flash = undefined;
  if (scenario === 'flash') res.flash = jest.fn();
  if (scenario === 'flash-error') {
    req.flash = () => { throw new Error('flash'); };
    res.flash = req.flash;
  }
  const err = Object.assign(new Error('escritura'), { code: scenario === 'duplicado' ? 11000 : 1 });
  if (['duplicado', 'error'].includes(scenario)) context.empresas.insertOne.mockRejectedValue(err);
  if (scenario === 'error') await expect(empresas.crear(req, res)).rejects.toBe(err);
  else {
    await empresas.crear(req, res);
    if (scenario === 'duplicado') expect(res.render.mock.calls.at(-1)[1].errors[0].field).toBe('ruc');
    else expect(res.redirect).toHaveBeenCalledWith('/Empresas');
  }
});
test('editar empresa valida ID, datos y conserva/reemplaza logo', async () => {
  const context = createContext();
  const { req, res } = http(context, { params: { id: 'LOC001' }, body: { id_empresa: 'otra' } });
  await expect(empresas.editar(req, res)).rejects.toMatchObject({ status: 404 });
  req.body = {};
  await empresas.editar(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors.map(e => e.field)).toEqual(['nombre', 'ruc']);
  req.body = { ...validEmpresa, id_empresa: 'LOC001' };
  await empresas.editar(req, res);
  expect((await context.empresas.findOne({ _id: 'LOC001' })).logo).toBe('/Uploads/Logos/logo.png');
  req.file = file;
  await empresas.editar(req, res);
  expect((await context.empresas.findOne({ _id: 'LOC001' })).logo).toBe('/Uploads/Logos/test.png');
  await context.empresas.updateOne({ _id: 'LOC001' }, { $set: { logo: null } });
  req.file = null;
  await empresas.editar(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors[0].field).toBe('logo');
});
test.each([11000, 1])('editar empresa maneja error %i', async (code) => {
  const context = createContext();
  const { req, res } = http(context, { params: { id: 'LOC001' }, body: validEmpresa, file });
  const error = Object.assign(new Error('escritura'), { code });
  context.empresas.replaceOne.mockRejectedValue(error);
  if (code !== 11000) await expect(empresas.editar(req, res)).rejects.toBe(error);
  else {
    await empresas.editar(req, res);
    expect(res.render.mock.calls.at(-1)[1]).toMatchObject({ empresa: { logo: '/Uploads/Logos/logo.png' }, errors: [{ field: 'ruc', message: expect.any(String) }] });
  }
});
test('crear plato valida campos y categoría antes de persistir Decimal128', async () => {
  const context = createContext();
  const { req, res } = http(context, { nextPlatoId: 'PLA002' });
  await platos.crear(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors).toHaveLength(5);
  req.body = { ...validPlato, id_categoria: 'missing' };
  req.file = file;
  await platos.crear(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors[0].field).toBe('id_categoria');
  req.body = validPlato;
  await platos.crear(req, res);
  const saved = await context.platos.findOne({ _id: 'PLA002' });
  expect(saved.precio.toString()).toBe('10.00');
  expect(saved.categoria._id).toBe('CAT001');
  expect(res.redirect).toHaveBeenCalledWith('/Platos');
});
test('editar plato permite conservar o reemplazar imagen y detecta categoría inexistente', async () => {
  const context = createContext();
  const { req, res } = http(context, { params: { id: 'PLA001' } });
  await platos.editar(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors).toHaveLength(4);
  req.body = { ...validPlato, id_categoria: 'missing' };
  await platos.editar(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors[0].field).toBe('id_categoria');
  req.body = validPlato;
  await platos.editar(req, res);
  expect((await context.platos.findOne({ _id: 'PLA001' })).imagen).toBe('/Uploads/Platos/sopa.png');
  req.file = file;
  await platos.editar(req, res);
  expect((await context.platos.findOne({ _id: 'PLA001' })).imagen).toBe('/Uploads/Platos/test.png');
  req.file = null;
  await context.platos.updateOne({ _id: 'PLA001' }, { $set: { imagen: null } });
  await platos.editar(req, res);
  expect(res.render.mock.calls.at(-1)[1].errors[0].field).toBe('imagen');
});
