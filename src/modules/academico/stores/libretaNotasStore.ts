import { defineStore } from 'pinia';
import { ref } from 'vue';

import { libretaNotasService } from '../services/libretaNotasService';
import type { AnioLibreta, EstudianteLibreta, LibretaNotas } from '../types/LibretaNotas';

/** Estado de la consulta de libretas; los permisos y los resultados los decide el backend. */
export const useLibretaNotasStore = defineStore('libretaNotas', () => {
  const anios = ref<AnioLibreta[]>([]);
  const estudiantes = ref<EstudianteLibreta[]>([]);
  const libreta = ref<LibretaNotas | null>(null);
  const cargandoEstudiantes = ref(false);
  const cargandoLibreta = ref(false);
  let versionEstudiantes = 0;
  let versionLibreta = 0;

  async function cargarAnios(): Promise<void> {
    anios.value = await libretaNotasService.listarAnios();
  }

  async function cargarEstudiantes(
    anioEscolarId: string,
    asignacionCursoId?: string,
  ): Promise<void> {
    const actual = ++versionEstudiantes;
    cargandoEstudiantes.value = true;
    try {
      const lista = await libretaNotasService.listarEstudiantes(anioEscolarId, asignacionCursoId);
      if (actual === versionEstudiantes) {
        estudiantes.value = lista;
      }
    } finally {
      if (actual === versionEstudiantes) {
        cargandoEstudiantes.value = false;
      }
    }
  }

  async function abrirLibreta(matriculaId: string): Promise<void> {
    const actual = ++versionLibreta;
    cargandoLibreta.value = true;
    try {
      const consulta = await libretaNotasService.consultar(matriculaId);
      if (actual === versionLibreta) {
        libreta.value = consulta;
      }
    } finally {
      if (actual === versionLibreta) {
        cargandoLibreta.value = false;
      }
    }
  }

  function cerrarLibreta(): void {
    versionLibreta += 1;
    libreta.value = null;
    cargandoLibreta.value = false;
  }

  return {
    anios,
    estudiantes,
    libreta,
    cargandoEstudiantes,
    cargandoLibreta,
    cargarAnios,
    cargarEstudiantes,
    abrirLibreta,
    cerrarLibreta,
  };
});
