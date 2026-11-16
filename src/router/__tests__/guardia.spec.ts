import { beforeEach, describe, expect, it, vi } from 'vitest';

const sesion = vi.hoisted(() => ({
  estaAutenticado: false,
  debeCambiarPassword: false,
  roles: [] as string[],
  inicializar: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}));

vi.mock('@/modules/auth/stores/authStore', () => ({ useAuthStore: () => sesion }));

import router from '../index';

type Estado = 'anonimo' | 'con-sesion' | 'clave-pendiente';

function ponerSesion(estado: Estado, roles: string[] = []): void {
  sesion.estaAutenticado = estado !== 'anonimo';
  sesion.debeCambiarPassword = estado === 'clave-pendiente';
  sesion.roles = roles;
}

/** Navega con la sesión dada y devuelve dónde termina el guard dejando al usuario. */
async function irA(
  ruta: string,
  estado: Estado,
  roles: string[] = [],
): Promise<{ nombre: string; redirigir: unknown }> {
  ponerSesion(estado, roles);
  await router.push(ruta);
  return {
    nombre: String(router.currentRoute.value.name),
    redirigir: router.currentRoute.value.query.redirigir,
  };
}

describe('guard de navegación', () => {
  beforeEach(async () => {
    // Se parte siempre de una pantalla pública que ninguna prueba visita: así cada navegación corre el guard.
    ponerSesion('anonimo');
    await router.push('/__reinicio__');
  });

  it.each([
    ['/login', 'login'],
    ['/no-autorizado', 'no-autorizado'],
    ['/ruta-que-no-existe', 'no-encontrado'],
  ])('sin sesión deja entrar a la ruta pública %s', async (ruta, nombre) => {
    expect((await irA(ruta, 'anonimo')).nombre).toBe(nombre);
  });

  it.each(['/inicio', '/primer-acceso', '/tutor/asistencia?semana=2'])(
    'sin sesión manda a %s al login recordando a dónde iba',
    async (ruta) => {
      const destino = await irA(ruta, 'anonimo');

      expect(destino.nombre).toBe('login');
      expect(destino.redirigir).toBe(ruta);
    },
  );

  it.each(['/login', '/', '/primer-acceso'])(
    'con sesión y sin clave pendiente, %s lleva al inicio',
    async (ruta) => {
      expect((await irA(ruta, 'con-sesion')).nombre).toBe('inicio');
    },
  );

  it('con sesión y sin clave pendiente, una ruta sin roles pasa', async () => {
    expect((await irA('/inicio', 'con-sesion')).nombre).toBe('inicio');
  });

  it('una ruta con roles pasa si el usuario tiene al menos uno de ellos', async () => {
    expect((await irA('/tutor/asistencia', 'con-sesion', ['Docente', 'Tutor'])).nombre).toBe(
      'tutor-asistencia',
    );
  });

  it.each([[['Docente']], [[]]])(
    'una ruta con roles lleva a no-autorizado si el usuario tiene %j',
    async (roles) => {
      expect((await irA('/tutor/asistencia', 'con-sesion', roles)).nombre).toBe('no-autorizado');
    },
  );

  it('una ruta pública se muestra aun con sesión (no-autorizado)', async () => {
    expect((await irA('/no-autorizado', 'con-sesion')).nombre).toBe('no-autorizado');
  });

  it.each(['/login', '/', '/inicio', '/tutor/asistencia'])(
    'con la clave pendiente, %s lleva a primer-acceso',
    async (ruta) => {
      expect((await irA(ruta, 'clave-pendiente', ['Tutor'])).nombre).toBe('primer-acceso');
    },
  );

  it('con la clave pendiente, primer-acceso se muestra', async () => {
    expect((await irA('/primer-acceso', 'clave-pendiente')).nombre).toBe('primer-acceso');
  });

  it('con la clave pendiente, una ruta pública se muestra', async () => {
    expect((await irA('/no-autorizado', 'clave-pendiente')).nombre).toBe('no-autorizado');
  });

  it('sin sesión deja entrar a recuperar-contrasena y a restablecer-contrasena', async () => {
    expect((await irA('/recuperar-contrasena', 'anonimo')).nombre).toBe('recuperar-contrasena');
    expect((await irA('/restablecer-contrasena?token=abc', 'anonimo')).nombre).toBe(
      'restablecer-contrasena',
    );
  });

  it('con sesión, recuperar-contrasena cuenta como pantalla de entrada y lleva al inicio', async () => {
    expect((await irA('/recuperar-contrasena', 'con-sesion')).nombre).toBe('inicio');
  });

  it('con la clave pendiente, recuperar-contrasena lleva a primer-acceso', async () => {
    expect((await irA('/recuperar-contrasena', 'clave-pendiente')).nombre).toBe('primer-acceso');
  });

  it.each(['con-sesion', 'clave-pendiente'] as const)(
    'con %s, restablecer-contrasena se muestra: el enlace del correo debe poder abrirse',
    async (estado) => {
      const destino = await irA('/restablecer-contrasena?token=abc', estado);

      expect(destino.nombre).toBe('restablecer-contrasena');
    },
  );

  it('sin sesión, la página de cambiar contraseña lleva al login recordando a dónde iba', async () => {
    const destino = await irA('/mi-perfil/cambiar-contrasena', 'anonimo');

    expect(destino.nombre).toBe('login');
    expect(destino.redirigir).toBe('/mi-perfil/cambiar-contrasena');
  });

  it.each([['Docente'], ['Tutor'], ['Apoderado']])(
    'con sesión de %s, la página de cambiar contraseña se muestra',
    async (rol) => {
      expect((await irA('/mi-perfil/cambiar-contrasena', 'con-sesion', [rol])).nombre).toBe(
        'cambiar-contrasena',
      );
    },
  );

  it('con la clave pendiente, la página de cambiar contraseña lleva a primer-acceso', async () => {
    expect((await irA('/mi-perfil/cambiar-contrasena', 'clave-pendiente')).nombre).toBe(
      'primer-acceso',
    );
  });

  it('carga la sesión guardada una sola vez, antes de la primera decisión', () => {
    expect(sesion.inicializar).toHaveBeenCalledTimes(1);
  });
});
