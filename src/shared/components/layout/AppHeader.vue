<script setup lang="ts">
import { computed } from 'vue';
import { LogOut, Menu } from '@lucide/vue';
import { useRouter } from 'vue-router';

interface Props {
  usuarioNombre: string;
  usuarioRol: string;
  /** Roles entre los que se puede elegir; con menos de dos no se muestra el selector. */
  rolesDisponibles?: readonly string[];
  anioEscolar?: string;
}

const props = withDefaults(defineProps<Props>(), {
  rolesDisponibles: () => [],
  anioEscolar: undefined,
});

const emit = defineEmits<{ abrirMenu: []; cerrarSesion: []; cambiarRol: [rol: string] }>();

const puedeElegirRol = computed(() => props.rolesDisponibles.length > 1);

function handleCambiarRol(evento: Event): void {
  const rol = (evento.target as HTMLSelectElement).value;
  if (rol !== props.usuarioRol) {
    emit('cambiarRol', rol);
  }
}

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

      <label v-if="puedeElegirRol" class="app-header__selector-rol">
        <span class="app-header__selector-etiqueta">Ver como</span>
        <select
          class="app-header__select"
          aria-label="Elegir con qué rol ver el sistema"
          :value="usuarioRol"
          @change="handleCambiarRol"
        >
          <option v-for="rol in rolesDisponibles" :key="rol" :value="rol">{{ rol }}</option>
        </select>
      </label>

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
  position: sticky;
  top: 0;
  z-index: var(--capa-header);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: var(--alto-header);
  padding: 0 var(--espaciado-lg);
  background-color: var(--color-superficie);
  border-bottom: none;
  box-shadow: var(--sombra-sm);
}

.app-header__menu {
  display: none;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-xs);
  color: var(--color-texto);
  background: none;
  border: none;
  border-radius: var(--radio-sm);
  cursor: pointer;
}

.app-header__menu:focus-visible {
  outline: none;
  box-shadow: var(--anillo-foco);
}

.app-header__sesion {
  display: flex;
  align-items: center;
  gap: var(--espaciado-lg);
}

.app-header__anio {
  padding: 3px 6px;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-secundario);
  background-color: var(--color-secundario-10);
  border-radius: var(--radio-pill);
}

.app-header__selector-rol {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}

.app-header__selector-etiqueta {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.app-header__select {
  height: var(--alto-control);
  padding: 0 var(--espacio-sm);
  font: inherit;
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  cursor: pointer;
}

.app-header__select:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.app-header__usuario {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  text-align: left;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-sm);
  transition: background-color var(--transicion-hover) ease;
}

.app-header__usuario:hover {
  background-color: var(--color-superficie-neutra);
}

.app-header__usuario:focus-visible {
  outline: none;
  box-shadow: var(--anillo-foco);
}

.app-header__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-radius: var(--radio-circulo);
}

.app-header__nombre {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  line-height: 1.25;
  color: var(--color-texto);
}

.app-header__rol {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.app-header__salir {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  background: none;
  border: none;
  border-radius: var(--radio-sm);
  cursor: pointer;
  transition: background-color var(--transicion-hover) ease;
}

.app-header__salir:hover {
  background-color: var(--color-primario-8);
}

.app-header__salir:focus-visible {
  outline: none;
  box-shadow: var(--anillo-foco);
}

.app-header__icono {
  width: var(--icono-md);
  height: var(--icono-md);
}

/* En pantallas < 1024 px el sidebar se oculta y aparece el botón hamburguesa (Sección 3.3.5). */
@media (max-width: 1023px) {
  .app-header {
    justify-content: space-between;
  }

  .app-header__menu {
    display: flex;
  }
}

@media (max-width: 767px) {
  .app-header__nombre,
  .app-header__rol,
  .app-header__anio,
  .app-header__selector-etiqueta {
    display: none;
  }

  .app-header__sesion {
    gap: var(--espacio-md);
  }
}
</style>
