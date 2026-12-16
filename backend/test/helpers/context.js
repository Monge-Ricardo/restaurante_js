'use strict';

// Doble de las operaciones de MongoDB usadas por el proyecto. Cada prueba posee
// sus propios documentos; nunca abre conexiones ni modifica la base real.
function matches(doc, query) {
  return Object.entries(query).every(([key, value]) => {
    if (key === '$or') return value.some((item) => matches(doc, item));
    const actual = key.split('.').reduce((item, part) => item?.[part], doc);
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      return Object.entries(value).every(([operator, expected]) => {
        switch (operator) {
          case '$regex': return new RegExp(expected, value.$options).test(actual);
          case '$options': return true;
          case '$ne': return actual !== expected;
          case '$in': return expected.includes(actual);
          case '$gte': return actual >= expected;
          case '$lte': return actual <= expected;
          case '$lt': return actual < expected;
          default: throw new Error(`Operador no soportado en el doble: ${operator}`);
        }
      });
    }
    return actual === value;
  });
}
function collection(initial = []) {
  let docs = initial.map((doc) => ({ ...doc }));
  return {
    find: jest.fn((query = {}) => {
      let found = docs.filter((doc) => matches(doc, query));
      const cursor = {
        sort: jest.fn((order) => {
          const [key, direction] = Object.entries(order)[0];
          found.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * direction);
          return cursor;
        }),
        limit: jest.fn((limit) => { found = found.slice(0, limit); return cursor; }),
        next: jest.fn(async () => found[0] || null),
        toArray: jest.fn(async () => found.map((doc) => ({ ...doc })))
      };
      return cursor;
    }),
    findOne: jest.fn(async (query) => docs.find((doc) => matches(doc, query)) || null),
    insertOne: jest.fn(async (doc) => {
      if (docs.some((item) => item._id === doc._id)) {
        throw Object.assign(new Error('Clave duplicada'), { code: 11000 });
      }
      docs.push({ ...doc });
      return { insertedId: doc._id };
    }),
    insertMany: jest.fn(async (items) => { docs.push(...items); }),
    updateOne: jest.fn(async (query, update) => {
      const doc = docs.find((item) => matches(item, query));
      if (doc) Object.assign(doc, update.$set);
      return { matchedCount: doc ? 1 : 0 };
    }),
    replaceOne: jest.fn(async (query, replacement) => {
      const index = docs.findIndex((item) => matches(item, query));
      if (index >= 0) docs[index] = { ...replacement };
      return { matchedCount: index >= 0 ? 1 : 0 };
    }),
    deleteOne: jest.fn(async (query) => {
      const index = docs.findIndex((doc) => matches(doc, query));
      if (index >= 0) docs.splice(index, 1);
      return { deletedCount: index >= 0 ? 1 : 0 };
    }),
    deleteMany: jest.fn(async (query) => { docs = docs.filter((doc) => !matches(doc, query)); }),
    countDocuments: jest.fn(async () => docs.length),
    createIndex: jest.fn(async () => 'index')
  };
}
function createContext() {
  return {
    categorias: collection([{ _id: 'CAT001', nombre: 'Entradas' }, { _id: 'CAT002', nombre: 'Sopas' }]),
    clientes: collection([{ _id: 'CLI001', nombre: 'Ana', apellido: 'Paz', cedula: '1710034065' }]),
    empleados: collection([{ _id: 'EMP001', nombre: 'Luis', apellido: 'Sol', cargo: 'Cajero' }]),
    empresas: collection([{ _id: 'LOC001', nombre: 'Local', ruc: '0999999999001', logo: '/Uploads/Logos/logo.png' }]),
    platos: collection([{ _id: 'PLA001', nombre: 'Sopa', descripcion: 'Sopa fresca', precio: 10, categoria: { _id: 'CAT001', nombre: 'Entradas' }, imagen: '/Uploads/Platos/sopa.png' }]),
    facturas: collection(),
    close: jest.fn(async () => {})
  };
}
function http(context = createContext(), overrides = {}) {
  const req = {
    app: { locals: { context } }, body: {}, params: { id: 'ID' }, query: {},
    session: {}, flash: jest.fn(), method: 'GET', path: '/', originalUrl: '/',
    get: jest.fn(), is: jest.fn(), accepts: jest.fn(() => 'html'), ...overrides
  };
  const res = { locals: {} };
  for (const name of ['status', 'json', 'render', 'redirect', 'clearCookie', 'sendFile']) {
    res[name] = jest.fn(() => res);
  }
  return { req, res, next: jest.fn() };
}
module.exports = { createContext, collection, http };
