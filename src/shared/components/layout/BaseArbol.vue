<script setup lang="ts">
import { ref } from 'vue';
import { ChevronRight } from '@lucide/vue';

export interface NodoArbol {
  id: string | number;
  etiqueta: string;
  secundario?: string;
  hijos?: NodoArbol[];
  deshabilitado?: boolean;
}

interface Props {
  nodos: NodoArbol[];
  /** IDs expandidos inicialmente. */
  expandidosIniciales?: Array<string | number>;
}

const props = withDefaults(defineProps<Props>(), {
  expandidosIniciales: () => [],
});

const seleccionado = defineModel<string | number | null>({ default: null });

const emit = defineEmits<{
  seleccionar: [nodo: NodoArbol];
  alternar: [nodo: NodoArbol, expandido: boolean];
}>();

const expandidos = ref<Set<string | number>>(new Set(props.expandidosIniciales));

function estaExpandido(id: string | number): boolean {
  return expandidos.value.has(id);
}

function alternarExpansion(nodo: NodoArbol): void {
  if (!nodo.hijos?.length) {
    return;
  }
  const siguiente = new Set(expandidos.value);
  const nuevoEstado = !siguiente.has(nodo.id);
  if (nuevoEstado) {
    siguiente.add(nodo.id);
  } else {
    siguiente.delete(nodo.id);
  }
  expandidos.value = siguiente;
  emit('alternar', nodo, nuevoEstado);
}

function seleccionarNodo(nodo: NodoArbol): void {
  if (nodo.deshabilitado) {
    return;
  }
  seleccionado.value = nodo.id;
  emit('seleccionar', nodo);
}

function handleClickFila(nodo: NodoArbol): void {
  if (nodo.deshabilitado) {
    return;
  }
  if (nodo.hijos?.length) {
    alternarExpansion(nodo);
  }
  seleccionarNodo(nodo);
}
</script>

<template>
  <ul class="base-arbol" role="tree">
    <li
      v-for="nodo in nodos"
      :key="nodo.id"
      class="base-arbol__item"
      role="treeitem"
      :aria-expanded="nodo.hijos?.length ? estaExpandido(nodo.id) : undefined"
      :aria-selected="seleccionado === nodo.id"
    >
      <div
        class="base-arbol__fila"
        :class="{
          'base-arbol__fila--seleccionada': seleccionado === nodo.id,
          'base-arbol__fila--deshabilitada': nodo.deshabilitado,
        }"
        tabindex="0"
        @click="handleClickFila(nodo)"
        @keydown.enter.prevent="handleClickFila(nodo)"
        @keydown.space.prevent="handleClickFila(nodo)"
      >
        <button
          v-if="nodo.hijos?.length"
          type="button"
          class="base-arbol__alternador"
          :aria-label="`${estaExpandido(nodo.id) ? 'Contraer' : 'Expandir'} ${nodo.etiqueta}`"
          tabindex="-1"
          @click.stop="alternarExpansion(nodo)"
        >
          <ChevronRight
            class="base-arbol__icono"
            :class="{ 'base-arbol__icono--expandido': estaExpandido(nodo.id) }"
            aria-hidden="true"
          />
        </button>
        <span v-else class="base-arbol__espacio-hoja" aria-hidden="true" />

        <slot
          name="nodo"
          :nodo="nodo"
          :nivel="1"
          :expandido="estaExpandido(nodo.id)"
          :seleccionado="seleccionado === nodo.id"
          :alternar="() => alternarExpansion(nodo)"
          :seleccionar="() => seleccionarNodo(nodo)"
        >
          <span class="base-arbol__etiqueta">{{ nodo.etiqueta }}</span>
          <span v-if="nodo.secundario" class="base-arbol__secundario">{{ nodo.secundario }}</span>
        </slot>
      </div>

      <!-- Nivel 2 -->
      <ul
        v-if="nodo.hijos?.length && estaExpandido(nodo.id)"
        class="base-arbol__hijos"
        role="group"
      >
        <li
          v-for="hijo in nodo.hijos"
          :key="hijo.id"
          class="base-arbol__item"
          role="treeitem"
          :aria-expanded="hijo.hijos?.length ? estaExpandido(hijo.id) : undefined"
          :aria-selected="seleccionado === hijo.id"
        >
          <div
            class="base-arbol__fila"
            :class="{
              'base-arbol__fila--seleccionada': seleccionado === hijo.id,
              'base-arbol__fila--deshabilitada': hijo.deshabilitado,
            }"
            tabindex="0"
            @click="handleClickFila(hijo)"
            @keydown.enter.prevent="handleClickFila(hijo)"
            @keydown.space.prevent="handleClickFila(hijo)"
          >
            <button
              v-if="hijo.hijos?.length"
              type="button"
              class="base-arbol__alternador"
              :aria-label="`${estaExpandido(hijo.id) ? 'Contraer' : 'Expandir'} ${hijo.etiqueta}`"
              tabindex="-1"
              @click.stop="alternarExpansion(hijo)"
            >
              <ChevronRight
                class="base-arbol__icono"
                :class="{ 'base-arbol__icono--expandido': estaExpandido(hijo.id) }"
                aria-hidden="true"
              />
            </button>
            <span v-else class="base-arbol__espacio-hoja" aria-hidden="true" />

            <slot
              name="nodo"
              :nodo="hijo"
              :nivel="2"
              :expandido="estaExpandido(hijo.id)"
              :seleccionado="seleccionado === hijo.id"
              :alternar="() => alternarExpansion(hijo)"
              :seleccionar="() => seleccionarNodo(hijo)"
            >
              <span class="base-arbol__etiqueta">{{ hijo.etiqueta }}</span>
              <span v-if="hijo.secundario" class="base-arbol__secundario">{{
                hijo.secundario
              }}</span>
            </slot>
          </div>

          <!-- Nivel 3 -->
          <ul
            v-if="hijo.hijos?.length && estaExpandido(hijo.id)"
            class="base-arbol__hijos"
            role="group"
          >
            <li
              v-for="nieto in hijo.hijos"
              :key="nieto.id"
              class="base-arbol__item"
              role="treeitem"
              :aria-selected="seleccionado === nieto.id"
            >
              <div
                class="base-arbol__fila"
                :class="{
                  'base-arbol__fila--seleccionada': seleccionado === nieto.id,
                  'base-arbol__fila--deshabilitada': nieto.deshabilitado,
                }"
                tabindex="0"
                @click="handleClickFila(nieto)"
                @keydown.enter.prevent="handleClickFila(nieto)"
                @keydown.space.prevent="handleClickFila(nieto)"
              >
                <span class="base-arbol__espacio-hoja" aria-hidden="true" />
                <slot
                  name="nodo"
                  :nodo="nieto"
                  :nivel="3"
                  :expandido="false"
                  :seleccionado="seleccionado === nieto.id"
                  :alternar="() => {}"
                  :seleccionar="() => seleccionarNodo(nieto)"
                >
                  <span class="base-arbol__etiqueta">{{ nieto.etiqueta }}</span>
                  <span v-if="nieto.secundario" class="base-arbol__secundario">{{
                    nieto.secundario
                  }}</span>
                </slot>
              </div>
            </li>
          </ul>
        </li>
      </ul>
    </li>
  </ul>
</template>

<style scoped>
/* 6.4.2 Árbol jerárquico */
.base-arbol,
.base-arbol__hijos {
  padding: 0;
  margin: 0;
  list-style: none;
}

.base-arbol__hijos {
  padding-left: var(--espaciado-lg);
  margin-left: var(--espaciado-sm);
  border-left: 1px solid var(--color-borde);
}

.base-arbol__fila {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-height: var(--alto-control);
  padding: 0 var(--espaciado-lg) 0 var(--espaciado-sm);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  cursor: pointer;
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-hover) ease-out,
    color var(--transicion-hover) ease-out;
}

.base-arbol__fila:hover:not(.base-arbol__fila--deshabilitada) {
  background-color: var(--color-primario-8);
}

.base-arbol__fila--seleccionada,
.base-arbol__fila--seleccionada:hover:not(.base-arbol__fila--deshabilitada) {
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
}

.base-arbol__fila:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: -2px;
}

.base-arbol__fila--deshabilitada {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.base-arbol__alternador {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--icono-sm);
  height: var(--icono-sm);
  padding: 0;
  color: inherit;
  cursor: pointer;
  background: none;
  border: none;
}

.base-arbol__espacio-hoja {
  display: inline-block;
  flex-shrink: 0;
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.base-arbol__icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
  transition: transform var(--transicion-foco) ease-out;
}

.base-arbol__icono--expandido {
  transform: rotate(90deg);
}

.base-arbol__etiqueta {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.base-arbol__secundario {
  flex-shrink: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

@media (prefers-reduced-motion: reduce) {
  .base-arbol__fila,
  .base-arbol__icono {
    transition: none;
  }
}
</style>
