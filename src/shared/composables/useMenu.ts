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
 * módulo agrega las suyas sin editar un archivo común. Solo incluye las rutas que el rol puede
 * visitar y las ordena por `meta.orden`.
 */
export function useMenu(rol: MaybeRefOrGetter<string | null>): ComputedRef<OpcionMenu[]> {
  const router = useRouter();

  return computed(() => {
    const rolActual = toValue(rol);

    return router
      .getRoutes()
      .filter((ruta) => obtenerMetaRuta(ruta).menu === true)
      .filter((ruta) => {
        const meta = obtenerMetaRuta(ruta);
        const roles = meta.menuRoles ?? meta.roles;
        return roles === undefined || (rolActual !== null && roles.includes(rolActual));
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
