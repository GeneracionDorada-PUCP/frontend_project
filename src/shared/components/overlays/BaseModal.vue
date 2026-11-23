<script setup lang="ts">
import { ref, useId } from 'vue';
import { X } from '@lucide/vue';

import { useDialogoModal } from '@/shared/composables/useDialogoModal';

interface Props {
  titulo?: string;
  /**
   * Tamaños oficiales v4.0 (Sección 7.1.2):
   * - `sm`: 480 px
   * - `md` (alias `estandar`, `tutoria`): 640 px
   * - `lg` (alias `amplio`): 800 px
   */
  tamano?: 'sm' | 'md' | 'lg' | 'estandar' | 'amplio' | 'tutoria';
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
  z-index: var(--capa-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-lg);
  background-color: var(--color-overlay);
  backdrop-filter: blur(4px);
  animation: base-modal-fondo-entrada var(--transicion-entrada) ease-out;
}

.base-modal {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  width: var(--modal-ancho-md);
  max-width: 90vw;
  max-height: 90vh;
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-modal);
  animation: base-modal-entrada var(--transicion-entrada) ease-out;
}

.base-modal--sm {
  width: var(--modal-ancho-sm);
}

.base-modal--md,
.base-modal--estandar,
.base-modal--tutoria {
  width: var(--modal-ancho-md);
}

.base-modal--lg,
.base-modal--amplio {
  width: var(--modal-ancho-lg);
}

.base-modal:focus {
  outline: none;
}

.base-modal__cabecera {
  display: flex;
  gap: var(--espaciado-lg);
  align-items: center;
  justify-content: space-between;
}

.base-modal__titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-modal__cerrar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-hover) ease-out,
    color var(--transicion-hover) ease-out;
}

.base-modal__cerrar:hover {
  color: var(--color-texto);
  background-color: var(--color-superficie-neutra);
}

.base-modal__cerrar:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-modal__icono-cerrar {
  width: var(--icono-md);
  height: var(--icono-md);
}

.base-modal__cuerpo {
  min-height: 0;
  overflow-y: auto;
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-modal__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
  padding-top: var(--espaciado-md);
  border-top: 1px solid var(--color-borde);
}

@keyframes base-modal-fondo-entrada {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes base-modal-entrada {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 639px) {
  .base-modal {
    width: 100%;
    max-width: calc(100vw - 2 * var(--espaciado-lg));
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-modal__fondo,
  .base-modal,
  .base-modal__cerrar {
    animation: none;
    transition: none;
  }
}
</style>
