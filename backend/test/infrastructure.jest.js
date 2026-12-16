'use strict';
const fs = require('node:fs');
const bcrypt = require('bcryptjs');
const { createContext } = require('./helpers/context');
const config = require('../src/config');

test('configuración usa defaults y exige secreto seguro en producción', () => {
  const previous = { ...process.env };
  jest.doMock('dotenv', () => ({ config: () => ({}) }));
  const keys = ['NODE_ENV', 'PORT', 'MONGODB_URI', 'MONGODB_DB', 'MONGODB_TIMEOUT_MS', 'SESSION_SECRET', 'SEED_ADMIN_PASSWORD', 'SEED_CAJERO_PASSWORD'];
  function read() { let result; jest.isolateModules(() => { result = require('../src/config'); }); return result; }
  try {
    keys.forEach(key => delete process.env[key]);
    expect(read()).toMatchObject({ nodeEnv: 'development', port: 3000, mongoTimeoutMs: 5000, seedAdminPassword: '' });
    process.env.NODE_ENV = 'production';
    expect(read).toThrow('SESSION_SECRET');
    process.env.SESSION_SECRET = 'restaurante-gr07-dev-secret';
    expect(read).toThrow('SESSION_SECRET');
    Object.assign(process.env, { SESSION_SECRET: 'test-secret', PORT: '3100', MONGODB_URI: 'mongodb://localhost/test', MONGODB_DB: 'test', MONGODB_TIMEOUT_MS: '20', SEED_ADMIN_PASSWORD: 'a', SEED_CAJERO_PASSWORD: 'b' });
    expect(read()).toMatchObject({ isProduction: true, port: 3100, mongoTimeoutMs: 20, mongoDbName: 'test', seedCajeroPassword: 'b' });
  } finally { process.env = previous; jest.dontMock('dotenv'); }
});
test('MongoContext conecta, expone colecciones y cierra el cliente', async () => {
  const mongodb = require('mongodb');
  const db = { collection: jest.fn(name => ({ name })) };
  jest.spyOn(mongodb.MongoClient.prototype, 'connect').mockResolvedValue(undefined);
  const select = jest.spyOn(mongodb.MongoClient.prototype, 'db').mockReturnValue(db);
  const close = jest.spyOn(mongodb.MongoClient.prototype, 'close').mockResolvedValue(undefined);
  const { MongoContext } = require('../src/db/mongoContext');
  const context = await MongoContext.connect('mongodb://localhost:27017', 'test');
  expect(select).toHaveBeenCalledWith('test');
  for (const key of ['categorias', 'clientes', 'platos', 'empleados', 'empresas', 'facturas']) {
    expect(context[key].name.toLowerCase()).toBe(key);
  }
  await context.close();
  expect(close).toHaveBeenCalledTimes(1);
});
function initializer(admin = 'admin-test', cajero = 'cajero-test') {
  jest.doMock('../src/config', () => ({ seedAdminPassword: admin, seedCajeroPassword: cajero }));
  let result;
  jest.isolateModules(() => { result = require('../src/db/initializer'); });
  jest.dontMock('../src/config');
  return result;
}
function seedContext(existing = []) {
  const context = createContext();
  context.db = {
    listCollections: jest.fn(() => ({ toArray: async () => existing.map(name => ({ name })) })),
    createCollection: jest.fn(async () => {}), dropCollection: jest.fn(async () => {})
  };
  return context;
}
test.each([['', 'b'], ['a', '']])('siembra requiere las dos contraseñas %s %s', async (admin, cajero) => {
  await expect(initializer(admin, cajero).initializeDatabase(seedContext())).rejects.toThrow('SEED_ADMIN_PASSWORD');
});
test('siembra crea colecciones, índices, contraseñas cifradas y categorías una sola vez', async () => {
  const { initializeDatabase, PERMISOS_ADMIN, CATEGORIAS_INICIALES } = initializer();
  const context = seedContext(['Clientes']);
  await context.empleados.deleteMany({});
  await context.categorias.deleteMany({});
  const logger = { info: jest.fn(), warn: jest.fn() };
  await initializeDatabase(context, logger);
  expect(context.db.createCollection).toHaveBeenCalledTimes(5);
  expect(context.categorias.insertMany).toHaveBeenCalledWith(CATEGORIAS_INICIALES);
  const admin = await context.empleados.findOne({ _id: 'EMP001' });
  expect(bcrypt.compareSync('admin-test', admin.usuario.password)).toBe(true);
  expect(admin.permisos).toEqual(PERMISOS_ADMIN);
  await initializeDatabase(context, logger);
  expect(context.empleados.insertOne).toHaveBeenCalledTimes(2);
});
test('siembra tolera índices incompatibles, duplicados y colección dañada', async () => {
  const context = seedContext();
  context.clientes.createIndex.mockRejectedValue(new Error('índice incompatible'));
  context.empleados.insertOne.mockRejectedValue({ code: 11000 });
  context.categorias.countDocuments.mockRejectedValue(new Error('colección dañada'));
  context.db.dropCollection.mockRejectedValue(new Error('no existe'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
  await initializer().initializeDatabase(context);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('índice'));
  expect(context.db.dropCollection).toHaveBeenCalledWith('Categorias');
  expect(context.categorias.insertMany).toHaveBeenCalledTimes(1);
});
test('siembra propaga errores distintos de clave duplicada', async () => {
  const context = seedContext();
  context.empleados.insertOne.mockRejectedValue(new Error('desconexión'));
  await expect(initializer().initializeDatabase(context)).rejects.toThrow('desconexión');
});
test('logger escribe líneas con hora y tolera errores de disco', async () => {
  const { logBuscarCliente } = require('../src/utils/logger');
  await logBuscarCliente('primera');
  await logBuscarCliente('segunda');
  const data = fs.readFileSync(require('node:path').join(config.logsDir, 'buscar_cliente.log'), 'utf8');
  expect(data).toMatch(/\d{2}:\d{2}:\d{2}\.\d{3} \| primera\n/);
  expect(data).toContain('segunda');
  jest.spyOn(fs.promises, 'appendFile').mockRejectedValue(new Error('disco lleno'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await expect(logBuscarCliente('tercera')).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('disco lleno'));
});
