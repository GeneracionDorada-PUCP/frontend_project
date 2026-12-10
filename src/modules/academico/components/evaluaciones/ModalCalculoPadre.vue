<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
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
import { formatearNotaRedondeada } from '../../utils/redondeoNota';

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
              Ejemplo: ((12 × 1) + (13 × 1) + (19 × 8)) / 10 = 177 / 10 = 17.70 →
              <strong>18</strong> → Nivel AD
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
      <BaseLoader
        v-if="cargando"
        texto="Calculando consolidación ponderada de la sección…"
        tamano="grande"
      />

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
                      {{ formatearNotaRedondeada(estudiante.notasHijos[hijo.id]!.nota!) }}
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

              <!-- Fila expandible compacta con la expresión formal requerida -->
              <tr
                v-if="filasDesplegadas.has(estudiante.matriculaId)"
                :key="`desglose-${estudiante.matriculaId}`"
                class="calculo-padre__fila-desglose"
              >
                <td :colspan="5 + columnasHijos.length" class="calculo-padre__celda-desglose">
                  <div class="calculo-padre__tarjeta-compacta">
                    <div class="calculo-padre__compacta-principal">
                      <span class="calculo-padre__compacta-titulo">
                        <Calculator :size="14" aria-hidden="true" />
                        Cálculo formal:
                      </span>
                      <code class="calculo-padre__compacta-formula">{{ estudiante.desgloseFormula }}</code>
                      <span
                        v-if="estudiante.nivelLogro"
                        class="calculo-padre__cneb-badge"
                        :class="`calculo-padre__cneb-badge--${estudiante.nivelLogro.toLowerCase()}`"
                      >
                        Nivel {{ estudiante.nivelLogro }}
                      </span>
                    </div>

                    <div
                      v-if="estudiante.estado === 'PENDIENTE'"
                      class="calculo-padre__compacta-aviso calculo-padre__compacta-aviso--pendiente"
                    >
                      <AlertCircle :size="13" aria-hidden="true" />
                      <span>
                        Falta registrar nota en: <strong>{{ estudiante.hojasPendientes.join(', ') }}</strong> (sin promedio artificial)
                      </span>
                    </div>
                    <div
                      v-else-if="estudiante.estado === 'EXONERADO'"
                      class="calculo-padre__compacta-aviso calculo-padre__compacta-aviso--exonerado"
                    >
                      <ShieldCheck :size="13" aria-hidden="true" />
                      <span>Exoneración total autorizada en todas las evaluaciones participantes</span>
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
  gap: var(--espaciado-lg);
  color: var(--color-texto);
}

.calculo-padre__cabecera {
  display: grid;
  gap: var(--espaciado-sm);
}

.calculo-padre__insignias {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
}

.calculo-padre__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-md);
  border-radius: var(--radio-pill);
  background: var(--color-superficie-neutra);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto);
}

.calculo-padre__chip--padre {
  background: var(--color-primario-10);
  color: var(--color-primario);
  border: 1px solid var(--color-primario-15);
  font-weight: var(--peso-enfasis);
}

.calculo-padre__chip--competencia {
  background: var(--color-exito-10);
  color: var(--color-exito);
  border: 1px solid var(--color-exito-15);
  font-weight: var(--peso-enfasis);
}

.calculo-padre__descripcion {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.calculo-padre__aviso-metodologico {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-info-10);
  border: 1px solid var(--color-info-35);
  border-left: 4px solid var(--color-info);
  border-radius: var(--radio-sm);
  color: var(--color-info);
  font-size: var(--fuente-secundario);
}

.calculo-padre__icono-aviso {
  color: var(--color-info);
  flex-shrink: 0;
  margin-top: 2px;
}

.calculo-padre__aviso-metodologico strong {
  display: block;
  margin-bottom: var(--espaciado-xs);
  color: var(--color-info);
}

.calculo-padre__aviso-metodologico p {
  margin: 0;
  line-height: var(--interlineado-base);
}

.calculo-padre__formula-card {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  overflow: hidden;
}

.calculo-padre__formula-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--espaciado-sm) var(--espaciado-lg);
  background: var(--color-fondo);
  border-bottom: 1px solid var(--color-borde);
}

.calculo-padre__formula-titulo {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-sm);
  font-weight: var(--peso-fuerte);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.calculo-padre__formula-badge {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--color-superficie-neutra);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-icono-utilitario);
}

.calculo-padre__formula-cuerpo {
  padding: var(--espaciado-md) var(--espaciado-lg);
  display: grid;
  gap: var(--espaciado-md);
}

.calculo-padre__formula-expresion {
  background: var(--color-secundario);
  color: var(--color-texto-inverso);
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-radius: var(--radio-sm);
  display: grid;
  gap: var(--espaciado-xs);
}

.calculo-padre__formula-expresion code {
  font-family: monospace;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-inverso);
}

.calculo-padre__formula-ejemplo {
  color: var(--color-menu-texto);
  font-size: var(--fuente-pequeno);
}

.calculo-padre__formula-ejemplo strong {
  color: var(--color-texto-inverso);
}

.calculo-padre__formula-reglas {
  margin: 0;
  padding-left: var(--espaciado-xl);
  font-size: var(--fuente-pequeno);
  line-height: 1.6;
  color: var(--color-icono-utilitario);
}

.calculo-padre__metricas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}

.calculo-padre__metrica {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-secundario);
}

.calculo-padre__metrica--completos strong {
  color: var(--color-exito);
}

.calculo-padre__metrica--pendientes strong {
  color: var(--color-advertencia-texto);
}

.calculo-padre__metrica--exonerados strong {
  color: var(--color-texto-secundario);
}

.calculo-padre__barra-busqueda {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-md);
  flex-wrap: wrap;
}

.calculo-padre__busqueda-input {
  flex: 1;
  min-width: 280px;
}

.calculo-padre__btn-toggle-todos {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
  white-space: nowrap;
}

.calculo-padre__btn-toggle-todos:hover {
  background: var(--color-fondo);
  border-color: var(--color-borde-campo);
  color: var(--color-primario);
}

.calculo-padre__cargando,
.calculo-padre__vacio {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-4xl);
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio-md);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}

.calculo-padre__spinner {
  width: var(--icono-md);
  height: var(--icono-md);
  border: 2px solid var(--color-borde-campo);
  border-top-color: var(--color-primario);
  border-radius: var(--radio-circulo);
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
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}

.calculo-padre__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
  text-align: left;
}

.calculo-padre__tabla th {
  padding: var(--espaciado-md);
  background: var(--color-superficie-neutra);
  border-bottom: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

.calculo-padre__tabla td {
  padding: var(--espaciado-md);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.calculo-padre__fila--activa td {
  background: var(--color-fondo);
}

.calculo-padre__col-num {
  width: 40px;
  text-align: center;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}

.calculo-padre__col-estudiante {
  min-width: 220px;
}

.calculo-padre__col-estudiante strong {
  display: block;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.calculo-padre__col-estudiante small {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}

.calculo-padre__insignia-estado {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}

.calculo-padre__insignia-estado--completo {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}

.calculo-padre__insignia-estado--pendiente {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.calculo-padre__insignia-estado--exonerado {
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
}

.calculo-padre__hijo-header {
  display: grid;
  gap: 2px;
  text-align: center;
  min-width: 100px;
}

.calculo-padre__hijo-titulo {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto);
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calculo-padre__hijo-peso {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-normal);
}

.calculo-padre__celda-hijo {
  text-align: center;
}

.calculo-padre__nota-valor {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.calculo-padre__nota-exonerada {
  display: inline-block;
  padding: 2px var(--espaciado-xs);
  border-radius: var(--radio-xs);
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
  font-weight: var(--peso-fuerte);
  font-size: var(--fuente-pequeno);
}

.calculo-padre__nota-vacia {
  color: var(--color-deshabilitado-texto);
}

.calculo-padre__col-promedio {
  text-align: center;
  min-width: 100px;
}

.calculo-padre__promedio {
  font-size: var(--fuente-secundario);
}

.calculo-padre__promedio--completo {
  color: var(--color-primario);
}

.calculo-padre__promedio--pendiente {
  color: var(--color-deshabilitado-texto);
}

.calculo-padre__col-cneb {
  text-align: center;
  min-width: 80px;
}

.calculo-padre__cneb-badge {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-weight: var(--peso-enfasis);
  font-size: var(--fuente-pequeno);
  text-transform: uppercase;
}

.calculo-padre__cneb-badge--ad {
  background: var(--logro-ad-fondo);
  color: var(--logro-ad-texto);
}

.calculo-padre__cneb-badge--a {
  background: var(--logro-a-fondo);
  color: var(--logro-a-texto);
}

.calculo-padre__cneb-badge--b {
  background: var(--logro-b-fondo);
  color: var(--logro-b-texto);
}

.calculo-padre__cneb-badge--c {
  background: var(--logro-c-fondo);
  color: var(--logro-c-texto);
}

.calculo-padre__cneb-vacio {
  color: var(--color-deshabilitado-texto);
}

.calculo-padre__col-desglose {
  text-align: center;
  min-width: 130px;
}

.calculo-padre__btn-desglose {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  border: 1px solid var(--color-borde);
  background: var(--color-fondo);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
  white-space: nowrap;
}

.calculo-padre__btn-desglose:hover {
  background: var(--color-primario-10);
  border-color: var(--color-primario-35);
}

.calculo-padre__btn-desglose--activo {
  background: var(--color-primario-10);
  border-color: var(--color-primario);
  color: var(--color-primario);
}

.calculo-padre__fila-desglose {
  background: var(--color-fondo);
}

.calculo-padre__celda-desglose {
  padding: var(--espaciado-xs) var(--espaciado-md) !important;
  background: var(--color-fondo);
  border-bottom: 2px solid var(--color-borde) !important;
}

.calculo-padre__tarjeta-compacta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-md);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-left: 3px solid var(--color-primario);
  border-radius: var(--radio-sm);
  padding: var(--espaciado-sm) var(--espaciado-md);
  box-shadow: var(--sombra-sm);
  flex-wrap: wrap;
}

.calculo-padre__compacta-principal {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-sm);
  flex-wrap: wrap;
}

.calculo-padre__compacta-titulo {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  white-space: nowrap;
}

.calculo-padre__compacta-formula {
  font-family: monospace;
  font-size: var(--fuente-pequeno);
  background: var(--color-superficie-neutra);
  color: var(--color-texto);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-xs);
  border: 1px solid var(--color-borde);
}

.calculo-padre__compacta-aviso {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  padding: 2px var(--espaciado-sm);
  border-radius: var(--radio-xs);
}

.calculo-padre__compacta-aviso--pendiente {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.calculo-padre__compacta-aviso--exonerado {
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
}

.calculo-padre__fila--pendiente {
  background: var(--color-advertencia-8);
}

.calculo-padre__fila--exonerado {
  background: var(--color-fondo);
}

.calculo-padre__acciones-pie {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--espaciado-sm);
}
</style>
