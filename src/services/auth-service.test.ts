import bcrypt from 'bcrypt';
import { createPrestador, findPrestadorByEmail } from '../repositories/prestador-repository';
import { ConflictError, UnauthorizedError, ValidationError } from '../models/errors';
import { registerPrestador, authenticatePrestador } from './auth-service';

// Tests unitarios: el repository se mockea, no requieren una DB real (ver spec Block 3).
jest.mock('../repositories/prestador-repository');

const mockCreatePrestador = createPrestador as jest.MockedFunction<typeof createPrestador>;
const mockFindPrestadorByEmail = findPrestadorByEmail as jest.MockedFunction<
  typeof findPrestadorByEmail
>;

describe('auth-service', () => {
  const originalEnv = process.env.JWT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret-do-not-use-in-prod';
  });

  afterAll(() => {
    process.env.JWT_SECRET = originalEnv;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('registerPrestador', () => {
    it('con datos válidos crea el prestador y devuelve token', async () => {
      mockFindPrestadorByEmail.mockResolvedValue(null);
      mockCreatePrestador.mockResolvedValue({
        id: 'prestador-id-1',
        email: 'nueva@example.com',
        passwordHash: 'hashed-value',
        createdAt: new Date(),
      });

      const result = await registerPrestador('nueva@example.com', 'password123');

      expect(result.prestadorId).toBe('prestador-id-1');
      expect(result.token).toEqual(expect.any(String));
      expect(mockCreatePrestador).toHaveBeenCalledTimes(1);
      const [, passwordHashArg] = mockCreatePrestador.mock.calls[0];
      expect(passwordHashArg).not.toBe('password123');
    });

    it('con email ya existente lanza ConflictError', async () => {
      mockFindPrestadorByEmail.mockResolvedValue({
        id: 'existing-id',
        email: 'existe@example.com',
        passwordHash: 'hashed-value',
        createdAt: new Date(),
      });

      await expect(registerPrestador('existe@example.com', 'password123')).rejects.toBeInstanceOf(
        ConflictError,
      );
      expect(mockCreatePrestador).not.toHaveBeenCalled();
    });

    it('con email de formato inválido lanza ValidationError', async () => {
      await expect(registerPrestador('no-es-un-email', 'password123')).rejects.toBeInstanceOf(
        ValidationError,
      );
      expect(mockFindPrestadorByEmail).not.toHaveBeenCalled();
    });

    it('con password de menos de 8 caracteres lanza ValidationError', async () => {
      await expect(registerPrestador('valido@example.com', 'short')).rejects.toBeInstanceOf(
        ValidationError,
      );
      expect(mockFindPrestadorByEmail).not.toHaveBeenCalled();
    });

    it('no devuelve el password en texto plano ni el hash en el resultado', async () => {
      mockFindPrestadorByEmail.mockResolvedValue(null);
      mockCreatePrestador.mockResolvedValue({
        id: 'prestador-id-2',
        email: 'otra@example.com',
        passwordHash: 'hashed-value',
        createdAt: new Date(),
      });

      const result = await registerPrestador('otra@example.com', 'password123');

      expect(Object.keys(result).sort()).toEqual(['prestadorId', 'token']);
      expect(JSON.stringify(result)).not.toContain('password123');
      expect(JSON.stringify(result)).not.toContain('hashed-value');
    });

    it('con condición de carrera (createPrestador rechaza con código 23505) lanza ConflictError', async () => {
      // El pre-check no detecta el email duplicado (otra request lo insertó justo después).
      mockFindPrestadorByEmail.mockResolvedValue(null);
      mockCreatePrestador.mockRejectedValue(
        Object.assign(new Error('duplicate key value violates unique constraint'), {
          code: '23505',
        }),
      );

      await expect(registerPrestador('carrera@example.com', 'password123')).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('con un error de createPrestador que no es 23505 lo relanza tal cual', async () => {
      mockFindPrestadorByEmail.mockResolvedValue(null);
      const dbError = Object.assign(new Error('connection lost'), { code: '08006' });
      mockCreatePrestador.mockRejectedValue(dbError);

      await expect(registerPrestador('otro-error@example.com', 'password123')).rejects.toBe(
        dbError,
      );
    });
  });

  describe('authenticatePrestador', () => {
    it('con credenciales correctas devuelve token', async () => {
      // Hash real de bcrypt (costo 12) para 'password123', generado una sola vez para el fixture.
      const passwordHash = await bcrypt.hash('password123', 12);

      mockFindPrestadorByEmail.mockResolvedValue({
        id: 'prestador-id-3',
        email: 'valido@example.com',
        passwordHash,
        createdAt: new Date(),
      });

      const result = await authenticatePrestador('valido@example.com', 'password123');

      expect(result.prestadorId).toBe('prestador-id-3');
      expect(result.token).toEqual(expect.any(String));
    });

    it('con password incorrecta lanza UnauthorizedError con mensaje genérico', async () => {
      const passwordHash = await bcrypt.hash('password123', 12);

      mockFindPrestadorByEmail.mockResolvedValue({
        id: 'prestador-id-4',
        email: 'valido@example.com',
        passwordHash,
        createdAt: new Date(),
      });

      await expect(
        authenticatePrestador('valido@example.com', 'password-incorrecta'),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('con email inexistente lanza el mismo UnauthorizedError que con password incorrecta', async () => {
      const passwordHash = await bcrypt.hash('password123', 12);

      // Caso 1: password incorrecta con email existente.
      mockFindPrestadorByEmail.mockResolvedValueOnce({
        id: 'prestador-id-5',
        email: 'valido@example.com',
        passwordHash,
        createdAt: new Date(),
      });
      let wrongPasswordMessage = '';
      try {
        await authenticatePrestador('valido@example.com', 'password-incorrecta');
      } catch (err) {
        wrongPasswordMessage = (err as Error).message;
      }

      // Caso 2: email inexistente.
      mockFindPrestadorByEmail.mockResolvedValueOnce(null);
      let noSuchEmailMessage = '';
      try {
        await authenticatePrestador('no-existe@example.com', 'cualquier-password');
      } catch (err) {
        noSuchEmailMessage = (err as Error).message;
      }

      expect(wrongPasswordMessage).not.toBe('');
      expect(noSuchEmailMessage).toBe(wrongPasswordMessage);
    });

    it('no devuelve el password en texto plano ni el hash en el resultado', async () => {
      const passwordHash = await bcrypt.hash('password123', 12);

      mockFindPrestadorByEmail.mockResolvedValue({
        id: 'prestador-id-6',
        email: 'valido@example.com',
        passwordHash,
        createdAt: new Date(),
      });

      const result = await authenticatePrestador('valido@example.com', 'password123');

      expect(Object.keys(result).sort()).toEqual(['prestadorId', 'token']);
      expect(JSON.stringify(result)).not.toContain('password123');
      expect(JSON.stringify(result)).not.toContain(passwordHash);
    });
  });
});
