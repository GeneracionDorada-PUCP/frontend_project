<script setup lang="ts">
import { ref } from 'vue';

import ContenedorToasts from '../feedback/ContenedorToasts.vue';
import ContenedorConfirmacion from '../overlays/ContenedorConfirmacion.vue';
import AppHeader from './AppHeader.vue';
import AppSidebar from './AppSidebar.vue';

interface Props {
  nombreInstitucion: string;
  roles: readonly string[];
  usuarioNombre: string;
  usuarioRol: string;
  /** Roles entre los que se puede elegir; vacío si la cuenta tiene uno solo. */
  rolesDisponibles?: readonly string[];
  anioEscolar?: string;
}

withDefaults(defineProps<Props>(), { rolesDisponibles: () => [], anioEscolar: undefined });

const emit = defineEmits<{ cerrarSesion: []; cambiarRol: [rol: string] }>();

const menuAbierto = ref(false);

function handleAbrirMenu(): void {
  menuAbierto.value = true;
}

function handleCerrarMenu(): void {
  menuAbierto.value = false;
}

function handleCerrarSesion(): void {
  emit('cerrarSesion');
}
</script>

<template>
  <div class="app-layout">
    <div class="app-layout__sidebar" :class="{ 'app-layout__sidebar--abierto': menuAbierto }">
      <AppSidebar
        :nombre-institucion="nombreInstitucion"
        :roles="roles"
        @navegar="handleCerrarMenu"
      />
    </div>
    <div v-if="menuAbierto" class="app-layout__fondo" @click="handleCerrarMenu"></div>

    <div class="app-layout__principal">
      <AppHeader
        :usuario-nombre="usuarioNombre"
        :usuario-rol="usuarioRol"
        :roles-disponibles="rolesDisponibles"
        :anio-escolar="anioEscolar"
        @abrir-menu="handleAbrirMenu"
        @cambiar-rol="(rol: string) => emit('cambiarRol', rol)"
        @cerrar-sesion="handleCerrarSesion"
      />
      <main class="app-layout__contenido">
        <slot />
      </main>
    </div>

    <!-- Avisos y confirmaciones globales: cualquier pantalla los usa con useToast y useConfirmar. -->
    <ContenedorToasts />
    <ContenedorConfirmacion />
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  min-height: 100vh;
  background-color: var(--color-fondo);
}

.app-layout__sidebar {
  position: sticky;
  top: 0;
  flex-shrink: 0;
  width: var(--ancho-sidebar);
  height: 100vh;
}

.app-layout__principal {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.app-layout__contenido {
  flex: 1;
  padding: var(--espacio-contenido);
}

/* En pantallas pequeñas el sidebar pasa a ser un panel que se abre sobre el contenido (768 px). */
@media (max-width: 767px) {
  .app-layout__sidebar {
    position: fixed;
    left: 0;
    z-index: 20;
    visibility: hidden;
    transform: translateX(-100%);
    transition:
      transform 0.2s ease,
      visibility 0.2s;
  }

  .app-layout__sidebar--abierto {
    visibility: visible;
    transform: translateX(0);
  }

  .app-layout__fondo {
    position: fixed;
    inset: 0;
    z-index: 10;
    background-color: rgba(0, 0, 0, 0.4);
  }
}
</style>
