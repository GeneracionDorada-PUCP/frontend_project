import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LoginRequest, LoginResponse, Usuario } from '@/modules/auth/types/Auth';
import { http } from '@/shared/api/http';
import { authService } from '../authService';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
  },
}));

describe('authService', () => {
  const usuarioPrueba: Usuario = {
    id: 'uuid-1',
    nombres: 'Juan Carlos',
    apellidoPaterno: 'Pérez',
    apellidoMaterno: 'Rodríguez',
    correo: 'admin@colegio.edu.pe',
    roles: ['Director'],
  };

  const loginResponsePrueba: LoginResponse = {
    access_token: 'token-jwt-prueba-123',
    usuario: usuarioPrueba,
  };

  const credenciales: LoginRequest = {
    correoAcceso: 'admin@colegio.edu.pe',
    contrasena: 'Admin123!',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('login', () => {
    it("llama a http.post con '/auth/login' y el dto correcto", async () => {
      vi.mocked(http.post).mockResolvedValueOnce({ data: loginResponsePrueba });

      await authService.login(credenciales);

      expect(http.post).toHaveBeenCalledWith('/auth/login', credenciales);
    });

    it('retorna el access_token y usuario del backend', async () => {
      vi.mocked(http.post).mockResolvedValueOnce({ data: loginResponsePrueba });

      const resultado = await authService.login(credenciales);

      expect(resultado).toEqual(loginResponsePrueba);
      expect(resultado.access_token).toBe('token-jwt-prueba-123');
      expect(resultado.usuario).toEqual(usuarioPrueba);
    });

    it('propaga el error si el backend falla', async () => {
      const errorServidor = new Error('Credenciales inválidas');
      vi.mocked(http.post).mockRejectedValueOnce(errorServidor);

      await expect(authService.login(credenciales)).rejects.toThrow('Credenciales inválidas');
    });
  });

  describe('me', () => {
    it("llama a http.get con '/auth/me'", async () => {
      vi.mocked(http.get).mockResolvedValueOnce({ data: usuarioPrueba });

      await authService.me();

      expect(http.get).toHaveBeenCalledWith('/auth/me');
    });

    it('retorna el usuario autenticado', async () => {
      vi.mocked(http.get).mockResolvedValueOnce({ data: usuarioPrueba });

      const resultado = await authService.me();

      expect(resultado).toEqual(usuarioPrueba);
      expect(resultado.correo).toBe('admin@colegio.edu.pe');
    });
  });

  describe('logout', () => {
    it("llama a http.post con '/auth/logout'", async () => {
      vi.mocked(http.post).mockResolvedValueOnce({ data: undefined });

      await authService.logout();

      expect(http.post).toHaveBeenCalledWith('/auth/logout');
    });
  });

  describe('cambiarPasswordInicial', () => {
    it("llama a http.post con '/auth/cambiar-password-inicial' y la contraseña nueva", async () => {
      vi.mocked(http.post).mockResolvedValueOnce({
        data: { mensaje: 'Contraseña actualizada', access_token: 'token-nuevo' },
      });

      await authService.cambiarPasswordInicial('ClaveNueva2026!');

      expect(http.post).toHaveBeenCalledWith('/auth/cambiar-password-inicial', {
        nuevaContrasena: 'ClaveNueva2026!',
      });
    });

    it('retorna el mensaje y el token nuevo que entrega el backend', async () => {
      vi.mocked(http.post).mockResolvedValueOnce({
        data: { mensaje: 'Contraseña actualizada', access_token: 'token-nuevo' },
      });

      const resultado = await authService.cambiarPasswordInicial('ClaveNueva2026!');

      expect(resultado).toEqual({ mensaje: 'Contraseña actualizada', access_token: 'token-nuevo' });
    });
  });

  describe('cambiarContrasena', () => {
    it("llama a http.post con '/auth/cambiar-contrasena', la actual y la nueva", async () => {
      vi.mocked(http.post).mockResolvedValueOnce({
        data: { mensaje: 'Contraseña cambiada correctamente', access_token: 'token-nuevo' },
      });

      await authService.cambiarContrasena('ClaveActual2026!', 'ClaveNueva2026!');

      expect(http.post).toHaveBeenCalledWith('/auth/cambiar-contrasena', {
        contrasenaActual: 'ClaveActual2026!',
        nuevaContrasena: 'ClaveNueva2026!',
      });
    });

    it('retorna el mensaje y el token nuevo que entrega el backend', async () => {
      vi.mocked(http.post).mockResolvedValueOnce({
        data: { mensaje: 'Contraseña cambiada correctamente', access_token: 'token-nuevo' },
      });

      const resultado = await authService.cambiarContrasena('ClaveActual2026!', 'ClaveNueva2026!');

      expect(resultado).toEqual({
        mensaje: 'Contraseña cambiada correctamente',
        access_token: 'token-nuevo',
      });
    });
  });

  describe('recuperación de contraseña', () => {
    it('solicitarRecuperacion envía el correo a /auth/recuperar-contrasena y devuelve el mensaje', async () => {
      vi.mocked(http.post).mockResolvedValueOnce({ data: { mensaje: 'Revise su correo' } });

      const resultado = await authService.solicitarRecuperacion('ana@colegio.edu.pe');

      expect(http.post).toHaveBeenCalledWith('/auth/recuperar-contrasena', {
        correoAcceso: 'ana@colegio.edu.pe',
      });
      expect(resultado).toEqual({ mensaje: 'Revise su correo' });
    });

    it('validarEnlaceRestablecimiento envía el token a /auth/restablecer-contrasena/validar', async () => {
      vi.mocked(http.post).mockResolvedValueOnce({ data: { valido: true } });

      const resultado = await authService.validarEnlaceRestablecimiento('token-abc');

      expect(http.post).toHaveBeenCalledWith('/auth/restablecer-contrasena/validar', {
        token: 'token-abc',
      });
      expect(resultado).toEqual({ valido: true });
    });

    it('restablecerContrasena envía token y contraseña a /auth/restablecer-contrasena', async () => {
      vi.mocked(http.post).mockResolvedValueOnce({ data: { mensaje: 'Contraseña cambiada' } });

      const resultado = await authService.restablecerContrasena('token-abc', 'Clave2026!');

      expect(http.post).toHaveBeenCalledWith('/auth/restablecer-contrasena', {
        token: 'token-abc',
        nuevaContrasena: 'Clave2026!',
      });
      expect(resultado).toEqual({ mensaje: 'Contraseña cambiada' });
    });
  });
});
