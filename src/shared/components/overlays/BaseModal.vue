<script lang="ts">
// Cantidad de modales abiertos: el scroll de la página solo se libera al cerrar el último.
let modalesAbiertos = 0;
let overflowPrevio = '';

function bloquearScroll(): void {
  if (modalesAbiertos === 0) {
    overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  modalesAbiertos++;
}

function liberarScroll(): void {
  modalesAbiertos = Math.max(0, modalesAbiertos - 1);
  if (modalesAbiertos === 0) {
    document.body.style.overflow = overflowPrevio;
  }
}
</script>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import { X } from '@lucide/vue';

interface Props {
  titulo: string;
  /** No se cierra con Esc, con la X ni con un clic en el fondo: solo con los botones del pie. */
  persistente?: boolean;
  rol?: 'dialog' | 'alertdialog';
}

const props = withDefaults(defineProps<Props>(), {
  persistente: false,
  rol: 'dialog',
});

const abierto = defineModel<boolean>({ default: false });

/** El usuario descartó el modal (Esc, X o clic en el fondo); `abierto` ya pasó a falso. */
const emit = defineEmits<{ cerrar: [] }>();

const SELECTOR_ENFOCABLES = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const idTitulo = useId();
const dialogo = ref<HTMLElement | null>(null);
let elementoPrevio: HTMLElement | null = null;
let bloqueando = false;

function obtenerEnfocables(): HTMLElement[] {
  return Array.from(dialogo.value?.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES) ?? []);
}

function enfocarInicial(): void {
  const preferido = dialogo.value?.querySelector<HTMLElement>('[data-autofocus]');
  (preferido ?? obtenerEnfocables()[0] ?? dialogo.value)?.focus();
}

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

  if (evento.key !== 'Tab') {
    return;
  }

  // El foco no sale del modal: Tab en el último elemento vuelve al primero y viceversa.
  const enfocables = obtenerEnfocables();
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];
  if (!primero || !ultimo) {
    evento.preventDefault();
    return;
  }
  const activo = document.activeElement;

  if (evento.shiftKey && (activo === primero || activo === dialogo.value)) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && activo === ultimo) {
    evento.preventDefault();
    primero.focus();
  }
}

function handleClicFondo(): void {
  if (!props.persistente) {
    descartar();
  }
}

function alAbrir(): void {
  elementoPrevio = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  bloquearScroll();
  bloqueando = true;
  void nextTick(enfocarInicial);
}

function alCerrar(): void {
  if (bloqueando) {
    liberarScroll();
    bloqueando = false;
  }
  // El foco regresa al botón que abrió el modal (Estándar GUI v3.0).
  elementoPrevio?.focus();
  elementoPrevio = null;
}

watch(
  abierto,
  (ahoraAbierto, antes) => {
    if (ahoraAbierto) {
      alAbrir();
    } else if (antes) {
      alCerrar();
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (abierto.value) {
    alCerrar();
  }
});
</script>

<template>
  <Teleport to="body">
    <div v-if="abierto" class="base-modal__fondo" @mousedown.self="handleClicFondo">
      <div
        ref="dialogo"
        class="base-modal"
        :role="rol"
        aria-modal="true"
        :aria-labelledby="idTitulo"
        tabindex="-1"
        @keydown="handleTeclas"
      >
        <header class="base-modal__cabecera">
          <h2 :id="idTitulo" class="base-modal__titulo">{{ titulo }}</h2>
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
