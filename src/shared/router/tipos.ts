import type { Component } from 'vue';
import type { RouteLocationRaw, RouteRecordNameGeneric, RouteRecordNormalized } from 'vue-router';

export type OpcionSubmenu = {
  titulo: string;
  nombre?: NonNullable<RouteRecordNameGeneric>;
  icono?: Component;
  destino?: RouteLocationRaw;
  deshabilitada?: boolean;
  estado?: string;
};

/**
 * Campos de `meta` que usan las rutas del proyecto. Al definir una ruta se declara con
 * `satisfies MetaRuta` para que TypeScript revise los nombres y los tipos.
 */
export type MetaRuta = {
  /** Texto de la opción del menú lateral y título de la pantalla. */
  titulo?: string;
  /** Icono de Lucide que acompaña a la opción del menú lateral. */
  icono?: Component;
  /** Roles con acceso a la ruta. Si se omite, cualquier sesión puede entrar. */
  roles?: string[];
  /**
   * Roles para los que la ruta aparece en el menú lateral. Si se omite, aparece para todos los
   * roles con acceso (`roles`). Sirve para que un rol pueda entrar a una ruta sin que ocupe un
   * lugar en su menú.
   */
  menuRoles?: string[];
  /** Si es `true`, la ruta aparece como opción del menú lateral. */
  menu?: boolean;
  /** Posición de la opción en el menú, de menor a mayor. */
  orden?: number;
  /**
   * Nombre de la opción del menú que se resalta mientras se visita esta ruta. Sirve para una
   * pantalla que no tiene opción propia en el menú y se alcanza desde otra (por ejemplo, una
   * configuración que se abre desde su listado).
   */
  menuActivo?: NonNullable<RouteRecordNameGeneric>;
  /** Identifica el grupo desplegable al que pertenece una opción del menú. */
  menuPadre?: NonNullable<RouteRecordNameGeneric>;
  /** Opciones virtuales del grupo que aún no tienen una ruta implementada. */
  menuHijos?: OpcionSubmenu[];
  /** Opción activa por rol cuando una ruta es compartida por dos menús. */
  menuActivoPorRol?: Partial<Record<string, NonNullable<RouteRecordNameGeneric>>>;
  /** Si es `true`, la ruta no requiere autenticación (login, no autorizado, 404). */
  publica?: boolean;
};

/**
 * Devuelve el `meta` de una ruta, ya registrada o la que se está visitando, con el tipo del
 * proyecto. Vue Router lo tipa como un objeto abierto (`unknown`) y la ampliación de sus tipos no
 * aplica en la versión usada.
 */
export function obtenerMetaRuta(ruta: Pick<RouteRecordNormalized, 'meta'>): MetaRuta {
  return ruta.meta as MetaRuta;
}
