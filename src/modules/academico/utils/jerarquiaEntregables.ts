import type { Entregable } from '../types/Entregable';

export interface NodoEntregable {
  entregable: Entregable;
  hijos: NodoEntregable[];
  nivel: number;
}

export interface JerarquiaEntregables {
  raices: NodoEntregable[];
  porId: Map<string, NodoEntregable>;
  errores: string[];
}

/** Valida las cadenas de padres de forma iterativa, sin un máximo de niveles. */
export function construirJerarquiaEntregables(entregables: Entregable[]): JerarquiaEntregables {
  const nodos = new Map<string, NodoEntregable>();
  for (const entregable of entregables) {
    if (!nodos.has(entregable.id)) {
      nodos.set(entregable.id, { entregable, hijos: [], nivel: 0 });
    }
  }
  const procesados = new Map<string, boolean>();
  const errores = new Set<string>();
  for (const id of nodos.keys()) {
    if (procesados.has(id)) {
      continue;
    }
    const camino: NodoEntregable[] = [];
    const vistos = new Set<string>();
    let actual: string | null = id;
    let valido = true;
    let nivel = 0;
    while (actual !== null) {
      if (procesados.has(actual)) {
        valido = procesados.get(actual)!;
        nivel = nodos.get(actual)?.nivel ?? 0;
        break;
      }
      if (vistos.has(actual)) {
        errores.add('Se detectó un ciclo en la jerarquía. La rama afectada no se puede mostrar.');
        valido = false;
        break;
      }
      const nodo = nodos.get(actual);
      if (!nodo) {
        errores.add(
          'Hay entregables cuyo padre no está disponible en este curso y periodo. La rama afectada no se puede mostrar.',
        );
        valido = false;
        break;
      }
      vistos.add(actual);
      camino.push(nodo);
      actual = nodo.entregable.entregablePadreId;
    }
    for (const nodo of camino.reverse()) {
      procesados.set(nodo.entregable.id, valido);
      if (valido) {
        nodo.nivel = ++nivel;
      }
    }
  }
  const porId = new Map([...nodos].filter(([id]) => procesados.get(id)));
  const raices: NodoEntregable[] = [];
  for (const nodo of porId.values()) {
    const padreId = nodo.entregable.entregablePadreId;
    if (padreId === null) {
      raices.push(nodo);
    } else {
      porId.get(padreId)!.hijos.push(nodo);
    }
  }
  return { raices, porId, errores: [...errores] };
}

export function obtenerRutaEntregable(jerarquia: JerarquiaEntregables, id: string): Entregable[] {
  const ruta: Entregable[] = [];
  let nodo = jerarquia.porId.get(id);
  while (nodo) {
    ruta.push(nodo.entregable);
    nodo = jerarquia.porId.get(nodo.entregable.entregablePadreId ?? '');
  }
  return ruta.reverse();
}
