import { http } from '@/shared/api/http';
import type {
  CambioEntrada,
  DiaDeAsistencia,
  RegistroEntrada,
} from '@/modules/asistencia/types/Asistencia';

/**
 * Consulta la asistencia de la sección del tutor en una fecha (`AAAA-MM-DD`). Sin fecha, el
 * servidor responde con el día de hoy en Lima.
 */
async function consultar(fecha?: string): Promise<DiaDeAsistencia> {
  const respuesta = await http.get<DiaDeAsistencia>(
    '/asistencia/mi-seccion',
    fecha ? { params: { fecha } } : undefined,
  );
  return respuesta.data;
}

/** Registra la asistencia de hoy de toda la sección; si ya existe, el servidor responde 409. */
async function registrarHoy(registros: RegistroEntrada[]): Promise<DiaDeAsistencia> {
  const respuesta = await http.post<DiaDeAsistencia>('/asistencia/mi-seccion/hoy', { registros });
  return respuesta.data;
}

/** Corrige solo los alumnos indicados del registro de hoy y devuelve el día completo. */
async function corregirHoy(cambios: CambioEntrada[]): Promise<DiaDeAsistencia> {
  const respuesta = await http.patch<DiaDeAsistencia>('/asistencia/mi-seccion/hoy', { cambios });
  return respuesta.data;
}

/** Acceso a la API de asistencia diaria de la sección del tutor. */
export const asistenciaService = { consultar, registrarHoy, corregirHoy };
