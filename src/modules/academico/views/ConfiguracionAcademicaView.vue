<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, LogIn } from '@lucide/vue';

import PasoEvaluacion from '@/modules/academico/components/PasoEvaluacion.vue';
import PasoResumen from '@/modules/academico/components/PasoResumen.vue';
import PasoPeriodosAcademicos from '@/modules/academico/components/PasoPeriodosAcademicos.vue';
import StepperAsistente, {
  type PasoAsistente,
} from '@/modules/academico/components/StepperAsistente.vue';
import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import PasoComponentes from '@/modules/estructura-escolar/components/PasoComponentes.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { usePermisos } from '@/shared/composables/usePermisos';

const PASOS: PasoAsistente[] = [
  { numero: 1, titulo: 'Evaluación y equivalencias' },
  { numero: 2, titulo: 'Periodos académicos' },
  { numero: 3, titulo: 'Registro de Cursos' },
  { numero: 4, titulo: 'Resumen y confirmación' },
];

const route = useRoute();
const router = useRouter();
const store = useConfiguracionAcademicaStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const pasoActual = ref(1);
const cambiosGuardados = ref(false);
const inicializado = ref(false);

const anio = computed(() => store.anioSeleccionado?.anio);
const estadoAnio = computed(() => store.anioSeleccionado?.activo);

onMounted(async () => {
  try {
    const preferido =
      typeof route.query.anio === 'string'
        ? route.query.anio
        : (store.anioSeleccionadoId ?? undefined);
    await store.inicializar(preferido);
    if (store.anioSeleccionadoId)
      await router.replace({ query: { ...route.query, anio: store.anioSeleccionadoId } });
    inicializado.value = true;
  } catch (error) {
    manejarError(error);
  }
});

async function handleCambiarAnio(evento: Event): Promise<void> {
  const id = (evento.target as HTMLSelectElement).value;
  limpiarError();
  cambiosGuardados.value = false;
  try {
    await store.seleccionarAnio(id);
    pasoActual.value = 1;
    await router.replace({ query: { ...route.query, anio: id } });
  } catch (error) {
    manejarError(error);
  }
}

watch(
  () => route.query.anio,
  async (id) => {
    if (!inicializado.value || typeof id !== 'string' || id === store.anioSeleccionadoId) return;
    if (!store.anios.some((a) => a.id === id)) {
      store.anioSeleccionadoId = null;
      store.configuracion = null;
      return;
    }
    limpiarError();
    try {
      await store.seleccionarAnio(id);
      pasoActual.value = 1;
    } catch (error) {
      manejarError(error);
    }
  },
);

function irAPaso(numero: number): void {
  pasoActual.value = numero;
}

function handleSalir(): void {
  router.push({ name: 'inicio' });
}

function handleConfigurarSecciones(): void {
  const anioEscolarId = store.anioSeleccionadoId;
  if (!anioEscolarId) return;
  void router.push({ name: 'director-configuracion-secciones', query: { anio: anioEscolarId } });
}
</script>

<template>
  <div class="configuracion">
    <header class="configuracion__cabecera">
      <div>
        <h1 class="configuracion__titulo">
          Configuración académica<template v-if="anio"> — Año {{ anio }}</template>
          <span v-if="store.configuracion?.bloqueado" class="insignia insignia--bloqueado"
            >Solo lectura</span
          >
          <span v-else-if="estadoAnio === 'POR_ABRIR'" class="insignia">Edición en curso</span>
        </h1>
        <p class="configuracion__subtitulo">
          Configura el sistema de calificación institucional, la tabla de equivalencias y la
          estructura de cursos y competencias.
        </p>
      </div>

      <div class="configuracion__acciones">
        <label v-if="store.anios.length" class="selector">
          <span class="selector__etiqueta">Año escolar</span>
          <select
            class="selector__control"
            :value="store.anioSeleccionadoId ?? ''"
            :disabled="store.cargando || store.guardando"
            @change="handleCambiarAnio"
          >
            <option v-if="!store.anioSeleccionadoId" value="" disabled>Seleccione un año</option>
            <option v-for="item in store.anios" :key="item.id" :value="item.id">
              {{ item.anio }}
            </option>
          </select>
        </label>
        <span v-if="cambiosGuardados" class="guardado">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="lucide lucide-check preview-icon"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
          Cambios guardados
        </span>
        <BaseBoton
          variante="secundario"
          :icono="LogIn"
          posicion-icono="izquierda"
          @click="handleSalir"
        >
          Salir
        </BaseBoton>
        <BaseBoton
          variante="secundario"
          :icono="Layers"
          posicion-icono="izquierda"
          :deshabilitado="!store.anioSeleccionadoId"
          @click="handleConfigurarSecciones"
        >
          Configurar secciones
        </BaseBoton>
      </div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <p v-if="store.cargando" class="estado" role="status">Cargando configuración…</p>

    <BaseAlerta
      v-else-if="store.anios.length && !store.anioSeleccionado && !mensaje"
      tipo="advertencia"
    >
      El año escolar seleccionado no está disponible. Seleccione un año de la lista para continuar.
    </BaseAlerta>
    <BaseAlerta v-else-if="!store.anioSeleccionado && !mensaje" tipo="advertencia">
      No hay años escolares registrados. Registre un año escolar antes de configurar el régimen de
      calificación.
    </BaseAlerta>

    <template v-else-if="store.anioSeleccionado">
      <StepperAsistente :pasos="PASOS" :paso-actual="pasoActual" @ir-a-paso="irAPaso" />

      <PasoEvaluacion v-if="pasoActual === 1" @cancelar="handleSalir" @siguiente="irAPaso(2)" />
      <PasoPeriodosAcademicos
        v-else-if="pasoActual === 2"
        :anio-escolar-id="store.anioSeleccionado.id"
        :anio="store.anioSeleccionado.anio"
        :fecha-inicio="store.anioSeleccionado.fechaInicio ?? `${store.anioSeleccionado.anio}-03-01`"
        :fecha-fin="store.anioSeleccionado.fechaFin ?? `${store.anioSeleccionado.anio}-12-20`"
        :modalidad="store.anioSeleccionado.numPeriodos ?? 'BIMESTRE'"
        :solo-lectura="Boolean(store.configuracion?.bloqueado) || estadoAnio === 'CERRADO'"
        @anterior="irAPaso(1)"
        @siguiente="irAPaso(3)"
      />
      <PasoComponentes
        :anio-escolar-id="store.anioSeleccionado.id"
        :anio="store.anioSeleccionado.anio"
        :solo-lectura="Boolean(store.configuracion?.bloqueado) || estadoAnio === 'CERRADO'"
        v-else-if="pasoActual === 3"
        @anterior="irAPaso(2)"
        @siguiente="irAPaso(4)"
      />
      <PasoResumen
        v-else
        :anio-escolar-id="store.anioSeleccionado.id"
        @anterior="irAPaso(3)"
        @editar-paso="irAPaso"
        @finalizado="cambiosGuardados = true"
      />
    </template>
  </div>
</template>

<style scoped>
.configuracion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  /* max-width: 1100px; */
  width: 100%;
  padding: 10px 30px;
}

.configuracion__cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espacio-lg);
}

.configuracion__titulo {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  margin: 0;
  font-size: var(--texto-titulo);
}

.configuracion__subtitulo {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.configuracion__acciones {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}

.insignia {
  padding: 2px 10px;
  border-radius: 999px;
  background: #fef3c7;
  color: #b45309;
  font-size: var(--texto-pequeno);
  font-weight: 600;
}

.insignia--bloqueado {
  background: var(--color-deshabilitado);
  color: var(--color-texto-secundario);
}

.selector {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  font-size: var(--texto-secundario);
}

.selector__etiqueta {
  color: var(--color-texto-secundario);
}

.selector__control {
  height: 36px;
  padding: 0 var(--espacio-sm);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  font-family: inherit;
}

.guardado {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: 1px solid var(--color-exito);
  border-radius: var(--radio);
  color: #047857;
  background-color: rgba(167, 243, 208, 0.3);
  font-size: var(--texto-secundario);
  white-space: nowrap;
}

.guardado__icono {
  width: 16px;
  height: 16px;
}

.salir {
  height: 36px;
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  font-family: inherit;
  cursor: pointer;
}

.estado {
  color: var(--color-texto-secundario);
}

@media (max-width: 900px) {
  .configuracion__cabecera {
    flex-direction: column;
  }
}
</style>
