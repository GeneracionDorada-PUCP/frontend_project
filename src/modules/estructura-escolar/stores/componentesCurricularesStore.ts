import { defineStore } from 'pinia';
import { ref } from 'vue';

import { componenteCurricularService } from '@/modules/estructura-escolar/services/componenteCurricularService';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type {
  ComponenteCurricular,
  ComponenteCurricularFormularioDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';
import type { AreaCurricular, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';

/**
 * Estado de los componentes curriculares (AC-H22) y de los catálogos que necesita el formulario
 * (áreas curriculares). Los errores de la API se propagan para que la pantalla los muestre.
 */
export const useComponentesCurricularesStore = defineStore('componentesCurriculares', () => {
  const componentes = ref<ComponenteCurricular[]>([]);
  const areas = ref<AreaCurricular[]>([]);
  const grados = ref<Grado[]>([]);
  const cargando = ref(false);
  const codigosReservados = ref<string[]>([]);
  const anioEscolarIdActual = ref('');

  /** Carga los componentes y el catálogo de áreas curriculares. */
  async function cargar(anioEscolarId: string): Promise<void> {
    anioEscolarIdActual.value = anioEscolarId;
    cargando.value = true;
    try {
      const [resultadoComponentes, resultadoAreas, resultadoGrados] = await Promise.allSettled([
        componenteCurricularService.listarCatalogo(anioEscolarId),
        estructuraEscolarService.listarAreasCurriculares(),
        estructuraEscolarService.listarGradosVigentes(),
      ]);
      if (resultadoAreas.status === 'fulfilled') {
        areas.value = resultadoAreas.value;
      }
      if (resultadoGrados.status === 'fulfilled') {
        grados.value = [...resultadoGrados.value].sort((a, b) =>
          a.nombre.localeCompare(b.nombre, 'es'),
        );
      }
      if (resultadoComponentes.status === 'rejected') {
        throw resultadoComponentes.reason;
      }
      if (resultadoAreas.status === 'rejected') {
        throw resultadoAreas.reason;
      }
      if (resultadoGrados.status === 'rejected') {
        throw resultadoGrados.reason;
      }
      componentes.value = resultadoComponentes.value.componentes;
      codigosReservados.value = resultadoComponentes.value.codigosReservados;
    } finally {
      cargando.value = false;
    }
  }

  async function recargarComponentes(): Promise<void> {
    const catalogo = await componenteCurricularService.listarCatalogo(anioEscolarIdActual.value);
    componentes.value = catalogo.componentes;
    codigosReservados.value = catalogo.codigosReservados;
  }

  async function crear(dto: ComponenteCurricularFormularioDto): Promise<ComponenteCurricular> {
    const creado = await componenteCurricularService.crear(dto, anioEscolarIdActual.value);
    await recargarComponentes();
    return creado;
  }

  async function actualizar(
    id: string,
    dto: ComponenteCurricularFormularioDto,
  ): Promise<ComponenteCurricular> {
    const actualizado = await componenteCurricularService.actualizar(
      id,
      dto,
      anioEscolarIdActual.value,
    );
    await recargarComponentes();
    return actualizado;
  }

  async function eliminar(id: string): Promise<void> {
    await componenteCurricularService.eliminar(id, anioEscolarIdActual.value);
    await recargarComponentes();
  }

  return {
    componentes,
    areas,
    grados,
    codigosReservados,
    cargando,
    cargar,
    recargarComponentes,
    crear,
    actualizar,
    eliminar,
  };
});
