<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { CircleCheck, CircleX, Info, TriangleAlert, X } from '@lucide/vue';

import type { TipoNotificacion } from '../../stores/useNotificacionesStore';

interface Props {
  tipo?: TipoNotificacion;
  mensaje: string;
  /** Milisegundos hasta cerrarse sola; 0 la deja fija hasta que se cierre a mano. */
  duracion?: number;
}

const props = withDefaults(defineProps<Props>(), {
  tipo: 'info',
  duracion: 4000,
});

const emit = defineEmits<{ cerrar: [] }>();

const ICONOS = {
  exito: CircleCheck,
  info: Info,
  advertencia: TriangleAlert,
  error: CircleX,
};

const icono = computed(() => ICONOS[props.tipo]);

// Los errores interrumpen al lector de pantalla; los demás avisos se anuncian sin interrumpir.
const rol = computed(() => (props.tipo === 'error' ? 'alert' : 'status'));

// Solo los avisos de larga duración (error y advertencia) ofrecen botón de cierre (Estándar GUI v3.0).
const cerrable = computed(() => props.tipo === 'error' || props.tipo === 'advertencia');

let temporizador: ReturnType<typeof setTimeout> | undefined;
let restante = props.duracion;
let inicio = 0;

function iniciarTemporizador(): void {
  if (restante <= 0) {
    return;
  }
  inicio = Date.now();
  temporizador = setTimeout(() => emit('cerrar'), restante);
}

function pausarTemporizador(): void {
  if (temporizador === undefined) {
    return;
  }
  clearTimeout(temporizador);
  temporizador = undefined;
  restante -= Date.now() - inicio;
}

function handlePausar(): void {
  pausarTemporizador();
}

function handleReanudar(): void {
  if (temporizador === undefined) {
    iniciarTemporizador();
  }
}

function handleCerrar(): void {
  emit('cerrar');
}

onMounted(iniciarTemporizador);
onBeforeUnmount(() => clearTimeout(temporizador));
</script>

<template>
  <div
    class="base-toast"
    :class="`base-toast--${tipo}`"
    :role="rol"
    @mouseenter="handlePausar"
    @mouseleave="handleReanudar"
    @focusin="handlePausar"
    @focusout="handleReanudar"
  >
    <component :is="icono" class="base-toast__icono" aria-hidden="true" />
    <p class="base-toast__mensaje">{{ mensaje }}</p>
    <button
      v-if="cerrable"
      type="button"
      class="base-toast__cerrar"
      aria-label="Cerrar aviso"
      @click="handleCerrar"
    >
      <X class="base-toast__icono-cerrar" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.base-toast {
  --toast-color: var(--color-info);

  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  width: 360px;
  min-width: 250px;
  max-width: 400px;
  padding: var(--espaciado-md) var(--espaciado-lg);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  pointer-events: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-left: 4px solid var(--toast-color);
  border-radius: var(--radio-sm);
  box-shadow: var(--sombra-md);
}

.base-toast--exito {
  --toast-color: var(--color-exito);
}

.base-toast--advertencia {
  --toast-color: var(--color-advertencia);
}

.base-toast--error {
  --toast-color: var(--color-error);
}

.base-toast__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--toast-color);
}

.base-toast__mensaje {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.base-toast__cerrar {
  display: flex;
  flex-shrink: 0;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-xs);
}

.base-toast__cerrar:hover {
  color: var(--color-texto);
}

.base-toast__cerrar:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-toast__icono-cerrar {
  width: var(--icono-md);
  height: var(--icono-md);
}
</style>
