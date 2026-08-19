import request from 'supertest';
import { app } from '../app';
import { registerPrestador, authenticatePrestador } from '../services/auth-service';
import { ConflictError, UnauthorizedError } from '../models/errors';

// Tests de integración de rutas: el auth-service se mockea (el Block 3 ya probó la lógica real por
// separado), así estos tests no dependen de una DB (spec Block 4).
jest.mock('../services/auth-service');

const mockRegisterPrestador = registerPrestador as jest.MockedFunction<typeof registerPrestador>;
const mockAuthenticatePrestador = authenticatePrestador as jest.MockedFunction<
  typeof authenticatePrestador
>;

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('con datos válidos responde 201 con prestadorId y cookie session HttpOnly/SameSite=Lax (AC-01)', async () => {
    mockRegisterPrestador.mockResolvedValue({ prestadorId: 'id-1', token: 'jwt-token-value' });

    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'nueva@example.com', password: 'password123' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ prestadorId: 'id-1' });

    const cookies = response.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies?.find((c) => c.startsWith('session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');

    // NFR-02: el token de sesión nunca va en la URL/query params, no hay redirect en la respuesta.
    expect(response.headers.location).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain('jwt-token-value');
  });

  it('con email repetido responde 409 con mensaje de email en uso (AC-02)', async () => {
    mockRegisterPrestador.mockRejectedValue(new ConflictError('El email ya está en uso'));

    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'existe@example.com', password: 'password123' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/email/i);
  });

  it('con email de formato inválido responde 400 indicando el campo inválido, sin llamar al servicio', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'no-es-un-email', password: 'password123' });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/email/i);
    expect(mockRegisterPrestador).not.toHaveBeenCalled();
  });

  it('con password de menos de 8 caracteres responde 400 indicando el campo inválido, sin llamar al servicio', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'valido@example.com', password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/contraseña/i);
    expect(mockRegisterPrestador).not.toHaveBeenCalled();
  });

  it('sin body responde 400 en vez de explotar (req.body undefined, email no-string)', async () => {
    const response = await request(app).post('/api/auth/register');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/email/i);
    expect(mockRegisterPrestador).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('con credenciales válidas responde 200 con prestadorId y cookie session (AC-03)', async () => {
    mockAuthenticatePrestador.mockResolvedValue({ prestadorId: 'id-2', token: 'jwt-token-value' });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'valido@example.com', password: 'password123' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ prestadorId: 'id-2' });

    const cookies = response.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies?.find((c) => c.startsWith('session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(response.headers.location).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain('jwt-token-value');
  });

  it('con credenciales inválidas responde 401 con mensaje genérico (AC-04)', async () => {
    mockAuthenticatePrestador.mockRejectedValue(
      new UnauthorizedError('Email o contraseña inválidos'),
    );

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'valido@example.com', password: 'incorrecta1' });

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Email o contraseña inválidos');
  });
});
