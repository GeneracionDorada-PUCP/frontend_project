import type { Entregable } from '../types/Entregable';

/**
 * @author Equipo Académico
 * @date 2026-12-09
 * @description Un entregable puede evaluar varias competencias: la primera es la principal
 * (`competenciaId`) y `competenciasIds` trae la lista completa. Las respuestas que solo traen la
 * principal se siguen entendiendo.
 */

interface CompetenciaHoja {
  id: string;
  nombre: string;
}

/** Hoja evaluable con sus competencias, tal como la devuelven el registro de notas y la libreta. */
interface HojaConCompetencias {
  competencia: CompetenciaHoja | null;
  competencias?: CompetenciaHoja[];
}

const SEPARADOR = ' · ';

/** Ids de todas las competencias de un entregable, sin repetir. */
export function idsCompetencias(
  entregable: Pick<Entregable, 'competenciaId' | 'competenciasIds'>,
): string[] {
  const ids = entregable.competenciasIds ?? [];
  return [...new Set(entregable.competenciaId ? [entregable.competenciaId, ...ids] : ids)];
}

/** Nombres de las competencias de un entregable en una línea; `null` si no tiene o no se conocen. */
export function nombresCompetencias(
  entregable: Pick<Entregable, 'competenciaId' | 'competenciasIds'> | null | undefined,
  nombresPorId: Record<string, string>,
): string | null {
  const nombres = (entregable ? idsCompetencias(entregable) : [])
    .map((id) => nombresPorId[id])
    .filter(Boolean);
  return nombres.length ? nombres.join(SEPARADOR) : null;
}

/** Todas las competencias que evalúa una hoja. */
export function competenciasDeHoja(hoja: HojaConCompetencias): CompetenciaHoja[] {
  if (hoja.competencias?.length) {
    return hoja.competencias;
  }
  return hoja.competencia ? [hoja.competencia] : [];
}

/** Competencias de una hoja resumidas en una sola etiqueta para mostrarlas. */
export function etiquetaCompetencias(hoja: HojaConCompetencias): CompetenciaHoja | null {
  const competencias = competenciasDeHoja(hoja);
  return competencias[0]
    ? { id: competencias[0].id, nombre: competencias.map(({ nombre }) => nombre).join(SEPARADOR) }
    : null;
}

/** Competencias que reúnen las hojas de un entregable padre, sin repetir; `null` si no hay. */
export function etiquetaCompetenciasGrupo(hojas: HojaConCompetencias[] | undefined): string | null {
  const nombres = (hojas ?? []).flatMap((hoja) =>
    competenciasDeHoja(hoja).map(({ nombre }) => nombre),
  );
  return [...new Set(nombres)].join(SEPARADOR) || null;
}
