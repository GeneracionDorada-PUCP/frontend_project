import { defineStore } from 'pinia';
import { ref } from 'vue';
import { promocionService } from '../services/promocionService';
import type { AnioPromocion, SeccionPromocion, SituacionAcademica } from '../types/Promocion';

export const usePromocionStore = defineStore('promocion', () => {
  const anios = ref<AnioPromocion[]>([]); const secciones = ref<SeccionPromocion[]>([]); const nomina = ref<SituacionAcademica[]>([]); const cargando = ref(false);
  async function cargarAnios() { anios.value = await promocionService.anios(); }
  async function cargarSecciones(anioId: string) { secciones.value = await promocionService.secciones(anioId); }
  async function cargarNomina(anioId: string, seccionId?: string, busqueda?: string) { cargando.value = true; try { nomina.value = await promocionService.listar(anioId, seccionId, busqueda); } finally { cargando.value = false; } }
  return { anios, secciones, nomina, cargando, cargarAnios, cargarSecciones, cargarNomina };
});
