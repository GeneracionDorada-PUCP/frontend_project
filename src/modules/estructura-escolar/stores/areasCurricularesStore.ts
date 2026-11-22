import { defineStore } from 'pinia';
import { ref } from 'vue';

import { areaCurricularService } from '@/modules/estructura-escolar/services/areaCurricularService';
import { competenciasService } from '@/modules/estructura-escolar/services/competenciasService';
import type {
  AreaCurricular,
  Competencia,
  CreateAreaCurricularDto,
  CreateCompetenciaDto,
  FiltroAreaCurricular,
  UpdateAreaCurricularDto,
  UpdateCompetenciaDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';

/**
 * Store Pinia para la gestión del catálogo de Áreas Curriculares y Competencias del MINEDU.
 */
export const useAreasCurricularesStore = defineStore('areasCurriculares', () => {
  const areas = ref<AreaCurricular[]>([]);
  const cargando = ref(false);
  const guardando = ref(false);
  const filtroBuscar = ref('');
  const filtroVigencia = ref<boolean | undefined>(undefined);

  /** Carga la lista de áreas curriculares con sus competencias asociadas. */
  async function cargar(filtro?: FiltroAreaCurricular): Promise<void> {
    cargando.value = true;
    try {
      const parametrosFiltro: FiltroAreaCurricular = {
        buscar: filtro?.buscar ?? filtroBuscar.value,
        vigencia: filtro?.vigencia !== undefined ? filtro.vigencia : filtroVigencia.value,
      };

      const [listaAreas, listaCompetencias] = await Promise.all([
        areaCurricularService.listar(parametrosFiltro),
        competenciasService.listar().catch(() => [] as Competencia[]),
      ]);

      // Asociamos competencias si el backend no las trajo incluidas en el área
      areas.value = listaAreas.map((area) => {
        const competenciasAsociadas =
          area.competencias && area.competencias.length > 0
            ? area.competencias
            : listaCompetencias.filter((c) => c.areaCurricularId === area.id);

        return {
          ...area,
          competencias: competenciasAsociadas,
        };
      });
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

  /** Aplica el borrado lógico a un área curricular (PATCH vigencia: false) y recarga la lista. */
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

  /** Registra una nueva competencia asociada a un área curricular. */
  async function crearCompetencia(dto: CreateCompetenciaDto): Promise<Competencia> {
    guardando.value = true;
    try {
      const nueva = await competenciasService.crear(dto);
      await cargar();
      return nueva;
    } finally {
      guardando.value = false;
    }
  }

  /** Actualiza los datos de una competencia. */
  async function actualizarCompetencia(
    id: string,
    dto: UpdateCompetenciaDto,
  ): Promise<Competencia> {
    guardando.value = true;
    try {
      const actualizada = await competenciasService.actualizar(id, dto);
      await cargar();
      return actualizada;
    } finally {
      guardando.value = false;
    }
  }

  /** Realiza el borrado lógico de una competencia. */
  async function eliminarCompetencia(id: string): Promise<Competencia> {
    guardando.value = true;
    try {
      const eliminada = await competenciasService.eliminar(id);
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
    crearCompetencia,
    actualizarCompetencia,
    eliminarCompetencia,
  };
});
