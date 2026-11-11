<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { BookOpen, CalendarDays, ClipboardList, Info } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import TablaCobros from '@/modules/financiero/components/TablaCobros.vue';
import type { Cobro, EstadoCuenta } from '@/modules/financiero/types/Pago';
import SelectorRepresentado, {
  type OpcionRepresentado,
} from '@/modules/matricula/components/SelectorRepresentado.vue';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import { formatearFecha, iniciales, nombreCompleto } from '@/modules/matricula/utils/formato';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const opciones = ref<OpcionRepresentado[]>([]);
const estudianteId = ref('');
const anioEscolarId = ref(
  typeof route.query.periodo === 'string'
    ? route.query.periodo
    : ''
);
const cuenta = ref<EstadoCuenta | null>(null);
const cargando = ref(true);

/** Más reciente primero, como en el estado de cuenta impreso. */
function recientesPrimero(cobros: Cobro[]): Cobro[] {
  return [...cobros].sort((a, b) => b.fechaLimitePago.localeCompare(a.fechaLimitePago));
}

const pensiones = computed(() => recientesPrimero(cuenta.value?.pensiones ?? []));
// Pensiones que todavía deben pagarse
const pensionesPorPagar = computed(() =>
  pensiones.value.filter(
    (pension) =>
      pension.estado === 'PENDIENTE' ||
      pension.estado === 'VENCIDO'
  )
);
// Historial de pensiones canceladas
const pensionesPagadas = computed(() =>
  pensiones.value.filter(
    (pension) => pension.estado === 'PAGADO'
  )
);
// Controla la visualización del historial
const viendoPensionesPagadas = computed(
  () => route.query.vista === 'pagadas'
);

function irAPensionesPagadas(): void {
  void router.push({
    query: {
      ...route.query,
      estudiante: estudianteId.value,
      periodo: anioEscolarId.value || undefined,
      vista: 'pagadas',
    },
  });
}

function volverAEstadoCuenta(): void {
  void router.push({
    query: {
      ...route.query,
      periodo: anioEscolarId.value || undefined,
      vista: undefined,
    },
  });
}
const actividades = computed(() => recientesPrimero(cuenta.value?.actividades ?? []));
const cobrosMatricula = computed(() => cuenta.value?.matricula ?? []);

/** Con la matrícula por pagar, su cobro va primero: es lo que la familia debe atender. */
const matriculaPendiente = computed(() =>
  cobrosMatricula.value.some((c) => c.estado === 'PENDIENTE' || c.estado === 'VENCIDO'),
);

const ubicacion = computed(() => {
  if (!cuenta.value?.grado) {
    return null;
  }
  return cuenta.value.seccion
    ? `${cuenta.value.grado} — Sección ${cuenta.value.seccion}`
    : cuenta.value.grado;
});

const sinCobros = computed(
  () =>
    cuenta.value !== null &&
    cobrosMatricula.value.length === 0 &&
    pensiones.value.length === 0 &&
    actividades.value.length === 0,
);

async function cargarHijos(): Promise<void> {
  const familia = await portalApoderadoService.obtenerMatricula();
  opciones.value = familia.representados.map((r) => ({
    id: r.estudianteId,
    nombres: r.nombres,
    apellidoPaterno: r.apellidoPaterno,
    apellidoMaterno: r.apellidoMaterno,
    detalle: r.gradoActual
      ? `${r.gradoActual.nombre}${r.seccionActual ? ` — Sección ${r.seccionActual}` : ''}`
      : (r.gradoDestino?.nombre ?? null),
  }));
  const pedido = typeof route.query.estudiante === 'string' ? route.query.estudiante : '';
  estudianteId.value = opciones.value.some((o) => o.id === pedido)
    ? pedido
    : (opciones.value[0]?.id ?? '');
}

async function cargarCuenta(): Promise<void> {
  if (!estudianteId.value) {
    cuenta.value = null;
    return;
  }
  limpiarError();
  cargando.value = true;
  try {
    cuenta.value = await portalApoderadoService.obtenerEstadoCuenta(
      estudianteId.value,
      anioEscolarId.value || undefined,
    );
    anioEscolarId.value = cuenta.value.anioEscolarId ?? '';
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}


watch(estudianteId, (id, anterior) => {
  if (!id) {
    return;
  }

  if (anterior && anterior !== id) {
    // Cada estudiante tiene sus propios periodos.
    anioEscolarId.value = '';
    cuenta.value = null;

    // Quitar el periodo anterior y regresar
    // al estado de cuenta del nuevo estudiante.
    void router.replace({
      query: {
        ...route.query,
        estudiante: id,
        periodo: undefined,
        vista: undefined,
      },
    });

    void cargarCuenta();
  } else if (route.query.estudiante !== id) {
    void router.replace({
      query: {
        ...route.query,
        estudiante: id,
      },
    });
  }
});

function handleCambiarPeriodo(evento: Event): void {
  anioEscolarId.value =
    (evento.target as HTMLSelectElement).value;

  void router.replace({
    query: {
      ...route.query,
      periodo: anioEscolarId.value,
    },
  });

  void cargarCuenta();
}

function handlePagar(cobro: Cobro): void {
  router.push({ name: 'apoderado-pago-detalle', params: { obligacionId: cobro.id } });
}

function handleVerComprobante(id: string): void {
  router.push({ name: 'comprobante-pago', params: { id } });
}

onMounted(async () => {
  try {
    await cargarHijos();
    await cargarCuenta();
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>


<template>
  <section class="estado-cuenta">
    <!-- Selección de estudiante y año -->
    <div class="estado-cuenta__filtros">
      <SelectorRepresentado
        v-if="opciones.length > 1"
        v-model="estudianteId"
        :opciones="opciones"
        etiqueta="Hijo(a)"
      />

      <label
        v-if="cuenta && cuenta.periodos.length"
        class="estado-cuenta__periodo"
      >
        <span class="sr-only">Periodo escolar</span>
        <select
          :value="anioEscolarId"
          @change="handleCambiarPeriodo"
        >
          <option
            v-for="p in cuenta.periodos"
            :key="p.anioEscolarId"
            :value="p.anioEscolarId"
          >
            Periodo escolar {{ p.anio }}
          </option>
        </select>
      </label>
    </div>

    <header>
      <h1 class="estado-cuenta__titulo">
        {{
          viendoPensionesPagadas
            ? 'Pensiones pagadas'
            : 'Estado de cuenta'
        }}
      </h1>

      <p v-if="cuenta" class="estado-cuenta__subtitulo">
        {{
          viendoPensionesPagadas
            ? `Consulta el historial de pensiones pagadas de ${cuenta.nombres} ${cuenta.apellidoPaterno}.`
            : `Consulta y realiza los pagos de ${cuenta.nombres} ${cuenta.apellidoPaterno}.`
        }}
      </p>
    </header>

    <BaseAlerta
      v-if="mensaje"
      :tipo="tipoAlerta"
    >
      {{ mensaje }}
    </BaseAlerta>

    <p v-if="cargando" class="estado-cuenta__nota">
      Cargando estado de cuenta…
    </p>

    <BaseAlerta
      v-else-if="opciones.length === 0 && !mensaje"
      tipo="info"
    >
      Aún no tiene estudiantes vinculados a su cuenta.
    </BaseAlerta>

    <template v-else-if="cuenta">

      <!-- Datos del estudiante -->
      <article class="estado-cuenta__estudiante">
        <span
          class="estado-cuenta__avatar"
          aria-hidden="true"
        >
          {{ iniciales(cuenta) }}
        </span>

        <div>
          <p class="estado-cuenta__nombre">
            {{ nombreCompleto(cuenta) }}

            <span
              v-if="ubicacion"
              class="estado-cuenta__chip"
            >
              {{ ubicacion }}
            </span>
          </p>

          <p class="estado-cuenta__nota">
            Código de estudiante:
            {{ cuenta.codigoEstudiante }}
          </p>
        </div>
      </article>

      <!-- VISTA: PENSIONES PAGADAS -->
      <template v-if="viendoPensionesPagadas">

        <div class="estado-cuenta__volver">
          <button
            type="button"
            class="estado-cuenta__historial-boton"
            @click="volverAEstadoCuenta"
          >
            ← Volver al estado de cuenta
          </button>
        </div>

        <TablaCobros
          v-if="pensionesPagadas.length"
          titulo="Pensiones pagadas"
          :icono="BookOpen"
          :cobros="pensionesPagadas"
          :visibles="pensionesPagadas.length"
          unidad="cuotas"
          unidad-singular="cuota"
          @ver-comprobante="handleVerComprobante"
        />

        <BaseAlerta v-else tipo="info">
          No hay pensiones pagadas en este periodo.
        </BaseAlerta>

      </template>

      <!-- VISTA: ESTADO DE CUENTA -->
      <template v-else>

        <div
          v-if="matriculaPendiente"
          class="estado-cuenta__aviso"
          role="note"
        >
          <Info aria-hidden="true" />

          <p>
            Para completar la matrícula del periodo
            escolar {{ cuenta.anio }}, debe realizar
            el pago del derecho de matrícula hasta el
            {{ formatearFecha(cobrosMatricula[0]?.fechaLimitePago) }}.
          </p>
        </div>

        <BaseAlerta
          v-if="sinCobros"
          tipo="info"
        >
          <template
            v-if="cuenta.estadoMatricula === 'PENDIENTE_VALIDACION'"
          >
            La ficha de matrícula está en revisión.
            La orden de pago aparecerá aquí cuando
            el colegio la apruebe.
          </template>

          <template v-else>
            No hay cobros registrados en este periodo.
          </template>
        </BaseAlerta>

        <!-- Matrícula pendiente -->
        <TablaCobros
          v-if="matriculaPendiente"
          :titulo="`Matrícula escolar ${cuenta.anio}`"
          :icono="ClipboardList"
          :cobros="cobrosMatricula"
          unidad="obligaciones"
          unidad-singular="obligación"
          @pagar="handlePagar"
          @ver-comprobante="handleVerComprobante"
        />

        <!-- Todas las pensiones por pagar -->
        <TablaCobros
          v-if="pensionesPorPagar.length"
          titulo="Pensiones por pagar"
          :icono="BookOpen"
          :cobros="pensionesPorPagar"
          :visibles="pensionesPorPagar.length"
          unidad="cuotas"
          unidad-singular="cuota"
          @pagar="handlePagar"
          @ver-comprobante="handleVerComprobante"
        />

        <!-- Navegar al historial -->
        <div
          v-if="pensiones.length"
          class="estado-cuenta__historial"
        >
          <button
            type="button"
            class="estado-cuenta__historial-boton"
            @click="irAPensionesPagadas"
          >
            Ver pensiones pagadas
            ({{ pensionesPagadas.length }})
            →
          </button>
        </div>

        <!-- Actividades escolares -->
        <TablaCobros
          v-if="actividades.length"
          titulo="Actividades escolares"
          :icono="CalendarDays"
          :cobros="actividades"
          unidad="actividades"
          unidad-singular="actividad"
          texto-ver-mas="Ver más actividades"
          @pagar="handlePagar"
          @ver-comprobante="handleVerComprobante"
        />

        <!-- Matrícula pagada -->
        <TablaCobros
          v-if="!matriculaPendiente && cobrosMatricula.length"
          :titulo="`Matrícula ${cuenta.anio}`"
          :icono="ClipboardList"
          :cobros="cobrosMatricula"
          unidad="obligaciones"
          unidad-singular="obligación"
          @pagar="handlePagar"
          @ver-comprobante="handleVerComprobante"
        />

      </template>

    </template>

  </section>
</template>

<style scoped>
.estado-cuenta {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  width: 100%;
  max-width: none;
  min-width: 0;
  box-sizing: border-box;
}

.estado-cuenta__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: flex-end;
}

.estado-cuenta__periodo select {
  min-height: var(--alto-control);
  padding: 0 var(--espacio-xl) 0 var(--espacio-md);
  font: inherit;
  font-weight: 500;
  color: var(--color-primario);
  cursor: pointer;
  background-color: var(--color-primario-suave);
  border: 1px solid color-mix(in srgb, var(--color-primario) 30%, transparent);
  border-radius: var(--radio);
}

.estado-cuenta__periodo select:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.estado-cuenta__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
}

.estado-cuenta__subtitulo,
.estado-cuenta__nota {
  color: var(--color-texto-secundario);
}

.estado-cuenta__nota {
  font-size: var(--texto-secundario);
}

.estado-cuenta__estudiante {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-left: 4px solid var(--color-primario);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.estado-cuenta__avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  font-weight: 700;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: 50%;
}

.estado-cuenta__nombre {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: center;
  font-size: var(--texto-subtitulo);
  font-weight: 700;
}

.estado-cuenta__chip {
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: 999px;
}

.estado-cuenta__aviso {
  display: flex;
  gap: var(--espacio-sm);
  align-items: flex-start;
  padding: var(--espacio-md) var(--espacio-lg);
  background-color: color-mix(in srgb, var(--color-info) 7%, var(--color-superficie));
  border: 1px solid color-mix(in srgb, var(--color-info) 30%, transparent);
  border-radius: var(--radio);
}

.estado-cuenta__aviso svg {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  color: var(--color-info);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.estado-cuenta__historial {
  display: flex;
  justify-content: center;
}

.estado-cuenta__historial-boton {
  padding: var(--espacio-sm) var(--espacio-lg);
  font: inherit;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-primario);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  cursor: pointer;
}

.estado-cuenta__historial-boton:hover {
  background-color: var(--color-primario-suave);
}

.estado-cuenta__historial-boton:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.estado-cuenta__volver {
  display: flex;
  justify-content: flex-start;
}
</style>
