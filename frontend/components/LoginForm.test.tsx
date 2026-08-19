import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LoginForm } from './LoginForm';
import { loginRequest, AuthRequestError } from '../api/auth-client';

jest.mock('../api/auth-client', () => {
  const actual = jest.requireActual('../api/auth-client');
  return {
    ...actual,
    loginRequest: jest.fn(),
  };
});

const mockLoginRequest = loginRequest as jest.MockedFunction<typeof loginRequest>;

describe('LoginForm', () => {
  beforeEach(() => {
    mockLoginRequest.mockReset();
  });

  it('completar y enviar datos válidos llama a loginRequest y muestra el estado de éxito', async () => {
    mockLoginRequest.mockResolvedValue({ prestadorId: 'id-1' });

    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'valido@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(mockLoginRequest).toHaveBeenCalledWith('valido@example.com', 'password123');
    });

    expect(await screen.findByText(/sesión iniciada/i)).toBeTruthy();
  });

  it('email con formato inválido → muestra el mensaje de validación y no llama a loginRequest', async () => {
    render(<LoginForm />);

    // "valido@sindominio" pasa la constraint validation nativa del input type="email" de jsdom
    // (que exige un @ pero no un dominio con punto) pero falla el EMAIL_REGEX propio del
    // componente (exige un "." en el dominio): así se ejerce la rama de `validate()`, no la
    // nativa del navegador que bloquearía el submit antes de llegar al handler.
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'valido@sindominio' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(await screen.findByText(/formato del email es inválido/i)).toBeTruthy();
    expect(mockLoginRequest).not.toHaveBeenCalled();
  });

  it('password de menos de 8 caracteres → muestra el mensaje de validación y no llama a loginRequest', async () => {
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'valido@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(await screen.findByText(/contraseña debe tener entre 8 y 72 caracteres/i)).toBeTruthy();
    expect(mockLoginRequest).not.toHaveBeenCalled();
  });

  it('la API devuelve 401 → se muestra el mensaje genérico de credenciales inválidas', async () => {
    mockLoginRequest.mockRejectedValue(new AuthRequestError('Email o contraseña inválidos', 401));

    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'valido@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'incorrecta1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(await screen.findByText(/email o contraseña inválidos/i)).toBeTruthy();
  });
});
