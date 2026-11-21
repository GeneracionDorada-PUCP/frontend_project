<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Receipt } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import {
  formatearFecha,
  formatearFechaDeInstante,
  formatearSoles,
} from '@/modules/matricula/utils/formato';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type { DetalleFinancieroEstudiante } from '@/modules/financiero/types/PagosAdmin';
import { ETIQUETA_TIPO_PAGO } from '@/modules/financiero/utils/cobros';
import {
  ETIQUETA_ESTADO_REPORTE,
  TONO_ESTADO_REPORTE,
} from '@/modules/financiero/utils/pagosAdmin';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

const detalle = ref<DetalleFinancieroEstudiante | null>(null);
const cargando = ref(true);

function handleVerComprobante(comprobanteId: string): void {
  void router.push({ name: 'comprobante-pago', params: { id: comprobanteId } });
}

onMounted(async () => {
  try {
    detalle.value = await pagosStore.obtenerDetalleEstudiante(String(route.params.matriculaId));
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="pagina">
    <RouterLink :to="{ name: 'director-pagos' }" class="volver">
      <ArrowLeft aria-hidden="true" /> Volver al reporte de pagos
    </RouterLink>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando el detalle financiero..." />

    <template v-if="detalle">
      <header class="pagina__encabezado">
        <div>
          <p class="pagina__antetitulo">DETALLE FINANCIERO {{ detalle.anio }}</p>
          <h1 class="pagina__titulo">{{ detalle.estudiante }}</h1>
          <p class="pagina__subtitulo">
            {{ detalle.codigoEstudiante }} · DNI {{ detalle.dni }} · {{ detalle.grado }} — Sección
            {{ detalle.seccion }}
          </p>
        </div>
      </header>

      <section class="panel">
        <dl class="datos">
          <div>
            <dt>Apoderado principal</dt>
            <dd>{{ detalle.apoderado ?? '—' }}</dd>
          </div>
          <div>
            <dt>Correo</dt>
            <dd>{{ detalle.correoApoderado ?? '—' }}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>{{ detalle.telefonoApoderado ?? '—' }}</dd>
          </div>
          <div>
            <dt>Descuento</dt>
            <dd>{{ detalle.porcentajeDescuento }} %</dd>
          </div>
        </dl>
      </section>

      <div class="indicadores">
        <article class="indicador indicador--exito">
          <h2 class="indicador__titulo">Pagado</h2>
          <p class="indicador__valor">{{ formatearSoles(detalle.totales.montoRecaudado) }}</p>
          <p class="indicador__detalle">{{ detalle.totales.cantidadPagadas }} pagos</p>
        </article>
        <article class="indicador indicador--advertencia">
          <h2 class="indicador__titulo">Pendiente en plazo</h2>
          <p class="indicador__valor">{{ formatearSoles(detalle.totales.montoPendiente) }}</p>
          <p class="indicador__detalle">{{ detalle.totales.cantidadPendientes }} por vencer</p>
        </article>
        <article class="indicador indicador--error">
          <h2 class="indicador__titulo">Vencido</h2>
          <p class="indicador__valor">{{ formatearSoles(detalle.totales.montoVencido) }}</p>
          <p class="indicador__detalle">
            Mora {{ formatearSoles(detalle.totales.moraTotal) }} ·
            {{ detalle.totales.cantidadVencidas }} cuotas
          </p>
        </article>
      </div>

      <section class="panel" aria-labelledby="titulo-obligaciones">
        <h2 id="titulo-obligaciones" class="panel__titulo">Obligaciones del año</h2>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Concepto</th>
                <th scope="col">Tipo</th>
                <th scope="col">Vencimiento</th>
                <th scope="col" class="tabla__numero">Base</th>
                <th scope="col" class="tabla__numero">Descuento</th>
                <th scope="col" class="tabla__numero">Mora</th>
                <th scope="col" class="tabla__numero">Total</th>
                <th scope="col">Estado</th>
                <th scope="col">Pago</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="obligacion in detalle.obligaciones" :key="obligacion.id">
                <td>{{ obligacion.concepto }}</td>
                <td>{{ ETIQUETA_TIPO_PAGO[obligacion.tipoPago] }}</td>
                <td>{{ formatearFecha(obligacion.fechaLimitePago) }}</td>
                <td class="tabla__numero">{{ formatearSoles(obligacion.montoBase) }}</td>
                <td class="tabla__numero">- {{ formatearSoles(obligacion.descuento) }}</td>
                <td class="tabla__numero">{{ formatearSoles(obligacion.mora) }}</td>
                <td class="tabla__numero">{{ formatearSoles(obligacion.montoTotal) }}</td>
                <td>
                  <span
                    class="pastilla"
                    :class="`pastilla--${TONO_ESTADO_REPORTE[obligacion.estado]}`"
                  >
                    {{ ETIQUETA_ESTADO_REPORTE[obligacion.estado] }}
                  </span>
                </td>
                <td>
                  <BaseBoton
                    v-if="obligacion.comprobanteId"
                    variante="secundario"
                    tamano="sm"
                    class="boton-tabla"
                    :icono="Receipt"
                    @click="handleVerComprobante(obligacion.comprobanteId)"
                  >
                    {{ formatearFechaDeInstante(obligacion.fechaPago) }}
                  </BaseBoton>
                  <span v-else class="tabla__secundario">
                    {{ formatearFechaDeInstante(obligacion.fechaPago) }}
                  </span>
                </td>
              </tr>
              <tr v-if="detalle.obligaciones.length === 0">
                <td colspan="9" class="tabla__vacio">
                  El estudiante no tiene obligaciones en el año.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
