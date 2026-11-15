import { http } from '@/shared/api/http';

/**
 * Pide el nombre de la institución al endpoint público: se usa en el Home y el inicio de sesión,
 * donde todavía no hay una sesión. Los errores los decide quien llama (el store usa un respaldo).
 *
 * @returns Promesa con el nombre de la institución registrada en la base de datos.
 */
export async function obtenerNombreInstitucion(): Promise<string> {
  const respuesta = await http.get<{ nombre: string }>('/publico/institucion');
  return respuesta.data.nombre;
}
