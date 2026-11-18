import { ETIQUETAS_TIPO_ESPACIO } from '@/modules/estructura-escolar/utils/tiposEspacio';
import type { EspacioDeClase, VistaEspacios } from '@/modules/horarios/types/Horario';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';

/** Valor de la opción «aula base de la sección»: la clase no lleva espacio propio. */
export const AULA_BASE_ELEGIDA = 'AULA_BASE';

const ORDEN_TIPOS = Object.keys(ETIQUETAS_TIPO_ESPACIO);

function posicionDelTipo(tipo: string): number {
  const posicion = ORDEN_TIPOS.indexOf(tipo);
  return posicion === -1 ? ORDEN_TIPOS.length : posicion;
}

function etiquetaDelTipo(tipo: string): string {
  return ETIQUETAS_TIPO_ESPACIO[tipo as keyof typeof ETIQUETAS_TIPO_ESPACIO] ?? tipo;
}

/**
 * Opciones del selector de espacio de una clase: primero el aula base de la sección y, debajo, solo
 * los espacios disponibles agrupados por tipo y por nombre. Los no disponibles no se ofrecen.
 */
export function opcionesDeEspacio(
  vista: VistaEspacios | null,
  actual?: EspacioDeClase,
): OpcionSelect[] {
  const disponibles = [...(vista?.disponibles ?? [])]
    .sort(
      (a, b) =>
        posicionDelTipo(a.tipo) - posicionDelTipo(b.tipo) ||
        a.nombre.localeCompare(b.nombre, 'es', { numeric: true }),
    )
    .map((espacio) => ({
      valor: espacio.id,
      etiqueta: `${espacio.nombre} · ${etiquetaDelTipo(espacio.tipo)} · ${espacio.capacidad} plazas`,
    }));
  // El espacio propio de la clase puede haber dejado de ofrecerse; se conserva para no mostrar un valor sin opción.
  const propio = actual?.origen === 'PROPIA' ? actual : null;
  const actualFaltante =
    propio && vista && !disponibles.some((opcion) => opcion.valor === propio.id)
      ? [{ valor: propio.id, etiqueta: `${propio.nombre} · actual` }]
      : [];
  return [opcionAulaBase(vista), ...actualFaltante, ...disponibles];
}

/** Opción por defecto: el aula base de la sección, deshabilitada si otra sección la ocupa a esa hora. */
function opcionAulaBase(vista: VistaEspacios | null): OpcionSelect {
  const aulaBase = vista?.aulaBase ?? null;
  const ocupada = vista?.aulaBaseOcupada ?? null;
  return {
    valor: AULA_BASE_ELEGIDA,
    etiqueta: aulaBase
      ? `Aula base de la sección (${aulaBase.nombre})`
      : 'Sin aula base (elija un espacio)',
    ...(ocupada
      ? { deshabilitado: true, insignia: { estado: 'falta' as const, etiqueta: ocupada.mensaje } }
      : {}),
  };
}

/** Texto plegado que resume los espacios que no se pueden elegir en la franja. */
export function textoNoDisponibles(cantidad: number): string {
  return cantidad === 1
    ? '1 espacio no disponible en esta franja'
    : `${cantidad} espacios no disponibles en esta franja`;
}

/** Valor con el que parte el selector: el espacio propio de la clase o, si no tiene, el aula base. */
export function valorInicialDeEspacio(espacio: EspacioDeClase | undefined): string {
  return espacio?.origen === 'PROPIA' ? espacio.id : AULA_BASE_ELEGIDA;
}

/** Espacio que se envía al guardar: `null` cuando se eligió el aula base (la clase no lleva espacio propio). */
export function espacioIdAEnviar(valor: ValorSelect): string | null {
  return typeof valor === 'string' && valor !== AULA_BASE_ELEGIDA ? valor : null;
}
