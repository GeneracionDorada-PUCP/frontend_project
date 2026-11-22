import type { FilaCierreGeneral } from '../types/CierreGeneral';

export function textoLegible(texto: string): string {
  return texto.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, 'referencia interna');
}

export function clasificarDetalle(
  detalle: FilaCierreGeneral['detalleBloqueos'][number],
  fila: FilaCierreGeneral,
  ultimoPeriodo: boolean,
) {
  const informativo = !fila.bloquea || detalle.estado === 'NO_TRABAJADA' ||
    detalle.estado === 'EXONERADO_SIN_NOTA' ||
    (detalle.estado === 'SIN_ENTREGABLE_EVALUABLE' && !ultimoPeriodo);
  const etiquetas: Record<string, string> = {
    NO_TRABAJADA: 'Competencia no trabajada en este periodo',
    EXONERADO_SIN_NOTA: 'Exoneración válida: no requiere nota',
    NO_VERIFICABLE: 'Exoneración por verificar',
    SIN_ENTREGABLE_EVALUABLE: ultimoPeriodo ? 'Cobertura por revisar' : 'Sin instrumento en este periodo (informativo)',
    PENDIENTE: detalle.entregables.length ? 'Notas de entregables pendientes' : 'Resultado oficial por revisar',
  };
  return { informativo, motivo: etiquetas[detalle.estado] ?? 'Validación por revisar' };
}

export function pendienteCurso(fila: FilaCierreGeneral): string {
  if (fila.configuracion === 'NO_EVALUABLE') {return 'No requiere cierre evaluable';}
  if (!fila.bloquea) {return 'Sin bloqueos reportados';}
  if (fila.configuracion === 'INCOMPLETA') {return 'Completar configuración curricular';}
  if (fila.estadoFinalizacion === 'EN_PROCESO') {return 'El docente debe finalizar su curso';}
  return textoLegible(fila.motivo ?? 'Revisar consolidación oficial');
}
