<script setup lang="ts">
import { Check } from '@lucide/vue';

export interface PasoAsistente {
  numero: number;
  titulo: string;
}

interface Props {
  pasos: PasoAsistente[];
  pasoActual: number;
}

defineProps<Props>();

const emit = defineEmits<{ irAPaso: [numero: number] }>();

function handleIrAPaso(numero: number): void {
  emit('irAPaso', numero);
}
</script>

<template>
  <ol class="stepper">
    <li v-for="paso in pasos" :key="paso.numero" class="stepper__item">
      <button
        type="button"
        class="stepper__paso"
        :class="{
          'stepper__paso--actual': paso.numero === pasoActual,
          'stepper__paso--listo': paso.numero < pasoActual,
        }"
        :aria-current="paso.numero === pasoActual ? 'step' : undefined"
        @click="handleIrAPaso(paso.numero)"
      >
        <span class="stepper__numero" aria-hidden="true">
          <Check v-if="paso.numero < pasoActual" class="stepper__icono" />
          <template v-else>{{ paso.numero }}</template>
        </span>
        <span class="stepper__texto">
          <span class="stepper__etiqueta">
            Paso {{ paso.numero }}<template v-if="paso.numero < pasoActual"> · Listo</template>
          </span>
          <span class="stepper__titulo">{{ paso.titulo }}</span>
        </span>
      </button>
    </li>
  </ol>
</template>

<style scoped>
.stepper {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--espacio-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.stepper__paso {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  width: 100%;
  padding: var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.stepper__paso--actual {
  border-color: var(--color-primario);
  background: var(--color-primario-10);
}

.stepper__paso--listo {
  border-color: var(--color-exito);
}

.stepper__numero {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radio-pill);
  background: var(--color-deshabilitado-fondo);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}

.stepper__paso--actual .stepper__numero {
  background: var(--color-primario);
  color: var(--color-superficie);
}

.stepper__paso--listo .stepper__numero {
  background: var(--color-exito);
  color: var(--color-superficie);
}

.stepper__icono {
  width: 16px;
  height: 16px;
}

.stepper__texto {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stepper__etiqueta {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}

.stepper__paso--actual .stepper__etiqueta {
  color: var(--color-primario);
}

.stepper__titulo {
  color: var(--color-texto);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
}

@media (max-width: 720px) {
  .stepper {
    grid-template-columns: 1fr;
  }
}
</style>
