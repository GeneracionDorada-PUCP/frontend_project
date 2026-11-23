<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, CircleX, Info, TriangleAlert, X } from '@lucide/vue';

interface Props {
  tipo?: 'exito' | 'info' | 'advertencia' | 'error';
  /**
   * Variantes según Sección 7.3:
   * - `compacta` (`infoNotice`, 7.3.1): borde 1 px al 35 %, borde izquierdo 4 px, fondo al 8 %, radio 6 px
   * - `bloque` (7.3.2): padding 16 px, radio 8 px, fondo al 10 %, borde 1 px al 40 %, sin borde izquierdo
   */
  variante?: 'compacta' | 'bloque';
  titulo?: string;
  cerrable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  tipo: 'info',
  variante: 'compacta',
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
  <div
    class="base-alerta"
    :class="[`base-alerta--${tipo}`, `base-alerta--${variante}`]"
    :role="rol"
  >
    <component :is="icono" class="base-alerta__icono" aria-hidden="true" />

    <div class="base-alerta__contenido">
      <p v-if="titulo" class="base-alerta__titulo">{{ titulo }}</p>
      <div class="base-alerta__texto"><slot /></div>
      <div v-if="$slots.acciones" class="base-alerta__acciones">
        <slot name="acciones" />
      </div>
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
  --alerta-texto: var(--color-info);
  --alerta-fondo-compacto: var(--color-info-8);
  --alerta-borde-compacto: var(--color-info-35);
  --alerta-fondo-bloque: var(--color-info-10);
  --alerta-borde-bloque: var(--color-info-40);

  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

/* 7.3.1 Variante compacta (infoNotice) */
.base-alerta--compacta {
  padding: 10px var(--espaciado-md);
  margin-bottom: var(--espaciado-md);
  background-color: var(--alerta-fondo-compacto);
  border: 1px solid var(--alerta-borde-compacto);
  border-left: 4px solid var(--alerta-color);
  border-radius: var(--radio-sm);
}

/* 7.3.2 Variante de bloque */
.base-alerta--bloque {
  padding: var(--espaciado-lg);
  color: var(--alerta-texto);
  background-color: var(--alerta-fondo-bloque);
  border: 1px solid var(--alerta-borde-bloque);
  border-radius: var(--radio-md);
}

.base-alerta--exito {
  --alerta-color: var(--color-exito);
  --alerta-texto: var(--color-exito);
  --alerta-fondo-compacto: var(--color-exito-8);
  --alerta-borde-compacto: var(--color-exito-35);
  --alerta-fondo-bloque: var(--color-exito-10);
  --alerta-borde-bloque: var(--color-exito-40);
}

.base-alerta--advertencia {
  --alerta-color: var(--color-advertencia);
  --alerta-texto: var(--color-advertencia-texto);
  --alerta-fondo-compacto: var(--color-advertencia-8);
  --alerta-borde-compacto: var(--color-advertencia-35);
  --alerta-fondo-bloque: var(--color-advertencia-10);
  --alerta-borde-bloque: var(--color-advertencia-40);
}

.base-alerta--error {
  --alerta-color: var(--color-error);
  --alerta-texto: var(--color-error);
  --alerta-fondo-compacto: var(--color-error-8);
  --alerta-borde-compacto: var(--color-error-35);
  --alerta-fondo-bloque: var(--color-error-10);
  --alerta-borde-bloque: var(--color-error-40);
}

.base-alerta__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--alerta-color);
}

.base-alerta__contenido {
  flex: 1;
  min-width: 0;
}

.base-alerta__titulo {
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--alerta-texto);
}

.base-alerta__titulo + .base-alerta__texto {
  margin-top: var(--espaciado-xs);
}

.base-alerta__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
  margin-top: var(--espaciado-md);
}

.base-alerta__cerrar {
  display: flex;
  flex-shrink: 0;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-xs);
}

.base-alerta__cerrar:hover {
  color: var(--color-texto);
}

.base-alerta__cerrar:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-alerta__icono-cerrar {
  width: var(--icono-md);
  height: var(--icono-md);
}
</style>
