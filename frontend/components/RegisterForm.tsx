// Formulario de registro del prestador (spec Block 5). Validación client-side espeja la del
// servidor (src/routes/auth-routes.ts) solo para feedback inmediato: la validación real sigue
// siendo la del backend. No lee `document.cookie` ni persiste el token en storage: la cookie
// httpOnly la maneja el navegador.
import { useState, FormEvent } from 'react';
import { registerRequest, AuthRequestError, GENERIC_ERROR_MESSAGE } from '../api/auth-client';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

function validate(email: string, password: string): string | null {
  if (!EMAIL_REGEX.test(email)) {
    return 'El formato del email es inválido';
  }

  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return 'La contraseña debe tener entre 8 y 72 caracteres';
  }

  return null;
}

function resolveErrorMessage(err: unknown): string {
  if (err instanceof AuthRequestError && err.isUserFacing) {
    return err.message;
  }

  return GENERIC_ERROR_MESSAGE;
}

export function RegisterForm(): JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);

    const validationError = validate(email, password);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await registerRequest(email, password);
      setSuccess(true);
    } catch (err) {
      setError(resolveErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return <p role="status">Cuenta creada</p>;
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="register-email">Email</label>
      <input
        id="register-email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      <label htmlFor="register-password">Contraseña</label>
      <input
        id="register-password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={submitting}>
        Crear cuenta
      </button>
    </form>
  );
}
