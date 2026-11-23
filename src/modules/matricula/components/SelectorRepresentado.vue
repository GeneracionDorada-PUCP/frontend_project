<script setup lang="ts">
import { computed, useId } from 'vue';
import { ChevronDown } from '@lucide/vue';

export interface OpcionRepresentado {
  id: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
  /** Grado y sección, o el estado de su matrícula. */
  detalle?: string | null;
}

interface Props {
  opciones: OpcionRepresentado[];
  etiqueta?: string;
}

/**
 * Selector de hijo para el apoderado con más de un estudiante a cargo (AD-H08): todo el
 * contexto de la pantalla cambia según el estudiante elegido.
 */
const props = withDefaults(defineProps<Props>(), { etiqueta: 'Estudiante' });

const seleccionado = defineModel<string>({ required: true });

const idControl = useId();

const actual = computed(() => props.opciones.find((o) => o.id === seleccionado.value) ?? null);

function iniciales(opcion: OpcionRepresentado): string {
  return `${opcion.nombres.charAt(0)}${opcion.apellidoPaterno.charAt(0)}`.toUpperCase();
}
</script>

<template>
  <div class="selector-representado">
    <label class="selector-representado__etiqueta" :for="idControl">{{ etiqueta }}</label>
    <div class="selector-representado__control">
      <span v-if="actual" class="selector-representado__avatar" aria-hidden="true">
        {{ iniciales(actual) }}
      </span>
      <span v-if="actual" class="selector-representado__textos" aria-hidden="true">
        <span class="selector-representado__nombre">
          {{ actual.nombres }} {{ actual.apellidoPaterno }}
        </span>
        <span v-if="actual.detalle" class="selector-representado__detalle">
          {{ actual.detalle }}
        </span>
      </span>
      <ChevronDown class="selector-representado__icono" aria-hidden="true" />
      <select :id="idControl" v-model="seleccionado" class="selector-representado__select">
        <option v-for="opcion in opciones" :key="opcion.id" :value="opcion.id">
          {{ opcion.nombres }} {{ opcion.apellidoPaterno }}
          {{ opcion.detalle ? `— ${opcion.detalle}` : '' }}
        </option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.selector-representado {
  display: inline-flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  max-width: 100%;
}

.selector-representado__etiqueta {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  color: var(--color-texto);
}

.selector-representado__control {
  position: relative;
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-width: 260px;
  max-width: 100%;
  padding: var(--espaciado-xs) var(--espaciado-md) var(--espaciado-xs) var(--espaciado-sm);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.selector-representado__control:focus-within {
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.selector-representado__avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-radius: var(--radio-circulo);
}

.selector-representado__textos {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.selector-representado__nombre {
  overflow: hidden;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selector-representado__detalle {
  overflow: hidden;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selector-representado__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-texto-secundario);
}

/* El select nativo cubre todo el control: mantiene el teclado y los lectores de pantalla */
.selector-representado__select {
  position: absolute;
  inset: 0;
  width: 100%;
  cursor: pointer;
  opacity: 0;
}
</style>
