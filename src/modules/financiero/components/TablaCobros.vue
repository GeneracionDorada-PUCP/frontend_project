<script setup lang="ts">
import { computed, ref, type Component } from 'vue';
import { CreditCard, FileText } from '@lucide/vue';

import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import type { Cobro } from '@/modules/financiero/types/Pago';
import {
  formatearFecha,
  formatearFechaDeInstante,
  formatearSoles,
} from '@/modules/matricula/utils/formato';

interface Props {
  titulo: string;
  icono: Component;
  cobros: Cobro[];
  /** Texto del contador en plural y en singular, por ejemplo "cuotas" / "cuota". */
  unidad: string;
  unidadSingular: string;
  /** Filas visibles antes de "Ver más". */
  visibles?: number;
  textoVerMas?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visibles: 5,
  textoVerMas: 'Ver más',
});

const emit = defineEmits<{
  pagar: [cobro: Cobro];
  verComprobante: [comprobanteId: string];
}>();

const expandida = ref(false);

const filas = computed(() =>
  expandida.value ? props.cobros : props.cobros.slice(0, props.visibles),
);

const hayMas = computed(() => props.cobros.length > props.visibles);

const contador = computed(() => {
  const total = props.cobros.length;
  return `${total} ${total === 1 ? props.unidadSingular : props.unidad}`;
});
</script>

<template>
  <section class="tabla-cobros">
    <header class="tabla-cobros__encabezado">
      <h2 class="tabla-cobros__titulo">
        <span class="tabla-cobros__icono" aria-hidden="true"><component :is="icono" /></span>
        {{ titulo }}
      </h2>
      <span class="tabla-cobros__contador">{{ contador }}</span>
    </header>

    <div class="tabla-cobros__desplazable">
      <table>
        <thead>
          <tr>
            <th scope="col">Concepto</th>
            <th scope="col">Monto</th>
            <th scope="col">Fecha límite</th>
            <th scope="col">Fecha de pago</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="cobro in filas"
            :key="cobro.id"
            :class="{ 'tabla-cobros__fila--inactiva': cobro.estado === 'NO_PARTICIPANTE' }"
          >
            <td>{{ cobro.concepto }}</td>
            <td class="tabla-cobros__monto">
              {{ formatearSoles(cobro.montoTotal) }}
            </td>
            <td>{{ formatearFecha(cobro.fechaLimitePago) }}</td>
            <td :class="{ 'tabla-cobros__pagado': cobro.fechaPago }">
              {{ formatearFechaDeInstante(cobro.fechaPago) }}
            </td>
            <td><EtiquetaEstado :estado="cobro.estado" tipo="cobro" /></td>
            <td class="tabla-cobros__acciones">
              <button
                v-if="cobro.comprobanteId"
                type="button"
                class="tabla-cobros__boton tabla-cobros__boton--secundario"
                @click="emit('verComprobante', cobro.comprobanteId)"
              >
                <FileText aria-hidden="true" />
                Ver comprobante
              </button>
              <button
                v-else-if="cobro.pagable"
                type="button"
                class="tabla-cobros__boton"
                @click="emit('pagar', cobro)"
              >
                <CreditCard aria-hidden="true" />
                Pagar
              </button>
              <span
                v-else-if="cobro.motivoNoPagable && cobro.estado !== 'NO_PARTICIPANTE'"
                class="tabla-cobros__detalle"
              >
                {{ cobro.motivoNoPagable }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <footer v-if="hayMas" class="tabla-cobros__pie">
      <button type="button" class="tabla-cobros__ver-mas" @click="expandida = !expandida">
        {{ expandida ? 'Ver menos' : textoVerMas }}
      </button>
    </footer>
  </section>
</template>

<style scoped>
.tabla-cobros {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.tabla-cobros__encabezado {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-md) var(--espacio-lg);
}

.tabla-cobros__titulo {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  font-size: var(--texto-subtitulo);
  font-weight: 500;
}

.tabla-cobros__icono {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.tabla-cobros__icono svg {
  width: 18px;
  height: 18px;
}

.tabla-cobros__contador {
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-primario);
  white-space: nowrap;
  background-color: var(--color-primario-suave);
  border-radius: 999px;
}

/* En pantallas angostas la tabla se desplaza dentro de su tarjeta, no la página */
.tabla-cobros__desplazable {
  position: relative;
  overflow-x: auto;
}

table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
}

th,
td {
  padding: var(--espacio-sm) var(--espacio-lg);
  font-size: var(--texto-secundario);
  text-align: left;
  vertical-align: middle;
  border-top: 1px solid var(--color-borde);
}

th {
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  letter-spacing: 0.02em;
  background-color: var(--color-fondo);
}

tbody tr {
  height: var(--alto-fila-tabla);
}

.tabla-cobros__monto {
  font-weight: 700;
  white-space: nowrap;
}

.tabla-cobros__detalle {
  display: block;
  font-size: var(--texto-pequeno);
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.tabla-cobros__pagado {
  font-weight: 500;
  color: var(--color-exito);
}

.tabla-cobros__fila--inactiva td {
  color: var(--color-texto-secundario);
}

.tabla-cobros__acciones {
  text-align: right;
}

.tabla-cobros__boton {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  min-height: 36px;
  padding: 0 var(--espacio-md);
  font: inherit;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto-inverso);
  white-space: nowrap;
  cursor: pointer;
  background-color: var(--color-primario);
  border: 1px solid var(--color-primario);
  border-radius: var(--radio);
}

.tabla-cobros__boton:hover {
  background-color: var(--color-secundario);
}

.tabla-cobros__boton--secundario {
  color: var(--color-primario);
  background-color: var(--color-superficie);
  border-color: var(--color-campo-borde);
}

.tabla-cobros__boton--secundario:hover {
  background-color: var(--color-primario-suave);
}

.tabla-cobros__boton:focus-visible,
.tabla-cobros__ver-mas:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.tabla-cobros__boton svg {
  width: 16px;
  height: 16px;
}

.tabla-cobros__pie {
  padding: var(--espacio-md);
  text-align: center;
  background-color: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
}

.tabla-cobros__ver-mas {
  font: inherit;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-primario);
  text-decoration: underline;
  cursor: pointer;
  background: none;
  border: none;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
