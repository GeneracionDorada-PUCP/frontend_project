import { computed, toValue, type Component, type ComputedRef, type MaybeRefOrGetter } from 'vue';
import { useRouter, type RouteRecordNameGeneric, type RouteRecordNormalized } from 'vue-router';

import { obtenerMetaRuta, type OpcionSubmenu } from '@/shared/router/tipos';

export interface OpcionMenu {
  nombre: NonNullable<RouteRecordNameGeneric>;
  titulo: string;
  icono?: Component;
  hijos?: OpcionSubmenu[];
}

/** La ruta aparece en el menú si al menos uno de los roles del usuario puede visitarla. */
function esVisibleParaRoles(ruta: RouteRecordNormalized, roles: readonly string[]): boolean {
  const meta = obtenerMetaRuta(ruta);
  const rolesRuta = meta.menuRoles ?? meta.roles;
  return rolesRuta === undefined || roles.some((rol) => rolesRuta.includes(rol));
}

/** Rutas marcadas para el menú y visibles para los roles dados, de menor a mayor `meta.orden`. */
function rutasAccesibles(
  rutas: RouteRecordNormalized[],
  roles: readonly string[],
): RouteRecordNormalized[] {
  return rutas
    .filter((ruta) => obtenerMetaRuta(ruta).menu === true)
    .filter((ruta) => esVisibleParaRoles(ruta, roles))
    .sort((a, b) => (obtenerMetaRuta(a).orden ?? 0) - (obtenerMetaRuta(b).orden ?? 0));
}

/** Opción de submenú de una ruta que se declara hija de un grupo; sin nombre no se puede mostrar. */
function aOpcionSubmenu(ruta: RouteRecordNormalized): OpcionSubmenu[] {
  if (ruta.name === undefined) {
    return [];
  }
  const meta = obtenerMetaRuta(ruta);
  return [{ nombre: ruta.name, titulo: meta.titulo ?? String(ruta.name), icono: meta.icono }];
}

/** Opción de primer nivel con sus hijos: las rutas que la declaran como padre y las virtuales. */
function aOpcionMenu(
  ruta: RouteRecordNormalized,
  accesibles: RouteRecordNormalized[],
): OpcionMenu[] {
  if (ruta.name === undefined) {
    return [];
  }
  const meta = obtenerMetaRuta(ruta);
  const hijosDeRutas = accesibles
    .filter((hija) => obtenerMetaRuta(hija).menuPadre === ruta.name)
    .flatMap(aOpcionSubmenu);
  return [
    {
      nombre: ruta.name,
      titulo: meta.titulo ?? String(ruta.name),
      icono: meta.icono,
      hijos: [...hijosDeRutas, ...(meta.menuHijos ?? [])],
    },
  ];
}

/**
 * Arma las opciones del menú lateral a partir de las rutas con `meta.menu`, de modo que cada
 * módulo agrega las suyas sin editar un archivo común. Incluye las rutas que visita al menos uno
 * de los roles del usuario (un docente que además es tutor ve las opciones de ambos) y las ordena
 * por `meta.orden`.
 */
export function useMenu(roles: MaybeRefOrGetter<readonly string[]>): ComputedRef<OpcionMenu[]> {
  const router = useRouter();

  return computed(() => {
    const accesibles = rutasAccesibles(router.getRoutes(), toValue(roles));
    return accesibles
      .filter((ruta) => !obtenerMetaRuta(ruta).menuPadre)
      .flatMap((ruta) => aOpcionMenu(ruta, accesibles));
  });
}
