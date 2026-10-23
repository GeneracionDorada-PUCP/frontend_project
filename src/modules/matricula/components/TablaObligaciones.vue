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
.tabla-obligaciones {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

table {
  width: 100%;
  font-size: var(--texto-secundario);
  border-collapse: collapse;
}

th,
td {
  height: var(--alto-fila-tabla);
  padding: 0 var(--espacio-md);
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid var(--color-borde);
}

thead th {
  font-weight: 500;
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
}

tbody tr:last-child td {
  border-bottom: none;
}

.tabla-obligaciones__monto {
  text-align: right;
}

.tabla-obligaciones__total {
  font-weight: 500;
}

.tabla-obligaciones__vacio {
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
