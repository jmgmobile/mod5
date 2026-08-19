import request from 'supertest';
import { app } from '../app';
import { authenticatePrestador } from '../services/auth-service';
import { UnauthorizedError } from '../models/errors';

// Archivo separado a propósito: Jest aísla el registro de módulos por archivo de test, así el
// rate-limiter (estado en memoria dentro del router montado en app.ts) arranca en cero acá y no se
// contamina con los intentos hechos en auth-routes.test.ts contra el mismo router.
jest.mock('../services/auth-service');

const mockAuthenticatePrestador = authenticatePrestador as jest.MockedFunction<
  typeof authenticatePrestador
>;

describe('rate limiting en /api/auth', () => {
  it('responde 429 al intento número 11 de login desde la misma IP dentro de la ventana', async () => {
    mockAuthenticatePrestador.mockRejectedValue(
      new UnauthorizedError('Email o contraseña inválidos'),
    );

    const credentials = { email: 'ataque@example.com', password: 'password123' };

    for (let i = 0; i < 10; i++) {
      const response = await request(app).post('/api/auth/login').send(credentials);
      expect(response.status).toBe(401);
    }

    const eleventh = await request(app).post('/api/auth/login').send(credentials);
    expect(eleventh.status).toBe(429);
  }, 20000);
});
