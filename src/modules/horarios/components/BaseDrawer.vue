<script setup lang="ts">
import { ref, useId, type Component } from 'vue';
import { X } from '@lucide/vue';

import { useDialogoModal } from '@/shared/composables/useDialogoModal';

interface Props {
  titulo: string;
  subtitulo?: string;
  /** Icono que acompaña al subtítulo. */
  iconoSubtitulo?: Component;
}

withDefaults(defineProps<Props>(), {
  subtitulo: undefined,
  iconoSubtitulo: undefined,
});

const abierto = defineModel<boolean>({ default: false });

/** El usuario descartó el panel (Esc, X o clic en el fondo); `abierto` ya pasó a falso. */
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
    evento.stopPropagation();
    descartar();
    return;
  }
  atraparTab(evento);
}
</script>

<template>
  <Teleport to="body">
    <div v-if="abierto" class="drawer__fondo" @mousedown.self="descartar">
      <aside
        ref="panel"
        class="drawer"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="idTitulo"
        tabindex="-1"
        @keydown="handleTeclas"
      >
        <header class="drawer__cabecera">
          <div class="drawer__textos">
            <h2 :id="idTitulo" class="drawer__titulo">{{ titulo }}</h2>
            <p v-if="subtitulo" class="drawer__subtitulo">
              <component :is="iconoSubtitulo" v-if="iconoSubtitulo" aria-hidden="true" />
              <span>{{ subtitulo }}</span>
            </p>
          </div>
          <button type="button" class="drawer__cerrar" aria-label="Cerrar panel" @click="descartar">
            <X class="drawer__icono-cerrar" aria-hidden="true" />
          </button>
        </header>

        <div class="drawer__cuerpo">
          <slot />
        </div>

        <footer v-if="$slots.pie" class="drawer__pie">
          <slot name="pie" />
        </footer>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.drawer__fondo {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  background-color: var(--color-overlay);
  backdrop-filter: blur(4px);
}

.drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  width: 440px;
  max-width: 100vw;
  background-color: var(--color-superficie);
  box-shadow: var(--sombra-modal);
  animation: drawer-entrada 200ms ease-out;
}

.drawer:focus {
  outline: none;
}

@keyframes drawer-entrada {
  from {
    transform: translateX(32px);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .drawer {
    animation: none;
  }
}

.drawer__cabecera {
  display: flex;
  gap: var(--espacio-lg);
  align-items: flex-start;
  justify-content: space-between;
  padding: var(--espacio-xxl);
  border-bottom: 1px solid var(--color-borde);
}

.drawer__textos {
  min-width: 0;
}

.drawer__titulo {
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-texto);
}

.drawer__subtitulo {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  margin-top: var(--espacio-xs);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.drawer__subtitulo svg {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
}

.drawer__cerrar {
  display: flex;
  flex-shrink: 0;
  padding: var(--espacio-xs);
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio);
}

.drawer__cerrar:hover {
  color: var(--color-texto);
  background-color: var(--color-fondo);
}

.drawer__cerrar:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.drawer__icono-cerrar {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.drawer__cuerpo {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--espacio-lg);
  min-height: 0;
  padding: var(--espacio-xxl);
  overflow-y: auto;
}

.drawer__pie {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-lg) var(--espacio-xxl) var(--espacio-xxl);
  border-top: 1px solid var(--color-borde);
}
</style>
