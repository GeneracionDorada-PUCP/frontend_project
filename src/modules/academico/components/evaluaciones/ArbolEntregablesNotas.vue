<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  Award,
  Calculator,
  ChevronDown,
  ChevronRight,
  Eye,
  FileText,
  FolderOpen,
  SquarePen,
} from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { ItemArbolEntregable } from '../../types/CalculoPadre';
import type { HojaCursoNotas } from '../../types/EvaluacionesNotas';
import { etiquetaCompetencias } from '../../utils/competenciasEntregable';
import { porcentajePeso } from '../../utils/periodosEtiquetas';

export interface GrupoEntregables {
  id: string;
  titulo: string;
  peso: number | null;
  total: number;
  calificados: number;
  porcentaje: number;
  hojas: HojaCursoNotas[];
}

interface Props {
  items?: ItemArbolEntregable[];
  grupos?: GrupoEntregables[];
  hojas?: HojaCursoNotas[];
  cursoEditable: boolean;
  totalEstudiantes: number;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  abrirHoja: [hojaId: string];
  verCalculoPadre: [
    padre: {
      id: string;
      titulo: string;
      peso: number;
      competenciaNombre?: string | null;
      nivel: number;
    },
    hijos: HojaCursoNotas[],
  ];
}>();

/** Conjunto de IDs de entregables padre expandidos */
const expandidos = ref<Set<string>>(new Set());

/** Normalización de elementos raíz del árbol */
const elementos = computed<ItemArbolEntregable[]>(() => {
  if (props.items && props.items.length > 0) {
    return props.items;
  }
  // Retrocompatibilidad con grupos si se proporciona grupos directamente
  if (props.grupos && props.grupos.length > 0) {
    const lista: ItemArbolEntregable[] = [];
    for (const g of props.grupos) {
      if (g.id === 'sin-unidad') {
        for (const h of g.hojas) {
          lista.push({
            tipo: 'HOJA_RAIZ',
            id: h.id,
            titulo: h.titulo,
            descripcion: h.descripcion,
            peso: h.pesoComponente,
            pesoCursoPorcentaje: 0,
            competenciaNombre: h.competencia?.nombre ?? null,
            total: h.total,
            calificados: h.calificados,
            porcentaje: h.total ? Math.floor((h.calificados * 100) / h.total) : 0,
            hoja: h,
          });
        }
      } else {
        lista.push({
          tipo: 'PADRE',
          id: g.id,
          titulo: g.titulo,
          peso: g.peso ?? 0,
          pesoCursoPorcentaje: 0,
          competenciaNombre: g.hojas[0]?.competencia?.nombre ?? null,
          hijos: g.hojas,
          total: g.total,
          calificados: g.calificados,
          porcentaje: g.porcentaje,
        });
      }
    }
    const pesos = lista.map((i) => i.peso);
    for (const item of lista) {
      item.pesoCursoPorcentaje = porcentajePeso(item.peso, pesos);
    }
    return lista;
  }
  return [];
});

// Inicializar todos los padres como expandidos por defecto
watch(
  elementos,
  (lista) => {
    for (const item of lista) {
      if (item.tipo === 'PADRE') {
        expandidos.value.add(item.id);
      }
    }
  },
  { immediate: true },
);

function togglePadre(id: string): void {
  const nuevo = new Set(expandidos.value);
  if (nuevo.has(id)) {
    nuevo.delete(id);
  } else {
    nuevo.add(id);
  }
  expandidos.value = nuevo;
}

function pesoHijoPorcentaje(hijo: HojaCursoNotas, hijosPadre: HojaCursoNotas[]): number {
  return porcentajePeso(
    hijo.pesoComponente,
    hijosPadre.map((h) => h.pesoComponente),
  );
}

function estadoEvaluacion(calificados: number, total: number): {
  texto: string;
  clase: string;
} {
  if (total === 0) {
    return { texto: 'Sin estudiantes', clase: 'neutro' };
  }
  if (calificados === total) {
    return { texto: 'Calificado', clase: 'exito' };
  }
  if (calificados > 0) {
    return { texto: 'En evaluación', clase: 'en-curso' };
  }
  return { texto: 'Pendiente', clase: 'pendiente' };
}

function handleVerCalculoPadre(item: ItemArbolEntregable): void {
  emit(
    'verCalculoPadre',
    {
      id: item.id,
      titulo: item.titulo,
      peso: item.peso,
      competenciaNombre: item.competenciaNombre ?? null,
      nivel: 1,
    },
    item.hijos ?? [],
  );
}
</script>

<template>
  <div class="arbol-entregables">
    <div class="arbol-entregables__tabla-wrap">
      <table class="arbol-entregables__tabla" aria-label="Árbol de entregables del bimestre">
        <thead>
          <tr>
            <th scope="col" class="arbol-entregables__col-estructura">
              Entregable / Estructura
            </th>
            <th scope="col" class="arbol-entregables__col-tipo">Tipo y Jerarquía</th>
            <th scope="col" class="arbol-entregables__col-peso">Ponderación Curso</th>
            <th scope="col" class="arbol-entregables__col-competencia">Competencia Asociada</th>
            <th scope="col" class="arbol-entregables__col-estado">Estado Evaluación</th>
            <th scope="col" class="arbol-entregables__col-avance">Avance Notas</th>
            <th scope="col" class="arbol-entregables__col-acciones">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="item in elementos" :key="item.id">
            <!-- CASO 1: Entregable Padre (Nivel 1) con descendientes evaluables -->
            <template v-if="item.tipo === 'PADRE'">
              <tr class="arbol-entregables__fila arbol-entregables__fila--padre grupo">
                <td class="arbol-entregables__col-estructura">
                  <div class="arbol-entregables__celda-nombre">
                    <button
                      type="button"
                      class="arbol-entregables__btn-toggle"
                      :aria-expanded="expandidos.has(item.id)"
                      :title="expandidos.has(item.id) ? 'Colapsar desglose' : 'Expandir desglose'"
                      @click="togglePadre(item.id)"
                    >
                      <ChevronDown v-if="expandidos.has(item.id)" :size="16" aria-hidden="true" />
                      <ChevronRight v-else :size="16" aria-hidden="true" />
                    </button>
                    <span class="arbol-entregables__icono arbol-entregables__icono--padre">
                      <FolderOpen :size="18" aria-hidden="true" />
                    </span>
                    <div class="arbol-entregables__textos">
                      <h4 class="arbol-entregables__titulo-padre">{{ item.titulo }}</h4>
                      <small class="arbol-entregables__subtexto">
                        {{ item.hijos?.length ?? 0 }}
                        {{ (item.hijos?.length ?? 0) === 1 ? 'hoja evaluable' : 'hojas evaluables' }}
                      </small>
                    </div>
                  </div>
                </td>

                <td class="arbol-entregables__col-tipo">
                  <span class="arbol-entregables__badge arbol-entregables__badge--padre">
                    Padre (Nivel 1)
                  </span>
                </td>

                <td class="arbol-entregables__col-peso">
                  <span class="arbol-entregables__peso-texto">
                    <strong>{{ item.peso }} pts</strong>
                    <small>({{ item.pesoCursoPorcentaje }}%)</small>
                  </span>
                </td>

                <td class="arbol-entregables__col-competencia">
                  <span
                    v-if="item.competenciaNombre"
                    class="arbol-entregables__tag-competencia"
                    :title="item.competenciaNombre"
                  >
                    <Award :size="13" aria-hidden="true" />
                    {{ item.competenciaNombre }}
                  </span>
                  <span v-else class="texto-apagado">Sin competencia directa</span>
                </td>

                <td class="arbol-entregables__col-estado">
                  <span
                    class="arbol-entregables__badge-estado"
                    :class="`arbol-entregables__badge-estado--${estadoEvaluacion(item.calificados, item.total).clase}`"
                  >
                    <span class="arbol-entregables__punto-estado" aria-hidden="true" />
                    {{ estadoEvaluacion(item.calificados, item.total).texto }}
                  </span>
                </td>

                <td class="arbol-entregables__col-avance">
                  <div class="arbol-entregables__avance-box">
                    <div class="arbol-entregables__avance-datos">
                      <span>{{ item.calificados }} de {{ item.total }} calificados</span>
                      <strong>{{ item.porcentaje }}%</strong>
                    </div>
                    <div class="arbol-entregables__barra" aria-hidden="true">
                      <span :style="{ width: `${item.porcentaje}%` }" />
                    </div>
                  </div>
                </td>

                <td class="arbol-entregables__col-acciones">
                  <button
                    type="button"
                    class="arbol-entregables__btn-padre"
                    :title="`Ver cálculo consolidado del padre: ${item.titulo}`"
                    @click="handleVerCalculoPadre(item)"
                  >
                    <Calculator :size="15" aria-hidden="true" />
                    <span>Ver cálculo del padre</span>
                  </button>
                </td>
              </tr>

              <!-- Hojas descendientes del padre (visibles cuando está expandido) -->
              <template v-if="expandidos.has(item.id)">
                <tr
                  v-for="hijo in item.hijos"
                  :key="hijo.id"
                  class="arbol-entregables__fila arbol-entregables__fila--hoja arbol-entregables__fila--hijo hoja"
                >
                  <td class="arbol-entregables__col-estructura">
                    <div class="arbol-entregables__celda-nombre arbol-entregables__celda-nombre--hijo">
                      <span class="arbol-entregables__guia-arbol" aria-hidden="true">└─</span>
                      <span class="arbol-entregables__icono arbol-entregables__icono--hoja">
                        <FileText :size="16" aria-hidden="true" />
                      </span>
                      <div class="arbol-entregables__textos">
                        <span class="arbol-entregables__titulo-hoja">{{ hijo.titulo }}</span>
                        <small v-if="hijo.descripcion" class="arbol-entregables__subtexto">
                          {{ hijo.descripcion }}
                        </small>
                      </div>
                    </div>
                  </td>

                  <td class="arbol-entregables__col-tipo">
                    <span class="arbol-entregables__badge arbol-entregables__badge--hoja">
                      Hoja terminal
                    </span>
                  </td>

                  <td class="arbol-entregables__col-peso">
                    <span class="arbol-entregables__peso-texto">
                      <strong>{{ hijo.pesoComponente }} pts</strong>
                      <small>({{ pesoHijoPorcentaje(hijo, item.hijos ?? []) }}% del padre)</small>
                    </span>
                  </td>

                  <td class="arbol-entregables__col-competencia">
                    <span
                      v-if="hijo.competenciaPropia && hijo.competencia"
                      class="arbol-entregables__tag-competencia"
                      :title="etiquetaCompetencias(hijo)?.nombre"
                    >
                      <Award :size="13" aria-hidden="true" />
                      {{ etiquetaCompetencias(hijo)?.nombre }}
                    </span>
                    <span v-else class="texto-apagado">Sin competencia directa</span>
                  </td>

                  <td class="arbol-entregables__col-estado">
                    <span
                      class="arbol-entregables__badge-estado"
                      :class="`arbol-entregables__badge-estado--${estadoEvaluacion(hijo.calificados, hijo.total).clase}`"
                    >
                      <span class="arbol-entregables__punto-estado" aria-hidden="true" />
                      {{ estadoEvaluacion(hijo.calificados, hijo.total).texto }}
                    </span>
                  </td>

                  <td class="arbol-entregables__col-avance">
                    <div class="arbol-entregables__avance-box">
                      <div class="arbol-entregables__avance-datos">
                        <span>{{ hijo.calificados }} de {{ hijo.total }} calificados</span>
                        <strong
                          >{{ hijo.total ? Math.floor((hijo.calificados * 100) / hijo.total) : 0 }}%</strong
                        >
                      </div>
                      <div class="arbol-entregables__barra" aria-hidden="true">
                        <span
                          :style="{
                            width: `${hijo.total ? Math.floor((hijo.calificados * 100) / hijo.total) : 0}%`,
                          }"
                        />
                      </div>
                    </div>
                  </td>

                  <td class="arbol-entregables__col-acciones">
                    <BaseBoton
                      tamano="sm"
                      :variante="cursoEditable && hijo.estado !== 'CERRADO' ? 'primario' : 'secundario'"
                      :icono="cursoEditable && hijo.estado !== 'CERRADO' ? SquarePen : Eye"
                      @click="emit('abrirHoja', hijo.id)"
                    >
                      {{ cursoEditable && hijo.estado !== 'CERRADO' ? 'Registrar notas' : 'Consultar notas' }}
                    </BaseBoton>
                  </td>
                </tr>
              </template>
            </template>

            <!-- CASO 2: Hoja terminal directa en la raíz del curso (Nivel 1) -->
            <template v-else>
              <tr class="arbol-entregables__fila arbol-entregables__fila--hoja arbol-entregables__fila--raiz hoja">
                <td class="arbol-entregables__col-estructura">
                  <div class="arbol-entregables__celda-nombre">
                    <span class="arbol-entregables__espacio-toggle" aria-hidden="true" />
                    <span class="arbol-entregables__icono arbol-entregables__icono--hoja">
                      <FileText :size="16" aria-hidden="true" />
                    </span>
                    <div class="arbol-entregables__textos">
                      <span class="arbol-entregables__titulo-hoja arbol-entregables__titulo-hoja--raiz">
                        {{ item.titulo }}
                      </span>
                      <small v-if="item.descripcion" class="arbol-entregables__subtexto">
                        {{ item.descripcion }}
                      </small>
                    </div>
                  </div>
                </td>

                <td class="arbol-entregables__col-tipo">
                  <span class="arbol-entregables__badge arbol-entregables__badge--hoja">
                    Hoja terminal
                  </span>
                </td>

                <td class="arbol-entregables__col-peso">
                  <span class="arbol-entregables__peso-texto">
                    <strong>{{ item.peso }} pts</strong>
                    <small>({{ item.pesoCursoPorcentaje }}%)</small>
                  </span>
                </td>

                <td class="arbol-entregables__col-competencia">
                  <span
                    v-if="item.competenciaNombre"
                    class="arbol-entregables__tag-competencia"
                    :title="item.competenciaNombre"
                  >
                    <Award :size="13" aria-hidden="true" />
                    {{ item.competenciaNombre }}
                  </span>
                  <span v-else class="texto-apagado">Sin competencia directa</span>
                </td>

                <td class="arbol-entregables__col-estado">
                  <span
                    class="arbol-entregables__badge-estado"
                    :class="`arbol-entregables__badge-estado--${estadoEvaluacion(item.calificados, item.total).clase}`"
                  >
                    <span class="arbol-entregables__punto-estado" aria-hidden="true" />
                    {{ estadoEvaluacion(item.calificados, item.total).texto }}
                  </span>
                </td>

                <td class="arbol-entregables__col-avance">
                  <div class="arbol-entregables__avance-box">
                    <div class="arbol-entregables__avance-datos">
                      <span>{{ item.calificados }} de {{ item.total }} calificados</span>
                      <strong>{{ item.porcentaje }}%</strong>
                    </div>
                    <div class="arbol-entregables__barra" aria-hidden="true">
                      <span :style="{ width: `${item.porcentaje}%` }" />
                    </div>
                  </div>
                </td>

                <td class="arbol-entregables__col-acciones">
                  <BaseBoton
                    tamano="sm"
                    :variante="cursoEditable && item.hoja?.estado !== 'CERRADO' ? 'primario' : 'secundario'"
                    :icono="cursoEditable && item.hoja?.estado !== 'CERRADO' ? SquarePen : Eye"
                    @click="emit('abrirHoja', item.id)"
                  >
                    {{ cursoEditable && item.hoja?.estado !== 'CERRADO' ? 'Registrar notas' : 'Consultar notas' }}
                  </BaseBoton>
                </td>
              </tr>
            </template>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.arbol-entregables {
  display: grid;
  gap: var(--espaciado-md);
}

.arbol-entregables__tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}

.arbol-entregables__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
  text-align: left;
}

.arbol-entregables__tabla th {
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-superficie-neutra);
  border-bottom: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

.arbol-entregables__fila td {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.arbol-entregables__fila--padre {
  background: var(--color-fondo);
  font-weight: var(--peso-enfasis);
}

.arbol-entregables__fila--padre:hover {
  background: var(--color-superficie-neutra);
}

.arbol-entregables__fila--hoja {
  background: var(--color-superficie);
}

.arbol-entregables__fila--hijo {
  background: var(--color-fondo);
}

.arbol-entregables__fila--hijo:hover {
  background: var(--color-superficie-neutra);
}

.arbol-entregables__fila--raiz:hover {
  background: var(--color-fondo);
}

.arbol-entregables__celda-nombre {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  min-width: 240px;
}

.arbol-entregables__celda-nombre--hijo {
  padding-left: var(--espaciado-lg);
}

.arbol-entregables__btn-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--icono-lg);
  height: var(--icono-lg);
  padding: 0;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-xs);
  background: var(--color-superficie);
  color: var(--color-icono-utilitario);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
  flex-shrink: 0;
}

.arbol-entregables__btn-toggle:hover {
  background: var(--color-primario-10);
  border-color: var(--color-primario);
  color: var(--color-primario);
}

.arbol-entregables__espacio-toggle {
  width: var(--icono-lg);
  height: var(--icono-lg);
  flex-shrink: 0;
}

.arbol-entregables__guia-arbol {
  color: var(--color-deshabilitado-texto);
  font-family: monospace;
  font-size: var(--fuente-secundario);
  flex-shrink: 0;
}

.arbol-entregables__icono {
  display: grid;
  place-items: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-sm);
  flex-shrink: 0;
}

.arbol-entregables__icono--padre {
  background: var(--color-primario-10);
  color: var(--color-primario);
}

.arbol-entregables__icono--hoja {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}

.arbol-entregables__textos {
  display: grid;
  gap: 2px;
}

.arbol-entregables__titulo-padre {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.arbol-entregables__titulo-hoja {
  display: block;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.arbol-entregables__titulo-hoja--raiz {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.arbol-entregables__subtexto {
  display: block;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-normal);
}

.arbol-entregables__badge {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
  white-space: nowrap;
}

.arbol-entregables__badge--padre {
  background: var(--color-primario-15);
  color: var(--color-primario);
}

.arbol-entregables__badge--hoja {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}

.arbol-entregables__peso-texto {
  display: inline-flex;
  align-items: baseline;
  gap: var(--espaciado-xs);
  white-space: nowrap;
}

.arbol-entregables__peso-texto strong {
  color: var(--color-texto);
}

.arbol-entregables__peso-texto small {
  color: var(--color-texto-secundario);
}

.arbol-entregables__tag-competencia {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  max-width: 200px;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--color-exito-15);
  color: var(--color-exito);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arbol-entregables__tag-competencia svg {
  flex-shrink: 0;
}

.arbol-entregables__badge-estado {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
  white-space: nowrap;
}

.arbol-entregables__punto-estado {
  display: none;
}

.arbol-entregables__badge-estado--exito {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}

.arbol-entregables__badge-estado--en-curso {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.arbol-entregables__badge-estado--pendiente {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}

.arbol-entregables__badge-estado--neutro {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}

.arbol-entregables__avance-box {
  display: grid;
  gap: var(--espaciado-xs);
  min-width: 140px;
}

.arbol-entregables__avance-datos {
  display: flex;
  justify-content: space-between;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.arbol-entregables__barra {
  height: 6px;
  border-radius: var(--radio-pill);
  background: var(--color-borde);
  overflow: hidden;
}

.arbol-entregables__barra span {
  display: block;
  height: 100%;
  background: var(--color-primario);
  transition: width var(--transicion-entrada) ease;
}

.arbol-entregables__btn-padre {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-md);
  border: 1px solid var(--color-primario);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--transicion-hover) ease;
}

.arbol-entregables__btn-padre:hover {
  background: var(--color-primario-10);
}

.texto-apagado {
  color: var(--color-deshabilitado-texto);
  font-style: italic;
  font-size: var(--fuente-pequeno);
}
</style>
