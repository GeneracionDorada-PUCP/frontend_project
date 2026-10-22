<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ClipboardList,
  FilePlus2,
  Plus,
  Users,
} from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import EntregableConfirmacion from '../components/entregables/EntregableConfirmacion.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import EntregableTarjeta from '../components/entregables/EntregableTarjeta.vue';
import { useEntregablesStore } from '../stores/entregablesStore';
import { entregablesService } from '../services/entregablesService';
import type { CursoAsignado, PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type {
  DatosFormularioEntregable,
  Entregable,
  PonderacionEntregable,
} from '../types/Entregable';

const route = useRoute();
const entregablesStore = useEntregablesStore();

const { entregables, resumen, cargando, mensajeError, errorResumen } =
  storeToRefs(entregablesStore);
const asignacion = ref<CursoAsignado | null>(null);
const periodos = ref<PeriodoAcademicoApiDto[]>([]);
const periodoId = ref('');
const cargandoContexto = ref(true);
const { mensaje: errorContexto, manejarError, limpiarError } = useErrorApi();
const periodoSeleccionado = computed(() => periodos.value.find((p) => p.id === periodoId.value));

type PasoRegistro = 'cerrado' | 'formulario' | 'confirmacion';

const pasoRegistro = ref<PasoRegistro>('cerrado');

const borrador = ref<DatosFormularioEntregable | null>(null);

const entregableSeleccionadoId = ref<string | null>(null);
const ponderacionesAbiertas = ref(false);

function handleVerDetalle(entregable: Entregable): void {
  entregableSeleccionadoId.value = entregable.id;
}

function handleCerrarDetalle(): void {
  entregableSeleccionadoId.value = null;
}

const cursoSeleccionado = computed(() => {
  const curso = asignacion.value;
  if (!curso) return null;
  return {
    ...curso,
    periodoAcademicoId: periodoSeleccionado.value?.id ?? '',
    periodoNombre: periodoSeleccionado.value
      ? `Periodo ${periodoSeleccionado.value.orden}`
      : 'Sin periodo disponible',
  };
});

const estadoPeriodo = computed(() => periodoSeleccionado.value?.estado ?? null);
const entregablesRaiz = computed(() =>
  entregables.value.filter(
    (entregable) =>
      entregable.entregablePadreId === null &&
      entregable.asignacionCursoId === cursoSeleccionado.value?.id &&
      entregable.periodoAcademicoId === cursoSeleccionado.value?.periodoAcademicoId,
  ),
);
const entregableSeleccionado = computed(
  () =>
    entregablesRaiz.value.find((entregable) => entregable.id === entregableSeleccionadoId.value) ??
    null,
);
const sumaPesos = computed(() => resumen.value?.totalPesoPadres ?? null);

function cerrarModales(): void {
  pasoRegistro.value = 'cerrado';
  borrador.value = null;
  entregableSeleccionadoId.value = null;
  ponderacionesAbiertas.value = false;
}

watch(
  () => route.params.asignacionCursoId,
  async (id, _anterior, onCleanup) => {
    let vigente = true;
    onCleanup(() => {
      vigente = false;
    });
    cerrarModales();
    entregablesStore.limpiar();
    asignacion.value = null;
    periodos.value = [];
    periodoId.value = '';
    cargandoContexto.value = true;
    limpiarError();
    try {
      const cursos = await entregablesService.listarCursos();
      if (!vigente) return;
      const curso = cursos.find((c) => c.id === String(id ?? ''));
      if (!curso) return;
      asignacion.value = curso;
      const resultado = await entregablesService.listarPeriodos(curso.anioEscolarId);
      if (!vigente) return;
      periodos.value = resultado
        .filter((p) => p.anioEscolarId === curso.anioEscolarId)
        .sort((a, b) => a.orden - b.orden);
      periodoId.value =
        periodos.value.find((p) => p.estado === 'ABIERTO')?.id ?? periodos.value[0]?.id ?? '';
    } catch (error) {
      if (vigente) manejarError(error);
    } finally {
      if (vigente) cargandoContexto.value = false;
    }
  },
  { immediate: true },
);

function handleAbrirPonderaciones(): void {
  if (cargando.value || estadoPeriodo.value !== 'ABIERTO' || entregablesRaiz.value.length === 0)
    return;
  entregablesStore.mensajeError = null;
  ponderacionesAbiertas.value = true;
}

async function handleGuardarPonderaciones(ponderaciones: PonderacionEntregable[]): Promise<void> {
  const curso = cursoSeleccionado.value;
  if (!curso || estadoPeriodo.value !== 'ABIERTO' || cargando.value) return;
  const periodoAcademicoId = curso.periodoAcademicoId;
  const guardado = await entregablesStore.reponderar({
    asignacionCursoId: curso.id,
    periodoAcademicoId: curso.periodoAcademicoId,
    ponderaciones,
  });
  if (
    guardado &&
    cursoSeleccionado.value?.id === curso.id &&
    periodoId.value === periodoAcademicoId
  )
    ponderacionesAbiertas.value = false;
}

watch(
  [asignacion, periodoSeleccionado],

  async ([curso, periodo]) => {
    cerrarModales();
    if (!curso || !periodo) {
      entregablesStore.limpiar();
      return;
    }

    await entregablesStore.cargar(curso.id, periodo.id, periodo.estado);
  },
  { immediate: true },
);

function handleMostrarFormulario(): void {
  if (cargando.value || estadoPeriodo.value !== 'ABIERTO') return;
  entregablesStore.mensajeError = null;
  borrador.value = null;
  pasoRegistro.value = 'formulario';
}

function handleContinuar(datos: DatosFormularioEntregable): void {
  borrador.value = { ...datos };
  pasoRegistro.value = 'confirmacion';
}

function handleVolverEditar(): void {
  pasoRegistro.value = 'formulario';
}

function handleCancelar(): void {
  pasoRegistro.value = 'cerrado';
  borrador.value = null;
}

async function handleConfirmarGuardar(): Promise<void> {
  const curso = cursoSeleccionado.value;
  const datos = borrador.value;

  if (!curso || !datos || cargando.value || estadoPeriodo.value !== 'ABIERTO') {
    return;
  }

  const guardado = await entregablesStore.registrar({
    asignacionCursoId: curso.id,
    periodoAcademicoId: curso.periodoAcademicoId,
    entregablePadreId: null,
    nombre: datos.nombre,
    descripcion: datos.descripcion,
    fechaLimite: datos.fechaLimite,
    peso: datos.peso,
  });

  if (
    guardado &&
    cursoSeleccionado.value?.id === curso.id &&
    periodoId.value === curso.periodoAcademicoId
  ) {
    pasoRegistro.value = 'cerrado';
    borrador.value = null;
  }
}
</script>

<template>
  <section v-if="cargandoContexto" class="panel" role="status">
    Cargando curso y periodos...
  </section>
  <section v-else-if="errorContexto" class="panel error" role="alert">
    <p>{{ errorContexto }}</p>
    <RouterLink :to="{ name: 'docente-cursos-entregables' }">Volver a mis cursos</RouterLink>
  </section>
  <section v-else-if="cursoSeleccionado" class="registro-entregables">
    <!-- Navegación al listado de cursos -->
    <RouterLink class="volver" :to="{ name: 'docente-cursos-entregables' }">
      <ArrowLeft :size="18" aria-hidden="true" />
      Volver a mis cursos
    </RouterLink>

    <!-- Información del curso -->
    <header class="encabezado-curso panel">
      <h1>
        {{ cursoSeleccionado.nombre }} —
        {{ cursoSeleccionado.grado }}
        {{ cursoSeleccionado.seccion }}
      </h1>

      <p>
        Área curricular:
        <strong>{{ cursoSeleccionado.areaCurricular ?? 'No disponible' }}</strong>
      </p>
    </header>

    <label for="periodo-entregables">Periodo académico</label>
    <select id="periodo-entregables" v-model="periodoId" :disabled="cargando || !periodos.length">
      <option v-if="!periodos.length" value="">Sin periodos disponibles</option>
      <option v-for="periodo in periodos" :key="periodo.id" :value="periodo.id">
        Periodo {{ periodo.orden }} · {{ periodo.estado === 'ABIERTO' ? 'Abierto' : 'Cerrado' }}
      </option>
    </select>

    <!-- Navegación interna, aún sin lógica de competencias -->
    <div class="pestanas">
      <span class="pestana pestana-activa">
        <ClipboardList :size="17" aria-hidden="true" />
        Entregables ({{ entregablesRaiz.length }})
      </span>

      <span class="pestana pestana-pendiente"> Competencias · Próximamente </span>
    </div>

    <!-- Resumen del curso y periodo -->
    <div class="resumen">
      <article class="indicador panel">
        <h2>Curso y sección</h2>
        <p>
          <BookOpen :size="18" aria-hidden="true" />
          {{ cursoSeleccionado.nombre }}
          ({{ cursoSeleccionado.grado }} {{ cursoSeleccionado.seccion }})
        </p>
      </article>

      <article class="indicador panel">
        <h2>Periodo</h2>
        <p>
          <CalendarDays :size="18" aria-hidden="true" />
          {{ cursoSeleccionado.periodoNombre }} ·
          {{ cursoSeleccionado.anioEscolar }}
        </p>
      </article>

      <article class="indicador panel">
        <h2>Entregables creados</h2>
        <p>
          <ClipboardList :size="18" aria-hidden="true" />
          {{ entregablesRaiz.length }} entregables
        </p>
      </article>

      <article class="indicador panel">
        <h2>Estudiantes matriculados</h2>
        <p>
          <Users :size="18" aria-hidden="true" />
          {{ cursoSeleccionado.estudiantesMatriculados ?? '—' }}
          estudiantes
        </p>
      </article>
    </div>

    <p class="aviso-periodo">
      Estado del periodo:
      {{
        estadoPeriodo === 'ABIERTO'
          ? 'Abierto'
          : estadoPeriodo === 'CERRADO'
            ? 'Cerrado'
            : 'No disponible'
      }}.
      <span v-if="estadoPeriodo !== 'ABIERTO'"
        >La creación de entregables y la modificación de ponderaciones están bloqueadas.</span
      >
    </p>
    <p v-if="errorResumen" class="error" role="alert">
      No se pudo consultar el resumen: {{ errorResumen }}
    </p>
    <div v-if="resumen" class="panel">
      <p>{{ resumen.formulaTexto }}</p>
      <p v-for="item in resumen.entregables" :key="item.id">
        {{ item.titulo }}: {{ item.porcentajeRelativo }} %
      </p>
    </div>

    <!-- Resumen de ponderaciones numéricas -->
    <div v-if="entregablesRaiz.length > 0" class="barra-listado panel">
      <div>
        <h2>Entregables del periodo</h2>
        <p>
          Suma de pesos relativos:
          <strong>{{ sumaPesos ?? 'No disponible' }}</strong>
        </p>
      </div>

      <div class="acciones-listado">
        <BaseBoton
          variante="secundario"
          :deshabilitado="cargando || estadoPeriodo !== 'ABIERTO'"
          @click="handleAbrirPonderaciones"
          >Configurar ponderaciones</BaseBoton
        >
        <button
          type="button"
          class="boton-primario"
          :disabled="cargando || estadoPeriodo !== 'ABIERTO'"
          @click="handleMostrarFormulario"
        >
          <Plus :size="17" aria-hidden="true" />
          Crear entregable
        </button>
      </div>
    </div>

    <!-- Estados del listado -->
    <div v-if="cargando" class="estado-listado panel" role="status">Cargando entregables...</div>

    <div v-else-if="mensajeError" class="estado-listado panel error" role="alert">
      {{ mensajeError }}
    </div>

    <div v-else-if="entregablesRaiz.length === 0" class="estado-vacio panel">
      <div class="icono-vacio">
        <FilePlus2 :size="36" aria-hidden="true" />
      </div>

      <h2>No hay entregables creados para este periodo</h2>

      <p>
        Comienza creando un entregable para organizar las evaluaciones del curso. Podrás configurar
        sus pesos relativos y asociarlo a competencias cuando corresponda.
      </p>

      <button
        type="button"
        class="boton-primario"
        :disabled="estadoPeriodo !== 'ABIERTO'"
        @click="handleMostrarFormulario"
      >
        <Plus :size="18" aria-hidden="true" />
        Crear entregable
      </button>
    </div>

    <div v-else class="lista-entregables">
      <EntregableTarjeta
        v-for="entregable in entregablesRaiz"
        :key="entregable.id"
        :entregable="entregable"
        @ver-detalle="handleVerDetalle"
      />
    </div>

    <EntregableFormulario
      v-if="pasoRegistro === 'formulario' && cursoSeleccionado"
      :valores-iniciales="borrador"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      @continuar="handleContinuar"
      @cancelar="handleCancelar"
    />

    <EntregableConfirmacion
      v-if="pasoRegistro === 'confirmacion' && cursoSeleccionado && borrador"
      :datos="borrador"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleConfirmarGuardar"
      @volver-editar="handleVolverEditar"
      @cancelar="handleCancelar"
    />

    <EntregablePonderaciones
      v-if="ponderacionesAbiertas"
      :entregables="entregablesRaiz"
      :curso-nombre="`${cursoSeleccionado.nombre} — ${cursoSeleccionado.grado} ${cursoSeleccionado.seccion}`"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :periodo-activo="estadoPeriodo === 'ABIERTO'"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleGuardarPonderaciones"
      @cancelar="ponderacionesAbiertas = false"
    />

    <EntregableDetalle
      v-if="entregableSeleccionado"
      :entregable="entregableSeleccionado"
      :curso-nombre="cursoSeleccionado.nombre"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      @cerrar="handleCerrarDetalle"
    />
  </section>

  <!-- La URL no corresponde a un curso disponible -->
  <section v-else class="curso-inexistente panel">
    <h1>Curso no encontrado</h1>
    <p>No existe una asignación con el identificador solicitado.</p>
    <RouterLink :to="{ name: 'docente-cursos-entregables' }"> Volver a mis cursos </RouterLink>
  </section>
</template>

<style scoped>
.registro-entregables {
  display: grid;
  gap: 1.5rem;
}

.panel {
  background: var(--color-superficie, #fff);
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.625rem;
  padding: 1.25rem;
}

.volver {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  width: fit-content;
  color: var(--color-primario, #2344b4);
  text-decoration: none;
  font-weight: 500;
}

.encabezado-curso h1 {
  margin: 0 0 0.5rem;
  font-size: 1.6rem;
}

.encabezado-curso p {
  margin: 0;
  color: var(--color-texto-secundario, #64748b);
}

.pestanas {
  display: flex;
  gap: 1.5rem;
  border-bottom: 1px solid var(--color-borde, #dce4ef);
}

.pestana {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 0;
  font-weight: 600;
}

.pestana-activa {
  color: var(--color-primario, #2344b4);
  border-bottom: 2px solid currentColor;
}

.pestana-pendiente {
  color: var(--color-texto-secundario, #64748b);
  opacity: 0.7;
}

.resumen {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
}

.indicador h2 {
  margin: 0 0 0.75rem;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: var(--color-texto-secundario, #64748b);
}

.indicador p {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-weight: 600;
}

.indicador svg {
  flex-shrink: 0;
  color: var(--color-primario, #2344b4);
}

.aviso-periodo {
  margin: 0;
  color: var(--color-texto-secundario, #64748b);
  font-size: 0.875rem;
}

.barra-listado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.acciones-listado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}

.barra-listado h2 {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
}

.barra-listado p {
  margin: 0;
  color: var(--color-texto-secundario, #64748b);
}

.boton-primario,
.boton-secundario {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.375rem;
  padding: 0.75rem 1rem;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.boton-primario {
  background: var(--color-primario, #2344b4);
  color: #fff;
  border: 1px solid transparent;
}

.boton-secundario {
  background: transparent;
  color: var(--color-primario, #2344b4);
  border: 1px solid var(--color-borde, #dce4ef);
}

.boton-primario:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error {
  color: #b91c1c;
}

.estado-listado {
  text-align: center;
}

.estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
  min-height: 400px;
  text-align: center;
}

.estado-vacio h2,
.estado-vacio p {
  margin: 0;
}

.estado-vacio p {
  max-width: 620px;
  color: var(--color-texto-secundario, #64748b);
  line-height: 1.6;
}

.icono-vacio {
  display: grid;
  place-items: center;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: #eef4ff;
  color: var(--color-primario, #2344b4);
}

.lista-entregables {
  display: grid;
  gap: 1rem;
}

.curso-inexistente {
  display: grid;
  gap: 1rem;
}

@media (max-width: 1000px) {
  .resumen {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .resumen {
    grid-template-columns: 1fr;
  }

  .barra-listado {
    flex-direction: column;
    align-items: stretch;
  }

  .estado-vacio {
    min-height: 300px;
  }
}
</style>
