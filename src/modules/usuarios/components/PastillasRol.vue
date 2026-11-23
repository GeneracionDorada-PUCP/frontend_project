<script setup lang="ts">
import { computed } from 'vue';

import type { RolNombre } from '../types/usuarios';

const props = defineProps<{
  roles: readonly string[];
  /** Roles que no se pintan, por ejemplo el propio de la pestaña donde se muestra la lista. */
  ocultar?: readonly string[];
}>();

/** Orden fijo de presentación: el servidor no garantiza el orden en que envía los roles. */
const ORDEN_CANONICO: readonly RolNombre[] = [
  'Director',
  'Administrador',
  'Docente',
  'Tutor',
  'Apoderado',
  'Estudiante',
];

/** Los seis roles conocidos, en orden; un valor que no sea uno de ellos no se muestra. */
const visibles = computed<RolNombre[]>(() =>
  ORDEN_CANONICO.filter((rol) => props.roles.includes(rol) && !props.ocultar?.includes(rol)),
);
</script>

<template>
  <ul v-if="visibles.length > 0" class="pastillas-rol" aria-label="Roles">
    <li
      v-for="rol in visibles"
      :key="rol"
      class="pastilla-rol"
      :class="`pastilla-rol--${rol.toLowerCase()}`"
    >
      {{ rol }}
    </li>
  </ul>
</template>

<style scoped>
.pastillas-rol {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.pastilla-rol {
  --pastilla-color: var(--color-texto-secundario);
  --pastilla-texto: var(--color-texto);
  --pastilla-fondo: var(--color-superficie-neutra);
  padding: 1px 8px;
  font-size: var(--texto-pequeno);
  font-weight: 600;
  line-height: 1.5;
  color: var(--pastilla-texto);
  background-color: var(--pastilla-fondo);
  border-radius: var(--radio-pildora);
}

.pastilla-rol--director {
  --pastilla-color: var(--color-primario);
  --pastilla-texto: var(--color-primario);
  --pastilla-fondo: var(--color-primario-15);
}

.pastilla-rol--administrador {
  --pastilla-color: var(--color-secundario);
  --pastilla-texto: var(--color-secundario);
  --pastilla-fondo: var(--color-primario-15);
}

.pastilla-rol--docente {
  --pastilla-color: var(--color-exito);
  --pastilla-texto: var(--color-exito-texto);
  --pastilla-fondo: var(--color-exito-15);
}

.pastilla-rol--tutor {
  --pastilla-color: var(--color-info);
  --pastilla-texto: var(--color-info);
  --pastilla-fondo: var(--color-info-15);
}

.pastilla-rol--apoderado {
  --pastilla-color: var(--color-advertencia);
  --pastilla-texto: var(--color-advertencia-texto);
  --pastilla-fondo: var(--color-advertencia-15);
}

.pastilla-rol--estudiante {
  --pastilla-color: var(--color-texto-secundario);
  --pastilla-texto: var(--color-texto);
  --pastilla-fondo: var(--color-superficie-neutra);
}
</style>
