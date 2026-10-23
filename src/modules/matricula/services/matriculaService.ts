import { http } from '@/shared/api/http';
import type {
  DocumentoMatricula,
  FiltroListado,
  FilaProceso,
  ListadoProceso,
  Matricula,
  ResultadoMatricula,
  ResumenProceso,
  RevisionSolicitud,
  SeccionVacantes,
  TarifasAnioEscolar,
} from '@/modules/matricula/types/Matricula';

/** Años escolares que admiten matrícula, con sus tarifas vigentes. */
async function listarAniosMatriculables(): Promise<TarifasAnioEscolar[]> {
  const respuesta = await http.get<TarifasAnioEscolar[]>('/matriculas/anios-escolares');
  return respuesta.data;
}

/** Secciones de un año (y opcionalmente de un grado) con sus vacantes. */
async function listarSeccionesConVacantes(
  anioEscolarId: string,
  gradoId?: string,
): Promise<SeccionVacantes[]> {
  const respuesta = await http.get<SeccionVacantes[]>('/matriculas/secciones-vacantes', {
    params: { anioEscolarId, gradoId },
  });
  return respuesta.data;
}

/** Indicadores del proceso de matrícula del año. */
async function obtenerResumen(anioEscolarId?: string): Promise<ResumenProceso> {
  const respuesta = await http.get<ResumenProceso>('/matriculas/gestion/resumen', {
    params: { anioEscolarId: anioEscolarId || undefined },
  });
  return respuesta.data;
}

/** Fichas enviadas por las familias pendientes de validación (de la más antigua a la reciente). */
async function listarPendientes(anioEscolarId?: string, gradoId?: string): Promise<FilaProceso[]> {
  const respuesta = await http.get<FilaProceso[]>('/matriculas/gestion/pendientes', {
    params: { anioEscolarId: anioEscolarId || undefined, gradoId: gradoId || undefined },
  });
  return respuesta.data;
}

/** Listado completo del proceso con filtros y paginación. */
async function listarProceso(filtro: FiltroListado): Promise<ListadoProceso> {
  const respuesta = await http.get<ListadoProceso>('/matriculas/gestion/listado', {
    params: {
      anioEscolarId: filtro.anioEscolarId || undefined,
      buscar: filtro.buscar?.trim() || undefined,
      gradoId: filtro.gradoId || undefined,
      estado: filtro.estado || undefined,
      pagina: filtro.pagina,
      tamanoPagina: filtro.tamanoPagina,
    },
  });
  return respuesta.data;
}

/** Ficha enviada por la familia preparada para la revisión. */
async function obtenerRevision(matriculaId: string): Promise<RevisionSolicitud> {
  const respuesta = await http.get<RevisionSolicitud>(`/matriculas/${matriculaId}/revision`);
  return respuesta.data;
}

/** Aprueba la ficha y emite la orden de pago (AD-H01, AD-H02, AD-H04). */
async function aprobar(
  matriculaId: string,
  datos: { seccionGradoAnioId: string; porcentajeDescuento: number },
): Promise<RevisionSolicitud> {
  const respuesta = await http.post<RevisionSolicitud>(`/matriculas/${matriculaId}/aprobar`, datos);
  return respuesta.data;
}

/** Devuelve la ficha a la familia con una observación. */
async function observar(matriculaId: string, observacion: string): Promise<RevisionSolicitud> {
  const respuesta = await http.post<RevisionSolicitud>(`/matriculas/${matriculaId}/observar`, {
    observacion,
  });
  return respuesta.data;
}

/** Matrícula con su compromiso de pago (cuota de matrícula y pensiones). */
async function obtener(id: string): Promise<Matricula> {
  const respuesta = await http.get<Matricula>(`/matriculas/${id}`);
  return respuesta.data;
}

/** AD-H04: registra un nuevo porcentaje de descuento y recalcula los cobros pendientes. */
async function actualizarDescuento(
  id: string,
  porcentajeDescuento: number,
): Promise<ResultadoMatricula> {
  const respuesta = await http.patch<ResultadoMatricula>(`/matriculas/${id}/descuento`, {
    porcentajeDescuento,
  });
  return respuesta.data;
}

/** Descarga un PDF con el token de la sesión (un enlace directo no llevaría el token). */
async function descargarDocumento(id: string, documento: DocumentoMatricula): Promise<Blob> {
  const respuesta = await http.get<Blob>(
    `/matriculas/${id}/documentos/${encodeURIComponent(documento.nombre)}`,
    { responseType: 'blob' },
  );
  return respuesta.data;
}


// 1. Agregar el tipo de datos que se enviará desde el formulario del Admin
export interface DatosRegistroEstudianteAdmin {
  dniEstudiante: string;
  nombresEstudiante: string;
  apellidoPaternoEstudiante: string;
  apellidoMaternoEstudiante?: string;
  fechaNacimientoEstudiante: string;
  generoEstudiante?: string;
  gradoId: string;
  anioEscolarId: string;

  // Datos del Apoderado para generar su cuenta
  dniApoderado: string;
  nombresApoderado: string;
  apellidoPaternoApoderado: string;
  apellidoMaternoApoderado?: string;
  fechaNacimientoApoderado: string;
  correoApoderado: string;
  telefonoApoderado?: string;
  parentesco: string;
};

/**
 * Permite al Administrador registrar a un estudiante nuevo.
 * En el Backend esto crea: Persona, Estudiante, Apoderado, Matrícula Pendiente
 * y genera automáticamente las credenciales de acceso para el Apoderado.
 */
export interface RespuestaRegistroEstudiante {
  mensaje: string;
  estudianteId: string;
  credenciales?: {
    correo: string;
    contrasenaTemporal: string;
  };
}

async function registrarEstudianteAdmin(
  datos: DatosRegistroEstudianteAdmin
): Promise<RespuestaRegistroEstudiante> {
  const respuesta = await http.post<RespuestaRegistroEstudiante>(
    '/matriculas/gestion/registrar-estudiante',
    datos
  );
  return respuesta.data;
}
// 1. Interfaz para la respuesta de apoderados
export interface ApoderadoResultadoBusqueda {
  apoderadoId: string;
  personaId: string;
  dni: string;
  nombreCompleto: string;
  correo: string;
  telefono: string;
}

// 2. Función de búsqueda
async function buscarApoderados(
  query: string,
): Promise<ApoderadoResultadoBusqueda[]> {
  const respuesta = await http.get<ApoderadoResultadoBusqueda[]>(
    '/matriculas/gestion/apoderados/buscar',
    {
      params: { q: query },
    },
  );
  return respuesta.data;
}
// 2. Exportar la nueva función dentro del objeto matriculaService
export const matriculaService = {
  listarAniosMatriculables,
  listarSeccionesConVacantes,
  obtenerResumen,
  listarPendientes,
  listarProceso,
  obtenerRevision,
  aprobar,
  observar,
  obtener,
  actualizarDescuento,
  descargarDocumento,
  registrarEstudianteAdmin,
  buscarApoderados,
};