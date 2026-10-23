<script setup lang="ts">
import { computed } from 'vue';
import { GraduationCap } from '@lucide/vue';
import { useRoute } from 'vue-router';

import { useMenu } from '@/shared/composables/useMenu';
import { obtenerMetaRuta } from '@/shared/router/tipos';

interface Props {
  nombreInstitucion: string;
  roles: readonly string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{ navegar: [] }>();

const opciones = useMenu(() => props.roles);
const route = useRoute();

// Opción que se resalta aunque la pantalla visitada no tenga una propia en el menú.
const opcionActiva = computed(() => obtenerMetaRuta(route).menuActivo);

function handleNavegar(): void {
  emit('navegar');
}
</script>

<template>
  <aside class="app-sidebar">
    <div class="app-sidebar__institucion">
      <GraduationCap class="app-sidebar__logo" aria-hidden="true" />
      <p class="app-sidebar__nombre">{{ nombreInstitucion }}</p>
    </div>

    <nav class="app-sidebar__menu" aria-label="Menú principal">
      <RouterLink
        v-for="opcion in opciones"
        :key="String(opcion.nombre)"
        :to="{ name: opcion.nombre }"
        class="app-sidebar__enlace"
        :class="{ 'app-sidebar__enlace--activo': opcion.nombre === opcionActiva }"
        @click="handleNavegar"
      >
        <component
          :is="opcion.icono"
          v-if="opcion.icono"
          class="app-sidebar__icono"
          aria-hidden="true"
        />
        <span>{{ opcion.titulo }}</span>
      </RouterLink>
    </nav>
  </aside>
</template>

<style scoped>
.app-sidebar {
  display: flex;
  flex-direction: column;
  width: var(--ancho-sidebar);
  height: 100%;
  background-color: var(--color-secundario);
  box-shadow: var(--sombra-sidebar);
}

.app-sidebar__institucion {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-sm);
  height: var(--alto-header);
  padding: var(--espacio-xl);
  background-color: var(--color-superficie);
}

.app-sidebar__logo {
  width: 24px;
  height: 24px;
  color: var(--color-primario);
}

.app-sidebar__nombre {
  font-size: var(--texto-subtitulo);
  font-weight: 600;
  line-height: 1.5;
  color: var(--color-texto);
  text-align: center;
}

.app-sidebar__menu {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: var(--espacio-xs) 0;
  overflow-y: auto;
}

.app-sidebar__enlace {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto-inverso);
  text-decoration: none;
}

.app-sidebar__enlace:hover {
  background-color: var(--color-menu-activo);
}

.app-sidebar__enlace.router-link-active,
.app-sidebar__enlace--activo {
  background-color: var(--color-menu-activo);
  border-left: 4px solid var(--color-texto-inverso);
}

.app-sidebar__enlace:focus-visible {
  outline: 2px solid var(--color-texto-inverso);
  outline-offset: -2px;
}

.app-sidebar__icono {
  flex-shrink: 0;
  width: var(--tamano-icono-menu);
  height: var(--tamano-icono-menu);
}
</style>
