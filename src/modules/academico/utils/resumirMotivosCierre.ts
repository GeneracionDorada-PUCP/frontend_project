import type { MotivoBloqueoFinalizacion } from '../types/FinalizacionCurso';

/**
 * Resume de forma breve y agrupada los motivos de COBERTURA_ANUAL_INSUFICIENTE sin listar
 * nombres individuales de estudiantes (solo cantidades por competencia).
 */
export function resumirCoberturaAnual(motivos: MotivoBloqueoFinalizacion[]): string | null {
  const cobertura = motivos.filter((m) => m.codigo === 'COBERTURA_ANUAL_INSUFICIENTE');
  if (cobertura.length === 0) {
    return null;
  }

  const porCompetencia = new Map<string, Set<string>>();
  for (const motivo of cobertura) {
    const nombre = motivo.competencia?.trim() || 'competencia exigible';
    const conjunto = porCompetencia.get(nombre) ?? new Set<string>();
    conjunto.add(motivo.estudiante ?? motivo.mensaje);
    porCompetencia.set(nombre, conjunto);
  }

  const entradas = [...porCompetencia.entries()].map(([nombre, alumnos]) => {
    const n = alumnos.size;
    return {
      nombre,
      n,
      etiqueta: `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`,
    };
  });

  if (entradas.length === 1 && entradas[0]) {
    const { nombre, etiqueta } = entradas[0];
    return `Falta evaluar «${nombre}» en este periodo para ${etiqueta} (mínimo 2 bimestres).`;
  }

  const detalle = entradas.map(({ nombre, etiqueta }) => `«${nombre}» (${etiqueta})`).join('; ');
  return `Falta evaluar ${entradas.length} competencias en este periodo (mínimo 2 bimestres): ${detalle}.`;
}
