<script setup lang="ts">
import { computed, ref } from 'vue';
import { Search } from '@lucide/vue';

import type { AreaCurricular } from '@/modules/estructura-escolar/types/AreaCurricular';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';

interface Props {
  areas: AreaCurricular[];
  /** Deshabilita las acciones mientras se procesa una operación en segundo plano. */
  ocupado?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  ocupado: false,
});

const emit = defineEmits<{
  editar: [area: AreaCurricular];
  eliminar: [area: AreaCurricular];
}>();

const confirmandoId = ref<string | null>(null);
const busqueda = ref('');
const filtroVigencia = ref<'TODOS' | 'VIGENTES' | 'NO_VIGENTES'>('TODOS');

const areasFiltradas = computed(() => {
  const termino = busqueda.value.trim().toLowerCase();

  return props.areas.filter((area) => {
    // Filtro por estado de vigencia
    if (filtroVigencia.value === 'VIGENTES' && !area.vigencia) {
      return false;
    }
    if (filtroVigencia.value === 'NO_VIGENTES' && area.vigencia) {
      return false;
    }

    // Filtro por término de búsqueda (nombre o descripción)
    if (termino !== '') {
      const coincideNombre = area.nombre.toLowerCase().includes(termino);
      const coincideDescripcion = area.descripcion
        ? area.descripcion.toLowerCase().includes(termino)
        : false;
      return coincideNombre || coincideDescripcion;
    }

    return true;
  });
});

function handleEditar(area: AreaCurricular): void {
  confirmandoId.value = null;
  emit('editar', area);
}

function handlePedirConfirmacion(area: AreaCurricular): void {
  confirmandoId.value = area.id;
}

function handleCancelarConfirmacion(): void {
  confirmandoId.value = null;
}

function handleConfirmarEliminar(area: AreaCurricular): void {
  confirmandoId.value = null;
  emit('eliminar', area);
}
</script>

<template>
  <div class="contenedor-tabla">
    <div class="contenedor-tabla__filtros">
      <div class="contenedor-tabla__busqueda">
        <Search class="contenedor-tabla__icono-busqueda" aria-hidden="true" />
        <input
          v-model="busqueda"
          type="search"
          class="contenedor-tabla__input-busqueda"
          placeholder="Buscar por nombre o descripción…"
          aria-label="Buscar área curricular"
        />
      </div>

      <div class="contenedor-tabla__filtro-vigencia">
        <label for="filtro-estado-select" class="contenedor-tabla__etiqueta-filtro">
          Estado:
        </label>
        <select
          id="filtro-estado-select"
          v-model="filtroVigencia"
          class="contenedor-tabla__select-filtro"
        >
          <option value="TODOS">Todos</option>
          <option value="VIGENTES">Solo vigentes</option>
          <option value="NO_VIGENTES">Solo no vigentes</option>
        </select>
      </div>

      <span class="contenedor-tabla__conteo">
        {{ areasFiltradas.length }}
        {{ areasFiltradas.length === 1 ? 'área curricular' : 'áreas curriculares' }}
      </span>
    </div>

    <div class="tabla">
      <table class="tabla__tabla">
        <thead>
          <tr>
            <th scope="col">Área Curricular (MINEDU)</th>
            <th scope="col">Descripción</th>
            <th scope="col">Estado</th>
            <th scope="col" class="tabla__acciones-cabecera">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="areas.length === 0">
            <td colspan="4" class="tabla__vacio">
              No hay áreas curriculares registradas en la base de datos.
            </td>
          </tr>
          <tr v-else-if="areasFiltradas.length === 0">
            <td colspan="4" class="tabla__vacio">
              No se encontraron áreas curriculares que coincidan con los filtros aplicados.
            </td>
          </tr>
          <tr v-for="area in areasFiltradas" :key="area.id">
            <td class="tabla__celda-nombre">
              <strong>{{ area.nombre }}</strong>
            </td>
            <td class="tabla__celda-descripcion">
              <span v-if="area.descripcion" class="tabla__descripcion">{{
                area.descripcion
              }}</span>
              <span v-else class="tabla__sin-descripcion">Sin descripción</span>
            </td>
            <td>
              <BaseBadgeEstado
                :estado="area.vigencia ? 'activo' : 'inactivo'"
                :etiqueta="area.vigencia ? 'Vigente' : 'No vigente'"
              />
            </td>
            <td class="tabla__acciones">
              <template v-if="confirmandoId === area.id">
                <span class="tabla__confirmar">¿Borrado lógico?</span>
                <button
                  type="button"
                  class="tabla__enlace tabla__enlace--peligro"
                  :disabled="ocupado"
                  @click="handleConfirmarEliminar(area)"
                >
                  Sí, eliminar
                </button>
                <button
                  type="button"
                  class="tabla__enlace"
                  :disabled="ocupado"
                  @click="handleCancelarConfirmacion"
                >
                  Cancelar
                </button>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="tabla__enlace"
                  :disabled="ocupado"
                  @click="handleEditar(area)"
                >
                  Editar
                </button>
                <button
                  type="button"
                  class="tabla__enlace tabla__enlace--peligro"
                  :disabled="ocupado"
                  @click="handlePedirConfirmacion(area)"
                >
                  Eliminar
                </button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.contenedor-tabla {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.contenedor-tabla__filtros {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
}

.contenedor-tabla__busqueda {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 260px;
  max-width: 400px;
}

.contenedor-tabla__icono-busqueda {
  position: absolute;
  left: var(--espacio-md);
  width: 18px;
  height: 18px;
  color: var(--color-texto-secundario);
  pointer-events: none;
}

.contenedor-tabla__input-busqueda {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espacio-md) 0 38px;
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
  font: inherit;
  font-size: var(--texto-secundario);
}

.contenedor-tabla__input-busqueda:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.contenedor-tabla__filtro-vigencia {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
}

.contenedor-tabla__etiqueta-filtro {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.contenedor-tabla__select-filtro {
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
  font: inherit;
  font-size: var(--texto-secundario);
}

.contenedor-tabla__select-filtro:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.contenedor-tabla__conteo {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  white-space: nowrap;
}

.tabla {
  overflow-x: auto;
}

.tabla__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--texto-secundario);
}

th {
  padding: var(--espacio-sm) var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  color: var(--color-texto-secundario);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: left;
  text-transform: uppercase;
}

td {
  padding: var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.tabla__celda-nombre {
  min-width: 180px;
}

.tabla__celda-descripcion {
  max-width: 400px;
}

.tabla__descripcion {
  color: var(--color-texto);
  font-size: var(--texto-secundario);
  line-height: 1.4;
}

.tabla__sin-descripcion {
  color: var(--color-texto-secundario);
  font-style: italic;
  font-size: var(--texto-pequeno);
}

.tabla__vacio {
  padding: var(--espacio-xl);
  color: var(--color-texto-secundario);
  text-align: center;
}

.tabla__acciones-cabecera,
.tabla__acciones {
  text-align: right;
  white-space: nowrap;
}

.tabla__acciones {
  display: table-cell;
}

.tabla__enlace {
  margin-left: var(--espacio-md);
  border: 0;
  background: none;
  color: var(--color-primario);
  font-family: inherit;
  font-size: var(--texto-secundario);
  cursor: pointer;
}

.tabla__enlace:hover {
  text-decoration: underline;
}

.tabla__enlace:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
  text-decoration: none;
}

.tabla__enlace--peligro {
  color: var(--color-error);
}

.tabla__confirmar {
  color: var(--color-error);
  font-weight: 500;
  font-size: var(--texto-pequeno);
}
</style>
