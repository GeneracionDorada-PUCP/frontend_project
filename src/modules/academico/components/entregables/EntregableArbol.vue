<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import { ChevronDown, ChevronRight, FileText, FolderTree } from '@lucide/vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import EntregableTarjeta from './EntregableTarjeta.vue';
import type { Entregable } from '../../types/Entregable';
import type { JerarquiaEntregables, NodoEntregable } from '../../utils/jerarquiaEntregables';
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
        :data-nodo-id="nodo.entregable.id"
        :aria-level="nodo.nivel"
        :aria-posinset="posicion"
        :aria-setsize="total"
        :aria-expanded="nodo.hijos.length ? estaExpandido(nodo.entregable.id) : undefined"
        :aria-labelledby="`${arbolId}-${nodo.entregable.id}`"
        :tabindex="tabulableId === nodo.entregable.id ? 0 : -1"
        :style="{ marginInlineStart: `calc(${nodo.nivel - 1} * var(--espacio-xl))` }"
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
              :size="18"
              aria-hidden="true"
            /><ChevronRight v-else :size="18" aria-hidden="true" />
          </button>
          <FolderTree v-if="nodo.hijos.length" :size="18" aria-hidden="true" /><FileText
            v-else
            :size="18"
            aria-hidden="true"
          />
          <span :id="`${arbolId}-${nodo.entregable.id}`">{{ nodo.entregable.nombre }}</span>
          <span class="nodo-tipo"
            >{{
              nodo.hijos.length
                ? `Padre · ${nodo.hijos.length} ${nodo.hijos.length === 1 ? 'hijo directo' : 'hijos directos'}`
                : 'Hoja'
            }}
            · Nivel {{ nodo.nivel }}</span
          >
        </div>
        <EntregableTarjeta
          :entregable="nodo.entregable"
          :gestionable="editable && nodo.nivel === 1"
          :es-hoja="nodo.hijos.length === 0"
          :cantidad-hijos="nodo.hijos.length"
          :publicable="editable && (puedePublicar?.(nodo.entregable.id) ?? false)"
          :competencia-nombre="
            nodo.entregable.competenciaId
              ? (competenciasMap[nodo.entregable.competenciaId] ?? null)
              : null
          "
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
  padding: var(--espacio-xs);
}
.entregable-arbol {
  display: grid;
  gap: var(--espacio-lg);
  padding: 0;
  margin: 0;
  list-style: none;
}
.entregable-arbol > li {
  min-width: min(340px, 85vw);
  border-radius: var(--radio-modal);
}
.entregable-arbol > li:focus-visible,
.nodo-expansion:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 3px;
}
.nodo-contexto {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) 0;
  color: var(--color-primario);
}
.nodo-contexto > span {
  overflow-wrap: anywhere;
}
.nodo-tipo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
.nodo-expansion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  background: var(--color-superficie);
  color: var(--color-primario);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  cursor: pointer;
}
.nodo-expansion:disabled {
  cursor: default;
}
</style>
