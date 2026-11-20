import { defineStore } from 'pinia';
import { ref } from 'vue';

import { usuariosService } from '../services/usuariosService';
import type { AnioEscolarItem, ComponenteCurricularItem } from '../types/usuarios';

const CLAVE_ANIOS = 'anios';
const CLAVE_CURSOS = 'cursos';
const PREFIJO_CLAVE_ANIO = 'cursos-anio:';

/**
 * Catálogos que comparten las ventanas de la pantalla de personal: los años escolares, el catálogo
 * completo de cursos y el de cursos vigentes de cada año. Cada uno se pide una sola vez y quien lo
 * pide mientras la primera petición sigue en curso espera esa misma petición.
 *
 * No hay vencimiento por tiempo: lo que otros módulos pueden cambiar (cursos, habilitaciones) solo se
 * reutiliza hasta que la pantalla llama a `invalidar` (al montarse, al desmontarse y al pulsar
 * «Actualizar») o a `invalidarCursos` (tras guardar cursos). Invalidar no borra lo ya cargado: la
 * próxima lectura vuelve a pedirlo y mientras tanto se sigue mostrando lo anterior.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del catálogo; cada acción interna sí cumple el límite.
export const useCatalogosUsuariosStore = defineStore('catalogosUsuarios', () => {
  const anios = ref<AnioEscolarItem[]>([]);
  const cursos = ref<ComponenteCurricularItem[]>([]);
  const cursosPorAnio = ref<Record<string, ComponenteCurricularItem[]>>({});
  /** Petición de cada catálogo, en curso o ya resuelta; una clave ausente significa «hay que pedirlo». */
  const peticiones = new Map<string, Promise<void>>();

  /**
   * Pide el catálogo la primera vez y reutiliza esa misma petición después. Un fallo no se recuerda:
   * se propaga a quien espera y la siguiente lectura vuelve a intentarlo. El resultado de una petición
   * anterior a una invalidación se guarda solo si nadie volvió a pedir el catálogo entretanto.
   */
  function pedirUnaVez<T>(
    clave: string,
    pedir: () => Promise<T>,
    guardar: (datos: T) => void,
  ): Promise<void> {
    const existente = peticiones.get(clave);
    if (existente) {
      return existente;
    }
    const peticion: Promise<void> = pedir().then(
      (datos) => {
        if (!peticiones.has(clave) || peticiones.get(clave) === peticion) {
          guardar(datos);
        }
      },
      (causa: unknown) => {
        if (peticiones.get(clave) === peticion) {
          peticiones.delete(clave);
        }
        throw causa;
      },
    );
    peticiones.set(clave, peticion);
    return peticion;
  }

  /** Años escolares; un fallo se propaga a quien llama. */
  function cargarAnios(): Promise<void> {
    return pedirUnaVez(
      CLAVE_ANIOS,
      () => usuariosService.listarAniosEscolares(),
      (datos) => {
        anios.value = datos;
      },
    );
  }

  /** Catálogo completo de cursos; un fallo se propaga a quien llama. */
  function cargarCursos(): Promise<void> {
    return pedirUnaVez(
      CLAVE_CURSOS,
      () => usuariosService.listarCursos(),
      (datos) => {
        cursos.value = datos;
      },
    );
  }

  /** Cursos vigentes de un año escolar (se leen con `cursosDelAnio`); un fallo se propaga a quien llama. */
  function cargarCursosDelAnio(anioId: string): Promise<void> {
    return pedirUnaVez(
      `${PREFIJO_CLAVE_ANIO}${anioId}`,
      () => usuariosService.listarCursosPorAnio(anioId),
      (datos) => {
        cursosPorAnio.value = { ...cursosPorAnio.value, [anioId]: datos };
      },
    );
  }

  /** Cursos vigentes del año ya cargados con `cargarCursosDelAnio`; vacío si aún no llegan. */
  function cursosDelAnio(anioId: string): ComponenteCurricularItem[] {
    return cursosPorAnio.value[anioId] ?? [];
  }

  /** Los cursos (completos y por año) se pedirán de nuevo en la próxima lectura; los años no. */
  function invalidarCursos(): void {
    for (const clave of peticiones.keys()) {
      if (clave !== CLAVE_ANIOS) {
        peticiones.delete(clave);
      }
    }
  }

  /** Todo se pedirá de nuevo en la próxima lectura. */
  function invalidar(): void {
    peticiones.clear();
  }

  return {
    anios,
    cursos,
    cargarAnios,
    cargarCursos,
    cargarCursosDelAnio,
    cursosDelAnio,
    invalidarCursos,
    invalidar,
  };
});
