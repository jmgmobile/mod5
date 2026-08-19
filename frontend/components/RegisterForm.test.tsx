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
