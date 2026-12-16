'use strict';
const { http } = require('./helpers/context');
const auth = require('../src/middleware/auth');
const csrf = require('../src/middleware/csrf');
const { flash } = require('../src/middleware/flash');
const { notFound, errorHandler } = require('../src/middleware/errors');
const config = require('../src/config');

test('sesión: usuario, permisos explícitos, administrador y datos ausentes', () => {
  for (const session of [undefined, {}, { empleadoId: 'EMP001' }, { empleadoId: 'EMP001', nombreEmpleado: 'Ana', cargoEmpleado: 'Caja', correoEmpleado: 'a@b.com', permisos: ['facturar'] }, { permisos: ['admin'] }]) {
    const { req, res, next } = http(undefined, { session });
    auth.loadSessionUser(req, res, next);
    expect(res.locals.currentUser?.id || null).toBe(session?.empleadoId || null);
    expect(res.locals.tienePermiso('facturar')).toBe(Boolean(session?.permisos));
    expect(res.locals.tienePermiso('otro')).toBe(Boolean(session?.permisos?.includes('admin')));
    expect(next).toHaveBeenCalledWith();
  }
});
test.each([{ xhr: true }, { path: '/Facturacion/BuscarCliente' }, { accepts: () => 'json' }, {}])('autenticación responde según formato %j', (overrides) => {
  const { req, res, next } = http(undefined, { session: undefined, ...overrides });
  auth.requireAuth(req, res, next);
  if (Object.keys(overrides).length) expect(res.status).toHaveBeenCalledWith(401);
  else expect(res.redirect).toHaveBeenCalledWith('/Account/Login');
  auth.requirePermiso('ver')(req, res, next);
  expect(next).not.toHaveBeenCalled();
});
test('permisos: acceso autorizado, denegado y sesión sin permisos', () => {
  for (const permisos of [undefined, [], ['ver'], ['admin']]) {
    for (const xhr of [false, true]) {
      const { req, res, next } = http(undefined, { session: { empleadoId: 'EMP001', permisos }, xhr });
      auth.requireAuth(req, res, next);
      expect(next).toHaveBeenCalledWith();
      next.mockClear();
      auth.requirePermiso('ver')(req, res, next);
      if (permisos?.length) expect(next).toHaveBeenCalledWith();
      else if (xhr) expect(res.status).toHaveBeenCalledWith(403);
      else expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }));
    }
  }
});
test('base de datos requerida', () => {
  for (const context of [null, {}]) {
    const { req, res, next } = http(context);
    auth.requireDb(req, res, next);
    if (context) expect(next).toHaveBeenCalledWith();
    else expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 503 }));
  }
});
test('flash se consume una vez y admite ausencia de sesión', () => {
  const { req, res, next } = http();
  flash(req, res, next);
  expect(res.locals.flash).toBeNull();
  req.flash('success', 'Guardado');
  flash(req, res, next);
  expect(res.locals.flash).toEqual({ type: 'success', message: 'Guardado' });
  expect(req.session.flash).toBeUndefined();
  req.session = null;
  flash(req, res, next);
  expect(next).toHaveBeenCalledTimes(3);
});
test('CSRF genera token estable y exige sesión', () => {
  const { req, res, next } = http();
  csrf.ensureCsrfToken(req, res, next);
  expect(res.locals.csrfToken).toMatch(/^[a-f0-9]{64}$/);
  const token = res.locals.csrfToken;
  csrf.ensureCsrfToken(req, res, next);
  expect(res.locals.csrfToken).toBe(token);
  req.session = undefined;
  csrf.ensureCsrfToken(req, res, next);
  expect(next).toHaveBeenLastCalledWith(expect.any(Error));
});
test.each([
  ['GET', {}, undefined, undefined, true], ['HEAD', {}, undefined, undefined, true],
  ['POST', { _csrf: 'abcd' }, { csrfToken: 'abcd' }, undefined, true],
  ['POST', undefined, { csrfToken: 'abcd' }, 'abcd', true],
  ['POST', {}, undefined, 'abcd', false], ['POST', { _csrf: 123 }, { csrfToken: 'abcd' }, undefined, false],
  ['POST', { _csrf: 'abc' }, { csrfToken: 'abcd' }, undefined, false],
  ['POST', { _csrf: 'abce' }, { csrfToken: 'abcd' }, undefined, false]
])('CSRF %s %j', (method, body, session, header, accepted) => {
  const { req, res, next } = http(undefined, { method, body, session, get: () => header });
  csrf.verifyCsrfToken(req, res, next);
  if (accepted) expect(next).toHaveBeenCalledWith();
  else expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }));
});
test('CSRF pospone multipart hasta después de multer', () => {
  for (const [method, multipart, accepted] of [['GET', false, true], ['POST', true, true], ['POST', false, false]]) {
    const { req, res, next } = http(undefined, { method, is: () => multipart });
    csrf.verifyCsrf(req, res, next);
    expect(next.mock.calls[0][0]?.status || null).toBe(accepted ? null : 403);
  }
});
test.each(['/api/v1', '/normal'])('404 identifica el recurso %s', (path) => {
  const { req, res, next } = http(undefined, { path });
  notFound(req, res, next);
  expect(next.mock.calls[0][0]).toMatchObject({ status: 404, expose: true });
  expect(next.mock.calls[0][0].apiCode).toBe(path.startsWith('/api') ? 'ENDPOINT_API_NO_ENCONTRADO' : undefined);
});
test.each([[401, 'AUTENTICACION_REQUERIDA'], [403, 'PERMISO_INSUFICIENTE'], [404, 'ENDPOINT_API_NO_ENCONTRADO'], [400, 'SOLICITUD_API_INVALIDA'], [503, 'ERROR_INTERNO_API'], [undefined, 'ERROR_INTERNO_API']])('errores API %s', (status, code) => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { req, res, next } = http(undefined, { path: '/api/v1/clientes' });
  errorHandler({ status, message: 'fallo', expose: status === 503 }, req, res, next);
  expect(res.status).toHaveBeenCalledWith(status || 500);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code, success: false }));
});
test('errores personalizados, JSON inválido y respuesta ya enviada', () => {
  const { req, res, next } = http(undefined, { path: '/api/v1' });
  errorHandler({ status: 400, apiCode: 'CUSTOM' }, req, res, next);
  expect(res.json).toHaveBeenLastCalledWith({ success: false, code: 'CUSTOM', error: 'Error inesperado.' });
  errorHandler({ status: 400, type: 'entity.parse.failed' }, req, res, next);
  expect(res.json.mock.calls.at(-1)[0].code).toBe('JSON_INVALIDO');
  res.headersSent = true;
  res.status.mockClear();
  errorHandler({}, req, res, next);
  expect(res.status).not.toHaveBeenCalled();
});
test.each([{ xhr: true }, { path: '/BuscarCliente' }, { accepts: () => 'json' }, {}])('error web %j', (overrides) => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { req, res, next } = http(undefined, overrides);
  const err = new Error('detalle');
  errorHandler(err, req, res, next);
  if (Object.keys(overrides).length) expect(res.json).toHaveBeenCalledWith({ encontrado: false, error: expect.stringContaining('error interno') });
  else {
    expect(res.render.mock.calls[0][1].detail).toBe(err.stack);
    errorHandler({ status: 400 }, req, res, next);
    expect(res.render.mock.calls.at(-1)[1].detail).toBeNull();
    const previous = config.isProduction;
    config.isProduction = true;
    try {
      errorHandler(err, req, res, next);
      expect(res.render.mock.calls.at(-1)[1].detail).toBeNull();
    } finally { config.isProduction = previous; }
  }
});
test('log opcional de errores 4xx se suprime en tests', () => {
  const previous = { ...process.env };
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { req, res, next } = http();
  try {
    process.env.LOG_HTTP_4XX = 'true';
    errorHandler({ status: 400 }, req, res, next);
    expect(warn).not.toHaveBeenCalled();
    process.env.NODE_ENV = 'development';
    errorHandler({ status: 400, message: 'inválido' }, req, res, next);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('inválido'));
  } finally { process.env = previous; }
});
