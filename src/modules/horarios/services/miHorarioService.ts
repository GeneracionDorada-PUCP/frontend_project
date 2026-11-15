import { http } from '@/shared/api/http';
import type { VistaMiHorario } from '@/modules/horarios/types/MiHorario';

/**
 * Pide la semana de clases del docente con sesión, solo con horarios aprobados. Sin año, el servidor
 * elige el activo. Los errores los decide quien llama (el store los convierte en un mensaje).
 *
 * @param anioEscolarId - Año escolar a consultar; opcional.
 * @returns Promesa con la semana del docente.
 */
export async function obtenerMiHorario(anioEscolarId?: string): Promise<VistaMiHorario> {
  const respuesta = await http.get<VistaMiHorario>('/horarios/mi-horario', {
    params: { anioEscolarId },
  });
  return respuesta.data;
}
