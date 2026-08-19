import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RegisterForm } from './RegisterForm';
import { registerRequest, AuthRequestError } from '../api/auth-client';

// El componente se prueba en aislamiento: auth-client se mockea (Block 5 no depende de un backend
// real levantado; el contrato HTTP ya está probado en src/routes/auth-routes.test.ts, Block 4).
jest.mock('../api/auth-client', () => {
  const actual = jest.requireActual('../api/auth-client');
  return {
    ...actual,
    registerRequest: jest.fn(),
  };
});

const mockRegisterRequest = registerRequest as jest.MockedFunction<typeof registerRequest>;

describe('RegisterForm', () => {
  beforeEach(() => {
    mockRegisterRequest.mockReset();
  });

  it('completar y enviar datos válidos llama a registerRequest y muestra el estado de éxito', async () => {
    mockRegisterRequest.mockResolvedValue({ prestadorId: 'id-1' });

    render(<RegisterForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'nueva@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));

    await waitFor(() => {
      expect(mockRegisterRequest).toHaveBeenCalledWith('nueva@example.com', 'password123');
    });

    expect(await screen.findByText(/cuenta creada/i)).toBeTruthy();
  });

  it('email con formato inválido → muestra el mensaje de validación y no llama a registerRequest', async () => {
    render(<RegisterForm />);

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
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));

    expect(await screen.findByText(/formato del email es inválido/i)).toBeTruthy();
    expect(mockRegisterRequest).not.toHaveBeenCalled();
  });

  it('password de menos de 8 caracteres → muestra el mensaje de validación y no llama a registerRequest', async () => {
    render(<RegisterForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'nueva@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));

    expect(await screen.findByText(/contraseña debe tener entre 8 y 72 caracteres/i)).toBeTruthy();
    expect(mockRegisterRequest).not.toHaveBeenCalled();
  });

  it('la API devuelve 409 → se muestra el mensaje de email en uso', async () => {
    mockRegisterRequest.mockRejectedValue(new AuthRequestError('El email ya está en uso', 409));

    render(<RegisterForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'existe@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));

    expect(await screen.findByText(/email ya está en uso/i)).toBeTruthy();
  });
});
