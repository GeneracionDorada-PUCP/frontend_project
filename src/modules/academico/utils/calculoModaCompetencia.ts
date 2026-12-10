import type {
  AporteCompetencia,
  CompetenciaBimestreResumen,
  EstudianteConsolidacionCompetencia,
  ModaSugerida,
  NivelLogroCNEB,
} from '../types/ConsolidacionCompetencias';
import { redondearNota } from './redondeoNota';

/**
 * Escala institucional CNEB para convertir promedios numéricos a nivel cualitativo. Se convierte
 * la nota redondeada, la misma que se muestra (10.5 → 11 → B).
 */
export function determinarNivelCNEB(nota: number | null | undefined): NivelLogroCNEB | null {
  if (nota === null || nota === undefined || Number.isNaN(nota)) {
    return null;
  }
  const redondeada = redondearNota(nota);
  if (redondeada >= 18) {
    return 'AD';
  }
  if (redondeada >= 14) {
    return 'A';
  }
  if (redondeada >= 11) {
    return 'B';
  }
  return 'C';
}

/**
 * Calcula la MODA institucional y detecta empates bimodales/multimodales (CA-05, CA-06).
 */
export function calcularModaNiveles(aportes: AporteCompetencia[]): ModaSugerida {
  const frecuencias: Record<NivelLogroCNEB, number> = {
    AD: 0,
    A: 0,
    B: 0,
    C: 0,
  };

  const calificados = aportes.filter(
    (a) => a.estado === 'CALIFICADO' && a.nivelLogro !== null,
  );

  if (calificados.length === 0) {
    const todosExonerados =
      aportes.length > 0 && aportes.every((a) => a.estado === 'EXONERADO');
    return {
      nivel: null,
      esEmpate: false,
      nivelesEmpate: [],
      frecuencias,
      totalVotos: 0,
      textoResumen: todosExonerados ? 'Exonerado sin nota' : 'Sin aportes calificados',
    };
  }

  for (const aporte of calificados) {
    if (aporte.nivelLogro && aporte.nivelLogro in frecuencias) {
      frecuencias[aporte.nivelLogro]++;
    }
  }

  const totalVotos = calificados.length;
  const maxFrecuencia = Math.max(
    frecuencias.AD,
    frecuencias.A,
    frecuencias.B,
    frecuencias.C,
  );

  const nivelesOrdenados: NivelLogroCNEB[] = ['AD', 'A', 'B', 'C'];
  const empatados = nivelesOrdenados.filter(
    (nivel) => frecuencias[nivel] === maxFrecuencia && maxFrecuencia > 0,
  );

  if (empatados.length === 1 && empatados[0]) {
    const ganadora = empatados[0];
    return {
      nivel: ganadora,
      esEmpate: false,
      nivelesEmpate: [],
      frecuencias,
      totalVotos,
      textoResumen: `${ganadora} (${maxFrecuencia} de ${totalVotos})`,
    };
  }

  return {
    nivel: null,
    esEmpate: true,
    nivelesEmpate: empatados,
    frecuencias,
    totalVotos,
    textoResumen: `Empate (${empatados.join(':')})`,
  };
}

/**
 * Consolida el estado de la competencia para un estudiante según sus aportes y validación manual.
 */
export function consolidarEstudianteCompetencia(params: {
  matriculaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  documento: string;
  aportes: AporteCompetencia[];
  nivelManual?: NivelLogroCNEB | null;
  esValidacionManual?: boolean;
  observacionManual?: string;
  ultimoDocente?: string | null;
  fechaModificacion?: string | null;
}): EstudianteConsolidacionCompetencia {
  const {
    matriculaId,
    nombres,
    apellidoPaterno,
    apellidoMaterno,
    documento,
    aportes,
    nivelManual,
    esValidacionManual = false,
    observacionManual = '',
    ultimoDocente = null,
    fechaModificacion = null,
  } = params;

  const apellidos = [apellidoPaterno, apellidoMaterno].map((a) => (a || '').trim()).filter(Boolean).join(' ');
  const estudiante = apellidos ? `${apellidos}, ${nombres.trim()}` : nombres.trim();
  const moda = calcularModaNiveles(aportes);

  const tienePendientes = aportes.some((a) => a.estado === 'PENDIENTE');
  const todosExonerados =
    aportes.length > 0 && aportes.every((a) => a.estado === 'EXONERADO');

  let nivelFinal: NivelLogroCNEB | null = null;
  let estadoValidacion: EstudianteConsolidacionCompetencia['estadoValidacion'] = 'PENDIENTE';

  if (tienePendientes) {
    nivelFinal = null;
    estadoValidacion = 'PENDIENTE';
  } else if (todosExonerados) {
    nivelFinal = null;
    estadoValidacion = 'EXONERADO';
  } else if (nivelManual) {
    nivelFinal = nivelManual;
    estadoValidacion = 'VALIDADO';
  } else if (moda.esEmpate) {
    nivelFinal = null;
    estadoValidacion = 'EMPATE_CRITICO';
  } else if (moda.nivel) {
    nivelFinal = moda.nivel;
    estadoValidacion = 'VALIDADO';
  }

  return {
    matriculaId,
    nombres,
    apellidoPaterno,
    apellidoMaterno,
    estudiante,
    documento,
    aportes,
    modaSugerida: moda,
    nivelFinal,
    estadoValidacion,
    esValidacionManual,
    observacion: observacionManual,
    ultimoDocente,
    fechaModificacion,
    bloqueadoPorPendiente: tienePendientes,
  };
}

/**
 * Calcula las métricas globales para las tarjetas de resumen de competencias del bimestre (Pág. 10).
 */
export function calcularResumenCompetencia(params: {
  competenciaId: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  cursosAportantes: string[];
  totalEntregables: number;
  entregablesCompletados: number;
  estudiantes: EstudianteConsolidacionCompetencia[];
}): CompetenciaBimestreResumen {
  const {
    competenciaId,
    codigo,
    nombre,
    descripcion,
    cursosAportantes,
    totalEntregables,
    entregablesCompletados,
    estudiantes,
  } = params;

  const totalEstudiantes = estudiantes.length;
  const estudiantesValidados = estudiantes.filter(
    (e) => e.estadoValidacion === 'VALIDADO',
  ).length;
  const estudiantesConfirmados = estudiantes.filter(
    (e) => e.estadoValidacion === 'VALIDADO' && e.esValidacionManual,
  ).length;
  const empatesCriticos = estudiantes.filter(
    (e) => e.estadoValidacion === 'EMPATE_CRITICO',
  ).length;
  const exonerados = estudiantes.filter(
    (e) => e.estadoValidacion === 'EXONERADO',
  ).length;

  const resueltos = estudiantesValidados + exonerados;
  const confirmados = estudiantesConfirmados + exonerados;

  const trabajadaEnBimestre = totalEntregables > 0;
  let estado: CompetenciaBimestreResumen['estado'] = 'NO_TRABAJADA';

  if (!trabajadaEnBimestre) {
    estado = 'NO_TRABAJADA';
  } else if (resueltos === totalEstudiantes && totalEstudiantes > 0) {
    estado = confirmados === totalEstudiantes ? 'VALIDADA' : 'CALCULADA';
  } else {
    estado = 'PENDIENTE_VALIDAR';
  }

  return {
    competenciaId,
    codigo,
    nombre,
    descripcion,
    cursosAportantes,
    totalEntregables,
    entregablesCompletados,
    totalEstudiantes,
    estudiantesValidados,
    empatesCriticos,
    exonerados,
    estado,
    trabajadaEnBimestre,
  };
}

export function formatearCodigoEstudiante(documento: string | null | undefined): string {
  if (!documento) {
    return '';
  }
  const limpio = documento.trim();
  return limpio.startsWith('EST-') ? limpio : `EST-${limpio}`;
}

export function formatearFechaDocente(fecha: string | null | undefined): string {
  if (!fecha) {
    return '';
  }
  if (fecha.startsWith('Hoy') || fecha.startsWith('Ayer')) {
    return fecha;
  }
  try {
    const d = new Date(fecha);
    if (isNaN(d.getTime())) {
      return fecha;
    }
    return d.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return fecha;
  }
}


