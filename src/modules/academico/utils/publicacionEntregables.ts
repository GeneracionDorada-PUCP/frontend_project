import type { Entregable } from '../types/Entregable';
import { construirJerarquiaEntregables, obtenerRutaEntregable } from './jerarquiaEntregables';

export interface ContextoPublicacion {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  estadoPeriodo: 'ABIERTO' | 'CERRADO' | 'POR_ABRIR' | null;
  permiteEdicion: boolean;
  listadoCompleto: boolean;
}

export interface ElegibilidadPublicacion {
  verificable: boolean;
  elegible: boolean;
  esPadre: boolean;
  descendientes: Entregable[];
  habilitados: number;
  bloqueantes: Entregable[];
  motivo: string | null;
}

/** El listado plano completo de GET /entregable es la fuente; nunca el árbol filtrado visible. */
export function evaluarPublicacion(
  entregables: Entregable[],
  id: string,
  contexto: ContextoPublicacion,
): ElegibilidadPublicacion {
  const resultado: ElegibilidadPublicacion = {
    verificable: false,
    elegible: false,
    esPadre: false,
    descendientes: [],
    habilitados: 0,
    bloqueantes: [],
    motivo: null,
  };
  const impedir = (motivo: string) => ({ ...resultado, motivo });
  if (!contexto.listadoCompleto || entregables.some((e) => e.jerarquiaVerificable === false)) {
    return impedir('No se puede verificar la jerarquía completa. Actualiza el listado.');
  }
  if (new Set(entregables.map((e) => e.id)).size !== entregables.length) {
    return impedir('Hay identificadores duplicados; no se puede verificar la jerarquía.');
  }
  const jerarquia = construirJerarquiaEntregables(entregables);
  if (jerarquia.errores.length) {
    return impedir('La jerarquía tiene referencias incompletas o circulares.');
  }
  const nodo = jerarquia.porId.get(id);
  if (!nodo) {
    return impedir('El entregable ya no está disponible en este curso y periodo.');
  }
  const registros = new Map(entregables.map((e) => [e.id, e]));
  if (
    entregables.some((e) =>
      e.hijosActivosIds?.some((hijo) => registros.get(hijo)?.entregablePadreId !== e.id),
    )
  ) {
    return impedir('Faltan descendientes activos; actualiza el listado antes de publicar.');
  }
  if (
    entregables.some(
      (e) =>
        e.asignacionCursoId !== contexto.asignacionCursoId ||
        e.periodoAcademicoId !== contexto.periodoAcademicoId,
    )
  ) {
    return impedir('La jerarquía contiene entregables de otro curso o periodo.');
  }
  const pendientes = [...nodo.hijos].reverse();
  while (pendientes.length) {
    const actual = pendientes.pop()!;
    resultado.descendientes.push(actual.entregable);
    pendientes.push(...[...actual.hijos].reverse());
  }
  resultado.esPadre = resultado.descendientes.length > 0;
  resultado.bloqueantes = resultado.descendientes.filter((e) => e.estado !== 'HABILITADO');
  resultado.habilitados = resultado.descendientes.length - resultado.bloqueantes.length;
  resultado.verificable = true;
  const entregable = nodo.entregable;
  if (entregable.estado !== 'BORRADOR') {
    return impedir('Solo se puede publicar un entregable en Borrador.');
  }
  if (contexto.estadoPeriodo !== 'ABIERTO' || !contexto.permiteEdicion) {
    return impedir(
      'Solo se puede publicar cuando el periodo académico esté ABIERTO.',
    );
  }
  const ancestros = obtenerRutaEntregable(jerarquia, id).slice(0, -1);
  if (ancestros.some((e) => e.estado !== 'BORRADOR')) {
    return impedir('La estructura pertenece a un ancestro publicado o cerrado.');
  }
  if (
    !entregable.nombre.trim() ||
    !entregable.descripcion.trim() ||
    !Number.isFinite(entregable.peso) ||
    entregable.peso < 0 ||
    entregable.peso > 100 ||
    (entregable.fechaLimite !== null && !Number.isFinite(Date.parse(entregable.fechaLimite)))
  ) {
    return impedir('Revisa el nombre, descripción, fecha límite y peso antes de publicar.');
  }
  if (resultado.esPadre && entregable.competenciaId !== null) {
    return impedir('Un padre no puede tener una competencia asociada; verifica sus datos.');
  }
  if (resultado.bloqueantes.length) {
    return impedir(
      `No se puede publicar: ${resultado.bloqueantes.length} descendientes no están publicados. Todos deben estar HABILITADOS.`,
    );
  }
  return { ...resultado, elegible: true };
}

/** Protección de nodo y cadena completa de ancestros; AC10 tiene una operación separada. */
export function restriccionModificarEstructura(
  entregables: Entregable[],
  id: string,
): string | null {
  const jerarquia = construirJerarquiaEntregables(entregables);
  const ruta = obtenerRutaEntregable(jerarquia, id);
  if (!ruta.length || ruta.some((e) => e.jerarquiaVerificable === false)) {
    return 'No se puede modificar una rama cuya jerarquía no se ha podido verificar.';
  }
  if (ruta.some((e) => e.estado !== 'BORRADOR')) {
    return 'Los datos pedagógicos y la estructura de un entregable publicado o cerrado están bloqueados, incluidos sus descendientes.';
  }
  return null;
}
