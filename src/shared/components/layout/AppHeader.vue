<script setup lang="ts">
import { computed } from 'vue';
import { LogOut, Menu } from '@lucide/vue';
import { useRouter } from 'vue-router';

interface Props {
  usuarioNombre: string;
  usuarioRol: string;
  anioEscolar?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{ abrirMenu: []; cerrarSesion: [] }>();

const router = useRouter();

const iniciales = computed(() =>
  props.usuarioNombre
    .split(/\s+/)
    .filter((palabra) => palabra.length > 0)
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join(''),
);

function handleAbrirMenu(): void {
  emit('abrirMenu');
}

function handleIrAMiPerfil(): void {
  void router.push({ name: 'mi-perfil' });
}

function handleCerrarSesion(): void {
  emit('cerrarSesion');
}
</script>

<template>
  <header class="app-header">
    <button
      type="button"
      class="app-header__menu"
      aria-label="Abrir menú lateral"
      @click="handleAbrirMenu"
    >
      <Menu class="app-header__icono" aria-hidden="true" />
    </button>

    <div class="app-header__sesion">
      <span v-if="anioEscolar" class="app-header__anio">{{ anioEscolar }}</span>

      <button
        type="button"
        class="app-header__usuario"
        aria-label="Ir a Mi Perfil"
        @click="handleIrAMiPerfil"
      >
        <span class="app-header__avatar" aria-hidden="true">{{ iniciales }}</span>
        <div class="app-header__datos">
          <p class="app-header__nombre">{{ usuarioNombre }}</p>
          <p class="app-header__rol">{{ usuarioRol }}</p>
        </div>
      </button>

      <button type="button" class="app-header__salir" @click="handleCerrarSesion">
        <LogOut class="app-header__icono" aria-hidden="true" />
        <span>Salir</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: var(--alto-header);
  padding: 0 var(--espacio-contenido);
  background-color: var(--color-superficie);
  border-bottom: 1px solid var(--color-borde);
}

.app-header__menu {
  display: none;
  padding: var(--espacio-xs);
  color: var(--color-texto);
  background: none;
  border: none;
  cursor: pointer;
}

.app-header__sesion {
  display: flex;
  align-items: center;
  gap: var(--espacio-xl);
}

.app-header__anio {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.app-header__usuario {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-xs) var(--espacio-sm);
  text-align: left;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio);
  transition: background-color 150ms ease;
}

.app-header__usuario:hover {
  background-color: var(--color-fondo);
}

.app-header__usuario:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.app-header__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control);
  height: var(--alto-control);
  font-weight: 600;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.app-header__nombre {
  font-weight: 600;
  line-height: 1.25;
  color: var(--color-texto);
}

.app-header__rol {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.app-header__salir {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  padding: 0;
  font-size: var(--texto-normal);
  color: var(--color-primario);
  background: none;
  border: none;
  cursor: pointer;
}

.app-header__icono {
  width: var(--tamano-icono-menu);
  height: var(--tamano-icono-menu);
}

/* En pantallas pequeñas el sidebar se oculta y aparece el botón que lo abre (768 px). */
@media (max-width: 767px) {
  .app-header {
    justify-content: space-between;
    padding: 0 var(--espacio-lg);
  }

  .app-header__menu {
    display: flex;
  }

  .app-header__nombre,
  .app-header__rol,
  .app-header__anio {
    display: none;
  }
}
</style>
