<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, CreditCard, Lock, ShieldCheck } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { pagoService } from '@/modules/financiero/services/pagoService';
import type { DetalleCobro } from '@/modules/financiero/types/Pago';
import { tituloCobro } from '@/modules/financiero/utils/cobros';
import { redirigirA } from '@/modules/financiero/utils/redireccion';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import { formatearSoles } from '@/modules/matricula/utils/formato';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const obligacionId = computed(() => String(route.params.obligacionId));
const cobro = ref<DetalleCobro | null>(null);
const cargando = ref(true);
const redirigiendo = ref(false);
const confirmadaSinPago = ref(false);

const alumno = computed(() => {
  if (!cobro.value) {
    return '';
  }
  return cobro.value.grado
    ? `${cobro.value.estudiante} (${cobro.value.grado})`
    : cobro.value.estudiante;
});

async function handlePagar(): Promise<void> {
  limpiarError();
  redirigiendo.value = true;
  try {
    const sesion = await pagoService.iniciarPago(obligacionId.value);
    if (sesion.confirmadaSinPago || !sesion.url) {
      // Con 100 % de descuento no hay nada que cobrar: la matrícula ya quedó confirmada
      confirmadaSinPago.value = true;
      redirigiendo.value = false;
      return;
    }
    redirigirA(sesion.url);
  } catch (error: unknown) {
    manejarError(error);
    redirigiendo.value = false;
  }
}

onMounted(async () => {
  try {
    cobro.value = await portalApoderadoService.obtenerCobro(obligacionId.value);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="realizar-pago">
    <BaseBoton
      variante="secundario"
      tamano="sm"
      class="realizar-pago__volver"
      :icono="ArrowLeft"
      @click="router.push({ name: 'apoderado-pago-detalle', params: { obligacionId } })"
    >
      Volver al detalle
    </BaseBoton>

    <header>
      <h1 class="realizar-pago__titulo">Realizar pago</h1>
      <p class="realizar-pago__subtitulo">
        Serás dirigido a un formulario seguro procesado por Stripe.
      </p>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" />

    <BaseAlerta
      v-if="confirmadaSinPago"
      tipo="exito"
      :titulo="`¡Matrícula ${cobro?.anio ?? ''} completada con éxito!`"
    >
      El descuento cubre el 100 % del monto, por lo que no hay nada que pagar. La matrícula quedó
      confirmada.
    </BaseAlerta>

    <div v-if="cobro && !confirmadaSinPago" class="realizar-pago__columnas">
      <article class="realizar-pago__tarjeta">
        <h2 class="realizar-pago__subtitulo-tarjeta">Resumen del pago</h2>
        <dl class="realizar-pago__resumen">
          <div>
            <dt>Concepto:</dt>
            <dd>{{ tituloCobro(cobro) }}</dd>
          </div>
          <div>
            <dt>Alumno(a):</dt>
            <dd>{{ alumno }}</dd>
          </div>
          <div>
            <dt>Periodo lectivo:</dt>
            <dd>Ciclo regular {{ cobro.anio }}</dd>
          </div>
          <div class="realizar-pago__separador">
            <dt>Subtotal:</dt>
            <dd>{{ formatearSoles(cobro.montoBase) }}</dd>
          </div>
          <div v-if="cobro.descuento > 0" class="realizar-pago__descuento">
            <dt>Descuento ({{ cobro.porcentajeDescuento }} %):</dt>
            <dd>- {{ formatearSoles(cobro.descuento) }}</dd>
          </div>
          <div v-if="cobro.descuento > 0 && cobro.motivoDescuento">
            <dt>Motivo del descuento:</dt>
            <dd>{{ cobro.motivoDescuento }}</dd>
          </div>
          <div v-if="cobro.mora > 0">
            <dt>Mora:</dt>
            <dd>{{ formatearSoles(cobro.mora) }}</dd>
          </div>
          <div class="realizar-pago__total">
            <dt>Total a pagar:</dt>
            <dd>{{ formatearSoles(cobro.montoTotal) }}</dd>
          </div>
        </dl>
      </article>

      <article class="realizar-pago__tarjeta">
        <header class="realizar-pago__tarjeta-encabezado">
          <h2 class="realizar-pago__subtitulo-tarjeta">
            <CreditCard aria-hidden="true" />
            Tarjeta de crédito o débito
          </h2>
          <ul class="realizar-pago__marcas" aria-label="Tarjetas aceptadas">
            <li class="realizar-pago__marca--visa">VISA</li>
            <li class="realizar-pago__marca--mc">MC</li>
            <li class="realizar-pago__marca--amex">AMEX</li>
          </ul>
        </header>

        <ol class="realizar-pago__pasos">
          <li>Al pulsar "Pagar" se abrirá la página segura de Stripe.</li>
          <li>
            Ingrese el nombre del titular, el número de tarjeta, la fecha de vencimiento y el CVC.
          </li>
          <li>Al confirmar, volverá aquí con su comprobante de pago.</li>
        </ol>

        <p class="realizar-pago__seguridad">
          <ShieldCheck aria-hidden="true" />
          Tus datos bancarios son procesados de forma segura por Stripe y no son almacenados por el
          colegio.
        </p>

        <BaseBoton
          bloque
          :icono="Lock"
          :cargando="redirigiendo"
          :deshabilitado="!cobro.pagable"
          @click="handlePagar"
        >
          Pagar {{ formatearSoles(cobro.montoTotal) }}
        </BaseBoton>
        <p v-if="!cobro.pagable && cobro.motivoNoPagable" class="realizar-pago__subtitulo">
          {{ cobro.motivoNoPagable }}
        </p>
      </article>
    </div>

    <BaseBoton
      v-if="confirmadaSinPago"
      class="realizar-pago__volver-inicio"
      @click="router.push({ name: 'apoderado-matricula' })"
    >
      Ir a Matrícula
    </BaseBoton>
  </section>
</template>

<style scoped>
.realizar-pago {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  width: 100%;
  max-width: var(--ancho-contenido-max);
  min-width: 0;
  margin-inline: auto;
  box-sizing: border-box;
}

.realizar-pago__volver {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  align-self: flex-start;
  padding: 0;
  font: inherit;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  cursor: pointer;
  background: none;
  border: none;
}

.realizar-pago__volver svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.realizar-pago__volver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.realizar-pago__titulo {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: 1.3;
}

.realizar-pago__subtitulo {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.realizar-pago__columnas {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: var(--espaciado-lg);
  align-items: start;
}

@media (max-width: 760px) {
  .realizar-pago__columnas {
    grid-template-columns: minmax(0, 1fr);
  }
}

.realizar-pago__tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  padding: var(--espaciado-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.realizar-pago__tarjeta-encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: space-between;
}

.realizar-pago__subtitulo-tarjeta {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-fuerte);
}

.realizar-pago__subtitulo-tarjeta svg {
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.realizar-pago__resumen {
  display: grid;
  gap: var(--espaciado-sm);
  margin: 0;
  font-size: var(--fuente-secundario);
}

.realizar-pago__resumen div {
  display: flex;
  gap: var(--espaciado-md);
  justify-content: space-between;
}

.realizar-pago__resumen dt {
  color: var(--color-texto-secundario);
}

.realizar-pago__resumen dd {
  margin: 0;
  font-weight: var(--peso-medio);
  text-align: right;
}

.realizar-pago__resumen .realizar-pago__separador {
  padding-top: var(--espaciado-md);
  margin-top: var(--espaciado-sm);
  border-top: 1px solid var(--color-borde);
}

.realizar-pago__descuento dt,
.realizar-pago__descuento dd {
  color: var(--color-exito);
}

.realizar-pago__resumen .realizar-pago__total {
  align-items: baseline;
  padding-top: var(--espaciado-md);
  margin-top: var(--espaciado-sm);
  border-top: 1px solid var(--color-borde);
}

.realizar-pago__total dt {
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.realizar-pago__total dd {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
  white-space: nowrap;
}

.realizar-pago__marcas {
  display: flex;
  gap: var(--espaciado-xs);
  padding: 0;
  margin: 0;
  list-style: none;
}

.realizar-pago__marcas li {
  padding: 2px var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  border: 1px solid currentcolor;
  border-radius: var(--radio-sm);
}

.realizar-pago__marca--visa {
  color: var(--color-primario);
}

.realizar-pago__marca--mc {
  color: var(--color-error);
}

.realizar-pago__marca--amex {
  color: var(--color-exito);
}

.realizar-pago__pasos {
  display: grid;
  gap: var(--espaciado-sm);
  padding-left: var(--espaciado-xl);
  margin: 0;
  font-size: var(--fuente-secundario);
}

.realizar-pago__seguridad {
  display: flex;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md);
  font-size: var(--fuente-pequeno);
  background-color: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-sm);
}

.realizar-pago__seguridad svg {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.realizar-pago__volver-inicio {
  align-self: flex-start;
}
</style>
