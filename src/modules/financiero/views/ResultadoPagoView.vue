<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Check, Download, RefreshCw } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import ComprobanteDigital from '@/modules/financiero/components/ComprobanteDigital.vue';
import { pagoService } from '@/modules/financiero/services/pagoService';
import type { ComprobantePago } from '@/modules/financiero/types/Pago';

/** La pasarela puede tardar unos segundos en marcar el pago: se reintenta antes de avisar. */
const INTENTOS_CONFIRMACION = 5;
const ESPERA_ENTRE_INTENTOS_MS = 2000;

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const sesionId = String(route.query.session_id ?? '');
const comprobante = ref<ComprobantePago | null>(null);
const confirmando = ref(true);
const pendiente = ref(false);
let temporizador: ReturnType<typeof setTimeout> | undefined;

const esMatricula = computed(() => comprobante.value?.tipoPago === 'MATRICULA');

async function confirmar(intento = 1): Promise<void> {
  limpiarError();
  confirmando.value = true;
  pendiente.value = false;
  try {
    const resultado = await pagoService.confirmarPago(sesionId);
    if (resultado.pagado && resultado.comprobante) {
      comprobante.value = resultado.comprobante;
      confirmando.value = false;
      return;
    }
    if (intento < INTENTOS_CONFIRMACION) {
      temporizador = setTimeout(() => void confirmar(intento + 1), ESPERA_ENTRE_INTENTOS_MS);
      return;
    }
    pendiente.value = true;
  } catch (error: unknown) {
    manejarError(error);
  }
  confirmando.value = false;
}

/** El navegador ofrece "Guardar como PDF" al imprimir; solo se imprime el comprobante. */
function handleDescargar(): void {
  window.print();
}

onMounted(() => {
  if (!sesionId) {
    confirmando.value = false;
    pendiente.value = true;
    return;
  }
  void confirmar();
});

onBeforeUnmount(() => clearTimeout(temporizador));
</script>


<template>
  <section class="resultado-pago">

    <!-- Ruta de navegación -->
    <nav
      class="resultado-pago__migas no-imprimir"
      aria-label="Ruta"
    >
      <span>Matrícula y pagos</span>
      <span aria-hidden="true">›</span>
      <span aria-current="page">Confirmación de pago</span>
    </nav>

    <!-- ESTADO 1: Verificando el pago -->
    <div
      v-if="confirmando"
      class="resultado-pago__verificando no-imprimir"
      role="status"
      aria-live="polite"
    >
      <span
        class="resultado-pago__spinner"
        aria-hidden="true"
      ></span>

      <h2>Estamos verificando tu pago</h2>

      <p>
        Estamos confirmando la operación con la
        pasarela de pagos.
      </p>

      <p class="resultado-pago__nota">
        No es necesario realizar otro pago.
      </p>
    </div>

    <!-- ESTADO 2: Error al consultar -->
    <BaseAlerta
      v-if="mensaje"
      :tipo="tipoAlerta"
      class="no-imprimir"
    >
      {{ mensaje }}
    </BaseAlerta>

    <!-- ESTADO 3: Pago todavía no confirmado -->
    <BaseAlerta
      v-if="pendiente"
      tipo="advertencia"
      titulo="Pago en proceso"
      class="no-imprimir"
    >
      La pasarela todavía no confirma el pago.
      Si ya pagó, podrá consultar su estado en
      "Pagos y pensiones".
      No vuelva a pagar.
    </BaseAlerta>

    <!-- ESTADO 4: Pago confirmado -->
    <template v-if="comprobante">

      <header
        class="resultado-pago__encabezado no-imprimir"
      >
        <p class="resultado-pago__anio">
          Año académico {{ comprobante.anio }}
        </p>

        <h1 class="resultado-pago__titulo">
          {{
            esMatricula
              ? `Proceso de Matrícula ${comprobante.anio} Finalizado`
              : 'Pago registrado'
          }}
        </h1>
      </header>

      <!-- Mensaje de éxito -->
      <div class="resultado-pago__exito no-imprimir">

        <span
          class="resultado-pago__check"
          aria-hidden="true"
        >
          <Check />
        </span>

        <h2>
          {{
            esMatricula
              ? `¡Matrícula ${comprobante.anio} completada con éxito!`
              : '¡Pago realizado con éxito!'
          }}
        </h2>

        <p v-if="esMatricula">
          El pago se ha procesado correctamente
          y la vacante de {{ comprobante.estudiante }}
          ha sido reservada formalmente para el
          periodo lectivo {{ comprobante.anio }}.
        </p>

        <p v-else>
          El pago de "{{ comprobante.concepto }}"
          de {{ comprobante.estudiante }}
          se procesó correctamente.
        </p>

      </div>

      <!-- Comprobante electrónico -->
      <ComprobanteDigital
        :comprobante="comprobante"
      />

    </template>

    <!-- Botones: ocultos durante la verificación -->
    <div
      v-if="!confirmando"
      class="resultado-pago__acciones no-imprimir"
    >

      <!-- Volver a consultar -->
      <BaseBoton
        v-if="!comprobante && sesionId && (pendiente || mensaje)"
        variante="secundario"
        :icono="RefreshCw"
        @click="confirmar()"
      >
        Volver a consultar
      </BaseBoton>

      <!-- Descargar comprobante -->
      <BaseBoton
        v-if="comprobante"
        :icono="Download"
        @click="handleDescargar"
      >
        Descargar boleta electrónica PDF
      </BaseBoton>

      <!-- Regresar al módulo -->
      <BaseBoton
        variante="secundario"
        @click="
          router.push({
            name: esMatricula
              ? 'apoderado-matricula'
              : 'apoderado-pagos',
          })
        "
      >
        {{
          esMatricula
            ? 'Ir a Matrícula'
            : 'Ir a Pagos y pensiones'
        }}
      </BaseBoton>

    </div>

    <!-- Volver al panel principal -->
    <button
      v-if="!confirmando"
      type="button"
      class="resultado-pago__inicio no-imprimir"
      @click="router.push({ name: 'inicio' })"
    >
      <ArrowLeft aria-hidden="true" />
      Ir al inicio / panel principal
    </button>

  </section>
</template>

<style scoped>
.resultado-pago {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  max-width: 820px;
  margin: 0 auto;
}

.resultado-pago__migas {
  display: flex;
  gap: var(--espacio-xs);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.resultado-pago__migas [aria-current='page'] {
  color: var(--color-primario);
}

.resultado-pago__nota {
  color: var(--color-texto-secundario);
}

.resultado-pago__anio {
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-primario);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.resultado-pago__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
}

.resultado-pago__exito {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  align-items: center;
  text-align: center;
}

.resultado-pago__exito h2 {
  font-size: var(--texto-seccion);
  font-weight: 700;
}

.resultado-pago__exito p {
  max-width: 560px;
  color: var(--color-texto-secundario);
}

.resultado-pago__check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  color: var(--color-texto-inverso);
  background-color: var(--color-exito);
  border: 8px solid color-mix(in srgb, var(--color-exito) 18%, var(--color-superficie));
  border-radius: var(--radio-modal);
  box-sizing: content-box;
}

.resultado-pago__check svg {
  width: 32px;
  height: 32px;
}

.resultado-pago__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  justify-content: center;
}

.resultado-pago__inicio {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  align-self: center;
  font: inherit;
  font-size: var(--texto-secundario);
  color: var(--color-primario);
  cursor: pointer;
  background: none;
  border: none;
}

.resultado-pago__inicio svg {
  width: 16px;
  height: 16px;
}

.resultado-pago__inicio:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

/* Al imprimir solo queda el comprobante, sin menú ni encabezado de la aplicación */
@media print {
  :global(.app-layout__sidebar),
  :global(.app-header),
  .no-imprimir {
    display: none !important;
  }
}

.resultado-pago__verificando {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 48px 24px;
  text-align: center;
}

.resultado-pago__verificando h2 {
  font-size: 22px;
  font-weight: 700;
}

.resultado-pago__verificando p {
  color: var(--color-texto-secundario);
}

.resultado-pago__spinner {
  width: 44px;
  height: 44px;
  border: 4px solid var(--color-borde);
  border-top-color: var(--color-primario);
  border-radius: 50%;
  animation: resultado-pago-girar 0.8s linear infinite;
}

@keyframes resultado-pago-girar {
  to {
    transform: rotate(360deg);
  }
}

</style>
