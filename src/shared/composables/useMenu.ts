import { computed, toValue, type Component, type ComputedRef, type MaybeRefOrGetter } from 'vue';
import { useRouter, type RouteRecordNameGeneric } from 'vue-router';

import { obtenerMetaRuta } from '@/shared/router/tipos';

export interface OpcionMenu {
  nombre: NonNullable<RouteRecordNameGeneric>;
  titulo: string;
  icono?: Component;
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
    const rolesActuales = toValue(roles);

    return router
      .getRoutes()
      .filter((ruta) => obtenerMetaRuta(ruta).menu === true)
      .filter((ruta) => {
        const meta = obtenerMetaRuta(ruta);
        const rolesRuta = meta.menuRoles ?? meta.roles;
        return rolesRuta === undefined || rolesActuales.some((rol) => rolesRuta.includes(rol));
      })
      .sort((a, b) => (obtenerMetaRuta(a).orden ?? 0) - (obtenerMetaRuta(b).orden ?? 0))
      .flatMap((ruta) => {
        if (ruta.name === undefined) {
          return [];
        }
        const meta = obtenerMetaRuta(ruta);
        return [{ nombre: ruta.name, titulo: meta.titulo ?? String(ruta.name), icono: meta.icono }];
      });
  });
}
