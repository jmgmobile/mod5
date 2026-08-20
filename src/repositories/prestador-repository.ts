import { pool } from './db-pool';
import { Prestador } from '../models/prestador';

type PrestadorRow = {
  id: string;
  email: string;
  password_hash: string;
  created_at: Date;
};

function toPrestador(row: PrestadorRow): Prestador {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  };
}

// Deja propagar la violación de UNIQUE (código 23505) sin capturarla: el servicio (Block 3)
// es quien la traduce a un error de negocio (ConflictError).
export async function createPrestador(email: string, passwordHash: string): Promise<Prestador> {
  const result = await pool.query<PrestadorRow>(
    'INSERT INTO prestadores (email, password_hash) VALUES ($1, $2) RETURNING id, email, password_hash, created_at',
    [email, passwordHash],
  );

  return toPrestador(result.rows[0]);
}

export async function findPrestadorByEmail(email: string): Promise<Prestador | null> {
  const result = await pool.query<PrestadorRow>(
    'SELECT id, email, password_hash, created_at FROM prestadores WHERE email = $1',
    [email],
  );

  if (result.rows.length === 0) {
    return null;
  }

  return toPrestador(result.rows[0]);
}
