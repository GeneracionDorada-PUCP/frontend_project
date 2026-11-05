<script setup lang="ts">
import { ref, useId } from 'vue';
import { X } from '@lucide/vue';

import { useDialogoModal } from '@/shared/composables/useDialogoModal';

interface Props {
  titulo?: string;
  tamano?: 'estandar' | 'amplio' | 'tutoria';
  /** No se cierra con Esc, con la X ni con un clic en el fondo: solo con los botones del pie. */
  persistente?: boolean;
  rol?: 'dialog' | 'alertdialog';
}

const props = withDefaults(defineProps<Props>(), {
  titulo: '',
  tamano: 'estandar',
  persistente: false,
  rol: 'dialog',
});

const abierto = defineModel<boolean>({ default: false });

/** El usuario descartó el modal (Esc, X o clic en el fondo); `abierto` ya pasó a falso. */
const emit = defineEmits<{ cerrar: [] }>();

const idTitulo = useId();
const dialogo = ref<HTMLElement | null>(null);
const { atraparTab } = useDialogoModal(abierto, dialogo);

function descartar(): void {
  abierto.value = false;
  emit('cerrar');
}

function handleTeclas(evento: KeyboardEvent): void {
  if (evento.key === 'Escape') {
    if (!props.persistente) {
      evento.stopPropagation();
      descartar();
    }
    return;
  }
  atraparTab(evento);
}

function handleClicFondo(): void {
  if (!props.persistente) {
    descartar();
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="abierto" class="base-modal__fondo" @mousedown.self="handleClicFondo">
      <div
        ref="dialogo"
        class="base-modal"
        :class="`base-modal--${props.tamano}`"
        :role="rol"
        aria-modal="true"
        :aria-labelledby="idTitulo"
        tabindex="-1"
        @keydown="handleTeclas"
      >
        <header v-if="titulo || !persistente" class="base-modal__cabecera">
          <h2 v-if="titulo" :id="idTitulo" class="base-modal__titulo">{{ titulo }}</h2>
          <span v-else />
          <button
            v-if="!persistente"
            type="button"
            class="base-modal__cerrar"
            aria-label="Cerrar"
            @click="descartar"
          >
            <X class="base-modal__icono-cerrar" aria-hidden="true" />
          </button>
        </header>

        <div class="base-modal__cuerpo">
          <slot />
        </div>

        <footer v-if="$slots.pie" class="base-modal__pie">
          <slot name="pie" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.base-modal__fondo {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-lg);
  background-color: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(2px);
}

.base-modal {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  width: 500px;
  max-width: 90vw;
  max-height: 90vh;
  padding: var(--espacio-xxl);
  background-color: var(--color-superficie);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-modal);
}

.base-modal--amplio {
  width: 760px;
}

.base-modal--tutoria {
  width: 700px;
}

.base-modal:focus {
  outline: none;
}

.base-modal__cabecera {
  display: flex;
  gap: var(--espacio-lg);
  align-items: flex-start;
  justify-content: space-between;
}

.base-modal__titulo {
  font-size: var(--texto-seccion);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-texto);
}

.base-modal__cerrar {
  display: flex;
  flex-shrink: 0;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
}

.base-modal__cerrar:hover {
  color: var(--color-texto);
}

.base-modal__cerrar:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.base-modal__icono-cerrar {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.base-modal__cuerpo {
  min-height: 0;
  overflow-y: auto;
  font-size: var(--texto-normal);
  color: var(--color-texto);
}

.base-modal__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  justify-content: flex-end;
}
</style>
