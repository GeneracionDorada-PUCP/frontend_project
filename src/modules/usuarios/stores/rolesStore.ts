import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { interpretarErrorApi, obtenerDetalleError } from '@/shared/api/errores';

import { usuariosService } from '../services/usuariosService';
import type {
  AdvertenciaRoles,
  FichaPersona,
  FilaAdministrativo,
  MotivoRol,
  PayloadActualizarPersona,
  PayloadRegistrarPersona,
  PersonaRegistrada,
  RechazoRol,
  ResumenAdministrativos,
  RolNombre,
  VistaRolesPersona,
} from '../types/usuarios';
import { useCatalogosUsuariosStore } from './catalogosUsuariosStore';

/** Roles que se asignan o quitan desde la gestión de roles; Tutor y Estudiante no se envían nunca. */
const ROLES_GESTIONABLES: readonly RolNombre[] = [
  'Director',
  'Administrador',
  'Docente',
  'Apoderado',
];

/** Plural simple: «1 estudiante», «3 estudiantes». */
function conUnidad(cantidad: number, singular: string): string {
  return `${cantidad} ${singular}${cantidad === 1 ? '' : 's'}`;
}

/**
 * Frase, en «usted», de cada motivo por el que un rol no se puede cambiar. Los motivos de conteo usan
 * `cantidad`; si falta, la frase se dice sin número.
 */
const TEXTO_DE_MOTIVO: Record<MotivoRol, (cantidad: number | null) => string> = {
  ESTUDIANTE_EXCLUSIVO: () =>
    'El rol de Estudiante es exclusivo: no se le pueden agregar otros roles ni asignarlo a otra cuenta.',
  TUTOR_GESTIONADO_POR_TUTORIA: () =>
    'El rol de Tutor no se asigna ni se quita aquí: se gestiona desde la asignación de tutorías.',
  DOCENTE_ES_TUTOR: () => 'Es tutor de una sección. Libere la tutoría antes de quitarle el rol.',
  APODERADO_UNICO_DE_ESTUDIANTES: (cantidad) =>
    `Es el único apoderado de ${cantidad === null ? 'uno o más estudiantes' : conUnidad(cantidad, 'estudiante')}. Vincule otro apoderado desde Matrícula antes de quitarle el rol.`,
  DOCENTE_CON_CLASES_ASIGNADAS: (cantidad) =>
    cantidad === 1
      ? 'Tiene 1 clase asignada en horarios vigentes. Libérela antes de quitarle el rol.'
      : `Tiene ${cantidad === null ? '' : `${cantidad} `}clases asignadas en horarios vigentes. Libérelas antes de quitarle el rol.`,
  AUTOQUITAR_ADMINISTRADOR: () => 'No puede quitarse su propio rol de Administrador.',
  ULTIMO_ADMINISTRADOR: () => 'No puede quitar el rol al último Administrador activo del colegio.',
  SIN_ROLES: () => 'La cuenta debe conservar al menos un rol.',
};

/**
 * Indica si un elemento del detalle tiene la forma de un rechazo: `rol` cadena o null, un motivo
 * conocido y, si viene, `cantidad` numérica.
 */
function esRechazoRol(elemento: unknown): elemento is RechazoRol {
  if (typeof elemento !== 'object' || elemento === null) {
    return false;
  }
  const { rol, motivo, cantidad } = elemento as {
    rol?: unknown;
    motivo?: unknown;
    cantidad?: unknown;
  };
  return (
    (rol === null || typeof rol === 'string') &&
    typeof motivo === 'string' &&
    Object.keys(TEXTO_DE_MOTIVO).includes(motivo) &&
    (cantidad === undefined || typeof cantidad === 'number')
  );
}

/**
 * Rechazos que el servidor envía en el `detalle` del 422 (código `CAMBIO_ROLES_RECHAZADO`); los
 * elementos que no tengan la forma de un rechazo se descartan.
 */
function extraerMotivos(causa: unknown): RechazoRol[] {
  const detalle = obtenerDetalleError(causa);
  return Array.isArray(detalle) ? detalle.filter(esRechazoRol) : [];
}

/**
 * Estado de la gestión de roles: los roles de la persona abierta, la lista de personal administrativo
 * con su resumen, el catálogo de cursos para los perfiles de docente, si carga o guarda, y el último
 * error con los motivos de rechazo del servidor. El catálogo de cursos vive en el store de catálogos,
 * que lo comparte con las demás ventanas de personal; aquí solo se lee desde allí.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useRolesStore = defineStore('roles', () => {
  const catalogos = useCatalogosUsuariosStore();
  const vista = ref<VistaRolesPersona | null>(null);
  const administrativos = ref<FilaAdministrativo[]>([]);
  const resumen = ref<ResumenAdministrativos | null>(null);
  const cursos = computed(() => catalogos.cursos);
  const cargando = ref(false);
  /** Carga de la lista de administrativos; aparte de `cargando` para que abrir la ventana de roles no la parpadee. */
  const cargandoAdministrativos = ref(false);
  const guardando = ref(false);
  const error = ref<string | null>(null);
  /** Mensaje del último fallo al cargar la lista de administrativos; ninguna otra acción lo toca. */
  const errorLista = ref<string | null>(null);
  const motivosRechazo = ref<RechazoRol[]>([]);

  function limpiarError(): void {
    error.value = null;
    motivosRechazo.value = [];
  }

  function registrarError(causa: unknown): void {
    error.value = interpretarErrorApi(causa).mensaje;
    motivosRechazo.value = extraerMotivos(causa);
  }

  /** Vuelve a pedir los roles de la persona sin tocar `cargando`; un fallo queda en `error`. */
  async function recargarVista(personaId: string): Promise<void> {
    try {
      vista.value = await usuariosService.obtenerRolesPersona(personaId);
    } catch (causa) {
      registrarError(causa);
    }
  }

  async function cargarRoles(personaId: string): Promise<void> {
    cargando.value = true;
    limpiarError();
    vista.value = null;
    await recargarVista(personaId);
    cargando.value = false;
  }

  /**
   * Fija los roles de la persona y recarga la vista. Solo envía los roles gestionables; `cursosIds`
   * son los cursos del perfil de docente que se crea o reactiva.
   *
   * @returns Los avisos del servidor, o `null` si falló (el motivo queda en `error` y `motivosRechazo`).
   */
  async function guardarRoles(
    personaId: string,
    roles: RolNombre[],
    cursosIds?: string[],
  ): Promise<AdvertenciaRoles[] | null> {
    guardando.value = true;
    limpiarError();
    try {
      const gestionables = roles.filter((rol) => ROLES_GESTIONABLES.includes(rol));
      const resultado = await usuariosService.fijarRolesPersona(personaId, gestionables, cursosIds);
      await recargarVista(personaId);
      return resultado.advertencias;
    } catch (causa) {
      registrarError(causa);
      return null;
    } finally {
      guardando.value = false;
    }
  }

  /**
   * Pide la lista de administrativos. Con `silencioso` es una actualización en segundo plano: no enciende el
   * indicador de carga y, si falla, deja la lista anterior sin mostrar ningún error.
   */
  async function cargarAdministrativos(
    filtro?: { busqueda?: string; rol?: 'Director' | 'Administrador' },
    { silencioso = false }: { silencioso?: boolean } = {},
  ): Promise<void> {
    if (!silencioso) {
      cargandoAdministrativos.value = true;
      limpiarError();
      errorLista.value = null;
    }
    try {
      const lista = await usuariosService.listarAdministrativos(filtro);
      administrativos.value = lista.items;
      resumen.value = lista.resumen;
    } catch (causa) {
      if (!silencioso) {
        registrarError(causa);
        errorLista.value = error.value;
      }
    } finally {
      if (!silencioso) {
        cargandoAdministrativos.value = false;
      }
    }
  }

  /**
   * Carga el catálogo de cursos, que el store de catálogos pide una sola vez y reutiliza; un fallo
   * queda en `error` y deja los cursos como estaban.
   */
  async function cargarCursos(): Promise<void> {
    limpiarError();
    try {
      await catalogos.cargarCursos();
    } catch (causa) {
      registrarError(causa);
    }
  }

  /** @returns El alta realizada, o `null` si falló (el motivo queda en `error`). */
  async function registrarPersona(
    payload: PayloadRegistrarPersona,
  ): Promise<PersonaRegistrada | null> {
    guardando.value = true;
    limpiarError();
    try {
      return await usuariosService.registrarPersona(payload);
    } catch (causa) {
      registrarError(causa);
      return null;
    } finally {
      guardando.value = false;
    }
  }

  /**
   * Actualiza los datos personales; si la persona está en la lista de administrativos, su fila toma
   * los datos nuevos sin volver a pedir la lista.
   *
   * @returns La ficha actualizada, o `null` si falló (el motivo queda en `error`).
   */
  async function actualizarPersona(
    personaId: string,
    payload: PayloadActualizarPersona,
  ): Promise<FichaPersona | null> {
    guardando.value = true;
    limpiarError();
    try {
      const ficha = await usuariosService.actualizarPersona(personaId, payload);
      administrativos.value = administrativos.value.map((fila) =>
        fila.personaId === ficha.personaId ? { ...fila, ...ficha } : fila,
      );
      return ficha;
    } catch (causa) {
      registrarError(causa);
      return null;
    } finally {
      guardando.value = false;
    }
  }

  /** Frase del motivo; `cantidad` es lo que bloquea cuando el motivo es un conteo. */
  function textoDeMotivo(motivo: MotivoRol, cantidad?: number | null): string {
    return TEXTO_DE_MOTIVO[motivo](cantidad ?? null);
  }

  return {
    vista,
    administrativos,
    resumen,
    cursos,
    cargando,
    cargandoAdministrativos,
    guardando,
    error,
    errorLista,
    motivosRechazo,
    limpiarError,
    cargarRoles,
    guardarRoles,
    cargarAdministrativos,
    cargarCursos,
    registrarPersona,
    actualizarPersona,
    textoDeMotivo,
  };
});
