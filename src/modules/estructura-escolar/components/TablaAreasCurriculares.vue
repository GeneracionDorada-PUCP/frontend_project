<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, ChevronRight, Plus, Search } from '@lucide/vue';

import type { AreaCurricular, Competencia } from '@/modules/estructura-escolar/types/AreaCurricular';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';

interface Props {
  areas: AreaCurricular[];
  /** Deshabilita las acciones mientras se procesa una operación en segundo plano. */
  ocupado?: boolean;
  /** Modo solo lectura: bloquea crear/editar/eliminar cuando las actas están cerradas. */
  soloLectura?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  ocupado: false,
  soloLectura: false,
});

const emit = defineEmits<{
  editar: [area: AreaCurricular];
  eliminar: [area: AreaCurricular];
  crearCompetencia: [area: AreaCurricular];
  editarCompetencia: [datos: { area: AreaCurricular; competencia: Competencia }];
  eliminarCompetencia: [competenciaId: string];
}>();

const confirmandoAreaId = ref<string | null>(null);
const confirmandoCompetenciaId = ref<string | null>(null);
const expandidas = ref(new Set<string>());
const busqueda = ref('');
const filtroVigencia = ref<'TODOS' | 'VIGENTES' | 'NO_VIGENTES'>('TODOS');

function alternarExpandida(id: string): void {
  const nuevas = new Set(expandidas.value);
  if (nuevas.has(id)) {
    nuevas.delete(id);
  } else {
    nuevas.add(id);
  }
  expandidas.value = nuevas;
}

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

    // Filtro por término de búsqueda (nombre, descripción o competencias)
    if (termino !== '') {
      const coincideNombre = area.nombre.toLowerCase().includes(termino);
      const coincideDescripcion = area.descripcion
        ? area.descripcion.toLowerCase().includes(termino)
        : false;
      const coincideCompetencia = area.competencias?.some(
        (c) =>
          c.nombre.toLowerCase().includes(termino) ||
          (c.descripcion ? c.descripcion.toLowerCase().includes(termino) : false),
      );
      return coincideNombre || coincideDescripcion || Boolean(coincideCompetencia);
    }

    return true;
  });
});

function handleEditarArea(area: AreaCurricular): void {
  confirmandoAreaId.value = null;
  emit('editar', area);
}

function handlePedirConfirmacionArea(area: AreaCurricular): void {
  confirmandoAreaId.value = area.id;
}

function handleCancelarConfirmacionArea(): void {
  confirmandoAreaId.value = null;
}

function handleConfirmarEliminarArea(area: AreaCurricular): void {
  confirmandoAreaId.value = null;
  emit('eliminar', area);
}

function handleNuevaCompetencia(area: AreaCurricular): void {
  emit('crearCompetencia', area);
}

function handleEditarCompetencia(area: AreaCurricular, comp: Competencia): void {
  confirmandoCompetenciaId.value = null;
  emit('editarCompetencia', { area, competencia: comp });
}

function handlePedirConfirmacionCompetencia(id: string): void {
  confirmandoCompetenciaId.value = id;
}

function handleCancelarConfirmacionCompetencia(): void {
  confirmandoCompetenciaId.value = null;
}

function handleConfirmarEliminarCompetencia(id: string): void {
  confirmandoCompetenciaId.value = null;
  emit('eliminarCompetencia', id);
}

function formatoCiclo(ciclo: string | undefined): string {
  if (!ciclo) {
    return '';
  }
  const c = ciclo.trim();
  if (c.toUpperCase() === 'VI') {
    return 'Ciclo VI';
  }
  if (c.toUpperCase() === 'VII') {
    return 'Ciclo VII';
  }
  if (c.toUpperCase() === 'V') {
    return 'Ciclo V';
  }
  if (c.toLowerCase().startsWith('ciclo')) {
    return c;
  }
  return c;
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
          placeholder="Buscar por área, descripción o competencia…"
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
            <th scope="col" class="tabla__col-expandir"></th>
            <th scope="col">Área Curricular (MINEDU)</th>
            <th scope="col">Competencias asignadas</th>
            <th scope="col">Estado</th>
            <th v-if="!soloLectura" scope="col" class="tabla__acciones-cabecera">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="areas.length === 0">
            <td :colspan="soloLectura ? 4 : 5" class="tabla__vacio">
              No hay áreas curriculares registradas en la base de datos.
            </td>
          </tr>
          <tr v-else-if="areasFiltradas.length === 0">
            <td :colspan="soloLectura ? 4 : 5" class="tabla__vacio">
              No se encontraron áreas curriculares que coincidan con los filtros aplicados.
            </td>
          </tr>
          <template v-for="area in areasFiltradas" :key="area.id">
            <tr class="tabla__fila-area">
              <td class="tabla__celda-expandir">
                <button
                  type="button"
                  class="tabla__boton-expandir"
                  :aria-label="expandidas.has(area.id) ? 'Contraer competencias' : 'Ver competencias'"
                  @click="alternarExpandida(area.id)"
                >
                  <ChevronDown v-if="expandidas.has(area.id)" aria-hidden="true" />
                  <ChevronRight v-else aria-hidden="true" />
                </button>
              </td>

              <td class="tabla__celda-nombre">
                <strong>{{ area.nombre }}</strong>
                <p v-if="area.descripcion" class="tabla__descripcion">{{ area.descripcion }}</p>
              </td>

              <td class="tabla__celda-competencias">
                <div class="tabla__resumen-competencias">
                  <span class="tabla__badge-competencias">
                    {{ area.competencias?.length ?? 0 }}
                    {{ (area.competencias?.length ?? 0) === 1 ? 'competencia' : 'competencias' }}
                  </span>
                  <button
                    type="button"
                    class="tabla__enlace tabla__enlace--secundario"
                    @click="alternarExpandida(area.id)"
                  >
                    {{ expandidas.has(area.id) ? 'Ocultar' : 'Ver detalle' }}
                  </button>
                </div>
              </td>

              <td>
                <BaseBadgeEstado
                  :estado="area.vigencia ? 'activo' : 'inactivo'"
                  :etiqueta="area.vigencia ? 'Vigente' : 'No vigente'"
                />
              </td>

              <td v-if="!soloLectura" class="tabla__acciones">
                <template v-if="confirmandoAreaId === area.id">
                  <span class="tabla__confirmar">¿Borrado lógico?</span>
                  <button
                    type="button"
                    class="tabla__enlace tabla__enlace--peligro"
                    :disabled="ocupado"
                    @click="handleConfirmarEliminarArea(area)"
                  >Sí, eliminar</button>
                  <button
                    type="button"
                    class="tabla__enlace"
                    :disabled="ocupado"
                    @click="handleCancelarConfirmacionArea"
                  >Cancelar</button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="tabla__enlace"
                    :disabled="ocupado"
                    @click="handleEditarArea(area)"
                  >Editar</button>
                  <button
                    type="button"
                    class="tabla__enlace tabla__enlace--peligro"
                    :disabled="ocupado"
                    @click="handlePedirConfirmacionArea(area)"
                  >Eliminar</button>
                </template>
              </td>
            </tr>

            <!-- Fila expandible con el listado detallado de competencias del área -->
            <tr v-if="expandidas.has(area.id)" class="tabla__fila-detalle">
              <td :colspan="soloLectura ? 4 : 5" class="tabla__celda-detalle">
                <div class="detalle-competencias">
                  <div class="detalle-competencias__cabecera">
                    <h4 class="detalle-competencias__titulo">
                      Competencias asignadas a {{ area.nombre }}
                    </h4>
                    <BaseBoton
                      v-if="!soloLectura"
                      variante="secundario"
                      :icono="Plus"
                      :deshabilitado="ocupado"
                      @click="handleNuevaCompetencia(area)"
                    >
                      Nueva competencia
                    </BaseBoton>
                  </div>

                  <div
                    v-if="!area.competencias || area.competencias.length === 0"
                    class="detalle-competencias__vacio"
                  >
                    No hay competencias asignadas a esta área curricular.
                  </div>

                  <ul v-else class="detalle-competencias__lista">
                    <li
                      v-for="comp in area.competencias"
                      :key="comp.id"
                      class="detalle-competencias__item"
                    >
                      <div class="detalle-competencias__info">
                        <div class="detalle-competencias__linea">
                          <span class="detalle-competencias__ciclo">{{ formatoCiclo(comp.ciclo) }}</span>
                          <strong class="detalle-competencias__nombre">{{ comp.nombre }}</strong>
                        </div>
                        <p v-if="comp.descripcion" class="detalle-competencias__desc">
                          {{ comp.descripcion }}
                        </p>
                      </div>

                      <div v-if="!soloLectura" class="detalle-competencias__acciones">
                        <template v-if="confirmandoCompetenciaId === comp.id">
                          <span class="tabla__confirmar">¿Eliminar?</span>
                          <button
                            type="button"
                            class="tabla__enlace tabla__enlace--peligro"
                            :disabled="ocupado"
                            @click="handleConfirmarEliminarCompetencia(comp.id)"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            class="tabla__enlace"
                            :disabled="ocupado"
                            @click="handleCancelarConfirmacionCompetencia"
                          >
                            No
                          </button>
                        </template>
                        <template v-else>
                          <button
                            type="button"
                            class="tabla__enlace"
                            :disabled="ocupado"
                            @click="handleEditarCompetencia(area, comp)"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            class="tabla__enlace tabla__enlace--peligro"
                            :disabled="ocupado"
                            @click="handlePedirConfirmacionCompetencia(comp.id)"
                          >
                            Eliminar
                          </button>
                        </template>
                      </div>
                    </li>
                  </ul>
                </div>
              </td>
            </tr>
          </template>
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
  max-width: 440px;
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
  vertical-align: top;
}

.tabla__col-expandir,
.tabla__celda-expandir {
  width: 32px;
  padding: var(--espacio-md) var(--espacio-xs);
  text-align: center;
}

.tabla__boton-expandir {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radio);
  background: transparent;
  color: var(--color-texto-secundario);
  cursor: pointer;
}

.tabla__boton-expandir:hover {
  background: var(--color-primario-suave);
  color: var(--color-primario);
}

.tabla__celda-nombre {
  min-width: 200px;
}

.tabla__descripcion {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  line-height: 1.4;
}

.tabla__celda-competencias {
  min-width: 220px;
}

.tabla__resumen-competencias {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}

.tabla__badge-competencias {
  display: inline-flex;
  padding: 2px var(--espacio-sm);
  border-radius: var(--radio-pildora);
  background: var(--color-primario-suave);
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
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

.tabla__enlace--secundario {
  margin-left: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.tabla__confirmar {
  color: var(--color-error);
  font-weight: 500;
  font-size: var(--texto-pequeno);
}

/* Detalle expandible de competencias */
.tabla__fila-detalle {
  background-color: var(--color-fondo);
}

.tabla__celda-detalle {
  padding: var(--espacio-md) var(--espacio-lg);
}

.detalle-competencias {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.detalle-competencias__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
}

.detalle-competencias__titulo {
  margin: 0;
  color: var(--color-texto);
  font-size: var(--texto-normal);
  font-weight: 600;
}

.detalle-competencias__vacio {
  padding: var(--espacio-md);
  border: 1px dashed var(--color-campo-borde);
  border-radius: var(--radio);
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  text-align: center;
}

.detalle-competencias__lista {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.detalle-competencias__item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.detalle-competencias__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detalle-competencias__linea {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}

.detalle-competencias__ciclo {
  padding: 1px 6px;
  border-radius: var(--radio);
  background: #e0f2fe;
  color: #0369a1;
  font-size: 11px;
  font-weight: 600;
}

.detalle-competencias__nombre {
  color: var(--color-texto);
  font-size: var(--texto-secundario);
}

.detalle-competencias__desc {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.detalle-competencias__acciones {
  display: flex;
  align-items: center;
  white-space: nowrap;
}
</style>
