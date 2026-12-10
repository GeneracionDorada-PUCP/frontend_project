import type { ResultadoConsolidacionAnual } from '../types/ConsolidacionAnual';

export interface GrupoPendienteAnual {
  clave: string;
  area: string;
  competencia: string;
  motivo: string;
  totalEstudiantes: number;
  resumenSecciones: string;
  estudiantes: Array<{ nombre: string; seccion: string }>;
}

/** Resume la cantidad de casos agrupados por grado y sección. */
export function resumirSeccionesCasos(
  casos: Array<{ grado: string; seccion: string }>,
): string {
  const conteos = new Map<string, number>();
  for (const caso of casos) {
    const etiqueta = `${caso.grado} ${caso.seccion}`.trim();
    if (!etiqueta) {
      continue;
    }
    conteos.set(etiqueta, (conteos.get(etiqueta) ?? 0) + 1);
  }
  return [...conteos.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sec, cant]) => `${sec}: ${cant}`)
    .join(' · ');
}

/** Traduce un código o mensaje técnico de bloqueo anual a lenguaje claro para el colegio. */
export function describirMotivoAnual(bloqueos: string[]): string {
  const motivos = new Set<string>();
  for (const bloqueo of bloqueos) {
    if (bloqueo.startsWith('COBERTURA_ANUAL_INSUFICIENTE')) {
      motivos.add('Falta evaluar en al menos 2 bimestres.');
    } else if (bloqueo.startsWith('RESULTADO_CALIFICADO_SIN_NIVEL')) {
      motivos.add('Falta asignar nivel de logro (AD, A, B o C).');
    } else {
      const limpio = bloqueo.replace(/^[A-Z0-9_]+:\s*/, '').trim();
      motivos.add(limpio || 'Requiere revisión antes de consolidar.');
    }
  }
  return [...motivos].join(' ') || 'Requiere revisión antes de consolidar.';
}

/**
 * Agrupa los resultados anuales bloqueados por área, competencia y motivo para mostrar un resumen
 * compacto por sección en lugar de una lista plana de todos los estudiantes.
 */
export function resumirPendientesAnuales(
  resultados: ResultadoConsolidacionAnual[],
): GrupoPendienteAnual[] {
  const mapa = new Map<
    string,
    {
      area: string;
      competencia: string;
      motivo: string;
      secciones: Map<string, number>;
      estudiantes: Array<{ nombre: string; seccion: string }>;
    }
  >();

  for (const item of resultados) {
    if (item.estado !== 'BLOQUEADA') {
      continue;
    }
    const motivo = describirMotivoAnual(item.bloqueos);
    const clave = `${item.area}::${item.competencia}::${motivo}`;
    const seccion = `${item.grado} ${item.seccion}`.trim();
    const grupo = mapa.get(clave) ?? {
      area: item.area,
      competencia: item.competencia,
      motivo,
      secciones: new Map<string, number>(),
      estudiantes: [],
    };
    grupo.secciones.set(seccion, (grupo.secciones.get(seccion) ?? 0) + 1);
    grupo.estudiantes.push({ nombre: item.estudiante, seccion });
    mapa.set(clave, grupo);
  }

  return [...mapa.entries()]
    .map(([clave, grupo]) => ({
      clave,
      area: grupo.area,
      competencia: grupo.competencia,
      motivo: grupo.motivo,
      totalEstudiantes: grupo.estudiantes.length,
      resumenSecciones: [...grupo.secciones.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([sec, cant]) => `${sec}: ${cant}`)
        .join(' · '),
      estudiantes: grupo.estudiantes,
    }))
    .sort((a, b) => a.area.localeCompare(b.area) || a.competencia.localeCompare(b.competencia));
}
