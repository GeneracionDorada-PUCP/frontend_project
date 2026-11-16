import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { estructuraEscolarService as servicio } from '../services/estructuraEscolarService';
import type {
  AnioEscolar,
  CrearSeccionDto,
  EditarSeccionDto,
  Grado,
  SeccionGradoAnio,
} from '../types/EstructuraEscolar';

/** CF-H07 tiene su propia consulta anual; no carga ni modifica el régimen de evaluación. */
export const useSeccionesStore = defineStore('secciones', () => {
  const anios = ref<AnioEscolar[]>([]);
  const grados = ref<Grado[]>([]);
  const secciones = ref<SeccionGradoAnio[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const cargandoCatalogos = ref(false);
  const cargandoSecciones = ref(false);
  const guardando = ref(false);
  const listadoDisponible = ref(false);
  let consulta = 0;

  const anioSeleccionado = computed(
    () => anios.value.find((a) => a.id === anioSeleccionadoId.value) ?? null,
  );
  const totalCapacidad = computed(() => secciones.value.reduce((total, s) => total + s.aforo, 0));
  const grupos = computed(() => {
    const catalogo = new Map(grados.value.map((g) => [g.id, g]));
    // Una sección existente no desaparece si su grado dejó de estar vigente.
    for (const seccion of secciones.value) {
      if (!catalogo.has(seccion.gradoId)) {
        catalogo.set(
          seccion.gradoId,
          seccion.grado ?? { id: seccion.gradoId, nombre: 'Grado no disponible', vigente: false },
        );
      }
    }
    return [...catalogo.values()]
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
      .map((grado) => {
        const lista = secciones.value
          .filter((s) => s.gradoId === grado.id)
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
        return { grado, secciones: lista, capacidad: lista.reduce((suma, s) => suma + s.aforo, 0) };
      });
  });

  async function cargarCatalogos(): Promise<void> {
    ++consulta;
    listadoDisponible.value = false;
    secciones.value = [];
    cargandoSecciones.value = false;
    cargandoCatalogos.value = true;
    try {
      const [listaAnios, listaGrados] = await Promise.all([
        servicio.listarAniosEscolares(),
        servicio.listarGradosVigentes(),
      ]);
      anios.value = [...listaAnios].sort((a, b) => b.anio - a.anio);
      grados.value = listaGrados;
    } finally {
      cargandoCatalogos.value = false;
    }
  }

  async function seleccionarAnio(id: string | null): Promise<void> {
    if (guardando.value) {
      return;
    }
    const vigente = ++consulta;
    anioSeleccionadoId.value = id;
    listadoDisponible.value = false;
    secciones.value = [];
    cargandoSecciones.value = false;
    if (!id || !anios.value.some((a) => a.id === id)) {
      return;
    }
    cargandoSecciones.value = true;
    try {
      const lista = await servicio.listarSecciones(id);
      if (consulta === vigente) {
        secciones.value = lista.filter((s) => s.anioEscolarId === id);
        listadoDisponible.value = true;
      }
    } finally {
      if (consulta === vigente) {
        cargandoSecciones.value = false;
      }
    }
  }

  function conservarGuardada(seccion: SeccionGradoAnio): void {
    if (seccion.anioEscolarId !== anioSeleccionadoId.value) {
      return;
    }
    const indice = secciones.value.findIndex((s) => s.id === seccion.id);
    if (indice === -1) {
      secciones.value.push(seccion);
    } else {
      secciones.value[indice] = seccion;
    }
  }

  async function crear(datos: CrearSeccionDto): Promise<SeccionGradoAnio | null> {
    if (guardando.value) {
      return null;
    }
    if (
      !listadoDisponible.value ||
      datos.anioEscolarId !== anioSeleccionadoId.value ||
      !grados.value.some((g) => g.id === datos.gradoId && g.vigente)
    ) {
      throw new Error('El año o el grado seleccionado ya no está disponible.');
    }
    guardando.value = true;
    try {
      const guardada = await servicio.crearSeccion(datos);
      conservarGuardada(guardada);
      return guardada;
    } finally {
      guardando.value = false;
    }
  }

  async function editar(id: string, datos: EditarSeccionDto): Promise<SeccionGradoAnio | null> {
    if (guardando.value) {
      return null;
    }
    if (
      !listadoDisponible.value ||
      !secciones.value.some((s) => s.id === id && s.anioEscolarId === anioSeleccionadoId.value)
    ) {
      throw new Error('La sección ya no está disponible en el año seleccionado.');
    }
    guardando.value = true;
    try {
      const guardada = await servicio.editarSeccion(id, datos);
      conservarGuardada(guardada);
      return guardada;
    } finally {
      guardando.value = false;
    }
  }

  return {
    anios,
    grados,
    secciones,
    anioSeleccionadoId,
    anioSeleccionado,
    totalCapacidad,
    grupos,
    cargandoCatalogos,
    cargandoSecciones,
    guardando,
    listadoDisponible,
    cargarCatalogos,
    seleccionarAnio,
    crear,
    editar,
  };
});
