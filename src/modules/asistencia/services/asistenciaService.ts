import { http } from '@/shared/api/http';
import type {
  ArchivoReporte,
  CambioEntrada,
  DiaDeAsistencia,
  RegistroEntrada,
  ReporteDeAsistencia,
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

/**
 * Consulta el reporte de la sección del tutor. Sin periodo, el servidor usa el periodo en curso; con
 * `ID_PERIODO_ANIO` acumula todo el año.
 */
async function obtenerReporte(periodoId?: string): Promise<ReporteDeAsistencia> {
  const respuesta = await http.get<ReporteDeAsistencia>(
    '/asistencia/mi-seccion/reporte',
    periodoId ? { params: { periodoId } } : undefined,
  );
  return respuesta.data;
}

const NOMBRE_ARCHIVO_POR_DEFECTO = 'reporte-asistencia.xlsx';

/** Descarga el Excel del reporte con el token de la sesión (un enlace directo no llevaría el token). */
async function exportarReporte(periodoId: string): Promise<ArchivoReporte> {
  const respuesta = await http.get<Blob>('/asistencia/mi-seccion/reporte/excel', {
    params: { periodoId },
    responseType: 'blob',
  });
  const disposicion = String(respuesta.headers?.['content-disposition'] ?? '');
  const nombre = /filename="([^"]+)"/.exec(disposicion)?.[1];
  return { blob: respuesta.data, nombreArchivo: nombre ?? NOMBRE_ARCHIVO_POR_DEFECTO };
}

/** Acceso a la API de asistencia diaria y del reporte de la sección del tutor. */
export const asistenciaService = {
  consultar,
  registrarHoy,
  corregirHoy,
  obtenerReporte,
  exportarReporte,
};
