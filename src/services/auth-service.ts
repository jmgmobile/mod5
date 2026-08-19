import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createPrestador, findPrestadorByEmail } from '../repositories/prestador-repository';
import { ConflictError, UnauthorizedError, ValidationError } from '../models/errors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_COST = 12;
const JWT_EXPIRES_IN = '24h';
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

// Mensaje único e idéntico para "no existe" y "password incorrecta": no debe ser posible
// distinguir por el mensaje si el email existe o no (AC-04, mitigación de enumeración de usuarios
// del threat model).
const INVALID_CREDENTIALS_MESSAGE = 'Email o contraseña inválidos';

// Código del driver `pg` para violación de constraint UNIQUE de Postgres.
const POSTGRES_UNIQUE_VIOLATION_CODE = '23505';

type AuthResult = {
  prestadorId: string;
  token: string;
};

// Defensa en profundidad: la ruta (Block 4) es la validación primaria, pero el service no confía
// en el llamador.
function assertValidCredentialsFormat(email: string, password: string): void {
  if (!EMAIL_REGEX.test(email)) {
    throw new ValidationError('El formato del email es inválido');
  }

  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new ValidationError('La contraseña debe tener entre 8 y 72 caracteres');
  }
}

// Payload del JWT: solo `prestadorId`, nunca el hash ni el email (mitigación del threat model).
function signSessionToken(prestadorId: string): string {
  return jwt.sign({ prestadorId }, process.env.JWT_SECRET as string, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

export async function registerPrestador(email: string, password: string): Promise<AuthResult> {
  assertValidCredentialsFormat(email, password);

  const existing = await findPrestadorByEmail(email);
  if (existing) {
    throw new ConflictError('El email ya está en uso');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  let prestador;
  try {
    prestador = await createPrestador(email, passwordHash);
  } catch (err) {
    // El pre-check de arriba es un fast-path, no una garantía: bajo una condición de carrera
    // (dos registros concurrentes con el mismo email) el constraint UNIQUE de Postgres es la
    // única fuente de verdad real. Se traduce a ConflictError; cualquier otro error se relanza
    // sin modificar (spec Block 2 — Error handling).
    if ((err as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION_CODE) {
      throw new ConflictError('El email ya está en uso');
    }
    throw err;
  }

  const token = signSessionToken(prestador.id);

  return { prestadorId: prestador.id, token };
}

export async function authenticatePrestador(email: string, password: string): Promise<AuthResult> {
  const prestador = await findPrestadorByEmail(email);

  if (!prestador) {
    throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
  }

  const passwordMatches = await bcrypt.compare(password, prestador.passwordHash);
  if (!passwordMatches) {
    throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
  }

  const token = signSessionToken(prestador.id);

  return { prestadorId: prestador.id, token };
}
