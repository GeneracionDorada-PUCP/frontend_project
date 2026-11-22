import { defineStore } from 'pinia';
import { ref } from 'vue';
import { promocionService } from '../services/promocionService';
import type { AnioPromocion, SeccionPromocion, SituacionAcademica } from '../types/Promocion';

export const usePromocionStore = defineStore('promocion', () => {
  const anios = ref<AnioPromocion[]>([]);
  const secciones = ref<SeccionPromocion[]>([]);
  const nomina = ref<SituacionAcademica[]>([]);
  const cargando = ref(false);
  const cargandoDetalle = ref(false);

  async function cargarAnios() {
    anios.value = await promocionService.anios();
  }

  async function cargarSecciones(anioId: string) {
    secciones.value = await promocionService.secciones(anioId);
  }

  async function cargarNomina(anioId: string, seccionId?: string, busqueda?: string) {
    cargando.value = true;
    try {
      nomina.value = await promocionService.listar(anioId, seccionId, busqueda);
    } finally {
      cargando.value = false;
    }
  }

  async function consultarDetalle(matriculaId: string): Promise<SituacionAcademica> {
    cargandoDetalle.value = true;
    try {
      const actualizada = await promocionService.consultar(matriculaId);
      const idx = nomina.value.findIndex((item) => item.matriculaId === matriculaId);
      if (idx !== -1) {
        nomina.value[idx] = actualizada;
      }
      return actualizada;
    } finally {
      cargandoDetalle.value = false;
    }
  }

  async function recalcularEstudiante(matriculaId: string): Promise<SituacionAcademica> {
    cargandoDetalle.value = true;
    try {
      const actualizada = await promocionService.calcular(matriculaId);
      const idx = nomina.value.findIndex((item) => item.matriculaId === matriculaId);
      if (idx !== -1) {
        nomina.value[idx] = actualizada;
      }
      return actualizada;
    } finally {
      cargandoDetalle.value = false;
    }
  }

  async function decidirPromocion(
    matriculaId: string,
    decision?: 'PROMOVIDO' | 'NO_PROMOVIDO' | 'AUTOMATICO',
  ) {
    const actualizada = await promocionService.decidir(matriculaId, decision);
    const idx = nomina.value.findIndex((item) => item.matriculaId === matriculaId);
    if (idx !== -1) {
      nomina.value[idx] = actualizada;
    }
    return actualizada;
  }

  return {
    anios,
    secciones,
    nomina,
    cargando,
    cargandoDetalle,
    cargarAnios,
    cargarSecciones,
    cargarNomina,
    consultarDetalle,
    recalcularEstudiante,
    decidirPromocion,
  };
});
