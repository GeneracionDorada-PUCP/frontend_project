<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Download } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import ComprobanteDigital from '@/modules/financiero/components/ComprobanteDigital.vue';
import { pagoService } from '@/modules/financiero/services/pagoService';
import type { ComprobantePago } from '@/modules/financiero/types/Pago';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();

const id = computed(() => String(route.params.id));
const comprobante = ref<ComprobantePago | null>(null);

function handleImprimir(): void {
  window.print();
}

onMounted(async () => {
  try {
    comprobante.value = await pagoService.obtenerComprobante(id.value);
  } catch (error: unknown) {
    manejarError(error);
  }
});
</script>

<template>
  <section class="vista-comprobante">
    <div class="vista-comprobante__acciones no-imprimir">
      <BaseBoton variante="secundario" :icono="ArrowLeft" @click="router.back()">Volver</BaseBoton>
      <BaseBoton v-if="comprobante" variante="secundario" :icono="Download" @click="handleImprimir">
        Descargar PDF
      </BaseBoton>
    </div>
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="no-imprimir">{{ mensaje }}</BaseAlerta>
    <ComprobanteDigital v-if="comprobante" :comprobante="comprobante" />
  </section>
</template>

<style scoped>
.vista-comprobante {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xl);
  width: 100%;
  max-width: none;
  min-width: 0;
  box-sizing: border-box;
}

.vista-comprobante__acciones {
  display: flex;
  gap: var(--espaciado-sm);
}

@media print {
  :global(.app-layout__sidebar),
  :global(.app-header),
  .no-imprimir {
    display: none !important;
  }
}
</style>
