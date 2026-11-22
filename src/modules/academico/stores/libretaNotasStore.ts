import { defineStore } from 'pinia';
import { ref } from 'vue';

import { libretaNotasService } from '../services/libretaNotasService';
import type {
  AnioLibreta,
  EstudianteLibreta,
  LibretaNotas,
  SeccionLibreta,
} from '../types/LibretaNotas';

/** Estado de la consulta de libretas; los permisos y los resultados los decide el backend. */
export const useLibretaNotasStore = defineStore('libretaNotas', () => {
  const anios = ref<AnioLibreta[]>([]);
  const estudiantes = ref<EstudianteLibreta[]>([]);
  const secciones = ref<SeccionLibreta[]>([]);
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
    seccionGradoAnioId?: string,
  ): Promise<void> {
    const actual = ++versionEstudiantes;
    cargandoEstudiantes.value = true;
    try {
      const lista = await libretaNotasService.listarEstudiantes(
        anioEscolarId,
        asignacionCursoId,
        seccionGradoAnioId,
      );
      if (actual === versionEstudiantes) {
        estudiantes.value = lista;
      }
    } finally {
      if (actual === versionEstudiantes) {
        cargandoEstudiantes.value = false;
      }
    }
  }

  async function cargarSecciones(anioEscolarId: string): Promise<void> {
    secciones.value = await libretaNotasService.listarSecciones(anioEscolarId);
  }

  async function abrirLibreta(matriculaId: string, asignacionCursoId?: string): Promise<void> {
    const actual = ++versionLibreta;
    cargandoLibreta.value = true;
    try {
      const consulta = asignacionCursoId
        ? await libretaNotasService.consultar(matriculaId, asignacionCursoId)
        : await libretaNotasService.consultar(matriculaId);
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
    secciones,
    libreta,
    cargandoEstudiantes,
    cargandoLibreta,
    cargarAnios,
    cargarEstudiantes,
    cargarSecciones,
    abrirLibreta,
    cerrarLibreta,
  };
});
