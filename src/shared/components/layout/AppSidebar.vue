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
  flex-direction: row;
  align-items: center;
  gap: var(--espaciado-sm);
  height: var(--alto-header);
  padding: 0 var(--espaciado-lg);
  background-color: var(--color-superficie);
}

.app-sidebar__logo {
  flex-shrink: 0;
  width: var(--icono-lg);
  height: var(--icono-lg);
  color: var(--color-primario);
}

.app-sidebar__nombre {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  line-height: 1.25;
  color: var(--color-primario);
}

.app-sidebar__menu {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-md);
  overflow-y: auto;
}

.app-sidebar__grupo {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
}

.app-sidebar__enlace {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
  min-height: 40px;
  padding: 0 var(--espaciado-md) 0 20px;
  font-size: var(--fuente-cuerpo);
  color: var(--color-menu-texto);
  text-decoration: none;
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-hover) ease,
    color var(--transicion-hover) ease,
    box-shadow var(--transicion-hover) ease;
}

.app-sidebar__fila-grupo {
  display: flex;
  align-items: stretch;
  gap: var(--espaciado-xs);
}

.app-sidebar__enlace--grupo {
  flex: 1;
}

.app-sidebar__expansor {
  display: grid;
  place-items: center;
  width: 40px;
  color: var(--color-menu-texto);
  background: transparent;
  border: 0;
  border-radius: var(--radio-sm);
  cursor: pointer;
  transition:
    background-color var(--transicion-hover) ease,
    color var(--transicion-hover) ease;
}

.app-sidebar__expansor:hover,
.app-sidebar__expansor:focus-visible {
  color: var(--color-texto-inverso);
  background: var(--color-menu-hover);
}

.app-sidebar__expansor:focus-visible {
  outline: 2px solid var(--color-texto-inverso);
  outline-offset: -2px;
}

.app-sidebar__expansor svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.app-sidebar__submenu {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  margin-left: 20px;
  padding-left: var(--espaciado-xs);
  border-left: 2px solid var(--color-menu-linea);
  transition: border-color var(--transicion-hover) ease;
}

.app-sidebar__submenu:has(.router-link-active) {
  border-left-color: var(--color-texto-inverso, #ffffff);
}

.app-sidebar__subenlace {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  min-height: 40px;
  padding: 0 var(--espaciado-md) 0 20px;
  font-size: var(--fuente-secundario);
  color: var(--color-menu-texto);
  text-decoration: none;
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-hover) ease,
    color var(--transicion-hover) ease,
    box-shadow var(--transicion-hover) ease;
}

.app-sidebar__subenlace:hover {
  color: var(--color-texto-inverso);
  background: var(--color-menu-hover);
}

.app-sidebar__subenlace.router-link-active {
  color: var(--color-texto-inverso);
  background: var(--color-primario);
  box-shadow:
    inset 0 0 0 1px var(--color-menu-activo-borde),
    var(--sombra-menu-activo);
}

.app-sidebar__subenlace.router-link-active::before {
  content: '';
  position: absolute;
  left: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: var(--indicador-menu-ancho, 4px);
  height: var(--indicador-menu-alto, 20px);
  background-color: var(--color-texto-inverso, #ffffff);
  border-radius: var(--radio-pill);
}

.app-sidebar__subenlace--deshabilitado {
  justify-content: space-between;
  opacity: 0.55;
  cursor: not-allowed;
}

.app-sidebar__subenlace small {
  font-size: var(--fuente-pequeno);
}

.app-sidebar__enlace:hover {
  color: var(--color-texto-inverso);
  background-color: var(--color-menu-hover);
}

.app-sidebar__enlace.router-link-active,
.app-sidebar__enlace--activo {
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-radius: var(--radio-sm);
  box-shadow:
    inset 0 0 0 1px var(--color-menu-activo-borde),
    var(--sombra-menu-activo);
}

.app-sidebar__enlace.router-link-active::before,
.app-sidebar__enlace--activo::before {
  content: '';
  position: absolute;
  left: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: var(--indicador-menu-ancho, 4px);
  height: var(--indicador-menu-alto, 20px);
  background-color: var(--color-texto-inverso, #ffffff);
  border-radius: var(--radio-pill);
}

.app-sidebar__enlace:focus-visible {
  outline: 2px solid var(--color-texto-inverso);
  outline-offset: -2px;
}

.app-sidebar__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
}
</style>
