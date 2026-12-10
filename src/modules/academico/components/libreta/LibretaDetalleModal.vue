<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderOpen,
  Layers,
} from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type {
  EstadoCeldaLibreta,
  HojaLibreta,
  SeccionDetalleLibreta,
  UnidadLibreta,
} from '../../types/LibretaNotas';
import { formatearFecha, porcentajePeso } from '../../utils/periodosEtiquetas';
import LibretaCelda from './LibretaCelda.vue';
import { etiquetaCompetencias, etiquetaCompetenciasGrupo } from '../../utils/competenciasEntregable';

interface Props {
  titulo: string;
  descripcion: string;
  secciones?: SeccionDetalleLibreta[];
  unidades?: UnidadLibreta[];
  periodoEtiqueta?: string;
}

const props = withDefaults(defineProps<Props>(), {
  secciones: () => [],
  unidades: () => [],
  periodoEtiqueta: undefined,
});

const abierto = defineModel<boolean>({ default: false });

/** IDs de entregables agrupadores / padres expandidos */
const expandidos = ref<Set<string>>(new Set());

interface NodoArbolLibreta {
  esPadre: boolean;
  id: string;
  titulo: string;
  descripcion?: string | null;
  peso: number | null;
  pesoPorcentaje: number;
  competencia?: { id: string; nombre: string } | null;
  fechaLimite?: string | null;
  resultado?: string | null;
  estadoResultado?: EstadoCeldaLibreta;
  hijos?: HojaLibreta[];
  subunidades?: UnidadLibreta[];
  nivel?: number;
}

/**
 * Normaliza las unidades del curso para presentar el Árbol de Entregables del Bimestre:
 * - Los entregables raíz sin padre se muestran directamente como hojas de Nivel 1.
 * - Los entregables agrupadores o unidades se muestran como carpetas desplegables de Nivel 1.
 * - Nunca se muestra un encabezado artificial de 'Entregables sin unidad'.
 */
const elementosArbol = computed<NodoArbolLibreta[]>(() => {
  if (!props.unidades || props.unidades.length === 0) {
    return [];
  }
  const lista: NodoArbolLibreta[] = [];

  for (const u of props.unidades) {
    if (u.id === null) {
      // Hojas directas en la raíz del curso
      for (const h of u.hojas) {
        lista.push({
          esPadre: false,
          id: h.id,
          titulo: h.titulo,
          descripcion: h.descripcion,
          peso: h.pesoComponente,
          pesoPorcentaje: 0,
          competencia: etiquetaCompetencias(h),
          fechaLimite: h.fechaLimite,
          resultado: h.resultado,
          estadoResultado: h.estadoResultado,
        });
      }
    } else {
      // Entregable padre (agrupador de Nivel 1)
      lista.push({
        esPadre: true,
        id: u.id,
        titulo: u.titulo,
        descripcion: u.descripcion,
        peso: u.pesoComponente,
        pesoPorcentaje: 0,
        resultado: u.resultado,
        hijos: u.hojas,
        subunidades: u.subunidades,
      });
    }
  }

  // Ponderación porcentual sobre la suma de pesos directos del curso
  const pesos = lista.map((i) => i.peso ?? 1);
  for (const item of lista) {
    item.pesoPorcentaje = porcentajePeso(item.peso ?? 1, pesos);
  }

  return lista;
});

// Inicializar todos los padres expandidos por defecto
watch(
  elementosArbol,
  (nodos) => {
    const nuevos = new Set<string>();
    const registrarPadres = (nodosNivel: NodoArbolLibreta[]) => {
      for (const n of nodosNivel) {
        if (!n.esPadre) {continue;}
        nuevos.add(n.id);
        registrarPadres(
          (n.subunidades ?? []).map((sub) => ({
            esPadre: true,
            id: sub.id ?? sub.titulo,
            titulo: sub.titulo,
            peso: sub.pesoComponente,
            pesoPorcentaje: 0,
            resultado: sub.resultado,
            hijos: sub.hojas,
            subunidades: sub.subunidades,
          })),
        );
      }
    };
    registrarPadres(nodos);
    expandidos.value = nuevos;
  },
  { immediate: true },
);

function togglePadre(id: string): void {
  const s = new Set(expandidos.value);
  if (s.has(id)) {
    s.delete(id);
  } else {
    s.add(id);
  }
  expandidos.value = s;
}

function contarHojasUnidad(unidad: UnidadLibreta): number {
  return unidad.hojas.length + (unidad.subunidades ?? []).reduce((total, sub) => total + contarHojasUnidad(sub), 0);
}

function contarHojas(nodo: NodoArbolLibreta): number {
  return (
    (nodo.hijos?.length ?? 0) +
    (nodo.subunidades ?? []).reduce((total, sub) => total + contarHojasUnidad(sub), 0)
  );
}

/** Aplana solo la parte expandida del árbol, conservando el nivel visual de cada nodo. */
const filasArbol = computed<NodoArbolLibreta[]>(() => {
  const filas: NodoArbolLibreta[] = [];

  const agregar = (nodo: NodoArbolLibreta, nivel: number, pesosHermanos?: number[]) => {
    filas.push({
      ...nodo,
      nivel,
      pesoPorcentaje:
        pesosHermanos && nodo.peso !== null
          ? porcentajePeso(nodo.peso, pesosHermanos)
          : nodo.pesoPorcentaje,
    });
    if (!nodo.esPadre || !expandidos.value.has(nodo.id)) {return;}

    const pesosDirectos = [
      ...(nodo.hijos ?? []).map((hoja) => hoja.pesoComponente),
      ...(nodo.subunidades ?? []).map((sub) => sub.pesoComponente ?? 1),
    ];

    for (const hoja of nodo.hijos ?? []) {
      filas.push({
        esPadre: false,
        id: hoja.id,
        titulo: hoja.titulo,
        descripcion: hoja.descripcion,
        peso: hoja.pesoComponente,
        pesoPorcentaje: porcentajePeso(hoja.pesoComponente, pesosDirectos),
        competencia: etiquetaCompetencias(hoja),
        fechaLimite: hoja.fechaLimite,
        resultado: hoja.resultado,
        estadoResultado: hoja.estadoResultado,
        nivel: nivel + 1,
      });
    }

    for (const sub of nodo.subunidades ?? []) {
      agregar(
        {
          esPadre: true,
          id: sub.id ?? sub.titulo,
          titulo: sub.titulo,
          descripcion: sub.descripcion,
          peso: sub.pesoComponente,
          pesoPorcentaje: 0,
          resultado: sub.resultado,
          hijos: sub.hojas,
          subunidades: sub.subunidades,
        },
        nivel + 1,
        pesosDirectos,
      );
    }
  };

  for (const nodo of elementosArbol.value) {agregar(nodo, 0);}
  return filas;
});
</script>

<template>
  <BaseModal v-model="abierto" :titulo="titulo" tamano="amplio">
    <div class="detalle">
      <div class="detalle__cabecera-info">
        <p class="detalle__descripcion">{{ descripcion }}</p>
        <span v-if="periodoEtiqueta" class="detalle__periodo-badge">
          <Calendar :size="14" aria-hidden="true" />
          {{ periodoEtiqueta }}
        </span>
      </div>

      <slot name="filtros" />

      <!-- CASO 1: ÁRBOL DE ENTREGABLES DEL BIMESTRE (Para Cursos) -->
      <div v-if="elementosArbol.length > 0" class="arbol-libreta">
        <div class="arbol-libreta__cabecera">
          <span class="arbol-libreta__th arbol-libreta__th--estructura">Entregable / Estructura</span>
          <span class="arbol-libreta__th arbol-libreta__th--peso">Ponderación Curso</span>
          <span class="arbol-libreta__th arbol-libreta__th--comp">Competencia Asociada</span>
          <span class="arbol-libreta__th arbol-libreta__th--nota">Calificación</span>
        </div>

        <div class="arbol-libreta__filas">
          <template v-for="item in filasArbol" :key="item.id">
            <!-- PADRE: carpeta expandible en cualquier nivel -->
            <template v-if="item.esPadre">
              <div class="arbol-fila arbol-fila--padre">
                <div
                  class="arbol-fila__col-estructura"
                  :style="{ paddingLeft: `${(item.nivel ?? 0) * 22}px` }"
                >
                  <button
                    type="button"
                    class="arbol-fila__btn-toggle"
                    :aria-expanded="expandidos.has(item.id)"
                    :title="expandidos.has(item.id) ? 'Colapsar entregable' : 'Expandir entregable'"
                    @click="togglePadre(item.id)"
                  >
                    <ChevronDown v-if="expandidos.has(item.id)" :size="16" aria-hidden="true" />
                    <ChevronRight v-else :size="16" aria-hidden="true" />
                  </button>
                  <span class="arbol-fila__icono arbol-fila__icono--padre">
                    <FolderOpen :size="18" aria-hidden="true" />
                  </span>
                  <div class="arbol-fila__textos">
                    <strong class="arbol-fila__titulo-padre">{{ item.titulo }}</strong>
                    <small class="arbol-fila__subtexto">
                      {{ contarHojas(item) }}
                      {{ contarHojas(item) === 1 ? 'hoja evaluable' : 'hojas evaluables' }}
                    </small>
                  </div>
                </div>

                <div class="arbol-fila__col-peso">
                  <strong>{{ item.peso !== null ? `${item.peso} pts` : '—' }}</strong>
                  <small>({{ item.pesoPorcentaje }}% del curso)</small>
                </div>

                <div class="arbol-fila__col-comp">
                  <span
                    v-if="etiquetaCompetenciasGrupo(item.hijos)"
                    class="arbol-fila__tag-comp"
                    :title="etiquetaCompetenciasGrupo(item.hijos) ?? undefined"
                  >
                    <Award :size="12" aria-hidden="true" />
                    {{ etiquetaCompetenciasGrupo(item.hijos) }}
                  </span>
                  <span v-else class="texto-apagado">—</span>
                </div>

                <div class="arbol-fila__col-nota">
                  <span v-if="item.resultado" class="arbol-fila__nota-padre">
                    NOTA: <strong>{{ item.resultado }}</strong>
                  </span>
                  <span v-else class="texto-apagado">—</span>
                </div>
              </div>

            </template>

            <!-- HOJA: puede estar en la raíz o en cualquier nivel descendiente -->
            <div v-else class="arbol-fila" :class="item.nivel ? 'arbol-fila--hijo' : 'arbol-fila--raiz'">
              <div
                class="arbol-fila__col-estructura"
                :class="{ 'arbol-fila__col-estructura--hijo': item.nivel }"
                :style="{ paddingLeft: `${(item.nivel ?? 0) * 22}px` }"
              >
                <span v-if="item.nivel" class="arbol-fila__guia-arbol" aria-hidden="true">└─</span>
                <span v-else class="arbol-fila__espacio-toggle" aria-hidden="true" />
                <span class="arbol-fila__icono arbol-fila__icono--hoja">
                  <FileText :size="18" aria-hidden="true" />
                </span>
                <div class="arbol-fila__textos">
                  <strong class="arbol-fila__titulo-hoja" :class="{ 'arbol-fila__titulo-hoja--raiz': !item.nivel }">
                    {{ item.titulo }}
                  </strong>
                  <small v-if="item.descripcion" class="arbol-fila__subtexto">
                    {{ item.descripcion }}
                  </small>
                </div>
              </div>

              <div class="arbol-fila__col-peso">
                <strong>{{ item.peso !== null ? `${item.peso} pts` : '—' }}</strong>
                <small>({{ item.pesoPorcentaje }}% del curso)</small>
              </div>

              <div class="arbol-fila__col-comp">
                <span
                  v-if="item.competencia"
                  class="arbol-fila__tag-comp"
                  :title="item.competencia.nombre"
                >
                  <Award :size="12" aria-hidden="true" />
                  {{ item.competencia.nombre }}
                </span>
                <span v-else class="texto-apagado">Sin competencia directa</span>
              </div>

              <div class="arbol-fila__col-nota">
                <LibretaCelda :estado="item.estadoResultado!" :resultado="item.resultado" />
                <template v-if="item.estadoResultado === 'VACIO'">—</template>
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- CASO 2: SECCIONES DE COMPETENCIA (Para Desglose por Competencia) -->
      <template v-else-if="secciones.length > 0">
        <section v-for="seccion in secciones" :key="seccion.id" class="detalle__seccion">
          <header class="detalle__seccion-header">
            <div class="detalle__seccion-titulos">
              <div class="detalle__seccion-tag">
                <BookOpen :size="15" aria-hidden="true" />
                <h4>{{ seccion.titulo }}</h4>
              </div>
              <p v-if="seccion.subtitulo" class="detalle__seccion-sub">{{ seccion.subtitulo }}</p>
            </div>
            <div v-if="seccion.resultado" class="detalle__seccion-calif">
              <span class="detalle__calif-label">CALIFICACIÓN</span>
              <strong class="detalle__calif-valor">{{ seccion.resultado }}</strong>
            </div>
          </header>

          <ul class="detalle__hojas-lista">
            <li v-for="hoja in seccion.hojas" :key="hoja.id" class="detalle__hoja-card">
              <div class="detalle__hoja-icono">
                <FileText :size="18" aria-hidden="true" />
              </div>

              <div class="detalle__hoja-cuerpo">
                <div class="detalle__hoja-header">
                  <strong class="detalle__hoja-titulo">{{ hoja.titulo }}</strong>
                  <span v-if="hoja.unidad" class="detalle__hoja-unidad-badge">
                    <Layers :size="12" aria-hidden="true" />
                    {{ hoja.unidad }}
                  </span>
                </div>

                <p v-if="hoja.descripcion" class="detalle__hoja-desc">
                  {{ hoja.descripcion }}
                </p>

                <div class="detalle__hoja-chips">
                  <span class="detalle__chip">Peso: {{ hoja.pesoComponente }}</span>
                  <span class="detalle__chip-sep">·</span>
                  <span class="detalle__chip">
                    Aporte:
                    <strong>
                      {{
                        porcentajePeso(
                          hoja.pesoComponente,
                          seccion.hojas.map((item) => item.pesoComponente),
                        )
                      }}%
                    </strong>
                  </span>
                  <span class="detalle__chip-sep">·</span>
                  <span class="detalle__chip">
                    Fecha límite:
                    {{ hoja.fechaLimite ? formatearFecha(hoja.fechaLimite) : 'Sin fecha límite' }}
                  </span>
                </div>
              </div>

              <div class="detalle__hoja-nota">
                <LibretaCelda :estado="hoja.estadoResultado" :resultado="hoja.resultado" />
                <template v-if="hoja.estadoResultado === 'VACIO'">—</template>
              </div>
            </li>
          </ul>
        </section>
      </template>

      <!-- Estado vacío cuando no hay ni árbol ni secciones -->
      <div v-else class="detalle__vacio-box">
        <FileText :size="32" class="detalle__vacio-icono" aria-hidden="true" />
        <p class="detalle__vacio-texto">No hay entregables evaluables para mostrar.</p>
      </div>
    </div>

    <template #pie>
      <BaseBoton variante="cancelar" data-autofocus @click="abierto = false">Cerrar</BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.detalle {
  display: grid;
  gap: var(--espacio-md);
}

.detalle__cabecera-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
}

.detalle__descripcion {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}

.detalle__periodo-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: var(--color-primario-10);
  color: var(--color-primario);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}

/* ÁRBOL DE ENTREGABLES DEL BIMESTRE */
.arbol-libreta {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  overflow: hidden;
}

.arbol-libreta__cabecera {
  display: grid;
  grid-template-columns: 2fr 130px 180px 110px;
  gap: var(--espacio-sm);
  padding: 10px 14px;
  background: var(--color-superficie-neutra);
  border-bottom: 1px solid var(--color-borde);
}

.arbol-libreta__th {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto-secundario);
}

.arbol-libreta__th--peso,
.arbol-libreta__th--nota {
  text-align: center;
}

.arbol-libreta__filas {
  display: grid;
}

.arbol-fila {
  display: grid;
  grid-template-columns: 2fr 130px 180px 110px;
  gap: var(--espacio-sm);
  align-items: center;
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-borde);
  transition: background 0.12s ease;
}

.arbol-fila:last-child {
  border-bottom: 0;
}

.arbol-fila:hover {
  background: var(--color-fondo);
}

.arbol-fila--padre {
  background: var(--color-superficie);
  font-weight: var(--peso-enfasis);
}

.arbol-fila--hijo {
  background: var(--color-fondo);
}

.arbol-fila--raiz {
  background: var(--color-superficie);
}

.arbol-fila__col-estructura {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.arbol-fila__col-estructura--hijo {
  padding-left: 20px;
}

.arbol-fila__btn-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  color: var(--color-texto-secundario);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.arbol-fila__btn-toggle:hover {
  background: var(--color-superficie-neutra);
  border-color: var(--color-texto-secundario);
}

.arbol-fila__espacio-toggle {
  width: 24px;
  flex-shrink: 0;
}

.arbol-fila__guia-arbol {
  color: var(--color-deshabilitado-texto);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  margin-right: 2px;
}

.arbol-fila__icono {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: var(--radio-sm);
  flex-shrink: 0;
}

.arbol-fila__icono--padre {
  background: var(--color-primario-10);
  color: var(--color-primario);
}

.arbol-fila__icono--hoja {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}

.arbol-fila__textos {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.arbol-fila__titulo-padre {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  margin: 0;
}

.arbol-fila__titulo-hoja {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
}

.arbol-fila__titulo-hoja--raiz {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
}

.arbol-fila__subtexto {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.arbol-fila__col-peso {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: var(--fuente-secundario);
}

.arbol-fila__col-peso strong {
  color: var(--color-texto);
}

.arbol-fila__col-peso small {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.arbol-fila__col-comp {
  min-width: 0;
}

.arbol-fila__tag-comp {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 2px 8px;
  background: var(--color-fondo);
  color: var(--color-texto);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.arbol-fila__col-nota {
  display: flex;
  align-items: center;
  justify-content: center;
}

.arbol-fila__nota-padre {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
  background: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  padding: 3px 8px;
  border-radius: var(--radio-sm);
}

.arbol-fila__nota-padre strong {
  font-size: var(--fuente-secundario);
}

.texto-apagado {
  color: var(--color-deshabilitado-texto);
  font-size: var(--fuente-pequeno);
}

/* SECCIONES DE COMPETENCIA */
.detalle__seccion {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  overflow: hidden;
}

.detalle__seccion-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  background: var(--color-fondo);
  border-bottom: 1px solid var(--color-borde);
}

.detalle__seccion-titulos {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detalle__seccion-tag {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-primario);
}

.detalle__seccion-tag h4 {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
}

.detalle__seccion-sub {
  margin: 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__seccion-calif {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.detalle__calif-label {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto-secundario);
}

.detalle__calif-valor {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.detalle__hojas-lista {
  display: grid;
  gap: var(--espacio-xs);
  margin: 0;
  padding: var(--espacio-sm);
  list-style: none;
}

.detalle__hoja-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-sm) var(--espacio-md);
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  transition: all 0.15s ease;
}

.detalle__hoja-card:hover {
  border-color: var(--color-borde-campo);
  background: var(--color-fondo);
}

.detalle__hoja-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radio-md);
  background: var(--color-superficie-neutra);
  color: var(--color-primario);
  flex-shrink: 0;
}

.detalle__hoja-cuerpo {
  flex: 1 1 240px;
  min-width: 0;
}

.detalle__hoja-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detalle__hoja-titulo {
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.detalle__hoja-unidad-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
}

.detalle__hoja-desc {
  margin: 3px 0 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__hoja-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 4px;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__chip-sep {
  color: var(--color-deshabilitado-texto);
}

.detalle__hoja-nota {
  min-width: 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  background: var(--color-fondo);
}

.detalle__vacio-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xl);
  text-align: center;
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-fondo);
}

.detalle__vacio-icono {
  color: var(--color-deshabilitado-texto);
  margin-bottom: var(--espacio-sm);
}

.detalle__vacio-texto {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
</style>
