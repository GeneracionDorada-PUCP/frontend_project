import { http } from '@/shared/api/http';

/**
 * Datos completos del perfil del usuario autenticado (TR-H14 y TR-H17).
 */
export interface PerfilUsuario {
  id: string;
  personaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  dni: string;
  fechaNacimiento: string;
  genero: string | null;
  correoAcceso: string;
  roles: string[];
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
}

/**
 * Carga útil permitida para modificar los datos de contacto del perfil propio (TR-H17).
 */
export interface ActualizarPerfilPayload {
  telefono?: string | null;
  correo?: string | null;
  direccion?: string | null;
}

/**
 * Consulta los datos del perfil correspondientes a la sesión actual (TR-H14).
 */
export async function obtenerMiPerfil(): Promise<PerfilUsuario> {
  const { data } = await http.get<PerfilUsuario>('/personas/mi-perfil');
  return data;
}

/**
 * Actualiza los datos de contacto (teléfono, correo personal y dirección) del perfil propio (TR-H17).
 */
export async function actualizarMiPerfil(
  payload: ActualizarPerfilPayload,
): Promise<PerfilUsuario> {
  const { data } = await http.patch<PerfilUsuario>('/personas/mi-perfil', payload);
  return data;
}

export const perfilService = {
  obtenerMiPerfil,
  actualizarMiPerfil,
};

