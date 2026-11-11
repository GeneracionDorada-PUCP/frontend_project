import { computed, toValue, type Component, type ComputedRef, type MaybeRefOrGetter } from 'vue';
import { useRouter, type RouteRecordNameGeneric } from 'vue-router';

import { obtenerMetaRuta, type OpcionSubmenu } from '@/shared/router/tipos';

export interface OpcionMenu {
  nombre: NonNullable<RouteRecordNameGeneric>;
  titulo: string;
  icono?: Component;
  hijos?: OpcionSubmenu[];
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

    const rutasAccesibles = router
      .getRoutes()
      .filter((ruta) => obtenerMetaRuta(ruta).menu === true)
      .filter((ruta) => {
        const meta = obtenerMetaRuta(ruta);
        const rolesRuta = meta.menuRoles ?? meta.roles;
        return rolesRuta === undefined || rolesActuales.some((rol) => rolesRuta.includes(rol));
      })
      .sort((a, b) => (obtenerMetaRuta(a).orden ?? 0) - (obtenerMetaRuta(b).orden ?? 0));

    return rutasAccesibles
      .filter((ruta) => !obtenerMetaRuta(ruta).menuPadre)
      .flatMap((ruta) => {
        if (ruta.name === undefined) {
          return [];
        }
        const meta = obtenerMetaRuta(ruta);
        const hijosDeRutas = rutasAccesibles
          .filter((hija) => obtenerMetaRuta(hija).menuPadre === ruta.name)
          .flatMap((hija) => {
            if (hija.name === undefined) {
              return [];
            }
            const metaHija = obtenerMetaRuta(hija);
            return [
              {
                nombre: hija.name,
                titulo: metaHija.titulo ?? String(hija.name),
                icono: metaHija.icono,
              } satisfies OpcionSubmenu,
            ];
          });
        return [
          {
            nombre: ruta.name,
            titulo: meta.titulo ?? String(ruta.name),
            icono: meta.icono,
            hijos: [...hijosDeRutas, ...(meta.menuHijos ?? [])],
          },
        ];
      });
  });
}
