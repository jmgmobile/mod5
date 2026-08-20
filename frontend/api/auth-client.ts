// Cliente HTTP del frontend hacia `/api/auth/*` (spec Block 5). Nunca toca la DB ni lee/guarda el
// token: la cookie de sesión httpOnly la maneja el navegador; este módulo solo interpreta la
// respuesta del backend (contrato definido en src/routes/auth-routes.ts, Block 4).
export const GENERIC_ERROR_MESSAGE = 'No se pudo completar la operación, intentá de nuevo';

// Códigos de estado que el backend usa para errores con mensaje accionable para el usuario
// (ValidationError→400, ConflictError→409, UnauthorizedError→401). Cualquier otro caso (errores de
// red o 5xx) se trata como genérico, aunque el body traiga un mensaje del servidor.
const USER_FACING_ERROR_STATUSES = new Set([400, 401, 409]);

export interface AuthSuccess {
  prestadorId: string;
}

export class AuthRequestError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = 'AuthRequestError';
    this.status = status;
  }

  // El componente decide si mostrar `message` (viene del servidor) o el mensaje genérico según el
  // status: mantiene la decisión de UX en la capa de componentes, este cliente solo transporta el
  // dato.
  get isUserFacing(): boolean {
    return this.status !== null && USER_FACING_ERROR_STATUSES.has(this.status);
  }
}

function extractErrorMessage(body: unknown): string {
  if (
    body !== null &&
    typeof body === 'object' &&
    typeof (body as { error?: unknown }).error === 'string'
  ) {
    return (body as { error: string }).error;
  }

  return GENERIC_ERROR_MESSAGE;
}

function extractPrestadorId(body: unknown): string | undefined {
  if (
    body !== null &&
    typeof body === 'object' &&
    typeof (body as { prestadorId?: unknown }).prestadorId === 'string'
  ) {
    return (body as { prestadorId: string }).prestadorId;
  }

  return undefined;
}

async function postAuth(path: string, email: string, password: string): Promise<AuthSuccess> {
  let response: Response;

  try {
    response = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new AuthRequestError(GENERIC_ERROR_MESSAGE, null);
  }

  const body: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    throw new AuthRequestError(extractErrorMessage(body), response.status);
  }

  const prestadorId = extractPrestadorId(body);
  if (!prestadorId) {
    throw new AuthRequestError(GENERIC_ERROR_MESSAGE, response.status);
  }

  return { prestadorId };
}

export function registerRequest(email: string, password: string): Promise<AuthSuccess> {
  return postAuth('/api/auth/register', email, password);
}

export function loginRequest(email: string, password: string): Promise<AuthSuccess> {
  return postAuth('/api/auth/login', email, password);
}
