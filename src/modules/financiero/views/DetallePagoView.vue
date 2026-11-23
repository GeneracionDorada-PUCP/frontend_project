<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CreditCard, FileText, Info } from '@lucide/vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import type { DetalleCobro } from '@/modules/financiero/types/Pago';
import {
  formatearFecha,
  formatearFechaDeInstante,
  formatearSoles,
} from '@/modules/matricula/utils/formato';
import { ETIQUETA_TIPO_PAGO, tituloCobro } from '@/modules/financiero/utils/cobros';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();

const obligacionId = computed(() => String(route.params.obligacionId));
const cancelado = computed(() => route.query.cancelado === '1');
const cobro = ref<DetalleCobro | null>(null);
const cargando = ref(true);

const ubicacion = computed(() => {
  if (!cobro.value?.grado) {
    return '—';
  }
  return cobro.value.seccion
    ? `${cobro.value.grado} — Sección ${cobro.value.seccion}`
    : cobro.value.grado;
});

const textoPlazo = computed(() => {
  const dias = cobro.value?.diasRestantes ?? 0;
  if (dias < 0) {
    return dias === -1 ? 'Venció hace 1 día' : `Venció hace ${-dias} días`;
  }
  if (dias === 0) {
    return 'Vence hoy';
  }
  return dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`;
});

function volverAPagos(): void {
  router.push({
    name: 'apoderado-pagos',
    query: cobro.value ? { estudiante: cobro.value.estudianteId } : {},
  });
}

function handlePagar(): void {
  router.push({ name: 'apoderado-pago-realizar', params: { obligacionId: obligacionId.value } });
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
  <section class="detalle-pago">
    <BotonVolver
      :destino="{ name: 'apoderado-pagos' }"
      texto="Volver a Pagos y pensiones"
    />

    <span v-if="cobro" class="detalle-pago__periodo">Periodo escolar {{ cobro.anio }}</span>

    <PageHeader
      titulo="Detalle del pago"
      subtitulo="Revisa la información antes de continuar con el pago."
    />

    <BaseAlerta v-if="cancelado" tipo="advertencia" titulo="Pago no realizado">
      Volvió de la pasarela sin completar el pago. No se realizó ningún cargo; puede intentarlo
      nuevamente.
    </BaseAlerta>
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando…" tamano="seccion" />

    <article v-if="cobro" class="detalle-pago__tarjeta">
      <header class="detalle-pago__encabezado">
        <div>
          <h2 class="detalle-pago__concepto">{{ tituloCobro(cobro) }}</h2>
          <p v-if="cobro.tipoPago === 'MATRICULA'" class="detalle-pago__subtitulo">
            Formalización de vacante y matrícula académica periodo {{ cobro.anio }}
          </p>
        </div>
        <EtiquetaEstado :estado="cobro.estado" tipo="cobro" />
      </header>

      <dl class="detalle-pago__datos">
        <div>
          <dt>Tipo de pago</dt>
          <dd>{{ ETIQUETA_TIPO_PAGO[cobro.tipoPago] }}</dd>
        </div>
        <div>
          <dt>Estudiante</dt>
          <dd class="detalle-pago__resaltado">{{ cobro.estudiante }}</dd>
        </div>
        <div>
          <dt>Grado</dt>
          <dd>{{ ubicacion }}</dd>
        </div>
        <div v-if="cobro.estado !== 'PAGADO'">
          <dt class="detalle-pago__limite">Fecha límite de pago</dt>
          <dd class="detalle-pago__limite">
            {{ formatearFecha(cobro.fechaLimitePago) }}
            <span>({{ textoPlazo }})</span>
          </dd>
        </div>
        <div v-else>
          <dt>Fecha de pago</dt>
          <dd>{{ formatearFechaDeInstante(cobro.fechaPago) }}</dd>
        </div>
      </dl>

      <div v-if="cobro.tipoPago === 'MATRICULA' && cobro.pagable" class="detalle-pago__aviso">
        <Info aria-hidden="true" />
        <p>
          Si el pago no se realiza hasta la fecha límite ({{
            formatearFecha(cobro.fechaLimitePago)
          }}), la vacante no quedará asegurada formalmente. Este pago formaliza la reserva del año
          académico {{ cobro.anio }} y no genera mora.
        </p>
      </div>

      <section class="detalle-pago__desglose" aria-label="Desglose de pago">
        <h3>Desglose de pago</h3>
        <dl>
          <div>
            <dt>Costo base</dt>
            <dd>{{ formatearSoles(cobro.montoBase) }}</dd>
          </div>
          <div v-if="cobro.descuento > 0" class="detalle-pago__descuento">
            <dt>Descuento ({{ cobro.porcentajeDescuento }} %)</dt>
            <dd>- {{ formatearSoles(cobro.descuento) }}</dd>
          </div>
          <div v-if="cobro.descuento > 0 && cobro.motivoDescuento">
            <dt>Motivo del descuento</dt>
            <dd>{{ cobro.motivoDescuento }}</dd>
          </div>
          <div v-if="cobro.mora > 0" class="detalle-pago__mora">
            <dt>Mora</dt>
            <dd>{{ formatearSoles(cobro.mora) }}</dd>
          </div>

          <div class="detalle-pago__total">
            <dt>
              {{ cobro.estado === 'PAGADO' ? 'Total pagado:' : 'Total a pagar:' }}
            </dt>
            <dd>{{ formatearSoles(cobro.montoTotal) }}</dd>
          </div>
        </dl>
      </section>

      <!-- Nota informativa debajo del desglose -->
      <div
        v-if="cobro.tipoPago === 'PENSION' && cobro.mora > 0 && cobro.estado !== 'PAGADO'"
        class="detalle-pago__nota-mora"
      >
        <Info aria-hidden="true" />
        <p>
          La mora se calcula diariamente según los días de atraso. El importe total puede aumentar
          hasta que se realice el pago.
        </p>
      </div>

      <BaseAlerta v-if="!cobro.pagable && cobro.motivoNoPagable" tipo="info">
        {{ cobro.motivoNoPagable }}
      </BaseAlerta>

      <footer class="detalle-pago__acciones">
        <BaseBoton
          v-if="cobro.comprobanteId"
          variante="secundario"
          :icono="FileText"
          @click="router.push({ name: 'comprobante-pago', params: { id: cobro.comprobanteId } })"
        >
          Ver comprobante
        </BaseBoton>
        <BaseBoton v-if="cobro.pagable" :icono="CreditCard" @click="handlePagar">
          Pagar {{ formatearSoles(cobro.montoTotal) }}
        </BaseBoton>
      </footer>
    </article>
  </section>
</template>

<style scoped>
.detalle-pago {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  width: 100%;
  max-width: var(--ancho-contenido-max);
  min-width: 0;
  margin-inline: auto;
  box-sizing: border-box;
}

.detalle-pago__volver {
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

.detalle-pago__volver svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.detalle-pago__volver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.detalle-pago__periodo {
  align-self: flex-start;
  padding: var(--espaciado-xs) var(--espaciado-md);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-sm);
}

.detalle-pago__titulo {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: 1.3;
}

.detalle-pago__subtitulo {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.detalle-pago__tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  padding: var(--espaciado-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.detalle-pago__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
}

.detalle-pago__concepto {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-fuerte);
}

.detalle-pago__datos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-lg) var(--espaciado-xl);
  margin: 0;
}

.detalle-pago__datos dt {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.detalle-pago__datos dd {
  margin: 0;
  font-weight: var(--peso-fuerte);
}

.detalle-pago__resaltado {
  color: var(--color-primario);
}

.detalle-pago__datos .detalle-pago__limite {
  color: var(--color-error);
}

.detalle-pago__limite span {
  font-size: var(--fuente-pequeno);
}

.detalle-pago__aviso {
  display: flex;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  background-color: var(--color-primario-8);
  border-left: 4px solid var(--color-primario);
  border-radius: var(--radio-sm);
}

.detalle-pago__aviso svg {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  margin-top: 2px;
  color: var(--color-primario);
}

.detalle-pago__desglose {
  padding: var(--espaciado-lg);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.detalle-pago__desglose h3 {
  padding-bottom: var(--espaciado-sm);
  margin-bottom: var(--espaciado-sm);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-medio);
  border-bottom: 1px solid var(--color-borde);
}

.detalle-pago__desglose dl {
  display: grid;
  gap: var(--espaciado-sm);
  margin: 0;
}

.detalle-pago__desglose dl div {
  display: flex;
  gap: var(--espaciado-lg);
  justify-content: space-between;
}

.detalle-pago__desglose dt {
  color: var(--color-texto-secundario);
}

.detalle-pago__desglose dd {
  margin: 0;
  white-space: nowrap;
}

.detalle-pago__descuento dt,
.detalle-pago__descuento dd {
  color: var(--color-exito);
}

.detalle-pago__mora dt,
.detalle-pago__mora dd {
  color: var(--color-error);
}

.detalle-pago__desglose .detalle-pago__total {
  align-items: baseline;
  padding-top: var(--espaciado-md);
  margin-top: var(--espaciado-xs);
  border-top: 1px solid var(--color-borde);
}

.detalle-pago__total dt {
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.detalle-pago__total dd {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
}

.detalle-pago__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
}

.detalle-pago__nota-mora {
  display: flex;
  align-items: flex-start;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  color: var(--color-texto-secundario);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
}

.detalle-pago__nota-mora svg {
  width: var(--icono-md);
  height: var(--icono-md);
  flex-shrink: 0;
  color: var(--color-primario);
}
</style>
