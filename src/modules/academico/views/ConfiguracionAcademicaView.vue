<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft } from '@lucide/vue';

import PasoEvaluacion from '@/modules/academico/components/PasoEvaluacion.vue';
import PasoResumen from '@/modules/academico/components/PasoResumen.vue';
import PasoPeriodosAcademicos from '@/modules/academico/components/PasoPeriodosAcademicos.vue';
import StepperAsistente, {
  type PasoAsistente,
} from '@/modules/academico/components/StepperAsistente.vue';
import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import PasoComponentes from '@/modules/estructura-escolar/components/PasoComponentes.vue';
import { opcionesDeAnios } from '@/modules/estructura-escolar/utils/estadoAnio';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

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
const toast = useToast();

const pasoActual = ref(1);
const inicializado = ref(false);

const opcionesAnio = computed<OpcionSelect[]>(() => opcionesDeAnios(store.anios));
const estadoAnio = computed(() => store.anioSeleccionado?.activo);

onMounted(async () => {
  try {
    const preferido =
      typeof route.query.anio === 'string'
        ? route.query.anio
        : (store.anioSeleccionadoId ?? undefined);
    await store.inicializar(preferido);
    if (store.anioSeleccionadoId) {
      await router.replace({ query: { ...route.query, anio: store.anioSeleccionadoId } });
    }
    inicializado.value = true;
  } catch (error) {
    manejarError(error);
  }
});

async function handleCambiarAnio(valor: ValorSelect): Promise<void> {
  if (typeof valor !== 'string' || valor === store.anioSeleccionadoId) {
    return;
  }
  const id = valor;
  limpiarError();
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
    if (!inicializado.value || typeof id !== 'string' || id === store.anioSeleccionadoId) {
      return;
    }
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

/** Vuelve al panel de configuración del Director. */
function handleVolver(): void {
  void router.push({ name: 'director-administracion' });
}

function handleFinalizado(): void {
  toast.exito('Cambios guardados.');
}
</script>

<template>
  <div class="configuracion">
    <header class="configuracion__cabecera">
      <div>
        <h1 class="configuracion__titulo">
          Configuración académica
          <BaseBadgeEstado
            v-if="store.configuracion?.bloqueado"
            estado="inactivo"
            etiqueta="Solo lectura"
          />
          <BaseBadgeEstado
            v-else-if="estadoAnio === 'POR_ABRIR'"
            estado="pendiente"
            etiqueta="Edición en curso"
          />
        </h1>
        <p class="configuracion__subtitulo">
          Configura el sistema de calificación institucional, la tabla de equivalencias y la
          estructura de cursos y competencias.
        </p>
      </div>

      <div class="configuracion__acciones">
        <BaseSelect
          v-if="store.anios.length"
          :model-value="store.anioSeleccionadoId"
          :opciones="opcionesAnio"
          etiqueta="Año escolar"
          placeholder="Seleccione un año"
          :deshabilitado="store.cargando || store.guardando"
          @update:model-value="handleCambiarAnio"
        />
        <BaseBoton
          variante="secundario"
          :icono="ArrowLeft"
          posicion-icono="izquierda"
          @click="handleVolver"
        >
          Volver a Configuración
        </BaseBoton>
      </div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <BaseLoader v-if="store.cargando" texto="Cargando configuración…" />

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

      <PasoEvaluacion v-if="pasoActual === 1" @cancelar="handleVolver" @siguiente="irAPaso(2)" />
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
        @finalizado="handleFinalizado"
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
  /* El botón se alinea con el control del selector, no con su etiqueta. */
  align-items: flex-end;
  gap: var(--espacio-md);
}

@media (max-width: 900px) {
  .configuracion__cabecera {
    flex-direction: column;
  }
}
</style>
