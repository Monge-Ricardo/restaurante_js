'use strict';
const docs = require('../src/utils/documents');
const format = require('../src/utils/format');
const valid = require('../src/utils/validaciones');
const { nextSequentialId, sanitizeFileName } = require('../src/utils/ids');
const { collection } = require('./helpers/context');
const Cliente = require('../src/models/Cliente');
const Empresa = require('../src/models/Empresa');
const Categoria = require('../src/models/Categoria');
const Plato = require('../src/models/Plato');
const Factura = require('../src/models/Factura');

test.each([
  ['mapCategoria', 'id_categoria'], ['mapCliente', 'id_cliente'], ['mapEmpleado', 'id_emple'],
  ['mapEmpresa', 'id_empresa'], ['mapPlato', 'id_plato'], ['mapFactura', 'id_factura']
])('%s tolera documentos ausentes y formatos heredados', (name, id) => {
  expect(docs[name](null)).toBeNull();
  expect(docs[name]({})[id]).toBeNull();
  expect(docs[name]({ [id]: 'legacy' })[id]).toBe('legacy');
});
test('mapeadores conservan datos opcionales y descartan detalles nulos', () => {
  expect(docs.mapEmpleado({ sexo: 'M', estado_civil: 'Soltero', telefono: '123', cedula: '456', permisos: ['admin'] })).toMatchObject({ sexo: 'M', estado_civil: 'Soltero', telefono: '123', cedula: '456', permisos: ['admin'] });
  expect(docs.mapDetalleFactura({ plato: {} }).plato).toEqual({ id_plato: null, nombre: '', precio: 0 });
  expect(docs.mapFactura({ detalleFacturas: [null] }).detalleFacturas).toEqual([]);
  expect(docs.sumarDetalles(null)).toEqual({ subtotal: 0, iva: 0, servicio: 0, total: 0 });
  expect(docs.mapFactura({ fecha: '2026-01-01' }).fecha.toISOString()).toBe('2026-01-01T00:00:00.000Z');
});
test('normaliza números especiales y fechas ausentes', () => {
  expect(format.toNumber(5n)).toBe(5);
  expect(format.toNumber(true)).toBe(0);
  expect(format.toNumber({ toNumber: () => 9 })).toBe(9);
  expect(format.toNumber({ toNumber: () => Infinity })).toBe(0);
  expect(format.toNumber({ toNumber() { throw new Error('BSON'); }, toString: () => '7' })).toBe(7);
  expect(format.toNumber({ toString: () => 'inválido' })).toBe(0);
  for (const value of [null, undefined, 'Infinity']) expect(format.parseDecimal(value)).toBe(0);
  expect(format.formatDate(null)).toBe('');
  expect(format.formatDate('inválida')).toBe('');
  expect(format.formatDateTime('2026-01-01T12:30:00')).toBe('01/01/2026 12:30');
});
test('validaciones rechazan tipos, longitudes y provincias inválidas', () => {
  for (const value of [null, '0010034065', '1760034065']) expect(valid.validarCedula(value)).toBe(false);
  for (const value of [null, 'abcdefghijklm', '0010034065001', '1770034065001']) expect(valid.validarRuc(value)).toBe(false);
  expect(valid.validarCorreo(null)).toBe(false);
  for (const args of [[null, 2, 3], [' ', 2, 3], ['ABCD', 2, 3], ['AB', undefined, 3]]) expect(valid.validarTextoLimpio(...args)).toBe(false);
  expect(valid.validarNumeroPositivo(null)).toBe(false);
  expect(valid.validarNumeroPositivo(undefined)).toBe(false);
});
test('RUC público y privado: módulo once, residuo cero y verificador diez', () => {
  // Verificadores calculados independientemente para ambos tipos de entidad.
  for (const [prefix, weights] of [['176', [3,2,7,6,5,4,3,2]], ['179', [4,3,2,7,6,5,4,3,2]]]) {
    for (let i = 0; i < 30; i++) {
      const base = prefix + String(i).padStart(weights.length - 3, '0');
      const digit = (11 - [...base].reduce((sum, n, j) => sum + Number(n) * weights[j], 0) % 11) % 11;
      const ruc = (base + (digit === 10 ? '0' : digit)).padEnd(10, '0') + '001';
      expect(valid.validarRuc(ruc)).toBe(digit !== 10);
    }
  }
});
test('IDs toleran resultados heredados y nombres de archivos vacíos', async () => {
  for (const doc of [{ _id: 1 }, { _id: 'OTRO001' }, { _id: 'PLAabc' }]) {
    const col = collection();
    col.find.mockReturnValue({ sort() { return this; }, limit() { return this; }, next: async () => doc });
    expect(await nextSequentialId(col, 'PLA', 4)).toBe('PLA0001');
  }
  expect(sanitizeFileName('___foto___.png')).toEqual({ base: 'foto', extension: '.png' });
  expect(sanitizeFileName(null).base).toBe('archivo');
});
test.each([[Cliente, 'id_cliente'], [Empresa, 'id_empresa'], [Categoria, 'id_categoria'], [Plato, 'id_plato'], [Factura, 'id_factura']])('modelos normalizan defaults y referencias heredadas', (Model, id) => {
  expect(Model.fromDatabase(null)).toBeNull();
  const empty = new Model({});
  expect(empty.validar().esValido).toBe(false);
  expect(empty.toJSON()).toBeDefined();
  expect(empty.toDatabaseDocument()._id).toBeNull();
  expect(Model.fromDatabase({ [id]: 'legacy' })[id]).toBe('legacy');
  expect(Model.fromDatabase({ _id: 'mongo' })[id]).toBe('mongo');
});
test('modelos aceptan entidades válidas y señalan campos inválidos', () => {
  expect(new Cliente({ nombre: null, apellido: null, cedula: null, correo: 'mal' }).validar().errors.map(e => e.field)).toEqual(['nombre', 'apellido', 'cedula', 'correo']);
  expect(new Categoria({ nombre: null }).validar().esValido).toBe(false);
  expect(new Categoria({ nombre: 'Sopas' }).validar().esValido).toBe(true);
  expect(new Empresa().validar().errors).toHaveLength(3);
  expect(Empresa.fromDocument({}).toDocument()).toEqual({ _id: null, ruc: '', nombre: '', logo: null });
  expect(new Empresa({ ruc: '0999999999001', nombre: 'Local', logo: 'logo.png' }).validar().esValido).toBe(true);
  const plato = new Plato({ id_plato: 'PLA001', nombre: 'Sopa', descripcion: 'Caliente', categoria: { _id: 'CAT001' }, precio: 5, imagen: 'a.png' });
  expect(plato.validar().esValido).toBe(true);
  expect(plato.toJSON().imagen).toBe('a.png');
  expect(new Plato().validar().esValido).toBe(false);
  expect(new Plato({ nombre: null, descripcion: null }).validar().esValido).toBe(false);
  plato.precio = Infinity;
  expect(plato.validar().errors[0].field).toBe('precio');
  const factura = new Factura({ id_factura: 'incorrecto', fecha: 'mal', estado: 'pendiente', detalleFacturas: [null, { plato: {}, cantidad: 0 }] });
  expect(factura.validar().errors.map(e => e.field)).toEqual(expect.arrayContaining(['fecha', 'estado', 'detalleFacturas[0].plato', 'detalleFacturas[1].cantidad']));
  expect(new Factura().validar().esValido).toBe(false);
  expect(new Factura({ estado: '', detalleFacturas: null }).estado).toBe('EMITIDA');
  factura.detalleFacturas = null;
  expect(factura.validar().esValido).toBe(false);
});
