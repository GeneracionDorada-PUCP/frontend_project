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
  verCalculoCurso: [];
}>();

/** Conjunto de IDs de entregables padre expandidos */
const expandidos = ref<Set<string>>(new Set());

const totalPesosRaiz = computed(() =>
  elementos.value.reduce((acc, item) => acc + item.peso, 0),
);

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
                      v-if="hijo.competencia"
                      class="arbol-entregables__tag-competencia"
                      :title="hijo.competencia.nombre"
                    >
                      <Award :size="13" aria-hidden="true" />
                      {{ hijo.competencia.nombre }}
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
                      tamano="pequeno"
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
                    tamano="pequeno"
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
        <tfoot v-if="elementos.length > 0">
          <tr class="arbol-entregables__fila arbol-entregables__fila--curso">
            <td class="arbol-entregables__col-estructura">
              <div class="arbol-entregables__celda-nombre">
                <span class="arbol-entregables__icono arbol-entregables__icono--curso">
                  <Calculator :size="18" aria-hidden="true" />
                </span>
                <div class="arbol-entregables__textos">
                  <h4 class="arbol-entregables__titulo-curso">Consolidación General del Curso</h4>
                  <small class="arbol-entregables__subtexto">
                    {{ elementos.length }} {{ elementos.length === 1 ? 'componente de Nivel 1' : 'componentes de Nivel 1' }}
                  </small>
                </div>
              </div>
            </td>

            <td class="arbol-entregables__col-tipo">
              <span class="arbol-entregables__badge arbol-entregables__badge--curso">
                Curso Completo
              </span>
            </td>

            <td class="arbol-entregables__col-peso">
              <span class="arbol-entregables__peso-texto">
                <strong>{{ totalPesosRaiz }} pts</strong>
                <small>(100%)</small>
              </span>
            </td>

            <td class="arbol-entregables__col-competencia">
              <span class="texto-apagado">Todas las competencias</span>
            </td>

            <td class="arbol-entregables__col-estado">
              <span class="arbol-entregables__badge-estado arbol-entregables__badge-estado--exito">
                <span class="arbol-entregables__punto-estado" aria-hidden="true" />
                Oficial
              </span>
            </td>

            <td class="arbol-entregables__col-avance">
              <div class="arbol-entregables__avance-box">
                <div class="arbol-entregables__avance-datos">
                  <span>{{ totalEstudiantes }} estudiantes</span>
                  <strong>100%</strong>
                </div>
                <div class="arbol-entregables__barra" aria-hidden="true">
                  <span style="width: 100%" />
                </div>
              </div>
            </td>

            <td class="arbol-entregables__col-acciones">
              <button
                type="button"
                class="arbol-entregables__btn-padre arbol-entregables__btn-padre--curso"
                title="Ver consolidación y cálculo general del curso"
                @click="emit('verCalculoCurso')"
              >
                <Calculator :size="15" aria-hidden="true" />
                <span>Ver cálculo del curso</span>
              </button>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>

<style scoped>
.arbol-entregables {
  display: grid;
  gap: var(--espacio-md);
}

.arbol-entregables__tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #ffffff;
}

.arbol-entregables__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}

.arbol-entregables__tabla th {
  padding: 12px 14px;
  background: #f8fafc;
  border-bottom: 2px solid var(--color-borde);
  font-weight: 700;
  color: #1e293b;
  white-space: nowrap;
}

.arbol-entregables__fila td {
  padding: 12px 14px;
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.arbol-entregables__fila--padre {
  background: #f8fafc;
  font-weight: 600;
}

.arbol-entregables__fila--padre:hover {
  background: #f1f5f9;
}

.arbol-entregables__fila--hoja {
  background: #ffffff;
}

.arbol-entregables__fila--hijo {
  background: #fafbfc;
}

.arbol-entregables__fila--hijo:hover {
  background: #f1f5f9;
}

.arbol-entregables__fila--raiz:hover {
  background: #fdfdfe;
}

.arbol-entregables__celda-nombre {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 240px;
}

.arbol-entregables__celda-nombre--hijo {
  padding-left: 18px;
}

.arbol-entregables__btn-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--color-borde);
  border-radius: 4px;
  background: #ffffff;
  color: #475569;
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
}

.arbol-entregables__btn-toggle:hover {
  background: var(--color-primario-suave);
  border-color: var(--color-primario);
  color: var(--color-primario);
}

.arbol-entregables__espacio-toggle {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
}

.arbol-entregables__guia-arbol {
  color: #94a3b8;
  font-family: monospace;
  font-size: 14px;
  flex-shrink: 0;
}

.arbol-entregables__icono {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  flex-shrink: 0;
}

.arbol-entregables__icono--padre {
  background: var(--color-primario-suave);
  color: var(--color-primario);
}

.arbol-entregables__icono--hoja {
  background: #f1f5f9;
  color: #64748b;
}

.arbol-entregables__textos {
  display: grid;
  gap: 2px;
}

.arbol-entregables__titulo-padre {
  margin: 0;
  font-size: 14px;
  color: #0f172a;
}

.arbol-entregables__titulo-hoja {
  display: block;
  font-size: 13.5px;
  color: #1e293b;
}

.arbol-entregables__titulo-hoja--raiz {
  font-weight: 600;
  color: #0f172a;
}

.arbol-entregables__subtexto {
  display: block;
  font-size: 11px;
  color: var(--color-texto-secundario);
  font-weight: normal;
}

.arbol-entregables__badge {
  display: inline-block;
  padding: 3px 9px;
  border-radius: var(--radio-pildora);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.arbol-entregables__badge--padre {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.arbol-entregables__badge--hoja {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.arbol-entregables__peso-texto {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  white-space: nowrap;
}

.arbol-entregables__peso-texto strong {
  color: #0f172a;
}

.arbol-entregables__peso-texto small {
  color: var(--color-texto-secundario);
}

.arbol-entregables__tag-competencia {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 200px;
  padding: 3px 8px;
  border-radius: var(--radio-pildora);
  background: #f0fdf4;
  color: #15803d;
  font-size: 11.5px;
  font-weight: 600;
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
  gap: 6px;
  padding: 3px 9px;
  border-radius: var(--radio-pildora);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.arbol-entregables__punto-estado {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.arbol-entregables__badge-estado--exito {
  background: #dcfce7;
  color: #15803d;
}

.arbol-entregables__badge-estado--exito .arbol-entregables__punto-estado {
  background: #16a34a;
}

.arbol-entregables__badge-estado--en-curso {
  background: #fef3c7;
  color: #b45309;
}

.arbol-entregables__badge-estado--en-curso .arbol-entregables__punto-estado {
  background: #d97706;
}

.arbol-entregables__badge-estado--pendiente {
  background: #f1f5f9;
  color: #64748b;
}

.arbol-entregables__badge-estado--pendiente .arbol-entregables__punto-estado {
  background: #94a3b8;
}

.arbol-entregables__badge-estado--neutro {
  background: #f1f5f9;
  color: #94a3b8;
}

.arbol-entregables__avance-box {
  display: grid;
  gap: 4px;
  min-width: 140px;
}

.arbol-entregables__avance-datos {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--color-texto-secundario);
}

.arbol-entregables__barra {
  height: 6px;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
}

.arbol-entregables__barra span {
  display: block;
  height: 100%;
  background: var(--color-primario);
  transition: width 0.3s ease;
}

.arbol-entregables__btn-padre {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid #bfdbfe;
  border-radius: var(--radio);
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.arbol-entregables__btn-padre:hover {
  background: #dbeafe;
  border-color: #93c5fd;
}

.arbol-entregables__fila--curso {
  background: #f8fafc;
  border-top: 2px solid var(--color-borde);
  font-weight: 700;
}

.arbol-entregables__icono--curso {
  background: #ede9fe;
  color: #7c3aed;
}

.arbol-entregables__titulo-curso {
  margin: 0;
  font-size: 14px;
  color: #0f172a;
}

.arbol-entregables__badge--curso {
  background: #ede9fe;
  color: #6d28d9;
  border: 1px solid #ddd6fe;
}

.arbol-entregables__btn-padre--curso {
  background: #f5f3ff;
  border-color: #ddd6fe;
  color: #6d28d9;
}

.arbol-entregables__btn-padre--curso:hover {
  background: #ede9fe;
  border-color: #c4b5fd;
}

.texto-apagado {
  color: #94a3b8;
  font-style: italic;
  font-size: 12px;
}
</style>
