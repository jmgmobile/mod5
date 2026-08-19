import { pool } from './db-pool';
import { createPrestador, findPrestadorByEmail } from './prestador-repository';

// Tests de integración: requieren una base de datos Postgres de test con la migración
// 001_create_prestadores.sql ya aplicada (ver migrations/001_create_prestadores.sql,
// corrida con `node-pg-migrate up`). DATABASE_URL debe apuntar a esa base.

describe('prestador-repository', () => {
  beforeEach(async () => {
    await pool.query('DELETE FROM prestadores');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('createPrestador inserta una fila y devuelve el Prestador creado', async () => {
    const prestador = await createPrestador('nueva@example.com', 'hashed-password-1');

    expect(prestador.id).toEqual(expect.any(String));
    expect(prestador.email).toBe('nueva@example.com');
    expect(prestador.passwordHash).toBe('hashed-password-1');
    expect(prestador.createdAt).toBeInstanceOf(Date);
  });

  it('findPrestadorByEmail devuelve null cuando el email no existe', async () => {
    const result = await findPrestadorByEmail('no-existe@example.com');

    expect(result).toBeNull();
  });

  it('findPrestadorByEmail devuelve el Prestador cuando existe', async () => {
    const created = await createPrestador('existente@example.com', 'hashed-password-2');

    const found = await findPrestadorByEmail('existente@example.com');

    expect(found).not.toBeNull();
    expect(found?.id).toBe(created.id);
    expect(found?.email).toBe('existente@example.com');
    expect(found?.passwordHash).toBe('hashed-password-2');
    expect(found?.createdAt).toBeInstanceOf(Date);
  });

  it('insertar dos veces el mismo email lanza el error de constraint único de Postgres', async () => {
    await createPrestador('duplicado@example.com', 'hashed-password-3');

    await expect(createPrestador('duplicado@example.com', 'hashed-password-4')).rejects.toMatchObject(
      { code: '23505' },
    );
  });
});
