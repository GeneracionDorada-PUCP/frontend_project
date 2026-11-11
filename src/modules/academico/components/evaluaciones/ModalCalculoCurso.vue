<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FolderOpen,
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
  EstudianteConsolidacionCurso,
  ItemArbolEntregable,
  NotaComponenteCurso,
  NotaHijoEstudiante,
} from '../../types/CalculoPadre';
import type { HojaCursoNotas, ResumenCursoNotas } from '../../types/EvaluacionesNotas';
import {
  consolidarEstudianteCurso,
  consolidarEstudiantePadre,
} from '../../utils/calculoPadre';
import { porcentajePeso } from '../../utils/periodosEtiquetas';

interface Props {
  curso: ResumenCursoNotas;
  items: ItemArbolEntregable[];
  hojas: HojaCursoNotas[];
  periodoNombre: string;
  tipoRegistro?: 'CUANTITATIVO' | 'CUALITATIVO';
}

const props = withDefaults(defineProps<Props>(), {
  tipoRegistro: 'CUANTITATIVO',
});

const abierto = defineModel<boolean>('abierto', { default: false });

const cargando = ref(false);
const error = ref<string | null>(null);
const filtro = ref('');
const estudiantesConsolidados = ref<EstudianteConsolidacionCurso[]>([]);
const filasDesplegadas = ref<Set<string>>(new Set());

const totalPesosRaiz = computed(() =>
  props.items.reduce((acc, item) => acc + item.peso, 0),
);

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

async function cargarConsolidacionCurso(): Promise<void> {
  if (props.items.length === 0 || props.hojas.length === 0) {
    estudiantesConsolidados.value = [];
    filasDesplegadas.value.clear();
    return;
  }

  cargando.value = true;
  error.value = null;

  try {
    // 1. Obtener los detalles de calificaciones de todas las hojas del curso
    const detallesHojas = await Promise.all(
      props.hojas.map(async (hoja) => {
        try {
          const detalle = await calificacionesService.obtener(hoja.id);
          return { hoja, detalle };
        } catch {
          return { hoja, detalle: null };
        }
      }),
    );

    // Mapa de estudiantes con sus notas indexadas por hojaId
    const mapaEstudiantes = new Map<
      string,
      {
        matriculaId: string;
        codigo: string;
        nombre: string;
        notasHojas: Record<string, NotaHijoEstudiante>;
      }
    >();

    for (const { hoja, detalle } of detallesHojas) {
      if (!detalle) {
        continue;
      }
      for (const est of detalle.estudiantes) {
        const existente = mapaEstudiantes.get(est.matriculaId) ?? {
          matriculaId: est.matriculaId,
          codigo: est.codigo,
          nombre: est.nombre,
          notasHojas: {},
        };

        const esExonerado =
          est.coberturaExoneracion === 'APLICA' || est.estado === 'EXONERADO';

        existente.notasHojas[hoja.id] = {
          hojaId: hoja.id,
          hojaTitulo: hoja.titulo,
          peso: hoja.pesoComponente,
          pesoRelativo: hoja.pesoComponente,
          nota: est.nota,
          nivel: est.nivel,
          exonerado: esExonerado,
          motivoExoneracion: est.motivoExoneracion ?? null,
        };

        mapaEstudiantes.set(est.matriculaId, existente);
      }
    }

    // 2. Para cada estudiante, calcular su nota en cada elemento de Nivel 1 del curso
    const listaConsolidada: EstudianteConsolidacionCurso[] = [];

    for (const est of mapaEstudiantes.values()) {
      const notasComponentes: Record<string, NotaComponenteCurso> = {};

      for (const item of props.items) {
        if (item.tipo === 'PADRE' && item.hijos && item.hijos.length > 0) {
          // El entregable es un padre: consolidar primero sus hijos
          const notasHijosPadre: Record<string, NotaHijoEstudiante> = {};
          for (const hijo of item.hijos) {
            const notaHijo = est.notasHojas[hijo.id] ?? {
              hojaId: hijo.id,
              hojaTitulo: hijo.titulo,
              peso: hijo.pesoComponente,
              pesoRelativo: hijo.pesoComponente,
              nota: null,
              nivel: null,
              exonerado: false,
              motivoExoneracion: null,
            };
            notasHijosPadre[hijo.id] = notaHijo;
          }

          const resultadoPadre = consolidarEstudiantePadre(
            { matriculaId: est.matriculaId, codigo: est.codigo, nombre: est.nombre },
            notasHijosPadre,
            props.tipoRegistro,
          );

          notasComponentes[item.id] = {
            itemId: item.id,
            itemTitulo: item.titulo,
            esPadre: true,
            peso: item.peso,
            pesoPorcentaje: item.pesoCursoPorcentaje,
            nota: resultadoPadre.promedioPonderado,
            nivel: resultadoPadre.nivelLogro,
            exonerado: resultadoPadre.estado === 'EXONERADO',
            estado: resultadoPadre.estado,
          };
        } else {
          // El entregable es una hoja terminal directa en la raíz
          const notaDirecta = est.notasHojas[item.id];
          const esExon = notaDirecta?.exonerado ?? false;
          const valorNota = notaDirecta?.nota ?? null;
          const valorNivel = notaDirecta?.nivel ?? null;
          const tieneNota = valorNota !== null || Boolean(valorNivel);

          notasComponentes[item.id] = {
            itemId: item.id,
            itemTitulo: item.titulo,
            esPadre: false,
            peso: item.peso,
            pesoPorcentaje: item.pesoCursoPorcentaje,
            nota: valorNota,
            nivel: valorNivel,
            exonerado: esExon,
            estado: esExon ? 'EXONERADO' : tieneNota ? 'COMPLETO' : 'PENDIENTE',
          };
        }
      }

      // Consolidar toda la nota del curso
      const consolidacion = consolidarEstudianteCurso(
        { matriculaId: est.matriculaId, codigo: est.codigo, nombre: est.nombre },
        notasComponentes,
        props.tipoRegistro,
      );

      listaConsolidada.push(consolidacion);
    }

    // Ordenar alfabéticamente por nombre
    listaConsolidada.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    estudiantesConsolidados.value = listaConsolidada;
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : 'Ocurrió un error al cargar la consolidación general del curso.';
  } finally {
    cargando.value = false;
  }
}

watch(
  () => [abierto.value, props.curso.asignacionCursoId, props.periodoNombre],
  ([nuevoAbierto]) => {
    if (nuevoAbierto) {
      void cargarConsolidacionCurso();
    }
  },
  { immediate: true },
);
</script>

<template>
  <BaseModal
    v-model="abierto"
    :titulo="`Consolidación General del Curso: ${curso.curso} — ${curso.grado} ${curso.seccion}`"
    tamano="amplio"
  >
    <div class="calculo-curso">
      <!-- Encabezado con insignias del curso -->
      <header class="calculo-curso__cabecera">
        <div class="calculo-curso__insignias">
          <span class="calculo-curso__chip calculo-curso__chip--curso">
            <BookOpen :size="15" aria-hidden="true" />
            {{ curso.curso }} ({{ curso.grado }} {{ curso.seccion }})
          </span>
          <span class="calculo-curso__chip">
            Periodo: <strong>{{ periodoNombre }} · {{ curso.anio }}</strong>
          </span>
          <span class="calculo-curso__chip">
            Docente: <strong>{{ curso.docente }}</strong>
          </span>
          <span class="calculo-curso__chip">
            <Calculator :size="15" aria-hidden="true" />
            {{ items.length }} componentes de Nivel 1 ({{ totalPesosRaiz }} pts / 100%)
          </span>
        </div>
      </header>

      <!-- Nota metodológica institucional del curso -->
      <div class="calculo-curso__aviso-metodologico" role="note">
        <ShieldCheck :size="22" class="calculo-curso__icono-aviso" aria-hidden="true" />
        <div>
          <strong>Nota institucional de consolidación del curso:</strong>
          <p>
            La calificación bimestral del curso resulta de la consolidación ponderada de todos los instrumentos
            de Nivel 1 (entregables padre consolidados y hojas terminales directas) según sus porcentajes
            oficiales en el periodo. No se genera promedio artificial mientras existan evaluaciones obligatorias pendientes.
          </p>
        </div>
      </div>

      <!-- Tarjeta demostrativa de fórmula del curso -->
      <section class="calculo-curso__formula-card">
        <header class="calculo-curso__formula-cabecera">
          <span class="calculo-curso__formula-titulo">
            <Calculator :size="16" aria-hidden="true" />
            Fórmula Institucional de Consolidación del Curso
          </span>
          <span class="calculo-curso__formula-badge">Régimen {{ tipoRegistro }}</span>
        </header>

        <div class="calculo-curso__formula-cuerpo">
          <div class="calculo-curso__formula-expresion">
            <code>Resultado Curso = ∑ (Nota Componente × Peso) / ∑ (Pesos participantes)</code>
            <small class="calculo-curso__formula-ejemplo">
              Los padres aportan con su resultado ponderado calculado y las hojas con su calificación directa.
            </small>
          </div>
        </div>
      </section>

      <!-- Resumen estadístico de la sección -->
      <div class="calculo-curso__metricas">
        <div class="calculo-curso__metrica">
          <Users :size="18" aria-hidden="true" />
          <span>Matrícula sección:</span>
          <strong>{{ resumenEstadistico.total }}</strong>
        </div>
        <div class="calculo-curso__metrica calculo-curso__metrica--completos">
          <CheckCircle2 :size="18" aria-hidden="true" />
          <span>Completos:</span>
          <strong>{{ resumenEstadistico.completos }}</strong>
        </div>
        <div class="calculo-curso__metrica calculo-curso__metrica--pendientes">
          <AlertCircle :size="18" aria-hidden="true" />
          <span>Con pendientes:</span>
          <strong>{{ resumenEstadistico.pendientes }}</strong>
        </div>
        <div
          v-if="resumenEstadistico.exonerados > 0"
          class="calculo-curso__metrica calculo-curso__metrica--exonerados"
        >
          <ShieldCheck :size="18" aria-hidden="true" />
          <span>Exonerados:</span>
          <strong>{{ resumenEstadistico.exonerados }}</strong>
        </div>
      </div>

      <BaseAlerta v-if="error" tipo="error">{{ error }}</BaseAlerta>

      <!-- Barra de búsqueda y control de desglose global -->
      <div class="calculo-curso__barra-busqueda">
        <div class="calculo-curso__busqueda-input">
          <BaseInput
            v-model="filtro"
            tipo="search"
            placeholder="Buscar estudiante por código o apellidos y nombres…"
            :icono="Search"
            aria-label="Buscar estudiante en la consolidación del curso"
          />
        </div>
        <button
          v-if="estudiantesFiltrados.length > 0"
          type="button"
          class="calculo-curso__btn-toggle-todos"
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

      <!-- Tabla de nómina consolidada del curso -->
      <div v-if="cargando" class="calculo-curso__cargando" role="status">
        <span class="calculo-curso__spinner" aria-hidden="true" />
        Calculando consolidación general del curso…
      </div>

      <div
        v-else-if="estudiantesFiltrados.length === 0"
        class="calculo-curso__vacio"
      >
        <Info :size="20" aria-hidden="true" />
        <p>No se encontraron estudiantes para mostrar en este curso.</p>
      </div>

      <div v-else class="calculo-curso__tabla-wrap">
        <table class="calculo-curso__tabla" aria-label="Consolidación de notas del curso por estudiante">
          <thead>
            <tr>
              <th scope="col" class="calculo-curso__col-num">N.º</th>
              <th scope="col" class="calculo-curso__col-estudiante">Estudiante</th>
              <th scope="col" class="calculo-curso__col-estado">Estado</th>
              <!-- Columnas dinámicas para cada componente de Nivel 1 -->
              <th
                v-for="item in items"
                :key="item.id"
                scope="col"
                class="calculo-curso__col-componente"
              >
                <div class="calculo-curso__comp-header">
                  <span class="calculo-curso__comp-titulo" :title="item.titulo">
                    {{ item.titulo }}
                  </span>
                  <div class="calculo-curso__comp-meta">
                    <span
                      class="calculo-curso__comp-tipo"
                      :class="item.tipo === 'PADRE' ? 'calculo-curso__comp-tipo--padre' : 'calculo-curso__comp-tipo--hoja'"
                    >
                      {{ item.tipo === 'PADRE' ? 'Padre' : 'Hoja' }}
                    </span>
                    <span class="calculo-curso__comp-peso">
                      {{ item.peso }} pts ({{ item.pesoCursoPorcentaje }}%)
                    </span>
                  </div>
                </div>
              </th>
              <th scope="col" class="calculo-curso__col-promedio">Promedio Curso</th>
              <th scope="col" class="calculo-curso__col-cneb">Nivel CNEB</th>
              <th scope="col" class="calculo-curso__col-desglose">Desglose de Cálculo</th>
            </tr>
          </thead>
          <tbody>
            <template
              v-for="(estudiante, idx) in estudiantesFiltrados"
              :key="estudiante.matriculaId"
            >
              <tr
                :class="{
                  'calculo-curso__fila--pendiente': estudiante.estado === 'PENDIENTE',
                  'calculo-curso__fila--exonerado': estudiante.estado === 'EXONERADO',
                  'calculo-curso__fila--activa': filasDesplegadas.has(estudiante.matriculaId),
                }"
              >
                <td class="calculo-curso__col-num">{{ idx + 1 }}</td>
                <td class="calculo-curso__col-estudiante">
                  <strong>{{ estudiante.nombre }}</strong>
                  <small>{{ estudiante.codigo }}</small>
                </td>
                <td class="calculo-curso__col-estado">
                  <span
                    class="calculo-curso__insignia-estado"
                    :class="`calculo-curso__insignia-estado--${estudiante.estado.toLowerCase()}`"
                  >
                    {{ estudiante.estado }}
                  </span>
                </td>

                <!-- Celdas de cada componente de Nivel 1 -->
                <td
                  v-for="item in items"
                  :key="item.id"
                  class="calculo-curso__col-componente calculo-curso__celda-componente"
                >
                  <template v-if="estudiante.notasComponentes[item.id]">
                    <span
                      v-if="estudiante.notasComponentes[item.id]!.exonerado"
                      class="calculo-curso__nota-exonerada"
                      title="Exonerado"
                    >
                      EXON
                    </span>
                    <span
                      v-else-if="tipoRegistro === 'CUALITATIVO'"
                      class="calculo-curso__nota-valor"
                    >
                      {{ estudiante.notasComponentes[item.id]!.nivel ?? '—' }}
                    </span>
                    <span
                      v-else-if="estudiante.notasComponentes[item.id]!.nota !== null"
                      class="calculo-curso__nota-valor"
                    >
                      {{ estudiante.notasComponentes[item.id]!.nota!.toFixed(2) }}
                    </span>
                    <span v-else class="calculo-curso__nota-vacia">—</span>
                  </template>
                  <template v-else>
                    <span class="calculo-curso__nota-vacia">—</span>
                  </template>
                </td>

                <!-- Resultado final del curso -->
                <td class="calculo-curso__col-promedio">
                  <strong
                    class="calculo-curso__promedio"
                    :class="{
                      'calculo-curso__promedio--completo': estudiante.estado === 'COMPLETO',
                      'calculo-curso__promedio--pendiente': estudiante.estado === 'PENDIENTE',
                    }"
                  >
                    {{ estudiante.promedioFormateado }}
                  </strong>
                </td>

                <!-- Nivel CNEB -->
                <td class="calculo-curso__col-cneb">
                  <span
                    v-if="estudiante.nivelLogro"
                    class="calculo-curso__cneb-badge"
                    :class="`calculo-curso__cneb-badge--${estudiante.nivelLogro.toLowerCase()}`"
                  >
                    {{ estudiante.nivelLogro }}
                  </span>
                  <span v-else class="calculo-curso__cneb-vacio">—</span>
                </td>

                <!-- Desglose interactivo -->
                <td class="calculo-curso__col-desglose">
                  <button
                    type="button"
                    class="calculo-curso__btn-desglose"
                    :class="{
                      'calculo-curso__btn-desglose--activo': filasDesplegadas.has(
                        estudiante.matriculaId,
                      ),
                    }"
                    :aria-expanded="filasDesplegadas.has(estudiante.matriculaId)"
                    :title="
                      filasDesplegadas.has(estudiante.matriculaId)
                        ? 'Ocultar desglose del curso'
                        : 'Ver desglose del curso'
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

              <!-- Fila expandible compacta de la consolidación del curso -->
              <tr
                v-if="filasDesplegadas.has(estudiante.matriculaId)"
                :key="`desglose-${estudiante.matriculaId}`"
                class="calculo-curso__fila-desglose"
              >
                <td :colspan="5 + items.length" class="calculo-curso__celda-desglose">
                  <div class="calculo-curso__tarjeta-compacta">
                    <div class="calculo-curso__compacta-principal">
                      <span class="calculo-curso__compacta-titulo">
                        <Calculator :size="14" aria-hidden="true" />
                        Cálculo formal del curso:
                      </span>
                      <code class="calculo-curso__compacta-formula">{{ estudiante.desgloseFormula }}</code>
                      <span
                        v-if="estudiante.nivelLogro"
                        class="calculo-curso__cneb-badge"
                        :class="`calculo-curso__cneb-badge--${estudiante.nivelLogro.toLowerCase()}`"
                      >
                        Nivel {{ estudiante.nivelLogro }}
                      </span>
                    </div>

                    <div
                      v-if="estudiante.estado === 'PENDIENTE'"
                      class="calculo-curso__compacta-aviso calculo-curso__compacta-aviso--pendiente"
                    >
                      <AlertCircle :size="13" aria-hidden="true" />
                      <span>
                        Falta completar: <strong>{{ estudiante.componentesPendientes.join(', ') }}</strong> (sin promedio artificial)
                      </span>
                    </div>
                    <div
                      v-else-if="estudiante.estado === 'EXONERADO'"
                      class="calculo-curso__compacta-aviso calculo-curso__compacta-aviso--exonerado"
                    >
                      <ShieldCheck :size="13" aria-hidden="true" />
                      <span>Exoneración total autorizada en todos los instrumentos del curso</span>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <footer class="calculo-curso__acciones-pie">
        <BaseBoton variante="secundario" @click="abierto = false">
          Cerrar consolidación
        </BaseBoton>
      </footer>
    </div>
  </BaseModal>
</template>

<style scoped>
.calculo-curso {
  display: grid;
  gap: var(--espacio-lg);
  color: #1e293b;
}

.calculo-curso__cabecera {
  display: grid;
  gap: var(--espacio-sm);
}

.calculo-curso__insignias {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.calculo-curso__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: var(--radio-pildora);
  background: #f1f5f9;
  font-size: 12.5px;
  color: #334155;
}

.calculo-curso__chip--curso {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-weight: 700;
}

.calculo-curso__aviso-metodologico {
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

.calculo-curso__icono-aviso {
  color: #0284c7;
  flex-shrink: 0;
  margin-top: 2px;
}

.calculo-curso__aviso-metodologico strong {
  display: block;
  margin-bottom: 4px;
  color: #0c4a6e;
}

.calculo-curso__aviso-metodologico p {
  margin: 0;
  line-height: 1.5;
}

.calculo-curso__formula-card {
  border: 1px solid #e2e8f0;
  border-radius: var(--radio);
  background: #ffffff;
  overflow: hidden;
}

.calculo-curso__formula-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.calculo-curso__formula-titulo {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 13px;
  color: #1e293b;
}

.calculo-curso__formula-badge {
  padding: 2px 8px;
  border-radius: var(--radio-pildora);
  background: #f1f5f9;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.calculo-curso__formula-cuerpo {
  padding: 12px 16px;
  display: grid;
  gap: 8px;
}

.calculo-curso__formula-expresion {
  background: #0f172a;
  color: #f8fafc;
  padding: 10px 14px;
  border-radius: 6px;
  display: grid;
  gap: 4px;
}

.calculo-curso__formula-expresion code {
  font-family: monospace;
  font-size: 12.5px;
  color: #38bdf8;
}

.calculo-curso__formula-ejemplo {
  color: #cbd5e1;
  font-size: 11.5px;
}

.calculo-curso__metricas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  padding: 12px 16px;
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.calculo-curso__metrica {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.calculo-curso__metrica--completos strong {
  color: #16a34a;
}

.calculo-curso__metrica--pendientes strong {
  color: #d97706;
}

.calculo-curso__metrica--exonerados strong {
  color: #7c3aed;
}

.calculo-curso__barra-busqueda {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.calculo-curso__busqueda-input {
  flex: 1;
  min-width: 280px;
}

.calculo-curso__btn-toggle-todos {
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

.calculo-curso__btn-toggle-todos:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: var(--color-primario);
}

.calculo-curso__cargando,
.calculo-curso__vacio {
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

.calculo-curso__spinner {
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

.calculo-curso__tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #ffffff;
}

.calculo-curso__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}

.calculo-curso__tabla th {
  padding: 10px 12px;
  background: #f8fafc;
  border-bottom: 2px solid var(--color-borde);
  font-weight: 700;
  color: #1e293b;
  white-space: nowrap;
}

.calculo-curso__tabla td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.calculo-curso__fila--activa td {
  background: #f8fafc;
}

.calculo-curso__col-num {
  width: 40px;
  text-align: center;
  color: #64748b;
  font-size: 12px;
}

.calculo-curso__col-estudiante {
  min-width: 200px;
}

.calculo-curso__col-estudiante strong {
  display: block;
  font-size: 13px;
  color: #0f172a;
}

.calculo-curso__col-estudiante small {
  color: var(--color-texto-secundario);
  font-size: 11px;
}

.calculo-curso__insignia-estado {
  display: inline-block;
  padding: 3px 8px;
  border-radius: var(--radio-pildora);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
}

.calculo-curso__insignia-estado--completo {
  background: #dcfce7;
  color: #15803d;
}

.calculo-curso__insignia-estado--pendiente {
  background: #fef3c7;
  color: #b45309;
}

.calculo-curso__insignia-estado--exonerado {
  background: #f3e8ff;
  color: #7e22ce;
}

.calculo-curso__comp-header {
  display: grid;
  gap: 2px;
  text-align: center;
  min-width: 110px;
}

.calculo-curso__comp-titulo {
  font-size: 12px;
  color: #1e293b;
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calculo-curso__comp-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.calculo-curso__comp-tipo {
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 9.5px;
  font-weight: 700;
}

.calculo-curso__comp-tipo--padre {
  background: #eff6ff;
  color: #1d4ed8;
}

.calculo-curso__comp-tipo--hoja {
  background: #f1f5f9;
  color: #475569;
}

.calculo-curso__comp-peso {
  font-size: 10.5px;
  color: #64748b;
}

.calculo-curso__celda-componente {
  text-align: center;
}

.calculo-curso__nota-valor {
  font-weight: 600;
  color: #0f172a;
}

.calculo-curso__nota-exonerada {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 4px;
  background: #f3e8ff;
  color: #7e22ce;
  font-weight: 700;
  font-size: 11px;
}

.calculo-curso__nota-vacia {
  color: #94a3b8;
}

.calculo-curso__col-promedio {
  text-align: center;
  min-width: 100px;
}

.calculo-curso__promedio {
  font-size: 14px;
}

.calculo-curso__promedio--completo {
  color: var(--color-primario);
}

.calculo-curso__promedio--pendiente {
  color: #94a3b8;
}

.calculo-curso__col-cneb {
  text-align: center;
  min-width: 80px;
}

.calculo-curso__cneb-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: var(--radio-pildora);
  font-weight: 700;
  font-size: 11px;
}

.calculo-curso__cneb-badge--ad {
  background: #dcfce7;
  color: #15803d;
}

.calculo-curso__cneb-badge--a {
  background: #eff6ff;
  color: #1d4ed8;
}

.calculo-curso__cneb-badge--b {
  background: #fef9c3;
  color: #a16207;
}

.calculo-curso__cneb-badge--c {
  background: #fee2e2;
  color: #b91c1c;
}

.calculo-curso__cneb-vacio {
  color: #94a3b8;
}

.calculo-curso__col-desglose {
  text-align: center;
  min-width: 130px;
}

.calculo-curso__btn-desglose {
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

.calculo-curso__btn-desglose:hover {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.calculo-curso__btn-desglose--activo {
  background: var(--color-primario-suave);
  border-color: var(--color-primario);
  color: var(--color-primario);
}

.calculo-curso__fila-desglose {
  background: #f8fafc;
}

.calculo-curso__celda-desglose {
  padding: 6px 14px !important;
  background: #f8fafc;
  border-bottom: 2px solid var(--color-borde) !important;
}

.calculo-curso__tarjeta-compacta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-left: 3px solid var(--color-primario);
  border-radius: 6px;
  padding: 7px 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  flex-wrap: wrap;
}

.calculo-curso__compacta-principal {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.calculo-curso__compacta-titulo {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #1e293b;
  white-space: nowrap;
}

.calculo-curso__compacta-formula {
  font-family: monospace;
  font-size: 12px;
  background: #f1f5f9;
  color: #0f172a;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid #e2e8f0;
}

.calculo-curso__compacta-aviso {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: 4px;
}

.calculo-curso__compacta-aviso--pendiente {
  background: #fef3c7;
  color: #b45309;
}

.calculo-curso__compacta-aviso--exonerado {
  background: #f3e8ff;
  color: #7e22ce;
}

.calculo-curso__fila--pendiente {
  background: #fffbeb;
}

.calculo-curso__fila--exonerado {
  background: #faf5ff;
}

.calculo-curso__acciones-pie {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--espacio-sm);
}
</style>
