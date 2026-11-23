<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Pencil } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useLibretaNotasStore } from '../../stores/libretaNotasStore';
import LibretaEstudiante from './LibretaEstudiante.vue';
import LibretaNomina from './LibretaNomina.vue';
import RegistroConductaTutoria from './RegistroConductaTutoria.vue';

interface Props {
  /** Año fijo cuando se consulta desde un curso; sin él, el usuario lo elige. */
  anioEscolarId?: string;
  /** Limita la nómina a la sección de un curso. */
  asignacionCursoId?: string;
  /** Periodo académico fijo cuando se consulta desde un curso en un bimestre específico. */
  periodoAcademicoId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  anioEscolarId: undefined,
  asignacionCursoId: undefined,
  periodoAcademicoId: undefined,
});

const store = useLibretaNotasStore();
const authStore = useAuthStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const anioSeleccionado = ref(props.anioEscolarId ?? '');
const seccionSeleccionada = ref('');
const modo = ref<'libretas' | 'conducta'>('libretas');

const puedeGestionarTutoria = computed(() => {
  const roles = (authStore.roles ?? []).map((r) => r.trim().toUpperCase());
  const rolPrincipal = authStore.rolPrincipal?.trim().toUpperCase();
  return (
    roles.includes('TUTOR') ||
    roles.includes('DIRECTOR') ||
    roles.includes('ADMINISTRADOR') ||
    rolPrincipal === 'TUTOR' ||
    rolPrincipal === 'DIRECTOR' ||
    rolPrincipal === 'ADMINISTRADOR'
  );
});

const seccionParaTutoria = computed(() => {
  if (seccionSeleccionada.value) {
    return seccionSeleccionada.value;
  }
  return store.secciones[0]?.id ?? '';
});

const opcionesAnios = computed(() =>
  store.anios.map((anio) => ({ valor: anio.id, etiqueta: String(anio.anio) })),
);
const unicoEstudiante = computed(() => store.estudiantes.length === 1);

async function cargarEstudiantes(): Promise<void> {
  if (!anioSeleccionado.value) {
    return;
  }
  limpiarError();
  store.cerrarLibreta();
  try {
    if (!props.asignacionCursoId) {
      await store.cargarSecciones(anioSeleccionado.value);
    }
    await store.cargarEstudiantes(
      anioSeleccionado.value,
      props.asignacionCursoId,
      seccionSeleccionada.value || undefined,
    );
    const [estudiante] = store.estudiantes;
    if (estudiante && unicoEstudiante.value) {
      await handleSeleccionar(estudiante.matriculaId);
    }
  } catch (error) {
    manejarError(error);
  }
}

function handleCambiarSeccion(valor: string | number | null): void {
  if (typeof valor === 'string') {
    seccionSeleccionada.value = valor;
    void cargarEstudiantes();
  }
}

async function handleSeleccionar(matriculaId: string): Promise<void> {
  limpiarError();
  try {
    await store.abrirLibreta(matriculaId, props.asignacionCursoId);
  } catch (error) {
    manejarError(error);
  }
}

function handleCambiarAnio(valor: string | number | null): void {
  if (typeof valor === 'string') {
    anioSeleccionado.value = valor;
  }
}

onMounted(async () => {
  store.cerrarLibreta();
  if (props.anioEscolarId) {
    await cargarEstudiantes();
    return;
  }
  try {
    await store.cargarAnios();
    const inicial = store.anios.find((anio) => anio.estado === 'ACTIVO') ?? store.anios[0];
    if (inicial) {
      anioSeleccionado.value = inicial.id;
    }
  } catch (error) {
    manejarError(error);
  }
});

watch(anioSeleccionado, () => {
  seccionSeleccionada.value = '';
  void cargarEstudiantes();
});
</script>

<template>
  <div class="consulta">
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <div v-if="!anioEscolarId && !store.libreta && modo === 'libretas'" class="consulta__filtros academico-panel">
      <div class="consulta__filtros-campos">
        <div class="consulta__anio">
          <BaseSelect
            :model-value="anioSeleccionado"
            etiqueta="Año escolar"
            :opciones="opcionesAnios"
            placeholder="Selecciona un año"
            @update:model-value="handleCambiarAnio"
          />
        </div>
        <div v-if="!props.asignacionCursoId" class="consulta__seccion">
          <BaseSelect
            :model-value="seccionSeleccionada"
            etiqueta="Sección"
            :opciones="[
              { valor: '', etiqueta: 'Todas las secciones' },
              ...store.secciones.map((seccion) => ({
                valor: seccion.id,
                etiqueta: `${seccion.grado} · ${seccion.nombre}`,
              })),
            ]"
            @update:model-value="handleCambiarSeccion"
          />
        </div>
      </div>

      <div v-if="puedeGestionarTutoria && store.secciones.length > 0" class="consulta__accion-tutoria">
        <BaseBoton
          variante="secundario"
          :icono="Pencil"
          @click="modo = 'conducta'"
        >
          Registrar conducta y tutoría
        </BaseBoton>
      </div>
    </div>

    <!-- Modo Registro de Conducta de la Sección -->
    <RegistroConductaTutoria
      v-if="modo === 'conducta' && seccionParaTutoria"
      :seccion-id="seccionParaTutoria"
      :secciones="store.secciones"
      @volver="modo = 'libretas'"
      @cambiar-seccion="(id) => (seccionSeleccionada = id)"
    />

    <template v-else>
      <BaseLoader
        v-if="store.cargandoLibreta"
        texto="Cargando libreta…"
        tamano="seccion"
      />
      <LibretaEstudiante
        v-else-if="store.libreta"
        :key="store.libreta.matriculaId"
        :libreta="store.libreta"
        :puede-cambiar="!unicoEstudiante"
        :asignacion-curso-id="props.asignacionCursoId"
        :periodo-academico-id="props.periodoAcademicoId"
        @cambiar="store.cerrarLibreta"
      />
      <template v-else>
        <LibretaNomina
          v-if="anioSeleccionado"
          :estudiantes="store.estudiantes"
          :cargando="store.cargandoEstudiantes"
          @seleccionar="handleSeleccionar"
        />
        <div v-else-if="!mensaje" class="consulta__estado">
          No hay libretas disponibles para consultar.
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.consulta {
  display: grid;
  gap: var(--espaciado-lg);
  min-width: 0;
}
.consulta__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: flex-end;
  justify-content: space-between;
}
.consulta__filtros-campos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: flex-end;
}
.consulta__anio {
  max-width: 220px;
}
.consulta__seccion {
  max-width: 300px;
}
.consulta__accion-tutoria {
  margin-bottom: 2px;
}
.consulta__estado {
  padding: var(--espaciado-2xl);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
