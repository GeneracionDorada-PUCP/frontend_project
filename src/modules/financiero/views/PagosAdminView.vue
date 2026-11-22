<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import PanelCobrosAdicionales from '@/modules/financiero/components/PanelCobrosAdicionales.vue';
import PanelReportePagos from '@/modules/financiero/components/PanelReportePagos.vue';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type { AnioFinanciero } from '@/modules/financiero/types/PagosAdmin';

const route = useRoute();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

const anios = ref<AnioFinanciero[]>([]);
const cargando = ref(true);

// Cada ruta muestra únicamente el panel correspondiente.
const esDirector = computed(() => route.name === 'director-pagos');

const titulo = computed(() =>
  esDirector.value ? 'Pagos' : 'Cobros adicionales'
);

const subtitulo = computed(() =>
  esDirector.value
    ? 'Seguimiento de lo recaudado y pendiente por pensiones, matrícula y actividades.'
    : 'Creación, publicación y seguimiento de cobros adicionales por actividades escolares.'
);

/** Por defecto se consulta el año activo; si no hay, el más reciente. */
const anioInicialId = computed(
  () => (anios.value.find((a) => a.estado === 'ACTIVO') ?? anios.value[0])?.id ?? '',
);

onMounted(async () => {
  try {
    anios.value = await pagosStore.cargarAnios();
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="pagina">
    <header class="pagina__encabezado">
      <div>
        <p class="pagina__antetitulo">GESTIÓN FINANCIERA</p>
        <h1 class="pagina__titulo">{{ titulo }}</h1>
        <p class="pagina__subtitulo">{{ subtitulo }}</p>
      </div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
    </BaseAlerta>

    <BaseLoader v-if="cargando" texto="Cargando..." />

    <BaseAlerta v-else-if="anios.length === 0 && !mensaje" tipo="info">
      Aún no hay años escolares registrados.
    </BaseAlerta>

    <template v-else-if="anioInicialId">
      <!-- Director: supervisión financiera -->
      <PanelReportePagos
        v-if="esDirector"
        :anios="anios"
        :anio-inicial-id="anioInicialId"
      />

      <!-- Administrador: gestión de actividades -->
      <PanelCobrosAdicionales
        v-else
        :anios="anios"
        :anio-inicial-id="anioInicialId"
      />
    </template>
  </section>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
