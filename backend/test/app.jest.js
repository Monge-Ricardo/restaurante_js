'use strict';
const request = require('supertest');
const bcrypt = require('bcryptjs');
const ejs = require('ejs');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../src/app');
const config = require('../src/config');
const { createContext } = require('./helpers/context');

test('aplicación sin contexto, salud, raíz, favicon y errores', async () => {
  const app = createApp();
  expect(app.locals.context).toBeNull();
  expect(createApp({}).locals.context).toBeNull();
  const health = await request(app).get('/api/v1/health');
  expect(health.body.data.status).toBe('API REST online');
  expect((await request(app).get('/')).headers.location).toBe('/Account/Login');
  const favicon = await request(app).get('/favicon.ico');
  expect([200, 404]).toContain(favicon.status);
  expect((await request(app).get('/missing')).status).toBe(404);
  expect((await request(app).get('/api/v1/missing')).body.code).toBe('ENDPOINT_API_NO_ENCONTRADO');
});
async function login(app) {
  const agent = request.agent(app);
  const page = await agent.get('/Account/Login');
  const token = page.text.match(/name="_csrf" value="([^"]+)"/)[1];
  const response = await agent.post('/Account/Login').type('form').send({ _csrf: token, correo: 'admin@test.local', password: 'test-password' });
  expect(response.status).toBe(302);
  expect(response.headers.location).toBe('/Home/Index');
  const form = await agent.get('/Platos/Crear');
  return { agent, token: form.text.match(/name="_csrf" value="([^"]+)"/)[1] };
}
test('sesión web, helpers de vista, multipart con CSRF y errores de archivos', async () => {
  const context = createContext();
  await context.empleados.updateOne({ _id: 'EMP001' }, { $set: { usuario: { correo: 'admin@test.local', password: bcrypt.hashSync('test-password', 4) }, permisos: ['admin'] } });
  const app = createApp({ context });
  let checkedHelpers = false;
  app.engine('ejs', (filename, options, callback) => {
    expect(options.fieldError(undefined, 'nombre')).toBeNull();
    expect(options.fieldError([], 'nombre')).toBeNull();
    expect(options.fieldError([{ field: 'otro' }, { field: 'nombre', message: 'requerido' }], 'nombre')).toEqual({ field: 'nombre', message: 'requerido' });
    checkedHelpers = true;
    ejs.renderFile(filename, options, callback);
  });
  const { agent, token } = await login(app);
  expect(checkedHelpers).toBe(true);
  expect((await agent.get('/Home/Index')).status).toBe(200);
  expect((await agent.get('/Account/Login')).headers.location).toBe('/Home/Index');
  for (const [route, field, dir, id] of [['Platos', 'fotoArchivo', 'Platos', 'PLA001'], ['Empresas', 'logo', 'Logos', 'LOC001']]) {
    const response = await agent.post(`/${route}/Crear`).field('_csrf', 'incorrecto').attach(field, Buffer.from('test'), 'csrf.png');
    expect(response.status).toBe(403);
    expect(fs.readdirSync(path.join(config.uploadsDir, dir)).filter(name => name.endsWith('_csrf.png'))).toEqual([]);
    expect((await agent.post(`/${route}/Crear`).field('nombre', 'sin token')).status).toBe(403);
    const invalid = await agent.post(`/${route}/Editar/${id}`).field('_csrf', token).attach(field, Buffer.from('test'), 'mal.exe');
    expect(invalid.headers.location).toBe(`/${route}/Editar/${id}`);
    const form = await agent.get(`/${route}/Editar/${id}`);
    expect(form.status).toBe(200);
    expect(form.text).toContain('Solo se permiten');
  }
  const saved = await agent.post('/Platos/Crear').field('_csrf', token).field('nombre', 'Postre').field('descripcion', 'Dulce').field('id_categoria', 'CAT001').field('precioTexto', '8').attach('fotoArchivo', Buffer.from('test'), 'postre.png');
  expect(saved.headers.location).toBe('/Platos');
  expect(await context.platos.findOne({ nombre: 'Postre' })).not.toBeNull();
  expect((await agent.get('/Platos')).text).toContain('creado con éxito');
  expect((await agent.get('/Account/Logout')).headers.location).toBe('/Account/Login');
  expect((await agent.get('/Home/Index')).headers.location).toBe('/Account/Login');
});
