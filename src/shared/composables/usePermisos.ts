import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue';

/**
 * Contrato de configuracion para la resolucion de roles de usuario en el frontend.
 * Sigue el patron de inversion de dependencias para garantizar que `shared/` no tenga
 * acoplamiento directo con el modulo `modules/auth` ni con un store especifico de Pinia.
 */
export interface ConfiguracionPermisos {
  /** Obtiene la lista de roles asignados al usuario con sesion activa. */
  obtenerRoles: () => string[];
}

let configuracionPermisos: ConfiguracionPermisos | null = null;

/**
 * Registra el proveedor de roles desde el modulo de autenticacion.
 *
 * El modulo `auth` invoca esta funcion al iniciar la sesion para permitir que los
 * componentes y composables transversales de `shared/` consulten los roles del usuario
 * sin importar directamente la logica interna de autenticacion.
 *
 * @param config - Objeto con la funcion `obtenerRoles` para consultar los roles actuales.
 */
export function configurarPermisos(config: { obtenerRoles: () => string[] }): void {
  configuracionPermisos = config;
}

/**
 * Composable que determina si el usuario en sesion cuenta con autorizacion para una accion
 * o vista segun los roles requeridos.
 *
 * Devuelve una referencia computada (`ComputedRef<boolean>`) para actualizarse reactivamente
 * tanto si cambian los roles del usuario en el store como si varia la coleccion de roles
 * requeridos (si se pasa una referencia reactiva o funcion getter).
 *
 * Reglas de evaluacion:
 * 1. Si no se ha configurado el proveedor de roles, devuelve `false` y advierte en consola
 *    para evitar brechas de seguridad por falta de inicializacion.
 * 2. Si `rolesRequeridos` no especifica ningun rol (arreglo vacio), devuelve `true` ya que
 *    se considera una accion o elemento de acceso universal.
 * 3. Si el usuario posee al menos uno de los roles requeridos, devuelve `true`.
 * 4. Si ninguno de los roles del usuario coincide con los requeridos, devuelve `false`.
 *
 * @param rolesRequeridos - Roles necesarios para habilitar la operacion (valor fijo, ref o getter).
 * @returns `ComputedRef<boolean>` que indica si el usuario posee los permisos requeridos.
 *
 * @example
 * ```ts
 * // En script setup:
 * const puedeCrearDocente = usePermisos(['Director', 'Administrador']);
 * ```
 *
 * @example
 * ```html
 * <!-- En template: -->
 * <button v-if="puedeCrearDocente">Crear docente</button>
 * ```
 */
export function usePermisos(rolesRequeridos: MaybeRefOrGetter<string[]>): ComputedRef<boolean> {
  return computed(() => {
    // Si la configuracion de permisos no fue registrada por `auth`, se deniega el acceso
    // por seguridad defensiva y se notifica al desarrollador para subsanar el arranque.
    if (configuracionPermisos === null) {
      // oxlint-disable-next-line no-console -- aviso de desarrollo: el frontend no tiene un logger propio.
      console.warn(
        '[usePermisos] El sistema de permisos no ha sido configurado. ' +
          'Llama a configurarPermisos() antes de usarlo.',
      );
      return false;
    }

    const rolesExigidos = toValue(rolesRequeridos);

    // Un conjunto de roles vacio significa que la accion o elemento no exige privilegios
    // especificos y cualquier usuario puede interactuar con el.
    if (rolesExigidos.length === 0) {
      return true;
    }

    const rolesUsuario = configuracionPermisos.obtenerRoles();

    // Se concede acceso si al menos uno de los roles del usuario coincide con los requeridos.
    return rolesExigidos.some((rol) => rolesUsuario.includes(rol));
  });
}
