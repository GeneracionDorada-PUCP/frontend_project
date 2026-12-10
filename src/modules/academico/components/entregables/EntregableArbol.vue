<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import { ChevronDown, ChevronRight, FileText, FolderTree } from '@lucide/vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import EntregableTarjeta from './EntregableTarjeta.vue';
import type { Entregable } from '../../types/Entregable';
import type { JerarquiaEntregables, NodoEntregable } from '../../utils/jerarquiaEntregables';
import { nombresCompetencias } from '../../utils/competenciasEntregable';
import { obtenerRutaEntregable } from '../../utils/jerarquiaEntregables';

const props = withDefaults(
  defineProps<{
    jerarquia: JerarquiaEntregables;
    busqueda?: string;
    revelarId?: string | null;
    editable?: boolean;
    puedePublicar?: (id: string) => boolean;
    competenciasMap?: Record<string, string>;
  }>(),
  {
    busqueda: '',
    revelarId: null,
    editable: true,
    competenciasMap: () => ({}),
  },
);
const emit = defineEmits<{
  verDetalle: [entregable: Entregable];
  editar: [entregable: Entregable];
  eliminar: [entregable: Entregable];
  publicar: [entregable: Entregable];
  limpiarBusqueda: [];
}>();
const arbolId = useId();
const arbol = ref<HTMLUListElement | null>(null);
const expandidos = ref(new Set<string>());
const enfocadoId = ref<string | null>(null);
watch(
  () => props.revelarId,
  (id) => {
    if (!id) {
      return;
    }
    const ruta = obtenerRutaEntregable(props.jerarquia, id);
    expandidos.value = new Set([...expandidos.value, ...ruta.slice(0, -1).map((item) => item.id)]);
  },
  { immediate: true },
);
const coincidencias = computed(() => {
  const texto = props.busqueda.trim().toLocaleLowerCase();
  if (!texto) {
    return null;
  }
  const ids = new Set<string>();
  for (const { entregable } of props.jerarquia.porId.values()) {
    if (`${entregable.nombre} ${entregable.descripcion}`.toLocaleLowerCase().includes(texto)) {
      for (const ancestro of obtenerRutaEntregable(props.jerarquia, entregable.id)) {
        ids.add(ancestro.id);
      }
    }
  }
  return ids;
});
const estaExpandido = (id: string) => coincidencias.value !== null || expandidos.value.has(id);

// Proyección iterativa: solo se montan los nodos visibles. Contraer conserva la expansión interior.
const filas = computed(() => {
  const visibles: { nodo: NodoEntregable; posicion: number; total: number }[] = [];
  const pendientes: typeof visibles = [];
  function agregar(hermanos: NodoEntregable[]) {
    const filtrados = hermanos.filter(
      (nodo) => !coincidencias.value || coincidencias.value.has(nodo.entregable.id),
    );
    for (let i = filtrados.length - 1; i >= 0; i--) {
      pendientes.push({ nodo: filtrados[i]!, posicion: i + 1, total: filtrados.length });
    }
  }
  agregar(props.jerarquia.raices);
  while (pendientes.length) {
    const fila = pendientes.pop()!;
    visibles.push(fila);
    if (estaExpandido(fila.nodo.entregable.id)) {
      agregar(fila.nodo.hijos);
    }
  }
  return visibles;
});
const tabulableId = computed(() =>
  filas.value.some(({ nodo }) => nodo.entregable.id === enfocadoId.value)
    ? enfocadoId.value
    : filas.value[0]?.nodo.entregable.id,
);

watch(
  () => props.jerarquia,
  () => {
    expandidos.value = new Set([...expandidos.value].filter((id) => props.jerarquia.porId.has(id)));
  },
);

function alternar(id: string) {
  const siguientes = new Set(expandidos.value);
  if (siguientes.has(id)) {
    siguientes.delete(id);
  } else {
    siguientes.add(id);
  }
  expandidos.value = siguientes;
  enfocadoId.value = id;
}
async function enfocar(id: string | undefined) {
  if (!id) {
    return;
  }
  enfocadoId.value = id;
  await nextTick();
  const fila = [...(arbol.value?.children ?? [])].find(
    (elemento) => (elemento as HTMLElement).dataset.nodoId === id,
  );
  (fila as HTMLElement | undefined)?.focus();
}
function manejarTecla(evento: KeyboardEvent, nodo: NodoEntregable, indice: number) {
  if (evento.target !== evento.currentTarget) {
    return;
  }
  const id = nodo.entregable.id;
  switch (evento.key) {
    case 'ArrowDown':
      void enfocar(filas.value[indice + 1]?.nodo.entregable.id);
      break;
    case 'ArrowUp':
      void enfocar(filas.value[indice - 1]?.nodo.entregable.id);
      break;
    case 'Home':
      void enfocar(filas.value[0]?.nodo.entregable.id);
      break;
    case 'End':
      void enfocar(filas.value[filas.value.length - 1]?.nodo.entregable.id);
      break;
    case 'ArrowRight':
      if (nodo.hijos.length && !estaExpandido(id)) {
        alternar(id);
      } else if (nodo.hijos.length) {
        void enfocar(filas.value[indice + 1]?.nodo.entregable.id);
      }
      break;
    case 'ArrowLeft':
      if (nodo.hijos.length && estaExpandido(id) && !coincidencias.value) {
        alternar(id);
      } else {
        void enfocar(nodo.entregable.entregablePadreId ?? undefined);
      }
      break;
    case 'Enter':
    case ' ':
      emit('verDetalle', nodo.entregable);
      break;
    default:
      return;
  }
  evento.preventDefault();
}
</script>

<template>
  <BaseEstadoVacio
    v-if="!filas.length && busqueda"
    class="academico-panel"
    mensaje="No se encontraron entregables con ese criterio."
    descripcion="Prueba con otro nombre o descripción."
    texto-accion="Limpiar búsqueda"
    @accion="emit('limpiarBusqueda')"
  />
  <div v-else-if="filas.length" class="arbol-contenedor">
    <ul
      ref="arbol"
      class="entregable-arbol lista-entregables"
      role="tree"
      aria-label="Jerarquía de entregables"
    >
      <li
        v-for="({ nodo, posicion, total }, indice) in filas"
        :key="nodo.entregable.id"
        role="treeitem"
        class="nodo-arbol"
        :class="{
          'nodo-arbol--hijo': nodo.nivel > 1,
          'nodo-arbol--padre': nodo.nivel === 1,
        }"
        :data-nodo-id="nodo.entregable.id"
        :aria-level="nodo.nivel"
        :aria-posinset="posicion"
        :aria-setsize="total"
        :aria-expanded="nodo.hijos.length ? estaExpandido(nodo.entregable.id) : undefined"
        :aria-labelledby="`${arbolId}-${nodo.entregable.id}`"
        :tabindex="tabulableId === nodo.entregable.id ? 0 : -1"
        :style="{ marginInlineStart: `calc(${nodo.nivel - 1} * 28px)` }"
        @focus="enfocadoId = nodo.entregable.id"
        @keydown="manejarTecla($event, nodo, indice)"
      >
        <div class="nodo-contexto">
          <button
            v-if="nodo.hijos.length"
            type="button"
            class="nodo-expansion"
            :aria-label="`${estaExpandido(nodo.entregable.id) ? 'Contraer' : 'Expandir'} ${nodo.entregable.nombre}`"
            :aria-expanded="estaExpandido(nodo.entregable.id)"
            :disabled="coincidencias !== null"
            @click="alternar(nodo.entregable.id)"
          >
            <ChevronDown
              v-if="estaExpandido(nodo.entregable.id)"
              :size="16"
              aria-hidden="true"
            /><ChevronRight v-else :size="16" aria-hidden="true" />
          </button>

          <!-- Nombre accesible para lectores de pantalla sin duplicar visualmente el título de la tarjeta -->
          <span :id="`${arbolId}-${nodo.entregable.id}`" class="sr-only">{{ nodo.entregable.nombre }}</span>

          <span class="nodo-tipo">
            <FolderTree v-if="nodo.hijos.length" :size="13" aria-hidden="true" />
            <FileText v-else :size="13" aria-hidden="true" />
            {{
              nodo.hijos.length
                ? `${nodo.nivel === 1 ? 'Tipo de entregable' : 'Padre'} · ${nodo.hijos.length} ${nodo.hijos.length === 1 ? 'hijo directo' : 'hijos directos'}`
                : 'Hoja'
            }}
            · Nivel {{ nodo.nivel }}
          </span>
        </div>

        <EntregableTarjeta
          :entregable="nodo.entregable"
          :nivel="nodo.nivel"
          :gestionable="editable && nodo.nivel === 1"
          :es-hoja="nodo.hijos.length === 0"
          :cantidad-hijos="nodo.hijos.length"
          :publicable="editable && (puedePublicar?.(nodo.entregable.id) ?? false)"
          :competencia-nombre="nombresCompetencias(nodo.entregable, competenciasMap)"
          @ver-detalle="emit('verDetalle', $event)"
          @editar="emit('editar', $event)"
          @eliminar="emit('eliminar', $event)"
          @publicar="emit('publicar', $event)"
        />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.arbol-contenedor {
  overflow-x: auto;
  padding: var(--espaciado-xs);
}

.entregable-arbol {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
  padding: 0;
  margin: 0;
  list-style: none;
}

.nodo-arbol {
  min-width: min(340px, 85vw);
  border-radius: var(--radio-md);
  position: relative;
}

.nodo-arbol--hijo {
  padding-left: var(--espaciado-xs);
}

/* Conector visual tipo L para nodos anidados en la jerarquía */
.nodo-arbol--hijo::before {
  content: '';
  position: absolute;
  top: 14px;
  left: -18px;
  width: 14px;
  height: 18px;
  border-left: 2px dashed var(--color-borde-campo);
  border-bottom: 2px dashed var(--color-borde-campo);
  border-bottom-left-radius: var(--radio-sm);
  pointer-events: none;
}

.entregable-arbol > li:focus-visible,
.nodo-expansion:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 3px;
}

.nodo-contexto {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  margin-bottom: var(--espaciado-xs);
}

.nodo-tipo {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  color: var(--color-icono-utilitario);
  background-color: var(--color-superficie-neutra);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  line-height: 1.3;
}

.nodo-expansion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--alto-control-sm);
  min-height: var(--alto-control-sm);
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  padding: 0;
  background: var(--color-superficie);
  color: var(--color-primario);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
}

.nodo-expansion:hover:not(:disabled) {
  background: var(--color-superficie-neutra);
  border-color: var(--color-primario);
}

.nodo-expansion:disabled {
  cursor: default;
  background-color: var(--color-deshabilitado-fondo);
  color: var(--color-deshabilitado-texto);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
