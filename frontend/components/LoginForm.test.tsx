import { render, screen, fireEvent } from '@testing-library/react';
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
