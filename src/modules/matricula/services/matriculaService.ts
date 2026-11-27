import { http } from '@/shared/api/http';
import type {
  ContinuidadIniciada,
  MatriculaIniciada,
  SituacionMatriculaEstudiante,
  DocumentoMatricula,
  FiltroListado,
  FilaProceso,
  ListadoProceso,
  Matricula,
  ResultadoMatricula,
  ResultadoRetiro,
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
      seccionGradoAnioId: filtro.seccionGradoAnioId || undefined,
      estado: filtro.estado || undefined,
      origen: filtro.origen || undefined,
      etapaContinuidad: filtro.etapaContinuidad || undefined,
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
  datos: { seccionGradoAnioId: string; porcentajeDescuento: number; motivoDescuento?: string },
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
  motivoDescuento?: string,
): Promise<ResultadoMatricula> {
  const respuesta = await http.patch<ResultadoMatricula>(`/matriculas/${id}/descuento`, {
    porcentajeDescuento,
    motivoDescuento,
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

export interface DatosRegistroEstudianteAdmin {
  dniEstudiante: string;
  nombresEstudiante: string;
  apellidoPaternoEstudiante: string;
  apellidoMaternoEstudiante?: string;
  fechaNacimientoEstudiante: string;
  generoEstudiante?: string;
  gradoId: string;
  anioEscolarId: string;

  dniApoderado: string;
  nombresApoderado: string;
  apellidoPaternoApoderado: string;
  apellidoMaternoApoderado?: string;
  fechaNacimientoApoderado: string;
  correoApoderado: string;
  telefonoApoderado?: string;
  parentesco: string;
}

export interface RespuestaRegistroEstudiante {
  mensaje: string;
  estudianteId: string;
  credenciales?: {
    correo: string;
    contrasenaTemporal: string;
  };
}

async function registrarEstudianteAdmin(
  datos: DatosRegistroEstudianteAdmin,
): Promise<RespuestaRegistroEstudiante> {
  const respuesta = await http.post<RespuestaRegistroEstudiante>(
    '/matriculas/gestion/registrar-estudiante',
    datos,
  );
  return respuesta.data;
}

export interface ApoderadoResultadoBusqueda {
  apoderadoId: string;
  personaId: string;
  dni: string;
  nombreCompleto: string;
  correo: string;
  telefono: string;
}

async function buscarApoderados(query: string): Promise<ApoderadoResultadoBusqueda[]> {
  const respuesta = await http.get<ApoderadoResultadoBusqueda[]>(
    '/matriculas/gestion/apoderados/buscar',
    {
      params: { q: query },
    },
  );
  return respuesta.data;
}

/** AD-H01: el administrador inicia la matrícula por continuidad de un estudiante. */
async function iniciarContinuidad(
  estudianteId: string,
  anioEscolarId: string,
): Promise<ContinuidadIniciada> {
  const respuesta = await http.post<ContinuidadIniciada>('/matriculas/gestion/continuidad', {
    estudianteId,
    anioEscolarId,
  });
  return respuesta.data;
}

/** Registra el retiro del estudiante para que no continúe al año siguiente. */
async function registrarRetiro(
  matriculaId: string,
  datos: { fechaRetiro: string; motivo: string },
): Promise<ResultadoRetiro> {
  const respuesta = await http.post<ResultadoRetiro>(`/matriculas/${matriculaId}/retiro`, datos);
  return respuesta.data;
}

/** Revierte un retiro registrado por error. */
async function revertirRetiro(matriculaId: string): Promise<ResultadoRetiro> {
  const respuesta = await http.post<ResultadoRetiro>(`/matriculas/${matriculaId}/retiro/revertir`);
  return respuesta.data;
}

/** Modificación masiva de porcentajes de descuento (PATCH /matriculas/descuentos-masivos). */
async function actualizarDescuentosMasivos(
  items: { matricula_id: string; porcentaje_descuento: number; motivoDescuento?: string }[],
): Promise<{ actualizados: number }> {
  const respuesta = await http.patch<{ actualizados: number }>(
    '/matriculas/descuentos-masivos',
    items,
  );
  return respuesta.data;
}

/** Confirma descuentos y genera órdenes de pago pasando a PENDIENTE_PAGO (POST /matriculas/aprobar-descuentos). */
async function aprobarDescuentos(anioEscolarId?: string): Promise<{ procesados: number }> {
  const respuesta = await http.post<{ procesados: number }>('/matriculas/aprobar-descuentos', {
    anioEscolarId: anioEscolarId || undefined,
  });
  return respuesta.data;
}

/** Aprueba la ficha modificada en PENDIENTE_VALIDACION_FICHA (PATCH /matriculas/:id/aprobar-ficha). */
async function aprobarFicha(matriculaId: string): Promise<{ exito: boolean; mensaje?: string }> {
  const respuesta = await http.patch<{ exito: boolean; mensaje?: string }>(
    `/matriculas/${matriculaId}/aprobar-ficha`,
  );
  return respuesta.data;
}

/** Situación de matrícula de estudiantes registrados (iniciar, agregar o ninguna). */
async function consultarSituacionEstudiantes(
  estudianteIds: string[],
): Promise<SituacionMatriculaEstudiante[]> {
  const respuesta = await http.get<SituacionMatriculaEstudiante[]>(
    '/matriculas/gestion/estudiantes/situacion',
    { params: { ids: estudianteIds.join(',') } },
  );
  return respuesta.data;
}

/** Inicia la matrícula de un estudiante registrado en el año y grado elegidos (admisión). */
/** Asigna la sección de una matrícula antes de emitir su orden de pago (bandeja de descuentos). */
async function asignarSeccion(
  matriculaId: string,
  seccionGradoAnioId: string,
): Promise<{ matriculaId: string; seccion: { id: string; nombre: string } }> {
  const respuesta = await http.patch<{
    matriculaId: string;
    seccion: { id: string; nombre: string };
  }>(`/matriculas/${matriculaId}/seccion`, { seccionGradoAnioId });
  return respuesta.data;
}

async function iniciarMatriculaEstudiante(
  estudianteId: string,
  datos: { anioEscolarId: string; gradoId: string },
): Promise<MatriculaIniciada> {
  const respuesta = await http.post<MatriculaIniciada>(
    `/matriculas/gestion/estudiantes/${estudianteId}/iniciar`,
    datos,
  );
  return respuesta.data;
}

export const matriculaService = {
  listarAniosMatriculables,
  listarSeccionesConVacantes,
  obtenerResumen,
  listarPendientes,
  listarProceso,
  obtenerRevision,
  aprobar,
  aprobarFicha,
  observar,
  obtener,
  actualizarDescuento,
  actualizarDescuentosMasivos,
  aprobarDescuentos,
  descargarDocumento,
  registrarEstudianteAdmin,
  buscarApoderados,
  iniciarContinuidad,
  registrarRetiro,
  revertirRetiro,
  consultarSituacionEstudiantes,
  iniciarMatriculaEstudiante,
  asignarSeccion,
};
