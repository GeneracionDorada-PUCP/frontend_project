import { http } from '@/shared/api/http';
import type { LoginRequest, LoginResponse, Usuario } from '@/modules/auth/types/Auth';

/**
 * Envia las credenciales de acceso al backend para iniciar sesion y obtener el token JWT.
 * Los errores no se capturan aqui para permitir que el store o componente los procese
 * con el composable `useErrorApi`.
 *
 * @param dto - Credenciales del usuario (correo de acceso y contrasena).
 * @returns Promesa con el token de acceso y los datos del usuario autenticado.
 */
async function login(dto: LoginRequest): Promise<LoginResponse> {
  const respuesta = await http.post<LoginResponse>('/auth/login', dto);
  return respuesta.data;
}

/**
 * Consulta los datos del usuario correspondiente a la sesion actual utilizando el token
 * configurado en el interceptor de Axios.
 *
 * @returns Promesa con los datos del perfil del usuario autenticado.
 */
async function me(): Promise<Usuario> {
  const respuesta = await http.get<Usuario>('/auth/me');
  return respuesta.data;
}

/**
 * Solicita al servidor invalidar la sesion activa.
 * Se delega el manejo de excepciones al llamador para decidir la estrategia de limpieza.
 */
async function logout(): Promise<void> {
  await http.post<void>('/auth/logout');
}

/**
 * Envía la nueva contraseña para activar una cuenta en primer acceso.
 *
 * @param nuevaContrasena - Nueva contraseña segura definida por el usuario.
 * @returns Promesa con el mensaje de confirmación y el token nuevo: el anterior es de antes del cambio
 * de contraseña y el servidor ya no lo acepta.
 */
async function cambiarPasswordInicial(
  nuevaContrasena: string,
): Promise<{ mensaje: string; access_token: string }> {
  const respuesta = await http.post<{ mensaje: string; access_token: string }>(
    '/auth/cambiar-password-inicial',
    { nuevaContrasena },
  );
  return respuesta.data;
}

/**
 * Cambia la contraseña de la sesión abierta, comprobando la actual. El servidor cierra las demás sesiones
 * de la cuenta y entrega un token nuevo para esta: el anterior es de antes del cambio y ya no se acepta.
 *
 * @param contrasenaActual - Contraseña con la que la persona accede hoy.
 * @param nuevaContrasena - Contraseña nueva que cumple la política del sistema.
 * @returns Promesa con el mensaje de confirmación y el token que reemplaza al actual.
 */
async function cambiarContrasena(
  contrasenaActual: string,
  nuevaContrasena: string,
): Promise<{ mensaje: string; access_token: string }> {
  const respuesta = await http.post<{ mensaje: string; access_token: string }>(
    '/auth/cambiar-contrasena',
    { contrasenaActual, nuevaContrasena },
  );
  return respuesta.data;
}

/**
 * Pide al servidor un token nuevo para la sesión en curso (solo se permite una vez por sesión).
 *
 * @returns Promesa con el token que reemplaza al actual.
 */
async function extenderSesion(): Promise<{ access_token: string }> {
  const respuesta = await http.post<{ access_token: string }>('/auth/extender-sesion');
  return respuesta.data;
}

/**
 * Pide que se envíe un enlace para restablecer la contraseña. La respuesta es la misma exista o no la
 * cuenta, para no revelar qué correos están registrados.
 *
 * @param correoAcceso - Correo de acceso de la cuenta.
 * @returns Promesa con el aviso que se muestra al usuario.
 */
async function solicitarRecuperacion(correoAcceso: string): Promise<{ mensaje: string }> {
  const respuesta = await http.post<{ mensaje: string }>('/auth/recuperar-contrasena', {
    correoAcceso,
  });
  return respuesta.data;
}

/**
 * Consulta si el enlace de restablecimiento sigue siendo utilizable, sin consumirlo.
 *
 * @param token - Token que viaja en el enlace del correo.
 * @returns Promesa con `valido: true` si el enlace sirve.
 */
async function validarEnlaceRestablecimiento(token: string): Promise<{ valido: boolean }> {
  const respuesta = await http.post<{ valido: boolean }>('/auth/restablecer-contrasena/validar', {
    token,
  });
  return respuesta.data;
}

/**
 * Cambia la contraseña con el enlace recibido por correo. El servidor consume el enlace y cierra las
 * demás sesiones de la cuenta.
 *
 * @param token - Token que viaja en el enlace del correo.
 * @param nuevaContrasena - Contraseña nueva que cumple la política del sistema.
 * @returns Promesa con el mensaje de confirmación.
 */
async function restablecerContrasena(
  token: string,
  nuevaContrasena: string,
): Promise<{ mensaje: string }> {
  const respuesta = await http.post<{ mensaje: string }>('/auth/restablecer-contrasena', {
    token,
    nuevaContrasena,
  });
  return respuesta.data;
}

/**
 * Servicio encargado de la comunicacion HTTP con los endpoints del modulo de autenticacion.
 */
export const authService = {
  solicitarRecuperacion,
  validarEnlaceRestablecimiento,
  restablecerContrasena,
  login,
  me,
  logout,
  cambiarPasswordInicial,
  cambiarContrasena,
  extenderSesion,
};
