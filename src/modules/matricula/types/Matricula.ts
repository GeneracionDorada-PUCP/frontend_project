/**
 * Tipos del proceso de matrícula (Iteración 1): portal del apoderado (AD-H05, inicio de AD-H01
 * y AD-H02) y panel del encargado (revisión, AD-H04). Reflejan las entidades del backend.
 */

export type EstadoMatricula = 'PENDIENTE' | 'CONFIRMADA' | 'ANULADA';

export type EstadoObligacion = 'PENDIENTE' | 'PAGADO' | 'VENCIDO' | 'NO_PARTICIPANTE';

export type EstadoAnioEscolar = 'POR_ABRIR' | 'ACTIVO' | 'CERRADO';

export type TipoPago = 'MATRICULA' | 'PENSION' | 'COBRO_ADICIONAL';

export type Parentesco =
  'MADRE' | 'PADRE' | 'TUTOR_LEGAL' | 'ABUELO_A' | 'HERMANO_A' | 'TIO_A' | 'OTRO';

/** Etapa del proceso de matrícula de un estudiante (compatibilidad con estado clásico). */
export type EstadoProceso =
  | 'SIN_INICIAR'
  | 'OBSERVADA'
  | 'PENDIENTE_VALIDACION'
  | 'PENDIENTE_PAGO'
  | 'MATRICULADO'
  | 'ANULADA'
  | 'RETIRADO'
  | 'CONFIRMADA';

/** Etapa de continuidad calculada por el backend para el año por abrir. */
export type EtapaContinuidad =
  | 'PENDIENTE_CONFIRMACION_FICHA'
  | 'PENDIENTE_VALIDACION_FICHA'
  | 'PENDIENTE_VALIDACION_DESCUENTO'
  | 'PENDIENTE_PAGO';

/** Resultado de promoción del año de origen que registra el módulo Académico (AC-H27). */
export type ResultadoPromocion =
  'PROMOVIDO' | 'REQUIERE_RECUPERACION' | 'PERMANECE' | 'PENDIENTE_VALIDACION' | 'NO_PROMOVIDO';

/** Continuidad (AD-H01) o estudiante nuevo (AD-H02). */
export type TipoSolicitud = 'CONTINUIDAD' | 'ADMISION';

export interface Referencia {
  id: string;
  nombre: string;
}

/** Orden de pago del derecho de matrícula emitida al aprobar la ficha. */
export interface OrdenPago {
  obligacionId: string;
  concepto: string;
  montoBase: number;
  descuento: number;
  montoTotal: number;
  fechaLimitePago: string;
  estado: EstadoObligacion;
  comprobanteId: string | null;
}

/** Situación de un estudiante en el proceso de matrícula del año. */
export interface FilaProceso {
  estudianteId: string;
  codigoEstudiante: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  dni: string;
  tipo: TipoSolicitud;
  estado: EstadoProceso;
  etapaContinuidad?: EtapaContinuidad | null;
  etapa_continuidad?: EtapaContinuidad | null;
  matriculaId: string | null;
  fechaEnvio: string | null;
  gradoDestino: Referencia | null;
  seccion: Referencia | null;
  gradoActual: Referencia | null;
  seccionActual: string | null;
  porcentajeDescuento: number;
  /** Motivo del descuento (AD-H04); visible para el apoderado. */
  motivoDescuento: string | null;
  /** El encargado ya eligió la sección; una provisional solo guarda el grado. */
  seccionConfirmada: boolean;
  ordenPago: OrdenPago | null;
  /** Resultado de promoción del año anterior (AC-H27); null si Académico aún no lo registra. */
  resultadoPromocion: ResultadoPromocion | null;
  /** Motivo académico por el que todavía no puede continuar. */
  bloqueoAcademico: string | null;
  fechaRetiro: string | null;
  motivoRetiro: string | null;
}

/** Resultado de registrar o revertir el retiro de un estudiante. */
export interface ResultadoRetiro {
  matriculaId: string;
  estado: EstadoProceso;
  fechaRetiro: string | null;
  motivoRetiro: string | null;
  obligacionesAfectadas: number;
  deudaPendiente: number;
  matriculasSiguientesAnuladas: number;
}

/** Matrícula por continuidad iniciada por el administrador (AD-H01). */
export interface ContinuidadIniciada {
  matriculaId: string;
  estudianteId: string;
  gradoDestino: string;
  repite: boolean;
}

/** Acción de matrícula para un estudiante ya registrado (Personal Administrativo). */
export type AccionMatriculaEstudiante = 'INICIAR' | 'AGREGAR' | 'COMPLETA';

/** Matrícula de un estudiante en un año abierto (en curso o por abrir). */
export interface MatriculaVigente {
  anioEscolarId: string;
  anio: number;
  grado: string | null;
}

/** Situación de matrícula de un estudiante registrado. */
export interface SituacionMatriculaEstudiante {
  estudianteId: string;
  accion: AccionMatriculaEstudiante;
  matriculas: MatriculaVigente[];
}

/** Matrícula iniciada para un estudiante ya registrado (flujo de admisión). */
export interface MatriculaIniciada {
  matriculaId: string;
  anio: number;
  grado: string;
}

// ---------- Portal del apoderado ----------

/** Próximo pago que el apoderado puede realizar. */
export interface ProximoPago {
  obligacionId: string;
  concepto: string;
  fechaLimitePago: string;
  monto: number;
}

/** Resumen de un hijo en el panel principal del apoderado (AD-H07). */
export interface ResumenHijo {
  estudianteId: string;
  codigoEstudiante: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  anio: number | null;
  anioEscolarId: string | null;
  grado: string | null;
  seccion: string | null;
  tutor: string | null;
  estadoMatricula: EstadoProceso | null;
  anioSiguiente: number | null;
  estadoMatriculaSiguiente: EstadoProceso | null;
  cantidadPendientes: number;
  montoPendiente: number;
  cantidadVencidas: number;
  montoVencido: number;
  actividadesPendientes: number;
  proximoPago: ProximoPago | null;
}

/** Panel principal del apoderado: periodo activo y resumen de cada hijo. */
export interface ResumenApoderado {
  anioActivo: number | null;
  hijos: ResumenHijo[];
}

export interface RepresentadoMatricula extends FilaProceso {
  parentesco: Parentesco;
  puedeIniciar: boolean;
  motivoNoDisponible: string | null;
  impedimentos: string[];
  observacion: string | null;
}

export interface MatriculaFamilia {
  anioEscolarId: string;
  anio: number;
  admisionHabilitada: boolean;
  /** Periodo en que la familia puede matricular (AAAA-MM-DD); null si el colegio no lo registró. */
  periodoMatricula: { inicio: string; fin: string } | null;
  /** Por qué hoy no se puede iniciar la matrícula (fuera del periodo). */
  motivoPeriodo: string | null;
  representados: RepresentadoMatricula[];
}

export interface ContactoEmergencia {
  nombreCompleto: string;
  parentesco: Parentesco;
  dni: string;
  telefono: string;
}

/** Datos complementarios que la familia revisa y actualiza al iniciar la matrícula. */
export interface DatosFicha {
  domicilioFamiliar: string;
  telefonoContacto: string;
  contactoEmergencia: ContactoEmergencia;
  tallaCm: number | null;
  pesoKg: number | null;
  grupoSanguineo: string | null;
  alergias: string | null;
  condicionesMedicas: string | null;
  seguroMedico: string | null;
  exoneracionReligion: boolean;
  exoneracionEducacionFisica: boolean;
}

export interface FormularioFicha {
  estudianteId: string;
  codigoEstudiante: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  dni: string;
  anio: number;
  tipo: TipoSolicitud;
  gradoDestino: Referencia | null;
  grados: Referencia[];
  valores: DatosFicha | null;
  grupoSanguineoVerificado: boolean;
  exoneracionEducacionFisicaVigente: boolean;
  documentosRequeridos: boolean;
  observacion: string | null;
  matriculaId?: string;
  id?: string;
  etapaContinuidad?: EtapaContinuidad | null;
  etapa_continuidad?: EtapaContinuidad | null;
  /** PDF adjuntados en un envío anterior (corrección de una ficha observada) */
  documentosPrevios?: string[];
  gradoActual?: Referencia | null;
  gradoId?: string;
}

export interface OpcionesAdmision {
  anioEscolarId: string;
  anio: number;
  grados: Referencia[];
}

export interface DatosEstudianteNuevo {
  dni: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  fechaNacimiento: string;
  genero?: string;
}

export interface SolicitudEnviada {
  matriculaId: string;
  estudianteId: string;
  fechaEnvio: string;
}

/** PDF que acompañan la ficha. */
export interface ArchivosFicha {
  certificado: File | null;
  documentos: File[];
}

// ---------- Panel del encargado ----------

export interface TarifasAnioEscolar {
  anioEscolarId: string;
  anio: number;
  estado: EstadoAnioEscolar;
  configurado: boolean;
  montoMatricula: number | null;
  montoPension: number | null;
  numeroPensiones: number | null;
}

export interface ResumenProceso {
  anioEscolarId: string;
  anio: number;
  totalEstudiantes: number;
  pendienteValidacion: number;
  pendienteActualizacion: number;
  pendientePago: number;
  matriculados: number;
  retirados: number;
  pendienteConfirmacionFicha?: number;
  pendienteValidacionFicha?: number;
  pendienteValidacionDescuento?: number;
  pendientePagoOConfirmada?: number;
}

export interface ListadoProceso {
  elementos: FilaProceso[];
  total: number;
  pagina: number;
  tamanoPagina: number;
}

export interface FiltroListado {
  anioEscolarId?: string;
  buscar?: string;
  gradoId?: string;
  seccionGradoAnioId?: string;
  estado?: EstadoProceso | '';
  origen?: 'CONTINUIDAD' | 'ADMISION' | '';
  etapaContinuidad?: EtapaContinuidad | '';
  pagina?: number;
  tamanoPagina?: number;
}

export type GrupoCampo = 'COMPLEMENTARIOS' | 'EMERGENCIA' | 'SALUD' | 'EXONERACIONES';

export interface CampoComparado {
  clave: string;
  grupo: GrupoCampo;
  etiqueta: string;
  anterior: string | number | boolean | null;
  propuesto: string | number | boolean | null;
  modificado: boolean;
}

export interface DocumentoMatricula {
  nombre: string;
  tamanoBytes: number;
  fechaCarga: string;
}

export interface SeccionVacantes {
  id: string;
  nombre: string;
  gradoId: string;
  gradoNombre: string;
  aforo: number;
  matriculados: number;
  vacantes: number;
}

export interface RevisionSolicitud {
  matriculaId: string;
  codigoSolicitud: string;
  tipo: TipoSolicitud;
  estado: EstadoProceso;
  anioEscolarId: string;
  anio: number;
  fechaEnvio: string | null;
  estudiante: {
    id: string;
    codigoEstudiante: string;
    nombres: string;
    apellidoPaterno: string;
    apellidoMaterno: string | null;
    dni: string;
    fechaNacimiento: string;
    genero: string | null;
  };
  apoderadoPrincipal: string | null;
  enviadoPor: string | null;
  gradoDestino: Referencia | null;
  gradoActual: Referencia | null;
  seccionActual: string | null;
  campos: CampoComparado[];
  certificadoEducacionFisica: DocumentoMatricula | null;
  documentos: DocumentoMatricula[];
  observacionAnterior: string | null;
  porcentajeDescuento: number;
  /** Motivo del descuento (AD-H04); visible para el apoderado. */
  motivoDescuento: string | null;
  tarifas: {
    montoMatricula: number;
    montoPension: number;
    numeroPensiones: number;
    fechaLimitePago: string;
  } | null;
  seccionesDisponibles: SeccionVacantes[];
  seccionAsignada: Referencia | null;
  impedimentos: string[];
  advertencias: string[];
  ordenPago: OrdenPago | null;
}

/** Cobro de la matrícula con su detalle (respuesta de GET /matriculas/:id). */
export interface ObligacionPago {
  id: string;
  concepto: string;
  tipoPago: TipoPago;
  numeroCuota: number | null;
  montoBase: number;
  descuentoAplicado: number;
  moraCalculada: number;
  montoTotal: number;
  fechaLimitePago: string;
  estado: EstadoObligacion;
}

export interface Matricula {
  id: string;
  porcentajeDescuento: number;
  montoTotal: number;
  estado: EstadoMatricula;
  obligaciones?: ObligacionPago[];
}

export interface ResultadoMatricula extends Matricula {
  advertencias: string[];
}
