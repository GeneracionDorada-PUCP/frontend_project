<script setup lang="ts">
interface Props {
  /**
   * Variante visual según Sección 7.4.3:
   * - `texto`: línea(s) de texto (16 px o 12 px si `secundario` es true)
   * - `avatar`: círculo de 32 px o 40 px
   * - `tarjeta`: estructura de tarjeta con padding 24 px
   * - `fila-tabla`: fila de 48 px con bloques por columna
   */
  variante?: 'texto' | 'avatar' | 'tarjeta' | 'fila-tabla';
  /** Alto de línea de texto: 12 px (`true`) o 16 px (`false`). */
  secundario?: boolean;
  /** Cantidad de líneas cuando `variante="texto"`. */
  lineas?: number;
  /** Ancho personalizado para variante `texto` (ej. `'80%'`). */
  ancho?: string;
  /** Tamaño del círculo cuando `variante="avatar"`: 32 px (`sm`) o 40 px (`md`). */
  tamanoAvatar?: 'sm' | 'md';
  /** Cantidad de celdas cuando `variante="fila-tabla"`. */
  columnas?: number;
}

withDefaults(defineProps<Props>(), {
  variante: 'texto',
  secundario: false,
  lineas: 1,
  ancho: undefined,
  tamanoAvatar: 'md',
  columnas: 4,
});
</script>

<template>
  <!-- Variante: Avatar circular -->
  <span
    v-if="variante === 'avatar'"
    class="base-skeleton base-skeleton--avatar"
    :class="`base-skeleton--avatar-${tamanoAvatar}`"
    aria-hidden="true"
  />

  <!-- Variante: Tarjeta -->
  <div
    v-else-if="variante === 'tarjeta'"
    class="base-skeleton__tarjeta"
    aria-hidden="true"
  >
    <span class="base-skeleton base-skeleton__titulo-tarjeta" />
    <span class="base-skeleton base-skeleton--linea" />
    <span class="base-skeleton base-skeleton--linea base-skeleton--corta" />
  </div>

  <!-- Variante: Fila de tabla -->
  <div
    v-else-if="variante === 'fila-tabla'"
    class="base-skeleton__fila-tabla"
    aria-hidden="true"
  >
    <span
      v-for="col in columnas"
      :key="col"
      class="base-skeleton base-skeleton--linea"
    />
  </div>

  <!-- Variante: Línea(s) de texto -->
  <div v-else-if="lineas > 1" class="base-skeleton__grupo-lineas" aria-hidden="true">
    <span
      v-for="n in lineas"
      :key="n"
      class="base-skeleton base-skeleton--linea"
      :class="{
        'base-skeleton--secundario': secundario,
        'base-skeleton--corta': n === lineas,
      }"
      :style="ancho ? { width: ancho } : undefined"
    />
  </div>

  <span
    v-else
    class="base-skeleton base-skeleton--linea"
    :class="{ 'base-skeleton--secundario': secundario }"
    :style="ancho ? { width: ancho } : undefined"
    aria-hidden="true"
  />
</template>

<style scoped>
.base-skeleton {
  display: block;
  background-color: var(--color-borde);
  border-radius: var(--radio-sm);
  animation: base-skeleton-pulso 1.5s ease-in-out infinite;
}

.base-skeleton--linea {
  width: 100%;
  height: var(--fuente-cuerpo);
}

.base-skeleton--secundario {
  height: var(--fuente-pequeno);
}

.base-skeleton--corta {
  width: 65%;
}

.base-skeleton__grupo-lineas {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  width: 100%;
}

.base-skeleton--avatar {
  flex-shrink: 0;
  border-radius: var(--radio-circulo);
}

.base-skeleton--avatar-sm {
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
}

.base-skeleton--avatar-md {
  width: var(--alto-control);
  height: var(--alto-control);
}

.base-skeleton__tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.base-skeleton__titulo-tarjeta {
  width: 45%;
  height: var(--fuente-titulo-3);
}

.base-skeleton__fila-tabla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
  gap: var(--espaciado-lg);
  align-items: center;
  min-height: var(--alto-fila);
  padding: 0 var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
}

@keyframes base-skeleton-pulso {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-skeleton {
    animation: none;
  }
}
</style>
