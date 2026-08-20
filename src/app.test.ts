import request from 'supertest';
import { app } from './app';

describe('GET /health', () => {
  it('responde 200 con { status: "ok" }', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('error handling middleware', () => {
  // Ruta de prueba interna que simula un error no controlado, para verificar el fallback
  // del middleware de errores genérico registrado en app.ts.
  it('responde 500 sin exponer el stack en el body cuando una ruta lanza un error no controlado', async () => {
    app.get('/__test-error', () => {
      throw new Error('boom: fallo simulado con detalles sensibles del stack');
    });

    const response = await request(app).get('/__test-error');

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('boom');
    expect(JSON.stringify(response.body)).not.toContain('.ts:');
    expect(response.body).not.toHaveProperty('stack');
  });
});
