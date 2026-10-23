<script setup lang="ts">
import { computed } from 'vue';
import { CreditCard, Info, ReceiptText } from '@lucide/vue';

import type { ComprobantePago } from '@/modules/financiero/types/Pago';
import { formatearFechaHora, formatearSoles } from '@/modules/matricula/utils/formato';

interface Props {
  comprobante: ComprobantePago;
}

const props = defineProps<Props>();

const tipoComprobante = computed(() =>
  props.comprobante.tipoComprobante === 'BOLETA_ELECTRONICA'
    ? 'Boleta de Venta Electrónica'
    : 'Boleta de Venta',
);

const gradoSeccion = computed(() => {
  const { grado, seccion } = props.comprobante;
  if (!grado) {
    return null;
  }
  return seccion ? `${grado} — Sección ${seccion}` : grado;
});

const esMatricula = computed(() => props.comprobante.tipoPago === 'MATRICULA');
const matriculado = computed(() => props.comprobante.estadoMatricula === 'CONFIRMADA');

/** Diferencia entre lo pagado y la tarifa con descuento: es la mora, si la hubo. */
const mora = computed(() => {
  const { montoBase, descuento, montoPagado } = props.comprobante;
  return Math.max(0, Math.round((montoPagado - (montoBase - descuento)) * 100) / 100);
});
</script>

<template>
  <article class="comprobante" aria-label="Comprobante de pago">
    <header class="comprobante__encabezado">
      <div class="comprobante__emisor">
        <span class="comprobante__logo" aria-hidden="true"><ReceiptText /></span>
        <div>
          <p class="comprobante__institucion">{{ comprobante.institucion }}</p>
          <p class="comprobante__nota">Comprobante de Pago Electrónico Oficial</p>
        </div>
      </div>
      <span v-if="esMatricula && matriculado" class="comprobante__estado">Matriculado</span>
      <span v-else class="comprobante__estado">Pagado</span>
    </header>

    <dl class="comprobante__datos">
      <div>
        <dt>N.° de operación</dt>
        <dd>{{ comprobante.codigoOperacion }}</dd>
      </div>
      <div>
        <dt>Comprobante</dt>
        <dd>{{ tipoComprobante }} N.° {{ comprobante.numeroComprobante }}</dd>
      </div>
      <div>
        <dt>Estudiante</dt>
        <dd>{{ comprobante.estudiante }}</dd>
        <dd v-if="gradoSeccion" class="comprobante__secundario">{{ gradoSeccion }}</dd>
      </div>
      <div>
        <dt>Concepto</dt>
        <dd>{{ comprobante.concepto }}</dd>
        <dd class="comprobante__secundario">
          Código de estudiante: {{ comprobante.codigoEstudiante }}
        </dd>
      </div>
      <div>
        <dt>Medio de pago</dt>
        <dd class="comprobante__medio">
          <CreditCard aria-hidden="true" />
          <template v-if="comprobante.tarjetaUltimosDigitos">
            Tarjeta terminada en •••• {{ comprobante.tarjetaUltimosDigitos }}
          </template>
          <template v-else>Pasarela de pagos en línea</template>
        </dd>
        <dd v-if="comprobante.titularTarjeta" class="comprobante__secundario">
          Titular: {{ comprobante.titularTarjeta }}
        </dd>
      </div>
      <div>
        <dt>Fecha y hora de emisión</dt>
        <dd>{{ formatearFechaHora(comprobante.fechaEmision) }}</dd>
      </div>
    </dl>

    <table class="comprobante__desglose">
      <caption class="sr-only">
        Desglose del pago
      </caption>
      <tbody>
        <tr>
          <th scope="row">Costo base</th>
          <td>{{ formatearSoles(comprobante.montoBase) }}</td>
        </tr>
        <tr v-if="comprobante.descuento > 0" class="comprobante__descuento">
          <th scope="row">Descuento ({{ comprobante.porcentajeDescuento }} %)</th>
          <td>- {{ formatearSoles(comprobante.descuento) }}</td>
        </tr>
        <tr v-if="mora > 0">
          <th scope="row">Mora</th>
          <td>{{ formatearSoles(mora) }}</td>
        </tr>
        <tr class="comprobante__total">
          <th scope="row">Monto total pagado</th>
          <td>{{ formatearSoles(comprobante.montoPagado) }}</td>
        </tr>
      </tbody>
    </table>

    <div class="comprobante__info">
      <Info aria-hidden="true" />
      <div>
        <p class="comprobante__info-titulo">Información de confirmación</p>
        <p>
          {{ comprobante.institucion }} · Código modular {{ comprobante.codigoModular
          }}<template v-if="comprobante.direccionInstitucion">
            · {{ comprobante.direccionInstitucion }}</template
          >. Puede descargar este comprobante en PDF con el botón "Descargar".
        </p>
      </div>
    </div>
  </article>
</template>

<style scoped>
.comprobante {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-top: 4px solid var(--color-secundario);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.comprobante__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-md);
  background-color: color-mix(in srgb, var(--color-primario) 6%, var(--color-superficie));
  border-radius: var(--radio);
}

.comprobante__emisor {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
}

.comprobante__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: var(--color-texto-inverso);
  background-color: var(--color-secundario);
  border-radius: var(--radio);
}

.comprobante__logo svg {
  width: 22px;
  height: 22px;
}

.comprobante__institucion {
  font-weight: 700;
}

.comprobante__nota,
.comprobante__secundario {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.comprobante__estado {
  padding: 2px var(--espacio-md);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-exito);
  background-color: color-mix(in srgb, var(--color-exito) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-exito) 35%, transparent);
  border-radius: 999px;
}

.comprobante__estado::before {
  content: '● ';
}

.comprobante__datos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--espacio-lg) var(--espacio-xl);
  margin: 0;
}

.comprobante__datos dt {
  margin-bottom: 2px;
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.comprobante__datos dd {
  margin: 0;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.comprobante__medio {
  display: flex;
  gap: var(--espacio-xs);
  align-items: center;
}

.comprobante__medio svg {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--color-primario);
}

.comprobante__desglose {
  width: 100%;
  border-collapse: collapse;
  background-color: color-mix(in srgb, var(--color-primario) 5%, var(--color-superficie));
  border-radius: var(--radio);
}

.comprobante__desglose th,
.comprobante__desglose td {
  padding: var(--espacio-sm) var(--espacio-md);
  font-size: var(--texto-secundario);
  font-weight: 400;
  text-align: left;
  border-bottom: 1px solid var(--color-borde);
}

.comprobante__desglose td {
  text-align: right;
  white-space: nowrap;
}

.comprobante__descuento th,
.comprobante__descuento td {
  color: var(--color-exito);
}

.comprobante__total th,
.comprobante__total td {
  font-weight: 700;
  color: var(--color-primario);
  border-bottom: none;
}

.comprobante__total td {
  font-size: var(--texto-subtitulo);
}

.comprobante__info {
  display: flex;
  gap: var(--espacio-sm);
  padding: var(--espacio-md);
  font-size: var(--texto-secundario);
  background-color: color-mix(in srgb, var(--color-primario) 5%, var(--color-superficie));
  border-radius: var(--radio);
}

.comprobante__info svg {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  color: var(--color-primario);
}

.comprobante__info-titulo {
  font-weight: 500;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media print {
  .comprobante {
    box-shadow: none;
  }
}
</style>
