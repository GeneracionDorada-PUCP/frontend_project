import { defineStore } from 'pinia';
import { ref } from 'vue';

import { componenteCurricularService } from '@/modules/estructura-escolar/services/componenteCurricularService';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type {
  ComponenteCurricular,
  CreateComponenteCurricularDto,
  UpdateComponenteCurricularDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';
import type { AreaCurricular, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';

/**
 * Estado de los componentes curriculares (AC-H22) y de los catálogos que necesita el formulario
 * (grados y áreas curriculares). Los errores de la API se propagan para que la pantalla los muestre.
 */
export const useComponentesCurricularesStore = defineStore('componentesCurriculares', () => {
  const componentes = ref<ComponenteCurricular[]>([]);
  const grados = ref<Grado[]>([]);
  const areas = ref<AreaCurricular[]>([]);
  const cargando = ref(false);

  /** Carga los componentes y los catálogos de grados y áreas. */
  async function cargar(): Promise<void> {
    cargando.value = true;
    try {
      const [listaComponentes, listaGrados, listaAreas] = await Promise.all([
        componenteCurricularService.listar(),
        estructuraEscolarService.listarGradosVigentes(),
        estructuraEscolarService.listarAreasCurriculares(),
      ]);
      componentes.value = listaComponentes;
      grados.value = [...listaGrados].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      areas.value = listaAreas;
    } finally {
      cargando.value = false;
    }
  }

  async function recargarComponentes(): Promise<void> {
    componentes.value = await componenteCurricularService.listar();
  }

  async function crear(dto: CreateComponenteCurricularDto): Promise<ComponenteCurricular> {
    const creado = await componenteCurricularService.crear(dto);
    await recargarComponentes();
    return creado;
  }

  async function actualizar(
    id: string,
    dto: UpdateComponenteCurricularDto,
  ): Promise<ComponenteCurricular> {
    const actualizado = await componenteCurricularService.actualizar(id, dto);
    await recargarComponentes();
    return actualizado;
  }

  async function eliminar(id: string): Promise<void> {
    await componenteCurricularService.eliminar(id);
    await recargarComponentes();
  }

  return { componentes, grados, areas, cargando, cargar, crear, actualizar, eliminar };
});
