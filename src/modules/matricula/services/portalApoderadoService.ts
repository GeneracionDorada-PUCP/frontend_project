import { http } from '@/shared/api/http';
import type {
  ArchivosFicha,
  DatosEstudianteNuevo,
  DatosFicha,
  FormularioFicha,
  MatriculaFamilia,
  OpcionesAdmision,
  Parentesco,
  ResumenApoderado,
  SolicitudEnviada,
} from '@/modules/matricula/types/Matricula';
import type { DetalleCobro, EstadoCuenta } from '@/modules/financiero/types/Pago';

/** Tiempo de espera al enviar la ficha con PDF: subir archivos tarda más que una petición normal. */
const TIEMPO_ESPERA_CARGA_MS = 60000;

/**
 * Arma el formulario multipart: los datos van como JSON en el campo `datos` y los PDF como
 * archivos (`certificado` y `documentos`).
 */
function armarFormulario(datos: unknown, archivos: ArchivosFicha): FormData {
  const formulario = new FormData();
  formulario.append('datos', JSON.stringify(datos));
  if (archivos.certificado) {
    formulario.append('certificado', archivos.certificado);
  }
  for (const documento of archivos.documentos) {
    formulario.append('documentos', documento);
  }
  return formulario;
}

const OPCIONES_MULTIPART = {
  // Con multipart el navegador agrega el separador; Axios no convierte el FormData a JSON
  headers: { 'Content-Type': 'multipart/form-data' },
  timeout: TIEMPO_ESPERA_CARGA_MS,
};

/** Proceso de matrícula del año para cada hijo del apoderado. */
async function obtenerMatricula(anioEscolarId?: string): Promise<MatriculaFamilia> {
  const respuesta = await http.get<MatriculaFamilia>('/portal-apoderado/matricula', {
    params: anioEscolarId ? { anioEscolarId } : undefined,
  });
  return respuesta.data;
}

/** Año y grados para inscribir a un estudiante nuevo. */
async function obtenerOpcionesAdmision(): Promise<OpcionesAdmision> {
  const respuesta = await http.get<OpcionesAdmision>('/portal-apoderado/admision/opciones');
  return respuesta.data;
}

/** Formulario de verificación y actualización de datos de un hijo. */
async function obtenerFormulario(
  estudianteId: string,
  anioEscolarId?: string,
): Promise<FormularioFicha> {
  const respuesta = await http.get<FormularioFicha>(
    `/portal-apoderado/estudiantes/${estudianteId}/ficha`,
    {
      params: anioEscolarId ? { anioEscolarId } : undefined,
    },
  );
  return respuesta.data;
}

/** Confirma los datos de un hijo y los envía a revisión del colegio. */
async function enviarSolicitud(
  estudianteId: string,
  datos: { ficha: DatosFicha; gradoId?: string; anioEscolarId?: string },
  archivos: ArchivosFicha,
): Promise<SolicitudEnviada> {
  const respuesta = await http.post<SolicitudEnviada>(
    `/portal-apoderado/estudiantes/${estudianteId}/solicitud`,
    armarFormulario(datos, archivos),
    OPCIONES_MULTIPART,
  );
  return respuesta.data;
}

/** Confirma datos sin cambios para pasar directo a PENDIENTE_VALIDACION_DESCUENTO (PATCH /matriculas/:id/confirmar-ficha). */
async function confirmarFichaSinCambios(
  matriculaId: string,
): Promise<{ exito: boolean; mensaje?: string }> {
  const respuesta = await http.patch<{ exito: boolean; mensaje?: string }>(
    `/matriculas/${matriculaId}/confirmar-ficha`,
  );
  return respuesta.data;
}

/** Inscribe a un estudiante nuevo y envía su ficha a revisión (admisión). */
async function inscribirEstudiante(
  datos: {
    estudiante: DatosEstudianteNuevo;
    parentesco: Parentesco;
    gradoId: string;
    ficha: DatosFicha;
  },
  archivos: ArchivosFicha,
): Promise<SolicitudEnviada> {
  const respuesta = await http.post<SolicitudEnviada>(
    '/portal-apoderado/admision',
    armarFormulario(datos, archivos),
    OPCIONES_MULTIPART,
  );
  return respuesta.data;
}

/** Estado de cuenta de un hijo en un periodo. */
async function obtenerEstadoCuenta(
  estudianteId: string,
  anioEscolarId?: string,
): Promise<EstadoCuenta> {
  const respuesta = await http.get<EstadoCuenta>('/portal-apoderado/estado-cuenta', {
    params: { estudianteId, anioEscolarId: anioEscolarId || undefined },
  });
  return respuesta.data;
}

/** Detalle de un cobro antes de pagarlo. */
async function obtenerCobro(obligacionId: string): Promise<DetalleCobro> {
  const respuesta = await http.get<DetalleCobro>(`/portal-apoderado/cobros/${obligacionId}`);
  return respuesta.data;
}

/** AD-H07: resumen de los hijos para el panel principal, ligado al periodo activo. */
async function obtenerResumen(): Promise<ResumenApoderado> {
  const respuesta = await http.get<ResumenApoderado>('/portal-apoderado/resumen');
  return respuesta.data;
}

/**
 * Servicio del portal del apoderado: matrícula de sus hijos (AD-H05), estado de cuenta y
 * resumen del panel principal (AD-H07).
 */
export const portalApoderadoService = {
  obtenerMatricula,
  obtenerOpcionesAdmision,
  obtenerFormulario,
  enviarSolicitud,
  confirmarFichaSinCambios,
  inscribirEstudiante,
  obtenerEstadoCuenta,
  obtenerCobro,
  obtenerResumen,
};
