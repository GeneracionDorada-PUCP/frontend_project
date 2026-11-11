<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AlertCircle,
  Award,
  Calculator,
  CheckCircle2,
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

async function cargarConsolidacion(): Promise<void> {
  if (!props.padre || props.hijos.length === 0) {
    estudiantesConsolidados.value = [];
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

      <!-- Nota metodológica institucional (Normativa AC-H16) -->
      <div class="calculo-padre__aviso-metodologico" role="note">
        <ShieldCheck :size="22" class="calculo-padre__icono-aviso" aria-hidden="true" />
        <div>
          <strong>Nota metodológica institucional:</strong>
          <p>
            El resultado del entregable padre es una <em>consolidación automática y ponderada</em> de sus
            hojas terminales evaluables. No constituye evidencia directa ni admite calificación manual.
            Este resultado calculado alimenta como un solo aporte a la competencia curricular asociada
            (AC-H11) y a la consolidación del curso.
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

      <!-- Barra de búsqueda / filtro -->
      <div class="calculo-padre__barra-busqueda">
        <BaseInput
          v-model="filtro"
          tipo="search"
          placeholder="Buscar estudiante por código o apellidos y nombres…"
          :icono="Search"
          aria-label="Buscar estudiante en la consolidación"
        />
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
            <tr
              v-for="(estudiante, idx) in estudiantesFiltrados"
              :key="estudiante.matriculaId"
              :class="{
                'calculo-padre__fila--pendiente': estudiante.estado === 'PENDIENTE',
                'calculo-padre__fila--exonerado': estudiante.estado === 'EXONERADO',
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
              <!-- Desglose paso a paso -->
              <td class="calculo-padre__col-desglose">
                <code class="calculo-padre__formula-desglose">
                  {{ estudiante.desgloseFormula }}
                </code>
              </td>
            </tr>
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
  font-size: var(--texto-base);
  color: var(--color-texto);
}

.calculo-padre__cabecera {
  display: grid;
  gap: var(--espacio-xs);
}

.calculo-padre__insignias {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: center;
}

.calculo-padre__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radio-pildora);
  background: #f1f5f9;
  color: var(--color-texto-secundario);
  font-size: 12px;
  font-weight: 500;
}

.calculo-padre__chip--padre {
  background: var(--color-primario-suave);
  color: var(--color-primario);
  font-weight: 700;
}

.calculo-padre__chip--competencia {
  background: #f0fdf4;
  color: var(--color-exito-texto);
  font-weight: 600;
}

.calculo-padre__descripcion {
  margin: 4px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.calculo-padre__aviso-metodologico {
  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
  padding: var(--espacio-md) var(--espacio-lg);
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: var(--radio);
  color: #1e40af;
}

.calculo-padre__icono-aviso {
  flex-shrink: 0;
  margin-top: 2px;
  color: #2563eb;
}

.calculo-padre__aviso-metodologico strong {
  display: block;
  margin-bottom: 2px;
  font-size: 13.5px;
}

.calculo-padre__aviso-metodologico p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #1e3a8a;
}

.calculo-padre__formula-card {
  padding: var(--espacio-md) var(--espacio-lg);
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.calculo-padre__formula-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--espacio-sm);
}

.calculo-padre__formula-titulo {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 13.5px;
  color: #1e293b;
}

.calculo-padre__formula-badge {
  padding: 2px 8px;
  background: #e2e8f0;
  border-radius: var(--radio-pildora);
  font-size: 11px;
  font-weight: 600;
  color: #475569;
  text-transform: uppercase;
}

.calculo-padre__formula-cuerpo {
  display: grid;
  gap: var(--espacio-sm);
}

.calculo-padre__formula-expresion {
  display: grid;
  gap: 4px;
  padding: var(--espacio-sm) var(--espacio-md);
  background: #ffffff;
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio);
}

.calculo-padre__formula-expresion code {
  font-family: monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--color-primario);
}

.calculo-padre__formula-ejemplo {
  color: var(--color-texto-secundario);
  font-size: 12px;
}

.calculo-padre__formula-reglas {
  margin: 0;
  padding-left: var(--espacio-lg);
  font-size: 12px;
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.calculo-padre__metricas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
}

.calculo-padre__metrica {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: #ffffff;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-pildora);
  font-size: 12.5px;
  color: var(--color-texto-secundario);
}

.calculo-padre__metrica strong {
  color: var(--color-texto);
}

.calculo-padre__metrica--completos strong {
  color: var(--color-exito);
}

.calculo-padre__metrica--pendientes strong {
  color: var(--color-advertencia);
}

.calculo-padre__metrica--exonerados strong {
  color: #7c3aed;
}

.calculo-padre__barra-busqueda {
  max-width: 480px;
}

.calculo-padre__cargando,
.calculo-padre__vacio {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-xl);
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio);
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.calculo-padre__spinner {
  width: 18px;
  height: 18px;
  border: 2px solid var(--color-borde);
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
  font-size: 12.5px;
  text-align: left;
}

.calculo-padre__tabla th {
  padding: 10px 12px;
  background: #f8fafc;
  border-bottom: 2px solid var(--color-borde);
  font-weight: 700;
  color: #334155;
  white-space: nowrap;
}

.calculo-padre__hijo-header {
  display: grid;
  gap: 2px;
}

.calculo-padre__hijo-titulo {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calculo-padre__hijo-peso {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-primario);
}

.calculo-padre__tabla td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.calculo-padre__col-num {
  width: 36px;
  text-align: center;
  color: var(--color-texto-secundario);
}

.calculo-padre__col-estudiante {
  min-width: 180px;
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
  padding: 2px 8px;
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

.calculo-padre__celda-hijo {
  text-align: center;
  font-weight: 600;
}

.calculo-padre__nota-valor {
  color: #1e293b;
}

.calculo-padre__nota-exonerada {
  display: inline-block;
  padding: 1px 6px;
  border-radius: var(--radio-pildora);
  background: #f3e8ff;
  color: #7e22ce;
  font-size: 10px;
  font-weight: 700;
}

.calculo-padre__nota-vacia {
  color: #94a3b8;
}

.calculo-padre__col-promedio {
  text-align: center;
  font-size: 13.5px;
}

.calculo-padre__promedio--completo {
  color: var(--color-primario);
}

.calculo-padre__promedio--pendiente {
  color: var(--color-texto-secundario);
}

.calculo-padre__col-cneb {
  text-align: center;
}

.calculo-padre__cneb-badge {
  display: inline-block;
  padding: 2px 8px;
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

.calculo-padre__formula-desglose {
  display: block;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: monospace;
  font-size: 11px;
  color: #475569;
  background: #f8fafc;
  padding: 2px 6px;
  border-radius: 4px;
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
