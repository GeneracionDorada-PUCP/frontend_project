<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, CircleX, Info, TriangleAlert, X } from '@lucide/vue';

interface Props {
  tipo?: 'exito' | 'info' | 'advertencia' | 'error';
  titulo?: string;
  cerrable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  tipo: 'info',
  titulo: undefined,
  cerrable: false,
});

const emit = defineEmits<{ cerrar: [] }>();

const ICONOS = {
  exito: CircleCheck,
  info: Info,
  advertencia: TriangleAlert,
  error: CircleX,
};

const icono = computed(() => ICONOS[props.tipo]);

// Los avisos de error y advertencia interrumpen al lector de pantalla; los demás se anuncian sin interrumpir.
const rol = computed(() =>
  props.tipo === 'error' || props.tipo === 'advertencia' ? 'alert' : 'status',
);

function handleCerrar(): void {
  emit('cerrar');
}
</script>

<template>
  <div class="base-alerta" :class="`base-alerta--${tipo}`" :role="rol">
    <component :is="icono" class="base-alerta__icono" aria-hidden="true" />

    <div class="base-alerta__contenido">
      <p v-if="titulo" class="base-alerta__titulo">{{ titulo }}</p>
      <div class="base-alerta__texto"><slot /></div>
    </div>

    <button
      v-if="cerrable"
      type="button"
      class="base-alerta__cerrar"
      aria-label="Cerrar mensaje"
      @click="handleCerrar"
    >
      <X class="base-alerta__icono-cerrar" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.base-alerta {
  --alerta-color: var(--color-info);

  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
  padding: var(--espacio-md) var(--espacio-lg);
  font-size: var(--texto-secundario);
  line-height: 1.5;
  color: var(--color-texto);
  background-color: color-mix(in srgb, var(--alerta-color) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--alerta-color) 40%, transparent);
  border-left: 4px solid var(--alerta-color);
  border-radius: var(--radio);
}

.base-alerta--exito {
  --alerta-color: var(--color-exito);
}

.base-alerta--advertencia {
  --alerta-color: var(--color-advertencia);
}

.base-alerta--error {
  --alerta-color: var(--color-error);
}

.base-alerta__icono {
  flex-shrink: 0;
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--alerta-color);
}

.base-alerta__contenido {
  flex: 1;
  min-width: 0;
}

.base-alerta__titulo {
  font-weight: 700;
}

.base-alerta__cerrar {
  display: flex;
  flex-shrink: 0;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
}

.base-alerta__cerrar:hover {
  color: var(--color-texto);
}

.base-alerta__cerrar:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.base-alerta__icono-cerrar {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}
</style>
