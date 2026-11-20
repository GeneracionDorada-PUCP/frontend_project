import axios from 'axios';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { authService } from '@/modules/auth/services/authService';
import type { Usuario } from '@/modules/auth/types/Auth';

const CLAVE_STORAGE_TOKEN = 'auth_token';

/**
 * Jerarquía de roles, del de mayor alcance al de menor. Sirve para elegir el rol principal de una
 * cuenta con varios roles sin depender del orden en que el servidor los devuelve.
 */
const JERARQUIA_ROLES = [
  'Director',
  'Administrador',
  'Tutor',
  'Docente',
  'Apoderado',
  'Estudiante',
];

/**
 * Store de Pinia para la gestion del estado global de autenticacion y sesion del usuario.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useAuthStore = defineStore('auth', () => {
  const usuario = ref<Usuario | null>(null);
  const token = ref<string | null>(null);

  /** Indica si existe una sesion activa y validada en el cliente. */
  const estaAutenticado = computed<boolean>(() => {
    return token.value !== null && usuario.value !== null;
  });

  /** Indica si la cuenta requiere cambio de contraseña antes de navegar por el sistema. */
  const debeCambiarPassword = computed<boolean>(() => {
    return usuario.value?.debeCambiarPassword === true;
  });

  /** Lista de roles con los que cuenta el usuario actual en el sistema. */
  const roles = computed<string[]>(() => {
    return usuario.value?.roles ?? [];
  });

  /**
   * Rol primario para determinar vistas por defecto o jerarquia principal: el de mayor jerarquía
   * entre los de la cuenta. Un rol que no está en la jerarquía queda después de los conocidos.
   */
  const rolPrincipal = computed<string | null>(() => {
    const posicion = (rol: string): number => {
      const indice = JERARQUIA_ROLES.indexOf(rol);
      return indice === -1 ? JERARQUIA_ROLES.length : indice;
    };
    const ordenados = [...roles.value].sort((a, b) => posicion(a) - posicion(b));
    return ordenados[0] ?? null;
  });

  /** Nombre completo formal unificando nombres y apellidos disponibles. */
  const nombreCompleto = computed<string>(() => {
    if (!usuario.value) {
      return '';
    }
    const { nombres, apellidoPaterno, apellidoMaterno } = usuario.value;
    return apellidoMaterno
      ? `${nombres} ${apellidoPaterno} ${apellidoMaterno}`
      : `${nombres} ${apellidoPaterno}`;
  });

  /**
   * Ejecuta la autenticacion contra el backend y persiste el token para mantener la sesion.
   * Los errores se propagan sin captura para que la vista los traduzca con `useErrorApi`.
   */
  async function login(correoAcceso: string, contrasena: string): Promise<void> {
    const respuesta = await authService.login({ correoAcceso, contrasena });

    token.value = respuesta.access_token;
    localStorage.setItem(CLAVE_STORAGE_TOKEN, respuesta.access_token);
    usuario.value = respuesta.usuario;
  }

  /**
   * Restablece el estado reactivo del store y elimina el token del almacenamiento persistente.
   *
   * @param tokenInvalido el token que rechazó el servidor; si se indica, el del almacenamiento solo se
   * borra cuando es ese mismo
   */
  function limpiarSesion(tokenInvalido?: string): void {
    usuario.value = null;
    token.value = null;
    // Las pestañas comparten el almacenamiento: si otra pestaña ya guardó un token distinto del que
    // falló (por ejemplo, otra cuenta), ese token no es de esta sesión y no se borra.
    if (
      tokenInvalido === undefined ||
      localStorage.getItem(CLAVE_STORAGE_TOKEN) === tokenInvalido
    ) {
      localStorage.removeItem(CLAVE_STORAGE_TOKEN);
    }
  }

  /** Reemplaza el token de la sesión por el que entregó el servidor al extenderla. */
  function guardarToken(nuevoToken: string): void {
    token.value = nuevoToken;
    localStorage.setItem(CLAVE_STORAGE_TOKEN, nuevoToken);
  }

  /** Pide al servidor alargar la sesión y guarda el token nuevo; los errores los traduce la vista. */
  async function extenderSesion(): Promise<void> {
    const { access_token: nuevoToken } = await authService.extenderSesion();
    guardarToken(nuevoToken);
  }

  /**
   * Solicita el cierre de sesion al servidor y limpia el estado local independientemente
   * de si la peticion remota tuvo exito o fallo de red.
   */
  async function logout(): Promise<void> {
    try {
      await authService.logout();
    } catch {
      // Se ignora cualquier fallo de red para garantizar que el cliente cierre sesion local
      // y no quede en un estado inconsistente si el servidor no responde.
    } finally {
      limpiarSesion();
    }
  }

  /**
   * Recupera el token guardado en el navegador e hidrata los datos del usuario desde la API.
   * Si el token expiro (401), se purga la sesion para evitar accesos no autorizados.
   */
  async function inicializar(): Promise<void> {
    const tokenAlmacenado = localStorage.getItem(CLAVE_STORAGE_TOKEN);
    if (!tokenAlmacenado) {
      return;
    }

    token.value = tokenAlmacenado;

    try {
      usuario.value = await authService.me();
    } catch (error: unknown) {
      // Si el backend rechaza el token por vencimiento o invalidez, se descarta localmente.
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        limpiarSesion();
      }
    }
  }

  /**
   * Vuelve a pedir los datos del usuario para enterarse de un cambio de roles sin recargar la página. Es silencioso:
   * no toca nada si los roles no cambiaron y un fallo de red se ignora (la sesión vencida la descarta el interceptor).
   */
  async function refrescarUsuario(): Promise<void> {
    if (token.value === null) {
      return;
    }
    try {
      const actual = await authService.me();
      const iguales =
        actual.roles.length === roles.value.length &&
        actual.roles.every((rol) => roles.value.includes(rol));
      if (!iguales) {
        usuario.value = actual;
      }
    } catch {
      // Sin red o con el servidor caído se conservan los datos que ya se tienen.
    }
  }

  /**
   * Cambia la contraseña inicial del usuario autenticado y marca la cuenta como activa. El token con el
   * que inició sesión es anterior al cambio y el servidor ya no lo acepta: se reemplaza por el nuevo.
   */
  async function cambiarPasswordInicial(nuevaContrasena: string): Promise<string> {
    const respuesta = await authService.cambiarPasswordInicial(nuevaContrasena);
    guardarToken(respuesta.access_token);
    if (usuario.value) {
      usuario.value.debeCambiarPassword = false;
    }
    return respuesta.mensaje;
  }

  /**
   * Cambia la contraseña de la sesión abierta. El servidor cierra las demás sesiones y entrega un token
   * nuevo para esta, que reemplaza al guardado: así la persona que cambia su contraseña no queda fuera.
   * Los errores se propagan sin captura para que la vista los traduzca con `useErrorApi`.
   */
  async function cambiarContrasena(
    contrasenaActual: string,
    nuevaContrasena: string,
  ): Promise<string> {
    const respuesta = await authService.cambiarContrasena(contrasenaActual, nuevaContrasena);
    guardarToken(respuesta.access_token);
    return respuesta.mensaje;
  }

  /** Pide el enlace de restablecimiento; el aviso es el mismo exista o no la cuenta. */
  async function solicitarRecuperacion(correoAcceso: string): Promise<string> {
    const { mensaje } = await authService.solicitarRecuperacion(correoAcceso);
    return mensaje;
  }

  /** Indica si el enlace de restablecimiento sigue siendo utilizable. */
  async function validarEnlace(tokenEnlace: string): Promise<boolean> {
    const { valido } = await authService.validarEnlaceRestablecimiento(tokenEnlace);
    return valido;
  }

  /**
   * Cambia la contraseña con el enlace del correo. El servidor cierra las sesiones de la cuenta, así que
   * si este navegador tenía una abierta se descarta aquí también.
   */
  async function restablecerContrasena(
    tokenEnlace: string,
    nuevaContrasena: string,
  ): Promise<string> {
    const { mensaje } = await authService.restablecerContrasena(tokenEnlace, nuevaContrasena);
    if (token.value !== null) {
      limpiarSesion();
    }
    return mensaje;
  }

  return {
    solicitarRecuperacion,
    validarEnlace,
    restablecerContrasena,
    usuario,
    token,
    estaAutenticado,
    debeCambiarPassword,
    roles,
    refrescarUsuario,
    rolPrincipal,
    nombreCompleto,
    login,
    logout,
    limpiarSesion,
    guardarToken,
    extenderSesion,
    inicializar,
    cambiarPasswordInicial,
    cambiarContrasena,
  };
});
