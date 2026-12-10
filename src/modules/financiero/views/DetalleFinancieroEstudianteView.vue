<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Banknote, Receipt } from '@lucide/vue';

import BaseCabeceraEntidad from '@/shared/components/data/BaseCabeceraEntidad.vue';
import BaseCardKPI from '@/shared/components/data/BaseCardKPI.vue';
import BaseDato from '@/shared/components/data/BaseDato.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import {
  formatearFecha,
  formatearFechaDeInstante,
  formatearSoles,
} from '@/modules/matricula/utils/formato';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type {
  DetalleFinancieroEstudiante,
  MedioPagoManual,
  ObligacionReporte,
} from '@/modules/financiero/types/PagosAdmin';
import { ETIQUETA_TIPO_PAGO } from '@/modules/financiero/utils/cobros';
import {
  ETIQUETA_ESTADO_REPORTE,
  TONO_ESTADO_REPORTE,
} from '@/modules/financiero/utils/pagosAdmin';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

const detalle = ref<DetalleFinancieroEstudiante | null>(null);
const cargando = ref(true);

function handleVerComprobante(comprobanteId: string): void {
  void router.push({ name: 'comprobante-pago', params: { id: comprobanteId } });
}

async function cargarDetalle(): Promise<void> {
  detalle.value = await pagosStore.obtenerDetalleEstudiante(String(route.params.matriculaId));
}

// --- Pago registrado en el colegio (caja, transferencia o depósito) ---
const OPCIONES_MEDIO: OpcionSelect[] = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo (caja del colegio)' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia bancaria' },
  { valor: 'DEPOSITO', etiqueta: 'Depósito en cuenta' },
];
const cobroAPagar = ref<ObligacionReporte | null>(null);
const mostrarPago = ref(false);
const medioPago = ref<ValorSelect>('EFECTIVO');
const numeroOperacion = ref('');
const registrandoPago = ref(false);
const pagoRegistrado = ref('');

/** Transferencias y depósitos llevan el número de operación del banco. */
const requiereOperacion = computed(() => medioPago.value !== 'EFECTIVO');
const errorOperacion = ref<string | undefined>(undefined);

/** Mientras el derecho de matrícula no esté pagado, las pensiones aún no se pueden cobrar. */
const matriculaPendiente = computed(() =>
  (detalle.value?.obligaciones ?? []).some(
    (o) => o.tipoPago === 'MATRICULA' && o.estado !== 'PAGADO',
  ),
);

function puedeRegistrarPago(obligacion: ObligacionReporte): boolean {
  const pendiente = obligacion.estado === 'PENDIENTE' || obligacion.estado === 'VENCIDO';
  return pendiente && !(obligacion.tipoPago === 'PENSION' && matriculaPendiente.value);
}

function abrirRegistroPago(obligacion: ObligacionReporte): void {
  cobroAPagar.value = obligacion;
  medioPago.value = 'EFECTIVO';
  numeroOperacion.value = '';
  errorOperacion.value = undefined;
  limpiarError();
  mostrarPago.value = true;
}

async function handleRegistrarPago(): Promise<void> {
  const cobro = cobroAPagar.value;
  if (!cobro) {
    return;
  }
  errorOperacion.value =
    requiereOperacion.value && !numeroOperacion.value.trim()
      ? 'Indique el número de operación del banco.'
      : undefined;
  if (errorOperacion.value) {
    return;
  }
  registrandoPago.value = true;
  try {
    const comprobante = await pagosStore.registrarPagoManual(cobro.id, {
      medioPago: medioPago.value as MedioPagoManual,
      numeroOperacion: numeroOperacion.value.trim() || undefined,
    });
    mostrarPago.value = false;
    pagoRegistrado.value = `Pago de «${cobro.concepto}» registrado. Comprobante ${comprobante.numeroComprobante}.`;
    await cargarDetalle();
  } catch (error: unknown) {
    mostrarPago.value = false;
    manejarError(error);
  } finally {
    registrandoPago.value = false;
  }
}

onMounted(async () => {
  try {
    await cargarDetalle();
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="pagina">
    <BotonVolver :destino="{ name: 'director-pagos' }" texto="Volver al reporte de pagos" />

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseAlerta v-if="pagoRegistrado" tipo="exito">{{ pagoRegistrado }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando el detalle financiero..." />

    <template v-if="detalle">
      <BaseCabeceraEntidad
        :nombre="detalle.estudiante"
        :metadatos="[
          { texto: `Periodo ${detalle.anio}` },
          { texto: detalle.codigoEstudiante },
          { texto: `DNI ${detalle.dni}` },
          { texto: `${detalle.grado} — Sección ${detalle.seccion}` },
        ]"
      />

      <section class="panel">
        <div class="datos">
          <BaseDato etiqueta="Apoderado principal" :valor="detalle.apoderado ?? '—'" />
          <BaseDato etiqueta="Correo" :valor="detalle.correoApoderado ?? '—'" />
          <BaseDato etiqueta="Teléfono" :valor="detalle.telefonoApoderado ?? '—'" />
          <BaseDato etiqueta="Descuento" :valor="`${detalle.porcentajeDescuento} %`" />
        </div>
      </section>

      <div class="indicadores">
        <BaseCardKPI
          etiqueta="Pagado"
          :valor="formatearSoles(detalle.totales.montoRecaudado)"
          :pie="`${detalle.totales.cantidadPagadas} pagos`"
        />
        <BaseCardKPI
          etiqueta="Pendiente en plazo"
          :valor="formatearSoles(detalle.totales.montoPendiente)"
          tono-icono="advertencia"
          :pie="`${detalle.totales.cantidadPendientes} por vencer`"
        />
        <BaseCardKPI
          etiqueta="Vencido"
          :valor="formatearSoles(detalle.totales.montoVencido)"
          tono-icono="error"
          :pie="`Mora ${formatearSoles(detalle.totales.moraTotal)} · ${detalle.totales.cantidadVencidas} cuotas`"
        />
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
                  <BaseBoton
                    v-else-if="puedeRegistrarPago(obligacion)"
                    variante="secundario"
                    tamano="sm"
                    class="boton-tabla"
                    :icono="Banknote"
                    @click="abrirRegistroPago(obligacion)"
                  >
                    Registrar pago
                  </BaseBoton>
                  <span
                    v-else-if="obligacion.tipoPago === 'PENSION' && matriculaPendiente"
                    class="tabla__secundario"
                  >
                    Primero la matrícula
                  </span>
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

    <BaseModal
      v-model="mostrarPago"
      titulo="Registrar pago en el colegio"
      :persistente="registrandoPago"
    >
      <div v-if="cobroAPagar" class="registro-pago">
        <p>
          <strong>{{ cobroAPagar.concepto }}</strong> ·
          {{ formatearSoles(cobroAPagar.montoTotal) }}
          <span v-if="cobroAPagar.mora > 0"
            >(incluye mora de {{ formatearSoles(cobroAPagar.mora) }})</span
          >
        </p>
        <BaseSelect
          v-model="medioPago"
          etiqueta="Medio de pago"
          obligatorio
          :opciones="OPCIONES_MEDIO"
          :deshabilitado="registrandoPago"
        />
        <BaseInput
          v-if="requiereOperacion"
          v-model="numeroOperacion"
          etiqueta="Número de operación"
          obligatorio
          :maxlength="30"
          placeholder="Ej.: 00123456"
          :error="errorOperacion"
          :deshabilitado="registrandoPago"
        />
        <p class="tabla__secundario">
          Se emitirá el comprobante y la familia lo verá en su historial de pagos. Si es el derecho
          de matrícula, el estudiante quedará matriculado.
        </p>
        <div class="registro-pago__botones">
          <BaseBoton
            variante="cancelar"
            :deshabilitado="registrandoPago"
            @click="mostrarPago = false"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton :icono="Banknote" :cargando="registrandoPago" @click="handleRegistrarPago">
            Registrar pago
          </BaseBoton>
        </div>
      </div>
    </BaseModal>
  </section>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>

<style scoped>
.registro-pago {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
}

.registro-pago__botones {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: flex-end;
}
</style>
