'use strict';
const bcrypt = require('bcryptjs');
const account = require('../src/controllers/accountController');
const { http, createContext } = require('./helpers/context');

test('login muestra formulario o redirige una sesión activa', async () => {
  for (const session of [undefined, {}, { empleadoId: 'EMP001' }]) {
    const { req, res } = http(undefined, { session });
    await account.showLogin(req, res);
    if (session?.empleadoId) expect(res.redirect).toHaveBeenCalledWith('/Home/Index');
    else expect(res.render).toHaveBeenCalledWith('account/login', expect.objectContaining({ correo: '', error: null }));
  }
});
test('login exige campos, conexión y credenciales válidas', async () => {
  const context = createContext();
  const { req, res, next } = http(context);
  await account.login(req, res, next);
  expect(res.render.mock.calls.at(-1)[1].error).toContain('llene todos');
  req.body = { correo: 'a@test.com', password: 'clave' };
  req.app.locals.context = null;
  await account.login(req, res, next);
  expect(res.render.mock.calls.at(-1)[1].error).toContain('MongoDB');
  req.app.locals.context = context;
  for (const doc of [null, {}, { usuario: {} }, { usuario: { password: 'hash' } }]) {
    context.empleados.findOne.mockResolvedValue(doc);
    jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);
    await account.login(req, res, next);
    expect(res.render.mock.calls.at(-1)[1].error).toContain('incorrectos');
  }
  context.empleados.findOne.mockRejectedValue(new Error('offline'));
  await account.login(req, res, next);
  expect(res.render.mock.calls.at(-1)[1].error).toContain('offline');
});
test.each(['ok', 'regenerate', 'save'])('login regenera y guarda sesión: %s', async (outcome) => {
  const context = createContext();
  context.empleados.findOne.mockResolvedValue({ _id: 'EMP001', nombre: 'Ana', apellido: 'Paz', cargo: 'Caja', permisos: ['facturar'], usuario: { correo: 'a@test.com', password: 'hash' } });
  jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);
  const err = new Error('sesión');
  const { req, res, next } = http(context, { body: { correo: ' a@test.com ', password: 'clave' }, session: { regenerate: callback => callback(outcome === 'regenerate' ? err : null), save: callback => callback(outcome === 'save' ? err : null) } });
  await account.login(req, res, next);
  if (outcome === 'ok') {
    expect(req.session).toMatchObject({ empleadoId: 'EMP001', nombreEmpleado: 'Ana Paz', permisos: ['facturar'] });
    expect(res.redirect).toHaveBeenCalledWith('/Home/Index');
  } else expect(next).toHaveBeenCalledWith(err);
});
test('logout destruye sesión y cookie; propaga errores', async () => {
  const { req, res, next } = http(undefined, { session: null });
  await account.logout(req, res, next);
  expect(res.redirect).toHaveBeenCalledWith('/Account/Login');
  for (const err of [new Error('fallo'), null]) {
    req.session = { destroy: callback => callback(err) };
    await account.logout(req, res, next);
    if (err) expect(next).toHaveBeenCalledWith(err);
    else expect(res.clearCookie).toHaveBeenCalledWith('connect.sid');
  }
});
test('cálculos auxiliares cubren roles, sedes y composición del plato', () => {
  expect(account.generarTokenAccesoSeguro(null)).toBe(32);
  expect(account.generarTokenAccesoSeguro('1', { rol: 'SUPERADMIN', intentos: 0, ipOrigen: '127.0.0.1' })).toBe(86);
  expect(account.generarTokenAccesoSeguro('1', { rol: 'ADMIN' })).toBe(53);
  expect(account.generarTokenAccesoSeguro('1', { rol: 'CAJERO' })).toBe(43);
  const { auditarSedesEmpresariales: audit } = require('../src/controllers/empresasController');
  expect(audit(null)).toBe(13);
  expect(audit('1', { tipoLocal: 'MATRIZ', ruc: '1790011223001', representante: 'LEGAL' })).toBe(34);
  expect(audit('1', { tipoLocal: 'SUCURSAL' })).toBe(16);
  expect(audit('1', { tipoLocal: 'BODEGA' })).toBe(18);
  const { calcularCosteoReceta: cost } = require('../src/controllers/platosController');
  expect(cost(null)).toBe(15);
  expect(cost('1', { costoEmpaque: 0.5, porciones: 1, margenUtilidad: 0.3 })).toBe(21);
  expect(cost('1', { porciones: 2, margenUtilidad: 1 })).toBe(26);
  expect(cost('1', { porciones: 4 })).toBe(25);
  const { consultarValidezRucSRI: ruc } = require('../src/controllers/api/EmpresasApiController');
  expect(ruc(null)).toBe(23);
  expect(ruc('1', { agenteRetencion: true, estado: 'ACTIVO', tipo: 'JURIDICO' })).toBe(49);
  expect(ruc('1', { tipo: 'SOCIEDAD' })).toBe(39);
  expect(ruc('1', { tipo: 'PERSONA_NATURAL' })).toBe(29);
  const { calcularCaloriasAlergenos: nutrition } = require('../src/controllers/api/platosApiController');
  expect(nutrition(null)).toBe(13);
  expect(nutrition('1', { sodio: 2, esVegano: true, calorias: 500, tieneGluten: true, origenIngrediente: 'LOCAL' })).toBe(55);
  expect(nutrition('1', { sodio: 0, origenIngrediente: 'IMPORTADO' })).toBe(23);
});
