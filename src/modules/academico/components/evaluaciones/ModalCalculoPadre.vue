<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AlertCircle,
  Award,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Info,
  Search,
  ShieldCheck,
  Users,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { calificacionesService } from '../../services/calificacionesService';
import type {
  ColumnaHijoPadre,
  EstudianteConsolidacionPadre,
  NotaHijoEstudiante,
} from '../../types/CalculoPadre';
import type { HojaCursoNotas } from '../../types/EvaluacionesNotas';
import { consolidarEstudiantePadre } from '../../utils/calculoPadre';
import { porcentajePeso } from '../../utils/periodosEtiquetas';

interface PadreInfo {
  id: string;
  titulo: string;
  descripcion?: string | null;
  peso: number;
  competenciaNombre?: string | null;
  nivel?: number;
}

interface Props {
  padre: PadreInfo | null;
  hijos: HojaCursoNotas[];
  asignacionCursoId: string;
  periodoAcademicoId: string;
  tipoRegistro?: 'CUANTITATIVO' | 'CUALITATIVO';
}

const props = withDefaults(defineProps<Props>(), {
  tipoRegistro: 'CUANTITATIVO',
});

const abierto = defineModel<boolean>('abierto', { default: false });

const cargando = ref(false);
const error = ref<string | null>(null);
const filtro = ref('');
const estudiantesConsolidados = ref<EstudianteConsolidacionPadre[]>([]);
const filasDesplegadas = ref<Set<string>>(new Set());

const columnasHijos = computed<ColumnaHijoPadre[]>(() => {
  const pesos = props.hijos.map((h) => h.pesoComponente);
  return props.hijos.map((h) => ({
    id: h.id,
    titulo: h.titulo,
    peso: h.pesoComponente,
    pesoPorcentaje: porcentajePeso(h.pesoComponente, pesos),
    competenciaNombre: h.competencia?.nombre ?? null,
  }));
});

const estudiantesFiltrados = computed(() => {
  const busqueda = filtro.value.trim().toLowerCase();
  if (!busqueda) {
    return estudiantesConsolidados.value;
  }
  return estudiantesConsolidados.value.filter(
    (est) =>
      est.nombre.toLowerCase().includes(busqueda) || est.codigo.toLowerCase().includes(busqueda),
  );
});

const resumenEstadistico = computed(() => {
  const total = estudiantesConsolidados.value.length;
  const completos = estudiantesConsolidados.value.filter((e) => e.estado === 'COMPLETO').length;
  const pendientes = estudiantesConsolidados.value.filter((e) => e.estado === 'PENDIENTE').length;
  const exonerados = estudiantesConsolidados.value.filter((e) => e.estado === 'EXONERADO').length;
  return { total, completos, pendientes, exonerados };
});

function toggleDesglose(matriculaId: string): void {
  const nuevo = new Set(filasDesplegadas.value);
  if (nuevo.has(matriculaId)) {
    nuevo.delete(matriculaId);
  } else {
    nuevo.add(matriculaId);
  }
  filasDesplegadas.value = nuevo;
}

function toggleTodosDesgloses(): void {
  if (filasDesplegadas.value.size === estudiantesFiltrados.value.length) {
    filasDesplegadas.value = new Set();
  } else {
    filasDesplegadas.value = new Set(estudiantesFiltrados.value.map((e) => e.matriculaId));
  }
}

async function cargarConsolidacion(): Promise<void> {
  if (!props.padre || props.hijos.length === 0) {
    estudiantesConsolidados.value = [];
    filasDesplegadas.value.clear();
    return;
  }

  cargando.value = true;
  error.value = null;

  try {
    // Consultar el detalle de calificaciones de cada hoja hija
    const detallesHojas = await Promise.all(
      props.hijos.map(async (hoja) => {
        try {
          const detalle = await calificacionesService.obtener(hoja.id);
          return { hoja, detalle };
        } catch {
          return { hoja, detalle: null };
        }
      }),
    );

    // Mapear estudiantes por matrícula
    const mapaEstudiantes = new Map<
      string,
      {
        matriculaId: string;
        codigo: string;
        nombre: string;
        notas: Record<string, NotaHijoEstudiante>;
      }
    >();

    const pesosHojas = props.hijos.map((h) => h.pesoComponente);

    for (const { hoja, detalle } of detallesHojas) {
      if (!detalle) {
        continue;
      }
      for (const est of detalle.estudiantes) {
        const existente = mapaEstudiantes.get(est.matriculaId) ?? {
          matriculaId: est.matriculaId,
          codigo: est.codigo,
          nombre: est.nombre,
          notas: {},
        };

        const esExonerado =
          est.coberturaExoneracion === 'APLICA' || est.estado === 'EXONERADO';

        existente.notas[hoja.id] = {
          hojaId: hoja.id,
          hojaTitulo: hoja.titulo,
          peso: hoja.pesoComponente,
          pesoRelativo: porcentajePeso(hoja.pesoComponente, pesosHojas),
          nota: est.nota,
          nivel: est.nivel,
          exonerado: esExonerado,
          motivoExoneracion: est.motivoExoneracion ?? null,
        };

        mapaEstudiantes.set(est.matriculaId, existente);
      }
    }

    // Calcular resultado consolidado por cada matrícula
    const listaConsolidada: EstudianteConsolidacionPadre[] = [];
    for (const item of mapaEstudiantes.values()) {
      const calculo = consolidarEstudiantePadre(
        { matriculaId: item.matriculaId, codigo: item.codigo, nombre: item.nombre },
        item.notas,
        props.tipoRegistro,
      );
      listaConsolidada.push(calculo);
    }

    // Ordenar alfabéticamente por nombre
    listaConsolidada.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    estudiantesConsolidados.value = listaConsolidada;
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Ocurrió un error al cargar la consolidación de notas.';
  } finally {
    cargando.value = false;
  }
}

watch(
  () => [abierto.value, props.padre?.id],
  ([nuevoAbierto]) => {
    if (nuevoAbierto) {
      void cargarConsolidacion();
    }
  },
  { immediate: true },
);
</script>

<template>
  <BaseModal
    v-model="abierto"
    :titulo="`Consolidación de Entregable Padre: ${padre?.titulo ?? 'Padre'}`"
    tamano="amplio"
  >
    <div class="calculo-padre">
      <!-- Encabezado contextual -->
      <header class="calculo-padre__cabecera">
        <div class="calculo-padre__insignias">
          <span class="calculo-padre__chip calculo-padre__chip--padre">
            <Calculator :size="15" aria-hidden="true" />
            Padre (Nivel {{ padre?.nivel ?? 1 }})
          </span>
          <span class="calculo-padre__chip">
            Ponderación: <strong>{{ padre?.peso ?? 0 }} pts</strong>
          </span>
          <span class="calculo-padre__chip">
            <FileText :size="15" aria-hidden="true" />
            {{ hijos.length }} {{ hijos.length === 1 ? 'hoja hija' : 'hojas hijas' }} evaluables
          </span>
          <span
            v-if="padre?.competenciaNombre"
            class="calculo-padre__chip calculo-padre__chip--competencia"
          >
            <Award :size="15" aria-hidden="true" />
            {{ padre.competenciaNombre }}
          </span>
        </div>

        <p v-if="padre?.descripcion" class="calculo-padre__descripcion">
          {{ padre.descripcion }}
        </p>
      </header>

      <!-- Nota metodológica institucional (redacción limpia y profesional para el cliente) -->
      <div class="calculo-padre__aviso-metodologico" role="note">
        <ShieldCheck :size="22" class="calculo-padre__icono-aviso" aria-hidden="true" />
        <div>
          <strong>Nota metodológica institucional:</strong>
          <p>
            El resultado del entregable padre es una consolidación ponderada de sus evaluaciones hijas.
            No constituye una calificación manual directa, sino que se calcula automáticamente a partir
            de sus componentes y aporta a la evaluación de la competencia curricular y al promedio general del curso.
          </p>
        </div>
      </div>

      <!-- Tarjeta demostrativa de fórmula institucional -->
      <section class="calculo-padre__formula-card">
        <header class="calculo-padre__formula-cabecera">
          <span class="calculo-padre__formula-titulo">
            <Calculator :size="16" aria-hidden="true" />
            Fórmula Institucional de Consolidación Ponderada
          </span>
          <span class="calculo-padre__formula-badge">Régimen {{ tipoRegistro }}</span>
        </header>

        <div class="calculo-padre__formula-cuerpo">
          <div class="calculo-padre__formula-expresion">
            <code>Resultado Padre = ∑ (Nota Hijo × Peso Hijo) / ∑ (Pesos participantes)</code>
            <small class="calculo-padre__formula-ejemplo">
              Ejemplo: ((12 × 1) + (13 × 1) + (19 × 8)) / 10 = 177 / 10 = <strong>17.70</strong> →
              Nivel A
            </small>
          </div>

          <ul class="calculo-padre__formula-reglas">
            <li>
              <strong>Exoneraciones:</strong> Las hojas cubiertas por exoneración autorizada se
              excluyen del promedio y los pesos restantes se normalizan automáticamente.
            </li>
            <li>
              <strong>Completitud:</strong> Si una hoja obligatoria carece de calificación, el
              resultado del padre se mantiene como <em>PENDIENTE</em> y no se genera nota artificial.
            </li>
            <li>
              <strong>Régimen cualitativo:</strong> Utiliza los ordinales (C=0, B=1, A=2, AD=3) con la
              regla de redondeo institucional y empate exacto 0.5 hacia el nivel inferior.
            </li>
          </ul>
        </div>
      </section>

      <!-- Resumen estadístico de la sección -->
      <div class="calculo-padre__metricas">
        <div class="calculo-padre__metrica">
          <Users :size="18" aria-hidden="true" />
          <span>Matrícula sección:</span>
          <strong>{{ resumenEstadistico.total }}</strong>
        </div>
        <div class="calculo-padre__metrica calculo-padre__metrica--completos">
          <CheckCircle2 :size="18" aria-hidden="true" />
          <span>Completos:</span>
          <strong>{{ resumenEstadistico.completos }}</strong>
        </div>
        <div class="calculo-padre__metrica calculo-padre__metrica--pendientes">
          <AlertCircle :size="18" aria-hidden="true" />
          <span>Con pendientes:</span>
          <strong>{{ resumenEstadistico.pendientes }}</strong>
        </div>
        <div
          v-if="resumenEstadistico.exonerados > 0"
          class="calculo-padre__metrica calculo-padre__metrica--exonerados"
        >
          <ShieldCheck :size="18" aria-hidden="true" />
          <span>Exonerados:</span>
          <strong>{{ resumenEstadistico.exonerados }}</strong>
        </div>
      </div>

      <BaseAlerta v-if="error" tipo="error">{{ error }}</BaseAlerta>

      <!-- Barra de búsqueda y control de desglose global -->
      <div class="calculo-padre__barra-busqueda">
        <div class="calculo-padre__busqueda-input">
          <BaseInput
            v-model="filtro"
            tipo="search"
            placeholder="Buscar estudiante por código o apellidos y nombres…"
            :icono="Search"
            aria-label="Buscar estudiante en la consolidación"
          />
        </div>
        <button
          v-if="estudiantesFiltrados.length > 0"
          type="button"
          class="calculo-padre__btn-toggle-todos"
          @click="toggleTodosDesgloses"
        >
          <Calculator :size="14" aria-hidden="true" />
          <span>
            {{
              filasDesplegadas.size === estudiantesFiltrados.length
                ? 'Contraer todos los cálculos'
                : 'Desplegar todos los cálculos'
            }}
          </span>
        </button>
      </div>

      <!-- Tabla de nómina consolidada -->
      <div v-if="cargando" class="calculo-padre__cargando" role="status">
        <span class="calculo-padre__spinner" aria-hidden="true" />
        Calculando consolidación ponderada de la sección…
      </div>

      <div
        v-else-if="estudiantesFiltrados.length === 0"
        class="calculo-padre__vacio"
      >
        <Info :size="20" aria-hidden="true" />
        <p>No se encontraron estudiantes para mostrar en este entregable padre.</p>
      </div>

      <div v-else class="calculo-padre__tabla-wrap">
        <table class="calculo-padre__tabla" aria-label="Consolidación de notas por estudiante">
          <thead>
            <tr>
              <th scope="col" class="calculo-padre__col-num">N.º</th>
              <th scope="col" class="calculo-padre__col-estudiante">Estudiante</th>
              <th scope="col" class="calculo-padre__col-estado">Estado</th>
              <!-- Columnas dinámicas para cada hoja hija -->
              <th
                v-for="hijo in columnasHijos"
                :key="hijo.id"
                scope="col"
                class="calculo-padre__col-hijo"
              >
                <div class="calculo-padre__hijo-header">
                  <span class="calculo-padre__hijo-titulo" :title="hijo.titulo">
                    {{ hijo.titulo }}
                  </span>
                  <span class="calculo-padre__hijo-peso">
                    {{ hijo.peso }} pts ({{ hijo.pesoPorcentaje }}%)
                  </span>
                </div>
              </th>
              <th scope="col" class="calculo-padre__col-promedio">Resultado Padre</th>
              <th scope="col" class="calculo-padre__col-cneb">Nivel CNEB</th>
              <th scope="col" class="calculo-padre__col-desglose">Desglose de Cálculo</th>
            </tr>
          </thead>
          <tbody>
            <template
              v-for="(estudiante, idx) in estudiantesFiltrados"
              :key="estudiante.matriculaId"
            >
              <tr
                :class="{
                  'calculo-padre__fila--pendiente': estudiante.estado === 'PENDIENTE',
                  'calculo-padre__fila--exonerado': estudiante.estado === 'EXONERADO',
                  'calculo-padre__fila--activa': filasDesplegadas.has(estudiante.matriculaId),
                }"
              >
                <td class="calculo-padre__col-num">{{ idx + 1 }}</td>
                <td class="calculo-padre__col-estudiante">
                  <strong>{{ estudiante.nombre }}</strong>
                  <small>{{ estudiante.codigo }}</small>
                </td>
                <td class="calculo-padre__col-estado">
                  <span
                    class="calculo-padre__insignia-estado"
                    :class="`calculo-padre__insignia-estado--${estudiante.estado.toLowerCase()}`"
                  >
                    {{ estudiante.estado }}
                  </span>
                </td>
                <!-- Celdas de cada hoja hija -->
                <td
                  v-for="hijo in columnasHijos"
                  :key="hijo.id"
                  class="calculo-padre__col-hijo calculo-padre__celda-hijo"
                >
                  <template v-if="estudiante.notasHijos[hijo.id]">
                    <span
                      v-if="estudiante.notasHijos[hijo.id]!.exonerado"
                      class="calculo-padre__nota-exonerada"
                      :title="estudiante.notasHijos[hijo.id]!.motivoExoneracion ?? 'Exonerado'"
                    >
                      EXON
                    </span>
                    <span
                      v-else-if="tipoRegistro === 'CUALITATIVO'"
                      class="calculo-padre__nota-valor"
                    >
                      {{ estudiante.notasHijos[hijo.id]!.nivel ?? '—' }}
                    </span>
                    <span
                      v-else-if="estudiante.notasHijos[hijo.id]!.nota !== null"
                      class="calculo-padre__nota-valor"
                    >
                      {{ estudiante.notasHijos[hijo.id]!.nota!.toFixed(2) }}
                    </span>
                    <span v-else class="calculo-padre__nota-vacia">—</span>
                  </template>
                  <template v-else>
                    <span class="calculo-padre__nota-vacia">—</span>
                  </template>
                </td>
                <!-- Resultado del padre -->
                <td class="calculo-padre__col-promedio">
                  <strong
                    class="calculo-padre__promedio"
                    :class="{
                      'calculo-padre__promedio--completo': estudiante.estado === 'COMPLETO',
                      'calculo-padre__promedio--pendiente': estudiante.estado === 'PENDIENTE',
                    }"
                  >
                    {{ estudiante.promedioFormateado }}
                  </strong>
                </td>
                <!-- Nivel CNEB -->
                <td class="calculo-padre__col-cneb">
                  <span
                    v-if="estudiante.nivelLogro"
                    class="calculo-padre__cneb-badge"
                    :class="`calculo-padre__cneb-badge--${estudiante.nivelLogro.toLowerCase()}`"
                  >
                    {{ estudiante.nivelLogro }}
                  </span>
                  <span v-else class="calculo-padre__cneb-vacio">—</span>
                </td>
                <!-- Desglose interactivo -->
                <td class="calculo-padre__col-desglose">
                  <button
                    type="button"
                    class="calculo-padre__btn-desglose"
                    :class="{
                      'calculo-padre__btn-desglose--activo': filasDesplegadas.has(
                        estudiante.matriculaId,
                      ),
                    }"
                    :aria-expanded="filasDesplegadas.has(estudiante.matriculaId)"
                    :title="
                      filasDesplegadas.has(estudiante.matriculaId)
                        ? 'Ocultar paso a paso'
                        : 'Ver desglose paso a paso'
                    "
                    @click="toggleDesglose(estudiante.matriculaId)"
                  >
                    <Calculator :size="13" aria-hidden="true" />
                    <span>
                      {{
                        filasDesplegadas.has(estudiante.matriculaId)
                          ? 'Ocultar cálculo'
                          : 'Ver cálculo'
                      }}
                    </span>
                    <ChevronUp
                      v-if="filasDesplegadas.has(estudiante.matriculaId)"
                      :size="13"
                      aria-hidden="true"
                    />
                    <ChevronDown v-else :size="13" aria-hidden="true" />
                  </button>
                </td>
              </tr>

              <!-- Fila expandible con la auditoría aritmética paso a paso -->
              <tr
                v-if="filasDesplegadas.has(estudiante.matriculaId)"
                :key="`desglose-${estudiante.matriculaId}`"
                class="calculo-padre__fila-desglose"
              >
                <td :colspan="5 + columnasHijos.length" class="calculo-padre__celda-desglose">
                  <div class="calculo-padre__tarjeta-desglose">
                    <header class="calculo-padre__desglose-encabezado">
                      <div class="calculo-padre__desglose-estudiante">
                        <Calculator :size="15" aria-hidden="true" />
                        <strong>Auditoría aritmética — {{ estudiante.nombre }}</strong>
                        <small>({{ estudiante.codigo }})</small>
                      </div>
                      <span
                        class="calculo-padre__insignia-estado"
                        :class="`calculo-padre__insignia-estado--${estudiante.estado.toLowerCase()}`"
                      >
                        {{ estudiante.estado }}
                      </span>
                    </header>

                    <!-- Estado PENDIENTE -->
                    <div
                      v-if="estudiante.estado === 'PENDIENTE'"
                      class="calculo-padre__desglose-alerta calculo-padre__desglose-alerta--pendiente"
                    >
                      <AlertCircle :size="16" aria-hidden="true" />
                      <div>
                        <strong>Calificación pendiente en hojas terminales:</strong>
                        <p>
                          Falta registrar nota en:
                          <strong>{{ estudiante.hojasPendientes.join(', ') }}</strong>.
                        </p>
                        <small>
                          La normativa institucional prohíbe generar notas ponderadas ficticias
                          mientras existan evaluaciones obligatorias sin calificar.
                        </small>
                      </div>
                    </div>

                    <!-- Estado EXONERADO -->
                    <div
                      v-else-if="estudiante.estado === 'EXONERADO'"
                      class="calculo-padre__desglose-alerta calculo-padre__desglose-alerta--exonerado"
                    >
                      <ShieldCheck :size="16" aria-hidden="true" />
                      <div>
                        <strong>Exoneración autorizada:</strong>
                        <p>
                          Todas las hojas evaluables de este entregable están cubiertas por
                          exoneración autorizada. No se genera promedio numérico.
                        </p>
                      </div>
                    </div>

                    <!-- Estado COMPLETO -->
                    <div v-else class="calculo-padre__desglose-cuerpo">
                      <!-- 1. Componentes participantes -->
                      <div class="calculo-padre__desglose-seccion">
                        <span class="calculo-padre__desglose-etiqueta">
                          1. Ponderación por componente evaluable:
                        </span>
                        <div class="calculo-padre__desglose-grid">
                          <div
                            v-for="comp in estudiante.detalleCalculo?.componentes"
                            :key="comp.hojaId"
                            class="calculo-padre__desglose-item"
                            :class="{
                              'calculo-padre__desglose-item--exonerado': comp.exonerado,
                            }"
                          >
                            <span class="calculo-padre__desglose-item-titulo">{{
                              comp.hojaTitulo
                            }}</span>
                            <div class="calculo-padre__desglose-item-calc">
                              <template v-if="comp.exonerado">
                                <span class="calculo-padre__nota-exonerada">Exonerado</span>
                                <small>(excluido del divisor)</small>
                              </template>
                              <template v-else-if="tipoRegistro === 'CUALITATIVO'">
                                <span>
                                  Nivel <strong>{{ comp.nivel }}</strong> (ordinal {{ comp.nota }})
                                  × Peso <strong>{{ comp.peso }}</strong>
                                </span>
                                <strong class="calculo-padre__desglose-subtotal"
                                  >= {{ comp.subtotal }}</strong
                                >
                              </template>
                              <template v-else>
                                <span>
                                  Nota
                                  <strong>{{
                                    comp.nota !== null ? comp.nota.toFixed(2) : '—'
                                  }}</strong>
                                  × Peso <strong>{{ comp.peso }}</strong>
                                </span>
                                <strong class="calculo-padre__desglose-subtotal">
                                  = {{ comp.subtotal !== null ? comp.subtotal.toFixed(2) : '—' }}
                                </strong>
                              </template>
                            </div>
                          </div>
                        </div>
                      </div>

                      <!-- 2. Operación de consolidación -->
                      <div class="calculo-padre__desglose-seccion">
                        <span class="calculo-padre__desglose-etiqueta">
                          2. Operación institucional:
                        </span>
                        <div class="calculo-padre__desglose-operacion">
                          <div class="calculo-padre__desglose-fraccion-box">
                            <span class="calculo-padre__desglose-fraccion-num">
                              ∑ Aportes =
                              <strong>{{
                                estudiante.detalleCalculo?.sumaPonderada.toFixed(2)
                              }}</strong>
                            </span>
                            <span class="calculo-padre__desglose-fraccion-den">
                              ∑ Pesos participantes =
                              <strong>{{ estudiante.detalleCalculo?.divisor }}</strong>
                            </span>
                          </div>
                          <span class="calculo-padre__desglose-signo">=</span>
                          <strong class="calculo-padre__desglose-total">
                            {{ estudiante.promedioFormateado }}
                          </strong>
                          <span
                            v-if="estudiante.nivelLogro"
                            class="calculo-padre__cneb-badge"
                            :class="`calculo-padre__cneb-badge--${estudiante.nivelLogro.toLowerCase()}`"
                          >
                            Nivel {{ estudiante.nivelLogro }}
                          </span>
                        </div>
                      </div>

                      <!-- 3. Expresión formal institucional -->
                      <div class="calculo-padre__desglose-formula-canonica">
                        <span class="calculo-padre__desglose-etiqueta">Expresión formal:</span>
                        <code>{{ estudiante.desgloseFormula }}</code>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <footer class="calculo-padre__acciones-pie">
        <BaseBoton variante="secundario" @click="abierto = false">
          Cerrar consolidación
        </BaseBoton>
      </footer>
    </div>
  </BaseModal>
</template>

<style scoped>
.calculo-padre {
  display: grid;
  gap: var(--espacio-lg);
  color: #1e293b;
}

.calculo-padre__cabecera {
  display: grid;
  gap: var(--espacio-sm);
}

.calculo-padre__insignias {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.calculo-padre__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: var(--radio-pildora);
  background: #f1f5f9;
  font-size: 12.5px;
  color: #334155;
}

.calculo-padre__chip--padre {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-weight: 600;
}

.calculo-padre__chip--competencia {
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
  font-weight: 600;
}

.calculo-padre__descripcion {
  margin: 0;
  font-size: 13px;
  color: var(--color-texto-secundario);
}

.calculo-padre__aviso-metodologico {
  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
  padding: 14px 18px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: var(--radio);
  color: #0369a1;
  font-size: 13px;
}

.calculo-padre__icono-aviso {
  color: #0284c7;
  flex-shrink: 0;
  margin-top: 2px;
}

.calculo-padre__aviso-metodologico strong {
  display: block;
  margin-bottom: 4px;
  color: #0c4a6e;
}

.calculo-padre__aviso-metodologico p {
  margin: 0;
  line-height: 1.5;
}

.calculo-padre__formula-card {
  border: 1px solid #e2e8f0;
  border-radius: var(--radio);
  background: #ffffff;
  overflow: hidden;
}

.calculo-padre__formula-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.calculo-padre__formula-titulo {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 13px;
  color: #1e293b;
}

.calculo-padre__formula-badge {
  padding: 2px 8px;
  border-radius: var(--radio-pildora);
  background: #f1f5f9;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.calculo-padre__formula-cuerpo {
  padding: 14px 16px;
  display: grid;
  gap: 12px;
}

.calculo-padre__formula-expresion {
  background: #0f172a;
  color: #f8fafc;
  padding: 12px 16px;
  border-radius: 6px;
  display: grid;
  gap: 6px;
}

.calculo-padre__formula-expresion code {
  font-family: monospace;
  font-size: 13px;
  color: #38bdf8;
}

.calculo-padre__formula-ejemplo {
  color: #cbd5e1;
  font-size: 11.5px;
}

.calculo-padre__formula-ejemplo strong {
  color: #34d399;
}

.calculo-padre__formula-reglas {
  margin: 0;
  padding-left: 20px;
  font-size: 12.5px;
  line-height: 1.6;
  color: #475569;
}

.calculo-padre__metricas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  padding: 12px 16px;
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.calculo-padre__metrica {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.calculo-padre__metrica--completos strong {
  color: #16a34a;
}

.calculo-padre__metrica--pendientes strong {
  color: #d97706;
}

.calculo-padre__metrica--exonerados strong {
  color: #7c3aed;
}

.calculo-padre__barra-busqueda {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.calculo-padre__busqueda-input {
  flex: 1;
  min-width: 280px;
}

.calculo-padre__btn-toggle-todos {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.calculo-padre__btn-toggle-todos:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: var(--color-primario);
}

.calculo-padre__cargando,
.calculo-padre__vacio {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px;
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio);
  color: var(--color-texto-secundario);
  font-size: 14px;
}

.calculo-padre__spinner {
  width: 18px;
  height: 18px;
  border: 2px solid #cbd5e1;
  border-top-color: var(--color-primario);
  border-radius: 50%;
  animation: girar 0.8s linear infinite;
}

@keyframes girar {
  to {
    transform: rotate(360deg);
  }
}

.calculo-padre__tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #ffffff;
}

.calculo-padre__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}

.calculo-padre__tabla th {
  padding: 10px 12px;
  background: #f8fafc;
  border-bottom: 2px solid var(--color-borde);
  font-weight: 700;
  color: #1e293b;
  white-space: nowrap;
}

.calculo-padre__tabla td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.calculo-padre__fila--activa td {
  background: #f8fafc;
}

.calculo-padre__col-num {
  width: 40px;
  text-align: center;
  color: #64748b;
  font-size: 12px;
}

.calculo-padre__col-estudiante {
  min-width: 220px;
}

.calculo-padre__col-estudiante strong {
  display: block;
  font-size: 13px;
  color: #0f172a;
}

.calculo-padre__col-estudiante small {
  color: var(--color-texto-secundario);
  font-size: 11px;
}

.calculo-padre__insignia-estado {
  display: inline-block;
  padding: 3px 8px;
  border-radius: var(--radio-pildora);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
}

.calculo-padre__insignia-estado--completo {
  background: #dcfce7;
  color: #15803d;
}

.calculo-padre__insignia-estado--pendiente {
  background: #fef3c7;
  color: #b45309;
}

.calculo-padre__insignia-estado--exonerado {
  background: #f3e8ff;
  color: #7e22ce;
}

.calculo-padre__hijo-header {
  display: grid;
  gap: 2px;
  text-align: center;
  min-width: 100px;
}

.calculo-padre__hijo-titulo {
  font-size: 12px;
  color: #1e293b;
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calculo-padre__hijo-peso {
  font-size: 10.5px;
  color: #64748b;
  font-weight: normal;
}

.calculo-padre__celda-hijo {
  text-align: center;
}

.calculo-padre__nota-valor {
  font-weight: 600;
  color: #0f172a;
}

.calculo-padre__nota-exonerada {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 4px;
  background: #f3e8ff;
  color: #7e22ce;
  font-weight: 700;
  font-size: 11px;
}

.calculo-padre__nota-vacia {
  color: #94a3b8;
}

.calculo-padre__col-promedio {
  text-align: center;
  min-width: 100px;
}

.calculo-padre__promedio {
  font-size: 14px;
}

.calculo-padre__promedio--completo {
  color: var(--color-primario);
}

.calculo-padre__promedio--pendiente {
  color: #94a3b8;
}

.calculo-padre__col-cneb {
  text-align: center;
  min-width: 80px;
}

.calculo-padre__cneb-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: var(--radio-pildora);
  font-weight: 700;
  font-size: 11px;
}

.calculo-padre__cneb-badge--ad {
  background: #dcfce7;
  color: #15803d;
}

.calculo-padre__cneb-badge--a {
  background: #eff6ff;
  color: #1d4ed8;
}

.calculo-padre__cneb-badge--b {
  background: #fef9c3;
  color: #a16207;
}

.calculo-padre__cneb-badge--c {
  background: #fee2e2;
  color: #b91c1c;
}

.calculo-padre__cneb-vacio {
  color: #94a3b8;
}

.calculo-padre__col-desglose {
  text-align: center;
  min-width: 130px;
}

.calculo-padre__btn-desglose {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: var(--radio-pildora);
  border: 1px solid var(--color-borde);
  background: #f8fafc;
  color: var(--color-primario);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.calculo-padre__btn-desglose:hover {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.calculo-padre__btn-desglose--activo {
  background: var(--color-primario-suave);
  border-color: var(--color-primario);
  color: var(--color-primario);
}

.calculo-padre__fila-desglose {
  background: #f8fafc;
}

.calculo-padre__celda-desglose {
  padding: 14px 18px !important;
  background: #f8fafc;
  border-bottom: 2px solid var(--color-borde) !important;
}

.calculo-padre__tarjeta-desglose {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: var(--radio);
  padding: 16px 18px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  display: grid;
  gap: 14px;
}

.calculo-padre__desglose-encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 10px;
}

.calculo-padre__desglose-estudiante {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #0f172a;
  font-size: 13px;
}

.calculo-padre__desglose-estudiante small {
  color: #64748b;
}

.calculo-padre__desglose-alerta {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 6px;
  font-size: 12.5px;
}

.calculo-padre__desglose-alerta--pendiente {
  background: #fffbeb;
  border: 1px solid #fef3c7;
  color: #b45309;
}

.calculo-padre__desglose-alerta--exonerado {
  background: #faf5ff;
  border: 1px solid #f3e8ff;
  color: #7e22ce;
}

.calculo-padre__desglose-alerta strong {
  display: block;
  margin-bottom: 2px;
}

.calculo-padre__desglose-alerta p {
  margin: 0 0 4px 0;
}

.calculo-padre__desglose-alerta small {
  display: block;
  color: #64748b;
}

.calculo-padre__desglose-cuerpo {
  display: grid;
  gap: 14px;
}

.calculo-padre__desglose-seccion {
  display: grid;
  gap: 8px;
}

.calculo-padre__desglose-etiqueta {
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.calculo-padre__desglose-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px;
}

.calculo-padre__desglose-item {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px 12px;
  background: #f8fafc;
  display: grid;
  gap: 4px;
}

.calculo-padre__desglose-item--exonerado {
  background: #faf5ff;
  border-color: #f3e8ff;
}

.calculo-padre__desglose-item-titulo {
  font-size: 12px;
  font-weight: 600;
  color: #1e293b;
}

.calculo-padre__desglose-item-calc {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  color: #475569;
}

.calculo-padre__desglose-subtotal {
  color: var(--color-primario);
}

.calculo-padre__desglose-operacion {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  padding: 12px 18px;
  border-radius: 8px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  flex-wrap: wrap;
}

.calculo-padre__desglose-fraccion-box {
  display: inline-grid;
  gap: 2px;
  text-align: center;
  padding: 4px 8px;
  background: #ffffff;
  border-radius: 6px;
  border: 1px solid #bfdbfe;
  font-size: 12px;
}

.calculo-padre__desglose-fraccion-num {
  border-bottom: 1px solid #93c5fd;
  padding-bottom: 2px;
  color: #1e293b;
}

.calculo-padre__desglose-fraccion-den {
  padding-top: 2px;
  color: #1e293b;
}

.calculo-padre__desglose-signo {
  font-size: 18px;
  font-weight: 700;
  color: #1d4ed8;
}

.calculo-padre__desglose-total {
  font-size: 18px;
  color: #1d4ed8;
}

.calculo-padre__desglose-formula-canonica {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: #f1f5f9;
  border-radius: 6px;
  font-size: 12px;
}

.calculo-padre__desglose-formula-canonica code {
  font-family: monospace;
  font-size: 11.5px;
  color: #334155;
}

.calculo-padre__fila--pendiente {
  background: #fffbeb;
}

.calculo-padre__fila--exonerado {
  background: #faf5ff;
}

.calculo-padre__acciones-pie {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--espacio-sm);
}
</style>
