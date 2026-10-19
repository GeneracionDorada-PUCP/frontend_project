<script setup lang="ts">
import { ref } from 'vue';

import type { ComponenteCurricular } from '@/modules/estructura-escolar/types/ComponenteCurricular';

interface Props {
  componentes: ComponenteCurricular[];
  /** Cantidad total de grados vigentes, para mostrar "Todos los grados" cuando corresponde. */
  totalGrados: number;
  /** Deshabilita las acciones mientras se procesa una operación. */
  ocupado?: boolean;
}

withDefaults(defineProps<Props>(), { ocupado: false });

const emit = defineEmits<{
  editar: [componente: ComponenteCurricular];
  eliminar: [componente: ComponenteCurricular];
}>();

const confirmandoId = ref<string | null>(null);

function etiquetaGrados(componente: ComponenteCurricular, total: number): string {
  if (componente.grados.length === 0) {
    return 'Sin grados';
  }
  if (total > 0 && componente.grados.length === total) {
    return 'Todos los grados';
  }
  return componente.grados.map((grado) => grado.nombre).join(', ');
}

function etiquetaCompetencias(componente: ComponenteCurricular): string {
  const cantidad = componente.competencias.length;
  return cantidad === 1 ? '1 competencia' : `${cantidad} competencias`;
}

function handleEditar(componente: ComponenteCurricular): void {
  confirmandoId.value = null;
  emit('editar', componente);
}

function handlePedirConfirmacion(componente: ComponenteCurricular): void {
  confirmandoId.value = componente.id;
}

function handleCancelarConfirmacion(): void {
  confirmandoId.value = null;
}

function handleConfirmarEliminar(componente: ComponenteCurricular): void {
  confirmandoId.value = null;
  emit('eliminar', componente);
}
</script>

<template>
  <div class="tabla">
    <table class="tabla__tabla">
      <thead>
        <tr>
          <th scope="col">Área / Curso</th>
          <th scope="col">Código</th>
          <th scope="col">Grados de alcance</th>
          <th scope="col">Competencias evaluables</th>
          <th scope="col" class="tabla__acciones-cabecera">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="componentes.length === 0">
          <td colspan="5" class="tabla__vacio">Aún no hay componentes curriculares registrados.</td>
        </tr>
        <tr v-for="componente in componentes" :key="componente.id">
          <td>
            <strong>{{ componente.nombre }}</strong>
            <span class="tabla__area">
              {{ componente.areaCurricular?.nombre ?? 'Sin área curricular' }}
            </span>
          </td>
          <td>{{ componente.codigo }}</td>
          <td>{{ etiquetaGrados(componente, totalGrados) }}</td>
          <td>
            <template v-if="componente.competencias.length > 0">
              <span class="tabla__competencias">{{ etiquetaCompetencias(componente) }}</span>
              <span class="tabla__detalle">
                {{ componente.competencias.map((competencia) => competencia.nombre).join('; ') }}
              </span>
            </template>
            <span v-else class="tabla__detalle">Sin competencias</span>
          </td>
          <td class="tabla__acciones">
            <template v-if="confirmandoId === componente.id">
              <span class="tabla__confirmar">¿Eliminar?</span>
              <button type="button" class="tabla__enlace tabla__enlace--peligro" :disabled="ocupado" @click="handleConfirmarEliminar(componente)">
                Sí, eliminar
              </button>
              <button type="button" class="tabla__enlace" @click="handleCancelarConfirmacion">No</button>
            </template>
            <template v-else>
              <button type="button" class="tabla__enlace" :disabled="ocupado" @click="handleEditar(componente)">
                Ver / Editar
              </button>
              <button type="button" class="tabla__enlace tabla__enlace--peligro" :disabled="ocupado" @click="handlePedirConfirmacion(componente)">
                Eliminar
              </button>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.tabla {
  overflow-x: auto;
}

.tabla__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--texto-secundario);
}

th {
  padding: var(--espacio-sm) var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  color: var(--color-texto-secundario);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: left;
  text-transform: uppercase;
}

td {
  padding: var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: top;
}

.tabla__area,
.tabla__detalle {
  display: block;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.tabla__competencias {
  color: var(--color-primario);
  font-weight: 600;
}

.tabla__vacio {
  padding: var(--espacio-xl);
  color: var(--color-texto-secundario);
  text-align: center;
}

.tabla__acciones-cabecera,
.tabla__acciones {
  text-align: right;
  white-space: nowrap;
}

.tabla__acciones {
  display: table-cell;
}

.tabla__enlace {
  margin-left: var(--espacio-md);
  border: 0;
  background: none;
  color: var(--color-primario);
  font-family: inherit;
  font-size: var(--texto-secundario);
  cursor: pointer;
}

.tabla__enlace:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.tabla__enlace--peligro {
  color: var(--color-error);
}

.tabla__confirmar {
  color: var(--color-texto-secundario);
}
</style>
