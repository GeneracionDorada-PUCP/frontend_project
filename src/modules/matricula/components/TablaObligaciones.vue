<script setup lang="ts">
import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import type { ObligacionPago } from '@/modules/matricula/types/Matricula';
import { formatearFecha, formatearSoles } from '@/modules/matricula/utils/formato';

interface Props {
  obligaciones: ObligacionPago[];
}

defineProps<Props>();
</script>

<template>
  <div class="tabla-obligaciones">
    <table>
      <thead>
        <tr>
          <th scope="col">Concepto</th>
          <th scope="col">Vence</th>
          <th scope="col" class="tabla-obligaciones__monto">Tarifa</th>
          <th scope="col" class="tabla-obligaciones__monto">Descuento</th>
          <th scope="col" class="tabla-obligaciones__monto">Total</th>
          <th scope="col">Estado</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="obligacion in obligaciones" :key="obligacion.id">
          <td>{{ obligacion.concepto }}</td>
          <td>{{ formatearFecha(obligacion.fechaLimitePago) }}</td>
          <td class="tabla-obligaciones__monto">{{ formatearSoles(obligacion.montoBase) }}</td>
          <td class="tabla-obligaciones__monto">
            {{ formatearSoles(obligacion.descuentoAplicado) }}
          </td>
          <td class="tabla-obligaciones__monto tabla-obligaciones__total">
            {{ formatearSoles(obligacion.montoTotal) }}
          </td>
          <td><EtiquetaEstado :estado="obligacion.estado" tipo="cobro" /></td>
        </tr>
        <tr v-if="obligaciones.length === 0">
          <td colspan="6" class="tabla-obligaciones__vacio">No hay cobros generados.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* 5.1 Estándar de tabla de datos */
.tabla-obligaciones {
  overflow-x: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

table {
  width: 100%;
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  border-collapse: collapse;
}

th,
td {
  height: var(--alto-fila);
  padding: 0 var(--espaciado-lg);
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid var(--color-borde);
}

thead th {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  text-transform: none;
  background-color: var(--color-fondo);
}

tbody tr:nth-child(even) {
  background-color: var(--color-fondo);
}

tbody tr:hover {
  background-color: var(--color-primario-8);
}

tbody tr:last-child td {
  border-bottom: none;
}

.tabla-obligaciones__monto {
  text-align: right;
}

.tabla-obligaciones__total {
  font-weight: var(--peso-enfasis);
}

.tabla-obligaciones__vacio {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
