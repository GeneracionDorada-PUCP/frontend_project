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
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs);
  background: var(--color-superficie-neutra);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}
.selector-periodos__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 76px;
  padding: var(--espaciado-xs) var(--espaciado-md);
  border: 0;
  border-radius: var(--radio-sm);
  background: transparent;
  color: var(--color-texto-secundario);
  cursor: pointer;
}
.selector-periodos__tab:hover:not(:disabled):not(.selector-periodos__tab--activo) {
  background: var(--color-primario-10);
}
.selector-periodos__tab:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}
.selector-periodos__tab--activo {
  background: var(--color-primario);
  color: var(--color-texto-inverso);
  box-shadow: var(--sombra-sm);
}
.selector-periodos__titulo {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
}
.selector-periodos__orden {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  line-height: 1.2;
}
.selector-periodos__estado {
  margin-top: 2px;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  line-height: 1.1;
}
.selector-periodos__estado--abierto { color: var(--color-exito); }
.selector-periodos__estado--cerrado { color: var(--color-texto-secundario); }
.selector-periodos__estado--por_abrir { color: var(--color-advertencia-texto); }
.selector-periodos__tab--activo .selector-periodos__estado { color: inherit; }
</style>
