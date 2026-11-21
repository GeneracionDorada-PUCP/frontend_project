<script setup lang="ts">
import { ref, useId } from 'vue';
import { X } from '@lucide/vue';

import { useDialogoModal } from '@/shared/composables/useDialogoModal';

interface Props {
  titulo?: string;
  /**
   * Tamaños oficiales del Drawer según Sección 7.2:
   * - `md` (estándar): 480 px (`--drawer-ancho-md`)
   * - `lg` (contenido amplio): 540 px (`--drawer-ancho-lg`)
   */
  tamano?: 'md' | 'lg';
  /** Impide cerrar con Escape o clic en el overlay. */
  persistente?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  titulo: '',
  tamano: 'md',
  persistente: false,
});

const abierto = defineModel<boolean>({ default: false });

const emit = defineEmits<{ cerrar: [] }>();

const idTitulo = useId();
const panel = ref<HTMLElement | null>(null);
const { atraparTab } = useDialogoModal(abierto, panel);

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
    <div v-if="abierto" class="base-drawer__fondo" @mousedown.self="handleClicFondo">
      <aside
        ref="panel"
        class="base-drawer"
        :class="`base-drawer--${tamano}`"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="idTitulo"
        tabindex="-1"
        @keydown="handleTeclas"
      >
        <header class="base-drawer__cabecera">
          <h2 :id="idTitulo" class="base-drawer__titulo">{{ titulo }}</h2>
          <button
            v-if="!persistente"
            type="button"
            class="base-drawer__cerrar"
            aria-label="Cerrar"
            @click="descartar"
          >
            <X class="base-drawer__icono-cerrar" aria-hidden="true" />
          </button>
        </header>

        <div class="base-drawer__cuerpo">
          <slot />
        </div>

        <footer v-if="$slots.pie || $slots.footer" class="base-drawer__pie">
          <slot name="pie">
            <slot name="footer" />
          </slot>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
/* 7.2 Overlay suave (25 %) SIN blur */
.base-drawer__fondo {
  position: fixed;
  inset: 0;
  z-index: var(--capa-drawer);
  display: flex;
  justify-content: flex-end;
  background-color: var(--color-overlay-suave);
  animation: base-drawer-fondo-entrada var(--transicion-entrada) ease-out;
}

.base-drawer {
  display: flex;
  flex-direction: column;
  width: var(--drawer-ancho-md);
  max-width: 100vw;
  height: 100vh;
  background-color: var(--color-superficie);
  border-radius: 0;
  box-shadow: var(--sombra-drawer);
  animation: base-drawer-entrada var(--transicion-entrada) ease-out;
}

.base-drawer--md {
  width: var(--drawer-ancho-md);
}

.base-drawer--lg {
  width: var(--drawer-ancho-lg);
}

.base-drawer:focus {
  outline: none;
}

.base-drawer__cabecera {
  display: flex;
  flex-shrink: 0;
  gap: var(--espaciado-lg);
  align-items: center;
  justify-content: space-between;
  height: var(--alto-header);
  padding: 0 var(--espaciado-2xl);
  border-bottom: 1px solid var(--color-borde);
}

.base-drawer__titulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-drawer__cerrar {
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

.base-drawer__cerrar:hover {
  color: var(--color-texto);
  background-color: var(--color-superficie-neutra);
}

.base-drawer__cerrar:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-drawer__icono-cerrar {
  width: var(--icono-md);
  height: var(--icono-md);
}

.base-drawer__cuerpo {
  flex: 1;
  min-height: 0;
  padding: var(--espaciado-2xl);
  overflow-y: auto;
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-drawer__pie {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  border-top: 1px solid var(--color-borde);
}

@keyframes base-drawer-fondo-entrada {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes base-drawer-entrada {
  from {
    transform: translateX(100%);
  }
  to {
    transform: translateX(0);
  }
}

@media (max-width: 639px) {
  .base-drawer {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-drawer__fondo,
  .base-drawer,
  .base-drawer__cerrar {
    animation: none;
    transition: none;
  }
}
</style>
