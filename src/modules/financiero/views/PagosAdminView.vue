<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { BarChart3, PartyPopper } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import PanelCobrosAdicionales from '@/modules/financiero/components/PanelCobrosAdicionales.vue';
import PanelReportePagos from '@/modules/financiero/components/PanelReportePagos.vue';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type { AnioFinanciero } from '@/modules/financiero/types/PagosAdmin';

type Vista = 'reporte' | 'cobros';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

const anios = ref<AnioFinanciero[]>([]);
const cargando = ref(true);

const vista = computed<Vista>(() => (route.query.vista === 'cobros' ? 'cobros' : 'reporte'));

/** Por defecto se consulta el año activo; si no hay, el más reciente. */
const anioInicialId = computed(
  () => (anios.value.find((a) => a.estado === 'ACTIVO') ?? anios.value[0])?.id ?? '',
);

function handleCambiarVista(nueva: Vista): void {
  void router.replace({ query: { ...route.query, vista: nueva } });
}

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
        <h1 class="pagina__titulo">Pagos</h1>
        <p class="pagina__subtitulo">
          Seguimiento de lo recaudado y pendiente por pensiones, matrícula y actividades, y registro
          de cobros adicionales para los alumnos.
        </p>
      </div>
    </header>

    <nav class="pestanas" aria-label="Secciones de pagos">
      <button
        type="button"
        class="pestanas__boton"
        :class="{ 'pestanas__boton--activa': vista === 'reporte' }"
        :aria-current="vista === 'reporte' ? 'page' : undefined"
        @click="handleCambiarVista('reporte')"
      >
        <BarChart3 aria-hidden="true" /> Reporte de pagos
      </button>
      <button
        type="button"
        class="pestanas__boton"
        :class="{ 'pestanas__boton--activa': vista === 'cobros' }"
        :aria-current="vista === 'cobros' ? 'page' : undefined"
        @click="handleCambiarVista('cobros')"
      >
        <PartyPopper aria-hidden="true" /> Cobros adicionales
      </button>
    </nav>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando..." />
    <BaseAlerta v-else-if="anios.length === 0 && !mensaje" tipo="info">
      Aún no hay años escolares registrados.
    </BaseAlerta>

    <template v-else-if="anioInicialId">
      <PanelReportePagos
        v-if="vista === 'reporte'"
        :anios="anios"
        :anio-inicial-id="anioInicialId"
      />
      <PanelCobrosAdicionales v-else :anios="anios" :anio-inicial-id="anioInicialId" />
    </template>
  </section>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
