import { defineStore } from 'pinia';
import { ref } from 'vue';

import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';

/**
 * Las listas de docentes, estudiantes y apoderados de Personal administrativo. Viven aquí y no en la pantalla
 * para que, al volver a ella, sus tablas y contadores aparezcan al instante con lo último que se cargó mientras
 * se actualizan en segundo plano.
 */
export const useListasPersonasStore = defineStore('listasPersonas', () => {
  const docentes = ref<DocenteItem[]>([]);
  const estudiantes = ref<EstudianteItem[]>([]);
  const apoderados = ref<ApoderadoItem[]>([]);
  /** Ya se cargaron una vez: los totales son reales (antes de eso un 0 no significa «sin personas»). */
  const cargadas = ref(false);

  return { docentes, estudiantes, apoderados, cargadas };
});
