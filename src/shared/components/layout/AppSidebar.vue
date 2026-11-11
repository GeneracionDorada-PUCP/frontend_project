<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, ChevronRight, GraduationCap } from '@lucide/vue';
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
const gruposCerrados = ref(new Set<string>());

// Opción que se resalta aunque la pantalla visitada no tenga una propia en el menú.
const opcionActiva = computed(() => {
  const meta = obtenerMetaRuta(route);
  const rolConOpcion = props.roles.find((rol) => meta.menuActivoPorRol?.[rol]);
  return (rolConOpcion && meta.menuActivoPorRol?.[rolConOpcion]) ?? meta.menuActivo;
});

function tieneRutaActiva(opcion: (typeof opciones.value)[number]): boolean {
  return opcion.hijos?.some((hijo) => hijo.nombre === route.name) ?? false;
}

function grupoExpandido(opcion: (typeof opciones.value)[number]): boolean {
  return tieneRutaActiva(opcion) || !gruposCerrados.value.has(String(opcion.nombre));
}

function alternarGrupo(nombre: string): void {
  const nuevos = new Set(gruposCerrados.value);
  if (nuevos.has(nombre)) {
    nuevos.delete(nombre);
  } else {
    nuevos.add(nombre);
  }
  gruposCerrados.value = nuevos;
}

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
      <template v-for="opcion in opciones" :key="String(opcion.nombre)">
        <div v-if="opcion.hijos?.length" class="app-sidebar__grupo">
          <div class="app-sidebar__fila-grupo">
            <RouterLink
              :to="{ name: opcion.nombre }"
              class="app-sidebar__enlace app-sidebar__enlace--grupo"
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
            <button
              class="app-sidebar__expansor"
              type="button"
              :aria-label="`${grupoExpandido(opcion) ? 'Contraer' : 'Expandir'} ${opcion.titulo}`"
              :aria-expanded="grupoExpandido(opcion)"
              @click="alternarGrupo(String(opcion.nombre))"
            >
              <ChevronDown v-if="grupoExpandido(opcion)" aria-hidden="true" />
              <ChevronRight v-else aria-hidden="true" />
            </button>
          </div>
          <div v-show="grupoExpandido(opcion)" class="app-sidebar__submenu">
            <template v-for="hijo in opcion.hijos" :key="hijo.nombre ?? hijo.titulo">
              <RouterLink
                v-if="hijo.nombre && !hijo.deshabilitada"
                :to="{ name: hijo.nombre }"
                class="app-sidebar__subenlace"
                @click="handleNavegar"
              >
                <component :is="hijo.icono" v-if="hijo.icono" aria-hidden="true" />
                <span>{{ hijo.titulo }}</span>
              </RouterLink>
              <span v-else class="app-sidebar__subenlace app-sidebar__subenlace--deshabilitado">
                <span>{{ hijo.titulo }}</span>
                <small v-if="hijo.estado">{{ hijo.estado }}</small>
              </span>
            </template>
          </div>
        </div>
        <RouterLink
          v-else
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
      </template>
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
.app-sidebar__fila-grupo {
  display: flex;
  align-items: stretch;
}
.app-sidebar__enlace--grupo {
  flex: 1;
}
.app-sidebar__expansor {
  display: grid;
  place-items: center;
  width: 44px;
  color: var(--color-texto-inverso);
  background: transparent;
  border: 0;
  cursor: pointer;
}
.app-sidebar__expansor:hover,
.app-sidebar__expansor:focus-visible {
  background: var(--color-menu-activo);
}
.app-sidebar__expansor:focus-visible {
  outline: 2px solid var(--color-texto-inverso);
  outline-offset: -2px;
}
.app-sidebar__expansor svg {
  width: 18px;
  height: 18px;
}
.app-sidebar__submenu {
  display: flex;
  flex-direction: column;
  padding: 0 0 var(--espacio-xs) var(--espacio-lg);
}
.app-sidebar__subenlace {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  color: var(--color-texto-inverso);
  font-size: var(--texto-secundario);
  text-decoration: none;
  border-left: 2px solid transparent;
}
.app-sidebar__subenlace:hover,
.app-sidebar__subenlace.router-link-active {
  background: var(--color-menu-activo);
  border-left-color: var(--color-texto-inverso);
}
.app-sidebar__subenlace--deshabilitado {
  justify-content: space-between;
  opacity: 0.55;
  cursor: not-allowed;
}
.app-sidebar__subenlace small {
  font-size: 0.7rem;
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
