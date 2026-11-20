import { http } from '@/shared/api/http';
import type {
  CambiarEspacioClaseDto,
  ColocarClaseDto,
  ConsultaDisponibilidad,
  ConsultaEspacios,
  LiberarClaseDto,
  SeccionConEstadoHorario,
  VistaDisponibilidad,
  VistaEspacios,
  VistaDocentesCurso,
  VistaHorario,
} from '@/modules/horarios/types/Horario';

const RUTA_SECCIONES = '/horarios/secciones';

/** Lista las secciones de un año (y opcionalmente de un grado) con el estado de su horario. */
async function listarSecciones(
  anioEscolarId: string,
  gradoId?: string,
): Promise<SeccionConEstadoHorario[]> {
  const respuesta = await http.get<SeccionConEstadoHorario[]>(RUTA_SECCIONES, {
    params: { anioEscolarId, gradoId },
  });
  return respuesta.data;
}

/** Obtiene el horario de una sección; `existe` es false si todavía no se creó. */
async function obtener(seccionId: string): Promise<VistaHorario> {
  const respuesta = await http.get<VistaHorario>(`${RUTA_SECCIONES}/${seccionId}`);
  return respuesta.data;
}

/** Crea el horario (borrador) de una sección. */
async function crear(seccionId: string): Promise<VistaHorario> {
  const respuesta = await http.post<VistaHorario>(`${RUTA_SECCIONES}/${seccionId}`);
  return respuesta.data;
}

/** Consulta qué docentes pueden dictar un curso en unas franjas y dónde están ocupados. */
async function consultarDisponibilidad(
  seccionId: string,
  consulta: ConsultaDisponibilidad,
): Promise<VistaDisponibilidad> {
  const respuesta = await http.get<VistaDisponibilidad>(
    `${RUTA_SECCIONES}/${seccionId}/disponibilidad`,
    {
      // El servidor espera las franjas en un solo parámetro, separadas por comas.
      params: {
        componenteId: consulta.componenteId,
        dia: consulta.dia,
        franjaIds: consulta.franjaIds.join(','),
      },
    },
  );
  return respuesta.data;
}

/** Docentes a los que se puede cambiar un curso, con los cruces que tendrían en todas sus clases. */
async function consultarDocentesDeCurso(
  seccionId: string,
  componenteId: string,
): Promise<VistaDocentesCurso> {
  const respuesta = await http.get<VistaDocentesCurso>(
    `${RUTA_SECCIONES}/${seccionId}/cursos/${componenteId}/docentes`,
  );
  return respuesta.data;
}

/** Espacios que se pueden elegir para una clase en unas franjas, y los que no con su motivo. */
async function consultarEspacios(
  seccionId: string,
  consulta: ConsultaEspacios,
): Promise<VistaEspacios> {
  const respuesta = await http.get<VistaEspacios>(`${RUTA_SECCIONES}/${seccionId}/espacios`, {
    // Igual que en la disponibilidad: las franjas viajan en un solo parámetro, separadas por comas.
    params: { dia: consulta.dia, franjaIds: consulta.franjaIds.join(',') },
  });
  return respuesta.data;
}

/** Cambia el espacio propio de las franjas de una clase; con null usa el aula base de la sección. */
async function cambiarEspacioClase(
  seccionId: string,
  dto: CambiarEspacioClaseDto,
): Promise<VistaHorario> {
  const respuesta = await http.patch<VistaHorario>(
    `${RUTA_SECCIONES}/${seccionId}/clases/espacio`,
    dto,
  );
  return respuesta.data;
}

/** Coloca una clase (curso, docente, día y franjas consecutivas) y devuelve el horario. */
async function colocarClase(seccionId: string, dto: ColocarClaseDto): Promise<VistaHorario> {
  const respuesta = await http.put<VistaHorario>(`${RUTA_SECCIONES}/${seccionId}/clases`, dto);
  return respuesta.data;
}

/** Libera las franjas indicadas de un día y devuelve el horario. */
async function liberarClase(seccionId: string, dto: LiberarClaseDto): Promise<VistaHorario> {
  const respuesta = await http.post<VistaHorario>(
    `${RUTA_SECCIONES}/${seccionId}/clases/liberar`,
    dto,
  );
  return respuesta.data;
}

/** Cambia el docente de un curso en todas sus clases de la sección. */
async function reasignarDocente(
  seccionId: string,
  componenteId: string,
  docenteId: string,
): Promise<VistaHorario> {
  const respuesta = await http.patch<VistaHorario>(
    `${RUTA_SECCIONES}/${seccionId}/cursos/${componenteId}/docente`,
    { docenteId },
  );
  return respuesta.data;
}

/** Aprueba el horario; solo procede si está completo y sin cruces. */
async function aprobar(seccionId: string): Promise<VistaHorario> {
  const respuesta = await http.post<VistaHorario>(`${RUTA_SECCIONES}/${seccionId}/aprobacion`);
  return respuesta.data;
}

/** Reabre un horario aprobado: vuelve a borrador para poder editarlo. */
async function reabrir(seccionId: string): Promise<VistaHorario> {
  const respuesta = await http.delete<VistaHorario>(`${RUTA_SECCIONES}/${seccionId}/aprobacion`);
  return respuesta.data;
}

/**
 * Servicio HTTP del armado de horarios. Los errores no se capturan aquí: los maneja quien llama
 * con `useErrorApi`.
 */
export const armadoHorariosService = {
  listarSecciones,
  obtener,
  crear,
  consultarDisponibilidad,
  consultarDocentesDeCurso,
  consultarEspacios,
  cambiarEspacioClase,
  colocarClase,
  liberarClase,
  reasignarDocente,
  aprobar,
  reabrir,
};
