// Rutas HTTP de autenticación del prestador (spec Block 4). Capa `routes`: valida input rápido y
// delega toda la lógica de negocio a `services/auth-service.ts`, según AGENTS.md.
import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { registerPrestador, authenticatePrestador } from '../services/auth-service';
import { ValidationError } from '../models/errors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 255;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72; // límite práctico de bcrypt

const SESSION_COOKIE_NAME = 'session';
const SESSION_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24h (NFR-02)

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;

export const authRouter = Router();

// Validación primaria (rápida, antes de tocar hashing/DB): el auth-service repite la misma
// validación como defensa en profundidad, pero acá es la responsabilidad primaria — falla rápido y
// no gasta un ciclo de bcrypt/DB en un input evidentemente inválido.
function assertValidCredentialsFormat(email: unknown, password: unknown): void {
  if (
    typeof email !== 'string' ||
    email.length === 0 ||
    email.length > MAX_EMAIL_LENGTH ||
    !EMAIL_REGEX.test(email)
  ) {
    throw new ValidationError('El formato del email es inválido');
  }

  if (
    typeof password !== 'string' ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new ValidationError('La contraseña debe tener entre 8 y 72 caracteres');
  }
}

// Nunca loguea password, hash ni el token completo (threat model / NFR-01).
function logAttempt(email: unknown, result: 'success' | 'failure'): void {
  const entry = {
    timestamp: new Date().toISOString(),
    email: typeof email === 'string' ? email : undefined,
    result,
  };

  if (result === 'success') {
    // eslint-disable-next-line no-console
    console.log(entry);
  } else {
    // eslint-disable-next-line no-console
    console.error(entry);
  }
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
  });
}

// Un único rate-limiter para todo el router: mitigación de fuerza bruta/credential stuffing
// (threat model, riesgo HIGH), aplicado tanto a /register como a /login.
const authRateLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX_ATTEMPTS,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.use(authRateLimiter);

authRouter.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = (req.body ?? {}) as { email?: unknown; password?: unknown };

  try {
    assertValidCredentialsFormat(email, password);
    const { prestadorId, token } = await registerPrestador(email as string, password as string);

    setSessionCookie(res, token);
    logAttempt(email, 'success');
    res.status(201).json({ prestadorId });
  } catch (err) {
    logAttempt(email, 'failure');
    next(err);
  }
});

authRouter.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = (req.body ?? {}) as { email?: unknown; password?: unknown };

  try {
    assertValidCredentialsFormat(email, password);
    const { prestadorId, token } = await authenticatePrestador(
      email as string,
      password as string,
    );

    setSessionCookie(res, token);
    logAttempt(email, 'success');
    res.status(200).json({ prestadorId });
  } catch (err) {
    logAttempt(email, 'failure');
    next(err);
  }
});
