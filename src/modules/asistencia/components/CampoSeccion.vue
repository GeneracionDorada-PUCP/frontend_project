<script setup lang="ts">
import { Users } from '@lucide/vue';

interface Props {
  /** Grado y nombre de la sección, por ejemplo `3ro de Secundaria A`. */
  seccion: string;
}

defineProps<Props>();
</script>

<template>
  <div class="campo-seccion">
    <span class="campo-seccion__etiqueta">Sección</span>
    <span class="campo-seccion__valor">
      <Users aria-hidden="true" />
      {{ seccion }}
    </span>
  </div>
</template>

<style scoped>
/* Misma disposición que un campo con etiqueta (fecha o periodo), pero de solo lectura y en azul. */
.campo-seccion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.campo-seccion__etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 500;
  line-height: 1.5;
  color: var(--color-texto);
}

.campo-seccion__valor {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  font-size: var(--texto-normal);
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.campo-seccion__valor svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}
</style>
