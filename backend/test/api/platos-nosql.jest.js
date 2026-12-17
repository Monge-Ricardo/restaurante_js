'use strict';

const request = require('supertest');
const { createApp } = require('../../src/app');

describe('Filtro de categoría ante operadores NoSQL', () => {
  let find;
  let app;

  beforeEach(() => {
    find = jest.fn(() => ({ sort: () => ({ toArray: async () => [] }) }));
    app = createApp({ context: { platos: { find } } });
  });

  test('aplica una categoría de texto como filtro literal', async () => {
    const response = await request(app).get('/api/v1/platos?categoria=CAT001');
    expect(response.status).toBe(200);
    expect(find).toHaveBeenCalledWith({ 'categoria._id': 'CAT001' });
  });

  test('sin categoría consulta todos los platos', async () => {
    const response = await request(app).get('/api/v1/platos');
    expect(response.status).toBe(200);
    expect(find).toHaveBeenCalledWith({});
  });

  test.each([
    'categoria%5B%24ne%5D=INEXISTENTE',
    'categoria%5B%24in%5D%5B%5D=CAT001',
    'categoria%5B%24gt%5D=CAT000',
    'categoria=CAT001&categoria=CAT002'
  ])('rechaza valores estructurados o repetidos: %s', async (query) => {
    const response = await request(app).get(`/api/v1/platos?${query}`);
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(find).not.toHaveBeenCalled();
  });
});
