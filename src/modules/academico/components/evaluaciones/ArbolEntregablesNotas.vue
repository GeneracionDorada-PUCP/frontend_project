<script setup lang="ts">
import { computed } from 'vue';
import {
  Award,
  Calculator,
  Eye,
  FileText,
  FolderOpen,
  SquarePen,
} from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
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
  grupos: GrupoEntregables[];
  hojas: HojaCursoNotas[];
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

const pesosGrupos = computed(() =>
  props.grupos.map((g) => g.peso ?? 0),
);

function pesoGrupoPorcentaje(peso: number | null): number {
  if (peso === null) {
    return 0;
  }
  return porcentajePeso(peso, pesosGrupos.value);
}

function pesoHojaPorcentaje(hoja: HojaCursoNotas, grupo: GrupoEntregables): number {
  return porcentajePeso(
    hoja.pesoComponente,
    grupo.hojas.map((h) => h.pesoComponente),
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

function handleVerCalculoPadre(grupo: GrupoEntregables): void {
  emit(
    'verCalculoPadre',
    {
      id: grupo.id,
      titulo: grupo.titulo,
      peso: grupo.peso ?? 0,
      competenciaNombre: grupo.hojas[0]?.competencia?.nombre ?? null,
      nivel: 1,
    },
    grupo.hojas,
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
            <th scope="col" class="arbol-entregables__col-peso">Ponderación</th>
            <th scope="col" class="arbol-entregables__col-competencia">Competencia Asociada</th>
            <th scope="col" class="arbol-entregables__col-estado">Estado Evaluación</th>
            <th scope="col" class="arbol-entregables__col-avance">Avance Notas</th>
            <th scope="col" class="arbol-entregables__col-acciones">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="grupo in grupos" :key="grupo.id">
            <!-- Fila del Entregable Padre (Unidad / Agrupador) -->
            <tr class="arbol-entregables__fila arbol-entregables__fila--padre grupo">
              <td class="arbol-entregables__col-estructura">
                <div class="arbol-entregables__celda-nombre">
                  <span class="arbol-entregables__icono arbol-entregables__icono--padre">
                    <FolderOpen :size="18" aria-hidden="true" />
                  </span>
                  <div>
                    <h4 class="arbol-entregables__titulo-padre">{{ grupo.titulo }}</h4>
                    <small class="arbol-entregables__subtexto">
                      {{ grupo.hojas.length }}
                      {{ grupo.hojas.length === 1 ? 'hoja evaluable' : 'hojas evaluables' }}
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
                <span v-if="grupo.peso !== null" class="arbol-entregables__peso-texto">
                  <strong>{{ grupo.peso }} pts</strong>
                  <small>({{ pesoGrupoPorcentaje(grupo.peso) }}%)</small>
                </span>
                <span v-else class="texto-apagado">—</span>
              </td>

              <td class="arbol-entregables__col-competencia">
                <span
                  v-if="grupo.hojas[0]?.competencia"
                  class="arbol-entregables__tag-competencia"
                  :title="grupo.hojas[0].competencia.nombre"
                >
                  <Award :size="13" aria-hidden="true" />
                  {{ grupo.hojas[0].competencia.nombre }}
                </span>
                <span v-else class="texto-apagado">Sin competencia directa</span>
              </td>

              <td class="arbol-entregables__col-estado">
                <span
                  class="arbol-entregables__badge-estado"
                  :class="`arbol-entregables__badge-estado--${estadoEvaluacion(grupo.calificados, grupo.total).clase}`"
                >
                  <span class="arbol-entregables__punto-estado" aria-hidden="true" />
                  {{ estadoEvaluacion(grupo.calificados, grupo.total).texto }}
                </span>
              </td>

              <td class="arbol-entregables__col-avance">
                <div class="arbol-entregables__avance-box">
                  <div class="arbol-entregables__avance-datos">
                    <span>{{ grupo.calificados }} de {{ grupo.total }} calificados</span>
                    <strong>{{ grupo.porcentaje }}%</strong>
                  </div>
                  <div class="arbol-entregables__barra" aria-hidden="true">
                    <span :style="{ width: `${grupo.porcentaje}%` }" />
                  </div>
                </div>
              </td>

              <td class="arbol-entregables__col-acciones">
                <button
                  type="button"
                  class="arbol-entregables__btn-padre"
                  :title="`Ver cálculo consolidado del padre: ${grupo.titulo}`"
                  @click="handleVerCalculoPadre(grupo)"
                >
                  <Calculator :size="15" aria-hidden="true" />
                  <span>Ver cálculo del padre</span>
                </button>
              </td>
            </tr>

            <!-- Filas de las Hojas Terminales descendientes -->
            <tr
              v-for="hoja in grupo.hojas"
              :key="hoja.id"
              class="arbol-entregables__fila arbol-entregables__fila--hoja hoja"
            >
              <td class="arbol-entregables__col-estructura">
                <div class="arbol-entregables__celda-nombre arbol-entregables__celda-nombre--hoja">
                  <span class="arbol-entregables__guia-arbol" aria-hidden="true">└─</span>
                  <span class="arbol-entregables__icono arbol-entregables__icono--hoja">
                    <FileText :size="16" aria-hidden="true" />
                  </span>
                  <div>
                    <span class="arbol-entregables__titulo-hoja">{{ hoja.titulo }}</span>
                    <small v-if="hoja.descripcion" class="arbol-entregables__subtexto">
                      {{ hoja.descripcion }}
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
                  <strong>{{ hoja.pesoComponente }} pts</strong>
                  <small>({{ pesoHojaPorcentaje(hoja, grupo) }}%)</small>
                </span>
              </td>

              <td class="arbol-entregables__col-competencia">
                <span
                  v-if="hoja.competencia"
                  class="arbol-entregables__tag-competencia"
                  :title="hoja.competencia.nombre"
                >
                  <Award :size="13" aria-hidden="true" />
                  {{ hoja.competencia.nombre }}
                </span>
                <span v-else class="texto-apagado">Sin competencia directa</span>
              </td>

              <td class="arbol-entregables__col-estado">
                <span
                  class="arbol-entregables__badge-estado"
                  :class="`arbol-entregables__badge-estado--${estadoEvaluacion(hoja.calificados, hoja.total).clase}`"
                >
                  <span class="arbol-entregables__punto-estado" aria-hidden="true" />
                  {{ estadoEvaluacion(hoja.calificados, hoja.total).texto }}
                </span>
              </td>

              <td class="arbol-entregables__col-avance">
                <div class="arbol-entregables__avance-box">
                  <div class="arbol-entregables__avance-datos">
                    <span>{{ hoja.calificados }} de {{ hoja.total }} calificados</span>
                    <strong
                      >{{ hoja.total ? Math.floor((hoja.calificados * 100) / hoja.total) : 0 }}%</strong
                    >
                  </div>
                  <div class="arbol-entregables__barra" aria-hidden="true">
                    <span
                      :style="{
                        width: `${hoja.total ? Math.floor((hoja.calificados * 100) / hoja.total) : 0}%`,
                      }"
                    />
                  </div>
                </div>
              </td>

              <td class="arbol-entregables__col-acciones">
                <BaseBoton
                  tamano="pequeno"
                  :variante="cursoEditable && hoja.estado !== 'CERRADO' ? 'primario' : 'secundario'"
                  :icono="cursoEditable && hoja.estado !== 'CERRADO' ? SquarePen : Eye"
                  @click="emit('abrirHoja', hoja.id)"
                >
                  {{ cursoEditable && hoja.estado !== 'CERRADO' ? 'Registrar notas' : 'Consultar notas' }}
                </BaseBoton>
              </td>
            </tr>
          </template>
        </tbody>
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

.arbol-entregables__fila--hoja {
  background: #ffffff;
}

.arbol-entregables__fila--hoja:hover {
  background: #fdfdfe;
}

.arbol-entregables__celda-nombre {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 220px;
}

.arbol-entregables__celda-nombre--hoja {
  padding-left: 20px;
}

.arbol-entregables__guia-arbol {
  color: #94a3b8;
  font-family: monospace;
  font-size: 14px;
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

.arbol-entregables__titulo-padre {
  display: block;
  font-size: 14px;
  color: #0f172a;
}

.arbol-entregables__titulo-hoja {
  display: block;
  font-size: 13.5px;
  color: #1e293b;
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

.texto-apagado {
  color: #94a3b8;
  font-style: italic;
  font-size: 12px;
}
</style>
