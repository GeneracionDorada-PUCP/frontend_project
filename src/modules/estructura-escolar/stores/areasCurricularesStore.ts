import { defineStore } from 'pinia';
import { ref } from 'vue';

import { areaCurricularService } from '@/modules/estructura-escolar/services/areaCurricularService';
import type {
  AreaCurricular,
  CreateAreaCurricularDto,
  FiltroAreaCurricular,
  UpdateAreaCurricularDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';

/**
 * Store Pinia para la gestión del catálogo de Áreas Curriculares del MINEDU.
 */
export const useAreasCurricularesStore = defineStore('areasCurriculares', () => {
  const areas = ref<AreaCurricular[]>([]);
  const cargando = ref(false);
  const guardando = ref(false);
  const filtroBuscar = ref('');
  const filtroVigencia = ref<boolean | undefined>(undefined);

  /** Carga la lista de áreas curriculares aplicando los filtros actuales. */
  async function cargar(filtro?: FiltroAreaCurricular): Promise<void> {
    cargando.value = true;
    try {
      const parametrosFiltro: FiltroAreaCurricular = {
        buscar: filtro?.buscar ?? filtroBuscar.value,
        vigencia: filtro?.vigencia !== undefined ? filtro.vigencia : filtroVigencia.value,
      };
      areas.value = await areaCurricularService.listar(parametrosFiltro);
    } finally {
      cargando.value = false;
    }
  }

  /** Registra una nueva área curricular y recarga la lista. */
  async function crear(dto: CreateAreaCurricularDto): Promise<AreaCurricular> {
    guardando.value = true;
    try {
      const nueva = await areaCurricularService.crear(dto);
      await cargar();
      return nueva;
    } finally {
      guardando.value = false;
    }
  }

  /** Actualiza un área curricular y recarga la lista. */
  async function actualizar(
    id: string,
    dto: UpdateAreaCurricularDto,
  ): Promise<AreaCurricular> {
    guardando.value = true;
    try {
      const actualizada = await areaCurricularService.actualizar(id, dto);
      await cargar();
      return actualizada;
    } finally {
      guardando.value = false;
    }
  }

  /** Aplica el borrado lógico a un área curricular y recarga la lista. */
  async function eliminar(id: string): Promise<AreaCurricular> {
    guardando.value = true;
    try {
      const eliminada = await areaCurricularService.eliminar(id);
      await cargar();
      return eliminada;
    } finally {
      guardando.value = false;
    }
  }

  return {
    areas,
    cargando,
    guardando,
    filtroBuscar,
    filtroVigencia,
    cargar,
    crear,
    actualizar,
    eliminar,
  };
});
