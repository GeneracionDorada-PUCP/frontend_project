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
 * @returns Promesa con el mensaje de confirmación del backend.
 */
async function cambiarPasswordInicial(
  nuevaContrasena: string,
): Promise<{ mensaje: string }> {
  const respuesta = await http.post<{ mensaje: string }>(
    '/auth/cambiar-password-inicial',
    {
      nuevaContrasena,
    },
  );
  return respuesta.data;
}

/**
 * Servicio encargado de la comunicacion HTTP con los endpoints del modulo de autenticacion.
 */
export const authService = {
  login,
  me,
  logout,
  cambiarPasswordInicial,
};
