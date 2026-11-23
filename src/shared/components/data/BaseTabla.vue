<script setup lang="ts">
import { computed, useSlots, type Component } from 'vue';
import { ChevronDown, ChevronUp } from '@lucide/vue';

import BaseEstadoVacio from '../feedback/BaseEstadoVacio.vue';
import BaseSkeleton from '../feedback/BaseSkeleton.vue';
import BasePaginacion from './BasePaginacion.vue';

export interface ColumnaTabla {
  clave: string;
  titulo: string;
  alineacion?: 'izquierda' | 'centro' | 'derecha';
  ordenable?: boolean;
  ancho?: string;
}

interface Props {
  columnas?: ColumnaTabla[];
  datos?: unknown[];
  claveFila?: string;
  cargando?: boolean;
  filasEsqueleto?: number;
  vacia?: boolean;
  mensajeVacio?: string;
  descripcionVacia?: string;
  iconoVacio?: Component;
  varianteVacio?: 'sin-datos' | 'sin-resultados' | 'sin-permisos';
  textoAccionVacio?: string;
  encabezadoFijo?: boolean;
  primeraColumnaFija?: boolean;
  ordenColumna?: string;
  ordenDireccion?: 'asc' | 'desc';
  /** Props opcionales para integrar `BasePaginacion` al pie de la tabla (Sección 5.1.7). */
  pagina?: number;
  total?: number;
  tamanoPagina?: number;
  nombrePaginacion?: string;
  etiquetaPaginacion?: string;
}

const props = withDefaults(defineProps<Props>(), {
  columnas: () => [],
  datos: undefined,
  claveFila: 'id',
  cargando: false,
  filasEsqueleto: 5,
  vacia: false,
  mensajeVacio: 'Aún no hay registros',
  descripcionVacia: undefined,
  iconoVacio: undefined,
  varianteVacio: 'sin-datos',
  textoAccionVacio: undefined,
  encabezadoFijo: false,
  primeraColumnaFija: false,
  ordenColumna: undefined,
  ordenDireccion: 'asc',
  pagina: undefined,
  total: undefined,
  tamanoPagina: 10,
  nombrePaginacion: undefined,
  etiquetaPaginacion: undefined,
});

const emit = defineEmits<{
  'update:pagina': [pagina: number];
  ordenar: [clave: string];
  accionVacio: [];
}>();

const slots = useSlots();

const cantidadColumnas = computed(() => Math.max(1, props.columnas.length || 4));

const estaVacia = computed(() => {
  if (props.cargando) {
    return false;
  }
  if (props.vacia) {
    return true;
  }
  if (Array.isArray(props.datos)) {
    return props.datos.length === 0;
  }
  return false;
});

const mostrarPaginacion = computed(
  () => typeof props.pagina === 'number' && typeof props.total === 'number',
);

function obtenerClaveFila(fila: unknown, indice: number): string | number {
  if (fila && typeof fila === 'object' && props.claveFila in fila) {
    const valor = (fila as Record<string, unknown>)[props.claveFila];
    if (typeof valor === 'string' || typeof valor === 'number') {
      return valor;
    }
  }
  return indice;
}

function obtenerCelda(fila: unknown, clave: string): unknown {
  if (fila && typeof fila === 'object' && clave in fila) {
    return (fila as Record<string, unknown>)[clave];
  }
  return '';
}

function handleOrdenar(columna: ColumnaTabla): void {
  if (columna.ordenable) {
    emit('ordenar', columna.clave);
  }
}
</script>

<template>
  <div class="base-tabla-envoltorio">
    <!-- 5.1.6 Barra de herramientas opcional sobre la tabla -->
    <div v-if="slots.toolbar" class="base-tabla__toolbar">
      <slot name="toolbar" />
    </div>

    <!-- Anexo v4.1 §3.2.1 Contenedor sin borde, con scroll horizontal -->
    <div
      class="base-tabla__contenedor"
      :class="{
        'base-tabla__contenedor--fijo': encabezadoFijo,
        'base-tabla__contenedor--primera-fija': primeraColumnaFija,
      }"
    >
      <table class="base-tabla">
        <thead v-if="slots.header || columnas.length" class="base-tabla__thead">
          <slot name="header">
            <tr>
              <th
                v-for="col in columnas"
                :key="col.clave"
                scope="col"
                :class="[
                  col.alineacion ? `base-tabla__celda--${col.alineacion}` : '',
                  {
                    'base-tabla__th--ordenable': col.ordenable,
                    'base-tabla__th--ordenada': ordenColumna === col.clave,
                  },
                ]"
                :style="col.ancho ? { width: col.ancho } : undefined"
                @click="handleOrdenar(col)"
              >
                <span class="base-tabla__th-contenido">
                  <span>{{ col.titulo }}</span>
                  <template v-if="col.ordenable">
                    <ChevronUp
                      v-if="ordenColumna === col.clave && ordenDireccion === 'asc'"
                      class="base-tabla__icono-orden"
                      aria-hidden="true"
                    />
                    <ChevronDown
                      v-else
                      class="base-tabla__icono-orden"
                      aria-hidden="true"
                    />
                  </template>
                </span>
              </th>
            </tr>
          </slot>
        </thead>

        <!-- 5.1.5 Estado: Cargando (5 filas esqueleto con el encabezado visible) -->
        <tbody v-if="cargando" class="base-tabla__tbody" aria-busy="true">
          <slot name="loading">
            <tr
              v-for="fila in filasEsqueleto"
              :key="`esqueleto-${fila}`"
              class="base-tabla__fila-esqueleto"
            >
              <td v-for="col in cantidadColumnas" :key="`esqueleto-${fila}-${col}`">
                <BaseSkeleton variante="texto" />
              </td>
            </tr>
          </slot>
        </tbody>

        <!-- 5.1.5 Estado: Vacía -->
        <tbody v-else-if="estaVacia" class="base-tabla__tbody">
          <tr>
            <td :colspan="cantidadColumnas" class="base-tabla__celda-vacia">
              <slot name="empty">
                <BaseEstadoVacio
                  :mensaje="mensajeVacio"
                  :descripcion="descripcionVacia"
                  :icono="iconoVacio"
                  :variante="varianteVacio"
                  :texto-accion="textoAccionVacio"
                  @accion="emit('accionVacio')"
                />
              </slot>
            </td>
          </tr>
        </tbody>

        <!-- 5.1.3 Filas de datos -->
        <tbody v-else class="base-tabla__tbody">
          <slot name="body">
            <template v-if="Array.isArray(datos)">
              <template
                v-for="(fila, indice) in datos"
                :key="obtenerClaveFila(fila, indice)"
              >
                <slot name="row" :fila="fila" :indice="indice">
                  <tr>
                    <td
                      v-for="col in columnas"
                      :key="col.clave"
                      :class="col.alineacion ? `base-tabla__celda--${col.alineacion}` : ''"
                    >
                      <slot
                        :name="`celda-${col.clave}`"
                        :fila="fila"
                        :valor="obtenerCelda(fila, col.clave)"
                        :indice="indice"
                      >
                        {{ obtenerCelda(fila, col.clave) }}
                      </slot>
                    </td>
                  </tr>
                </slot>
              </template>
            </template>
            <slot v-else />
          </slot>
        </tbody>
      </table>
    </div>

    <!-- Anexo v4.1 §3.2.1 Paginación dentro de la tarjeta, con separador superior suave -->
    <div v-if="mostrarPaginacion || slots.paginacion" class="base-tabla__pie">
      <slot name="paginacion">
        <BasePaginacion
          v-if="mostrarPaginacion"
          :pagina="pagina!"
          :total="total!"
          :tamano-pagina="tamanoPagina"
          :nombre="nombrePaginacion"
          :etiqueta="etiquetaPaginacion"
          @update:pagina="emit('update:pagina', $event)"
        />
      </slot>
    </div>
  </div>
</template>

<style scoped>
/*
 * Anexo v4.1 §3.2.1: la tabla vive dentro de una tarjeta base con padding 0
 * (Nivel 1, radio 12 px), recortada a las esquinas. Barra de herramientas y
 * paginación quedan dentro de la tarjeta.
 */
.base-tabla-envoltorio {
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  background-color: var(--color-superficie);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.base-tabla__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espaciado-2xl);
}

.base-tabla__contenedor {
  width: 100%;
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
  background-color: var(--color-superficie);
  border: none;
  border-radius: 0;
  box-shadow: var(--sombra-ninguna);
}

.base-tabla__pie {
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  border-top: 1px solid var(--color-borde-suave);
}

.base-tabla {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

/* Anexo v4.1 §3.2.2 Encabezado: sin relleno, 14 px / 600, texto secundario, altura 48 px */
.base-tabla :deep(thead th) {
  height: var(--alto-fila);
  padding: 0 var(--espaciado-lg);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  text-align: left;
  text-transform: none;
  white-space: nowrap;
  background-color: transparent;
  border-bottom: 1px solid var(--color-borde);
}

.base-tabla :deep(thead th:first-child),
.base-tabla :deep(tbody td:first-child) {
  padding-left: var(--espaciado-2xl);
}

.base-tabla :deep(thead th:last-child),
.base-tabla :deep(tbody td:last-child) {
  padding-right: var(--espaciado-2xl);
}

/* Encabezado fijo: fondo de superficie y Nivel 2 solo al estar fijo sobre el contenido */
.base-tabla__contenedor--fijo :deep(thead th) {
  position: sticky;
  top: 0;
  z-index: var(--capa-sticky);
  background-color: var(--color-superficie);
}

.base-tabla__th--ordenable {
  cursor: pointer;
  user-select: none;
}

.base-tabla__th--ordenada {
  color: var(--color-primario) !important;
}

.base-tabla__th-contenido {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
}

.base-tabla__icono-orden {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

/* Anexo v4.1 §3.2.3 Filas: altura mínima 56 px, sin cebra, separadores suaves, hover 8 % */
.base-tabla :deep(tbody tr) {
  min-height: var(--alto-fila-tabla);
  height: var(--alto-fila-tabla);
  background-color: var(--color-superficie);
  transition: background-color var(--transicion-hover) ease-out;
}

.base-tabla :deep(tbody tr:hover:not(.base-tabla__fila-esqueleto)) {
  background-color: var(--color-primario-8);
}

.base-tabla :deep(tbody tr.base-tabla__fila--seleccionada) {
  background-color: var(--color-primario-10);
}

.base-tabla :deep(tbody tr.base-tabla__fila--persona) {
  height: var(--alto-fila-persona);
}

.base-tabla :deep(tbody td) {
  height: var(--alto-fila-tabla);
  padding: 0 var(--espaciado-lg);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-normal);
  color: var(--color-texto);
  border-bottom: 1px solid var(--color-borde-suave);
}

.base-tabla :deep(tbody tr:last-child td) {
  border-bottom: none;
}

.base-tabla__contenedor--primera-fija :deep(th:first-child),
.base-tabla__contenedor--primera-fija :deep(td:first-child) {
  position: sticky;
  left: 0;
  z-index: var(--capa-sticky);
  background-color: inherit;
}

.base-tabla :deep(.base-tabla__celda--centro) {
  text-align: center;
}

.base-tabla :deep(.base-tabla__celda--derecha) {
  text-align: right;
}

.base-tabla :deep(.base-tabla__celda--multilinea) {
  padding-top: var(--espaciado-md);
  padding-bottom: var(--espaciado-md);
  white-space: normal;
}

.base-tabla :deep(.base-tabla__celda--truncada) {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.base-tabla__celda-vacia {
  padding: 0 !important;
  background-color: var(--color-superficie) !important;
}

/* 5.1.4 Columna de acciones: enlaces con icono 16 px + texto 14 px en --color-primario, gap 8 px */
.base-tabla :deep(.base-tabla__acciones) {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
}

.base-tabla :deep(.base-tabla__accion) {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  color: var(--color-primario);
  text-decoration: none;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-sm);
}

.base-tabla :deep(.base-tabla__accion:hover:not(:disabled)) {
  background-color: var(--color-primario-8);
}

.base-tabla :deep(.base-tabla__accion:focus-visible) {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-tabla :deep(.base-tabla__accion:disabled) {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.base-tabla :deep(.base-tabla__accion--eliminar),
.base-tabla :deep(.base-tabla__accion--peligro) {
  color: var(--color-error);
}

.base-tabla :deep(.base-tabla__accion--eliminar:hover:not(:disabled)),
.base-tabla :deep(.base-tabla__accion--peligro:hover:not(:disabled)) {
  background-color: var(--color-error-8);
}

.base-tabla :deep(.base-tabla__accion svg) {
  flex-shrink: 0;
  width: var(--icono-sm);
  height: var(--icono-sm);
}

@media (prefers-reduced-motion: reduce) {
  .base-tabla :deep(tbody tr) {
    transition: none;
  }
}
</style>
