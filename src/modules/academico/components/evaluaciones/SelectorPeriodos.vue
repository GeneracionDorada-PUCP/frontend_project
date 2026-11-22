<script setup lang="ts">
import { computed } from 'vue';

import type { PeriodoAcademicoApiDto } from '../../types/EntregablesApi';
import { etiquetaEstadoPeriodo, nombreModalidad } from '../../utils/periodosEtiquetas';

interface Props {
  periodos: Pick<PeriodoAcademicoApiDto, 'id' | 'orden' | 'estado'>[];
  deshabilitado?: boolean;
}

const props = withDefaults(defineProps<Props>(), { deshabilitado: false });
const seleccionado = defineModel<string>({ required: true });
const modalidad = computed(() => nombreModalidad(props.periodos.length));
</script>

<template>
  <nav class="selector-periodos" :aria-label="`Seleccionar ${modalidad.toLowerCase()}`">
    <div class="selector-periodos__contenedor" role="tablist">
      <button
        v-for="periodo in periodos"
        :key="periodo.id"
        type="button"
        role="tab"
        :aria-selected="periodo.id === seleccionado"
        :class="[
          'selector-periodos__tab',
          { 'selector-periodos__tab--activo': periodo.id === seleccionado },
        ]"
        :disabled="deshabilitado"
        @click="seleccionado = periodo.id"
      >
        <span class="selector-periodos__titulo">{{ modalidad }}</span>
        <span class="selector-periodos__orden">{{ periodo.orden }}</span>
        <span
          class="selector-periodos__estado"
          :class="`selector-periodos__estado--${periodo.estado.toLowerCase()}`"
        >
          {{ etiquetaEstadoPeriodo(periodo.estado) }}
        </span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.selector-periodos__contenedor {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  padding: var(--espacio-xs);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}
.selector-periodos__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 76px;
  padding: 3px var(--espacio-md);
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-texto-secundario);
  cursor: pointer;
}
.selector-periodos__tab:hover:not(:disabled):not(.selector-periodos__tab--activo) {
  background: var(--color-primario-suave);
}
.selector-periodos__tab:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.selector-periodos__tab--activo {
  background: var(--color-primario);
  color: var(--color-texto-inverso);
}
.selector-periodos__titulo {
  font-size: 11px;
  font-weight: 500;
}
.selector-periodos__orden {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}
.selector-periodos__estado {
  margin-top: 2px;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.1;
}
.selector-periodos__estado--abierto { color: #15803d; }
.selector-periodos__estado--cerrado { color: #64748b; }
.selector-periodos__estado--por_abrir { color: #b45309; }
.selector-periodos__tab--activo .selector-periodos__estado { color: inherit; opacity: 0.9; }
</style>
