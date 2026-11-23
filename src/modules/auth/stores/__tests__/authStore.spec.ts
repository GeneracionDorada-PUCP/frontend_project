import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authService } from '@/modules/auth/services/authService';
import type { LoginResponse, Usuario } from '@/modules/auth/types/Auth';
import { useAuthStore } from '../authStore';

vi.mock('@/modules/auth/services/authService', () => ({
  authService: {
    login: vi.fn<() => Promise<unknown>>(),
    me: vi.fn<() => Promise<unknown>>(),
    logout: vi.fn<() => Promise<unknown>>(),
    cambiarPasswordInicial: vi.fn<() => Promise<unknown>>(),
    cambiarContrasena: vi.fn<() => Promise<unknown>>(),
    extenderSesion: vi.fn<() => Promise<unknown>>(),
    solicitarRecuperacion: vi.fn<() => Promise<unknown>>(),
    validarEnlaceRestablecimiento: vi.fn<() => Promise<unknown>>(),
    restablecerContrasena: vi.fn<() => Promise<unknown>>(),
  },
}));

function crearAxiosError401(): AxiosError {
  const config = {} as InternalAxiosRequestConfig;
  const respuesta: AxiosResponse = {
    data: { message: 'Token expirado' },
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    config,
  };
  return new AxiosError('No autorizado', 'ERR_BAD_REQUEST', config, null, respuesta);
}

describe('useAuthStore', () => {
  const usuarioPrueba: Usuario = {
    id: 'uuid-1',
    nombres: 'Juan Carlos',
    apellidoPaterno: 'Pérez',
    apellidoMaterno: 'Rodríguez',
    correo: 'admin@colegio.edu.pe',
    roles: ['Director', 'Docente'],
  };

  const loginResponsePrueba: LoginResponse = {
    access_token: 'token-jwt-secreto-123',
    usuario: usuarioPrueba,
  };

  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('Estado inicial y getters', () => {
    it('inicia con usuario = null, token = null y estaAutenticado = false', () => {
      const store = useAuthStore();

      expect(store.usuario).toBeNull();
      expect(store.token).toBeNull();
      expect(store.estaAutenticado).toBe(false);
      expect(store.roles).toEqual([]);
      expect(store.rolPrincipal).toBeNull();
      expect(store.nombreCompleto).toBe('');
    });
  });

  describe('login', () => {
    it('guarda token en state y localStorage, usuario en state y estaAutenticado pasa a true', async () => {
      vi.mocked(authService.login).mockResolvedValueOnce(loginResponsePrueba);
      const store = useAuthStore();

      await store.login('admin@colegio.edu.pe', 'Admin123!');

      expect(store.token).toBe('token-jwt-secreto-123');
      expect(localStorage.getItem('auth_token')).toBe('token-jwt-secreto-123');
      expect(store.usuario).toEqual(usuarioPrueba);
      expect(store.estaAutenticado).toBe(true);
      expect(store.roles).toEqual(['Director', 'Docente']);
      expect(store.rolPrincipal).toBe('Director');
      expect(store.nombreCompleto).toBe('Juan Carlos Pérez Rodríguez');
    });

    it('elige como rol principal el de mayor jerarquía, sin importar el orden recibido', async () => {
      vi.mocked(authService.login).mockResolvedValueOnce({
        ...loginResponsePrueba,
        usuario: { ...usuarioPrueba, roles: ['Tutor', 'Docente'] },
      });
      const store = useAuthStore();

      await store.login('tutor@colegio.edu.pe', 'clave');

      expect(store.roles).toEqual(['Tutor', 'Docente']);
      expect(store.rolPrincipal).toBe('Tutor');
    });

    it('sigue la jerarquía Tutor, Docente, Apoderado y Estudiante entre los roles de la cuenta', async () => {
      const casos: [string[], string][] = [
        [['Docente', 'Tutor'], 'Tutor'],
        [['Estudiante', 'Apoderado'], 'Apoderado'],
        [['Estudiante', 'Docente'], 'Docente'],
        [['Apoderado', 'Docente'], 'Docente'],
      ];

      for (const [roles, esperado] of casos) {
        setActivePinia(createPinia());
        vi.mocked(authService.login).mockResolvedValueOnce({
          ...loginResponsePrueba,
          usuario: { ...usuarioPrueba, roles },
        });
        const store = useAuthStore();

        await store.login('usuario@colegio.edu.pe', 'clave');

        expect(store.rolPrincipal).toBe(esperado);
      }
    });

    it('con varios roles permite elegir con cuál ver el sistema y el menú usa solo ese rol', async () => {
      sessionStorage.clear();
      vi.mocked(authService.login).mockResolvedValueOnce({
        ...loginResponsePrueba,
        usuario: { ...usuarioPrueba, roles: ['Apoderado', 'Administrador', 'Docente', 'Tutor'] },
      });
      const store = useAuthStore();
      await store.login('multirol@colegio.edu.pe', 'clave');

      expect(store.tieneVariosRoles).toBe(true);
      expect(store.rolPrincipal).toBe('Administrador');
      expect(store.rolesVista).toEqual(['Administrador']);

      store.elegirRol('Apoderado');
      expect(store.rolPrincipal).toBe('Apoderado');
      expect(store.rolesVista).toEqual(['Apoderado']);

      // Un tutor también es docente: al elegir uno se conservan las opciones del otro
      store.elegirRol('Docente');
      expect(store.rolesVista).toEqual(['Docente', 'Tutor']);

      // Un rol que la cuenta no tiene se ignora
      store.elegirRol('Director');
      expect(store.rolPrincipal).toBe('Docente');
    });

    it('el rol elegido se recuerda en la pestaña y se olvida al cerrar sesión', async () => {
      sessionStorage.clear();
      vi.mocked(authService.login).mockResolvedValueOnce({
        ...loginResponsePrueba,
        usuario: { ...usuarioPrueba, roles: ['Docente', 'Apoderado'] },
      });
      const store = useAuthStore();
      await store.login('multirol@colegio.edu.pe', 'clave');
      store.elegirRol('Apoderado');

      expect(sessionStorage.getItem('rol_activo')).toBe('Apoderado');

      store.limpiarSesion();
      expect(sessionStorage.getItem('rol_activo')).toBeNull();
    });

    it('con un solo rol no hay nada que elegir y el menú usa los roles de la cuenta', async () => {
      vi.mocked(authService.login).mockResolvedValueOnce({
        ...loginResponsePrueba,
        usuario: { ...usuarioPrueba, roles: ['Docente'] },
      });
      const store = useAuthStore();
      await store.login('docente@colegio.edu.pe', 'clave');

      expect(store.tieneVariosRoles).toBe(false);
      expect(store.rolesVista).toEqual(store.roles);
    });

    it('propaga el error y mantiene el state intacto si el login falla', async () => {
      vi.mocked(authService.login).mockRejectedValueOnce(new Error('Credenciales incorrectas'));
      const store = useAuthStore();

      await expect(store.login('invalido@colegio.edu.pe', 'clave')).rejects.toThrow(
        'Credenciales incorrectas',
      );

      expect(store.token).toBeNull();
      expect(store.usuario).toBeNull();
      expect(store.estaAutenticado).toBe(false);
      expect(localStorage.getItem('auth_token')).toBeNull();
    });
  });

  describe('logout', () => {
    it('limpia usuario, token y localStorage al cerrar sesión', async () => {
      vi.mocked(authService.logout).mockResolvedValueOnce();
      const store = useAuthStore();

      store.usuario = usuarioPrueba;
      store.token = 'token-activo';
      localStorage.setItem('auth_token', 'token-activo');

      await store.logout();

      expect(authService.logout).toHaveBeenCalledOnce();
      expect(store.usuario).toBeNull();
      expect(store.token).toBeNull();
      expect(store.estaAutenticado).toBe(false);
      expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('limpia la sesión local aunque la petición logout falle en el servidor', async () => {
      vi.mocked(authService.logout).mockRejectedValueOnce(new Error('Fallo de red'));
      const store = useAuthStore();

      store.usuario = usuarioPrueba;
      store.token = 'token-activo';
      localStorage.setItem('auth_token', 'token-activo');

      await store.logout();

      expect(store.usuario).toBeNull();
      expect(store.token).toBeNull();
      expect(store.estaAutenticado).toBe(false);
      expect(localStorage.getItem('auth_token')).toBeNull();
    });
  });

  describe('limpiarSesion', () => {
    it('limpia state y localStorage sin invocar a authService', () => {
      const store = useAuthStore();
      store.usuario = usuarioPrueba;
      store.token = 'token-activo';
      localStorage.setItem('auth_token', 'token-activo');

      store.limpiarSesion();

      expect(store.usuario).toBeNull();
      expect(store.token).toBeNull();
      expect(store.estaAutenticado).toBe(false);
      expect(localStorage.getItem('auth_token')).toBeNull();
      expect(authService.logout).not.toHaveBeenCalled();
    });

    it('con el token que falló borra el guardado si es el mismo', () => {
      const store = useAuthStore();
      store.token = 'token-viejo';
      localStorage.setItem('auth_token', 'token-viejo');

      store.limpiarSesion('token-viejo');

      expect(store.token).toBeNull();
      expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('con el token que falló conserva el guardado si otra pestaña ya lo cambió', () => {
      const store = useAuthStore();
      store.token = 'token-viejo';
      localStorage.setItem('auth_token', 'token-de-otra-pestana');

      store.limpiarSesion('token-viejo');

      expect(store.token).toBeNull();
      expect(localStorage.getItem('auth_token')).toBe('token-de-otra-pestana');
    });
  });

  describe('inicializar', () => {
    it('retorna sin llamar a authService.me si no existe token en localStorage', async () => {
      const store = useAuthStore();

      await store.inicializar();

      expect(authService.me).not.toHaveBeenCalled();
      expect(store.token).toBeNull();
      expect(store.usuario).toBeNull();
      expect(store.estaAutenticado).toBe(false);
    });

    it('setea token y llama a authService.me para cargar usuario con token válido', async () => {
      localStorage.setItem('auth_token', 'token-guardado-123');
      vi.mocked(authService.me).mockResolvedValueOnce(usuarioPrueba);
      const store = useAuthStore();

      await store.inicializar();

      expect(authService.me).toHaveBeenCalledOnce();
      expect(store.token).toBe('token-guardado-123');
      expect(store.usuario).toEqual(usuarioPrueba);
      expect(store.estaAutenticado).toBe(true);
    });

    it('limpia la sesión si authService.me falla por token inválido o expirado (401)', async () => {
      localStorage.setItem('auth_token', 'token-expirado-401');
      vi.mocked(authService.me).mockRejectedValueOnce(crearAxiosError401());
      const store = useAuthStore();

      await store.inicializar();

      expect(authService.me).toHaveBeenCalledOnce();
      expect(store.usuario).toBeNull();
      expect(store.token).toBeNull();
      expect(store.estaAutenticado).toBe(false);
      expect(localStorage.getItem('auth_token')).toBeNull();
    });
  });

  describe('refrescarUsuario', () => {
    it('actualiza el usuario solo cuando cambiaron sus roles y no toca nada si siguen iguales', async () => {
      localStorage.setItem('auth_token', 'token-vigente');
      vi.mocked(authService.me).mockResolvedValueOnce(usuarioPrueba);
      const store = useAuthStore();
      await store.inicializar();
      const antes = store.usuario;

      vi.mocked(authService.me).mockResolvedValueOnce({ ...usuarioPrueba });
      await store.refrescarUsuario();
      expect(store.usuario).toBe(antes);

      vi.mocked(authService.me).mockResolvedValueOnce({
        ...usuarioPrueba,
        roles: [...usuarioPrueba.roles, 'Director'],
      });
      await store.refrescarUsuario();
      expect(store.roles).toContain('Director');
    });

    it('si falla la consulta conserva los datos y sin sesión ni siquiera consulta', async () => {
      const sinSesion = useAuthStore();
      await sinSesion.refrescarUsuario();
      expect(authService.me).not.toHaveBeenCalled();

      localStorage.setItem('auth_token', 'token-vigente');
      vi.mocked(authService.me).mockResolvedValueOnce(usuarioPrueba);
      await sinSesion.inicializar();
      vi.mocked(authService.me).mockRejectedValueOnce(new Error('sin red'));

      await sinSesion.refrescarUsuario();

      expect(sinSesion.usuario).toEqual(usuarioPrueba);
    });
  });

  describe('nombreCompleto', () => {
    it('formatea nombre sin apellido materno si este es null', () => {
      const store = useAuthStore();
      store.usuario = {
        ...usuarioPrueba,
        apellidoMaterno: null,
      };

      expect(store.nombreCompleto).toBe('Juan Carlos Pérez');
    });
  });

  describe('debeCambiarPassword y cambiarPasswordInicial', () => {
    it('detecta correctamente si la cuenta requiere cambio de contraseña', () => {
      const store = useAuthStore();
      store.usuario = { ...usuarioPrueba, debeCambiarPassword: true };
      expect(store.debeCambiarPassword).toBe(true);

      store.usuario.debeCambiarPassword = false;
      expect(store.debeCambiarPassword).toBe(false);
    });

    it('llama a authService.cambiarPasswordInicial y actualiza debeCambiarPassword a false', async () => {
      vi.mocked(authService.cambiarPasswordInicial).mockResolvedValueOnce({
        mensaje: 'Contraseña actualizada',
        access_token: 'token-nuevo',
      });
      const store = useAuthStore();
      store.usuario = { ...usuarioPrueba, debeCambiarPassword: true };

      const mensaje = await store.cambiarPasswordInicial('NuevaClaveSegura2026!');

      expect(authService.cambiarPasswordInicial).toHaveBeenCalledWith('NuevaClaveSegura2026!');
      expect(mensaje).toBe('Contraseña actualizada');
      expect(store.debeCambiarPassword).toBe(false);
    });

    it('reemplaza el token de la sesión por el nuevo: el anterior es de antes del cambio y ya no se acepta', async () => {
      vi.mocked(authService.cambiarPasswordInicial).mockResolvedValueOnce({
        mensaje: 'Contraseña actualizada',
        access_token: 'token-nuevo',
      });
      const store = useAuthStore();
      store.token = 'token-viejo';
      localStorage.setItem('auth_token', 'token-viejo');
      store.usuario = { ...usuarioPrueba, debeCambiarPassword: true };

      await store.cambiarPasswordInicial('NuevaClaveSegura2026!');

      expect(store.token).toBe('token-nuevo');
      expect(localStorage.getItem('auth_token')).toBe('token-nuevo');
    });
  });

  describe('guardarToken', () => {
    it('reemplaza el token de la sesión y lo deja en el almacenamiento del navegador', () => {
      const store = useAuthStore();
      store.token = 'token-viejo';
      localStorage.setItem('auth_token', 'token-viejo');

      store.guardarToken('token-nuevo');

      expect(store.token).toBe('token-nuevo');
      expect(localStorage.getItem('auth_token')).toBe('token-nuevo');
    });
  });

  describe('extenderSesion', () => {
    it('pide el token nuevo al servidor y lo guarda en la sesión y en el navegador', async () => {
      vi.mocked(authService.extenderSesion).mockResolvedValueOnce({
        access_token: 'token-extendido',
      });
      const store = useAuthStore();
      store.token = 'token-viejo';

      await store.extenderSesion();

      expect(store.token).toBe('token-extendido');
      expect(localStorage.getItem('auth_token')).toBe('token-extendido');
    });

    it('si el servidor lo rechaza, propaga el error y conserva el token actual', async () => {
      const error = new Error('límite');
      vi.mocked(authService.extenderSesion).mockRejectedValueOnce(error);
      const store = useAuthStore();
      store.token = 'token-viejo';

      await expect(store.extenderSesion()).rejects.toBe(error);

      expect(store.token).toBe('token-viejo');
    });
  });

  describe('cambiarContrasena', () => {
    it('llama al servicio con la actual y la nueva, y devuelve el mensaje', async () => {
      vi.mocked(authService.cambiarContrasena).mockResolvedValueOnce({
        mensaje: 'Contraseña cambiada correctamente',
        access_token: 'token-nuevo',
      });
      const store = useAuthStore();

      const mensaje = await store.cambiarContrasena('ClaveActual2026!', 'ClaveNueva2026!');

      expect(authService.cambiarContrasena).toHaveBeenCalledWith(
        'ClaveActual2026!',
        'ClaveNueva2026!',
      );
      expect(mensaje).toBe('Contraseña cambiada correctamente');
    });

    it('reemplaza el token de la sesión por el nuevo y no toca al usuario: quien cambia su contraseña se queda dentro', async () => {
      vi.mocked(authService.cambiarContrasena).mockResolvedValueOnce({
        mensaje: 'ok',
        access_token: 'token-nuevo',
      });
      const store = useAuthStore();
      store.usuario = usuarioPrueba;
      store.token = 'token-viejo';
      localStorage.setItem('auth_token', 'token-viejo');

      await store.cambiarContrasena('ClaveActual2026!', 'ClaveNueva2026!');

      expect(store.token).toBe('token-nuevo');
      expect(localStorage.getItem('auth_token')).toBe('token-nuevo');
      expect(store.usuario).toEqual(usuarioPrueba);
      expect(store.estaAutenticado).toBe(true);
    });

    it('si el servidor rechaza el cambio, propaga el error y conserva el token actual', async () => {
      const error = new Error('La contraseña actual es incorrecta');
      vi.mocked(authService.cambiarContrasena).mockRejectedValueOnce(error);
      const store = useAuthStore();
      store.usuario = usuarioPrueba;
      store.token = 'token-viejo';
      localStorage.setItem('auth_token', 'token-viejo');

      await expect(store.cambiarContrasena('mala', 'ClaveNueva2026!')).rejects.toBe(error);

      expect(store.token).toBe('token-viejo');
      expect(localStorage.getItem('auth_token')).toBe('token-viejo');
    });
  });

  describe('recuperación de contraseña', () => {
    it('solicitarRecuperacion delega en el servicio y devuelve el mensaje', async () => {
      vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'Revise' });
      const store = useAuthStore();

      const mensaje = await store.solicitarRecuperacion('ana@colegio.edu.pe');

      expect(authService.solicitarRecuperacion).toHaveBeenCalledWith('ana@colegio.edu.pe');
      expect(mensaje).toBe('Revise');
    });

    it('solicitarRecuperacion propaga el error del servicio (por ejemplo, el 429)', async () => {
      const error = new Error('429');
      vi.mocked(authService.solicitarRecuperacion).mockRejectedValueOnce(error);

      await expect(useAuthStore().solicitarRecuperacion('ana@colegio.edu.pe')).rejects.toBe(error);
    });

    it('validarEnlace devuelve si el enlace sirve', async () => {
      vi.mocked(authService.validarEnlaceRestablecimiento).mockResolvedValueOnce({ valido: false });
      const store = useAuthStore();

      const valido = await store.validarEnlace('token-abc');

      expect(authService.validarEnlaceRestablecimiento).toHaveBeenCalledWith('token-abc');
      expect(valido).toBe(false);
    });

    it('restablecerContrasena delega en el servicio y devuelve el mensaje', async () => {
      vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'Listo' });
      const store = useAuthStore();

      const mensaje = await store.restablecerContrasena('token-abc', 'Clave2026!');

      expect(authService.restablecerContrasena).toHaveBeenCalledWith('token-abc', 'Clave2026!');
      expect(mensaje).toBe('Listo');
    });

    it('restablecerContrasena limpia la sesión del navegador si había una: el servidor ya la cerró', async () => {
      vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'Listo' });
      const store = useAuthStore();
      store.usuario = usuarioPrueba;
      store.token = 'token-activo';
      localStorage.setItem('auth_token', 'token-activo');

      await store.restablecerContrasena('token-abc', 'Clave2026!');

      expect(store.token).toBeNull();
      expect(store.usuario).toBeNull();
      expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('restablecerContrasena no toca el almacenamiento si no había sesión en esta pestaña', async () => {
      vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'Listo' });
      localStorage.setItem('auth_token', 'token-de-otra-pestana');

      await useAuthStore().restablecerContrasena('token-abc', 'Clave2026!');

      expect(localStorage.getItem('auth_token')).toBe('token-de-otra-pestana');
    });

    it('restablecerContrasena conserva la sesión si el servidor rechaza el cambio', async () => {
      vi.mocked(authService.restablecerContrasena).mockRejectedValueOnce(new Error('enlace'));
      const store = useAuthStore();
      store.usuario = usuarioPrueba;
      store.token = 'token-activo';

      await expect(store.restablecerContrasena('token-abc', 'Clave2026!')).rejects.toThrow(
        'enlace',
      );

      expect(store.token).toBe('token-activo');
    });
  });
});
