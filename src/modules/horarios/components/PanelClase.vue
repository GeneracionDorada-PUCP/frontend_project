<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { X } from '@lucide/vue';

import type { SeleccionCelda } from '@/modules/horarios/components/GrillaHorario.vue';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import {
  DIAS_SEMANA,
  type VistaDisponibilidad,
  type VistaDocentesCurso,
} from '@/modules/horarios/types/Horario';
import {
  describirRango,
  franjasDeClase,
  franjasDelDia,
  franjasLibresDesde,
} from '@/modules/horarios/utils/grilla';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

interface Props {
  seleccion: SeleccionCelda;
  /** Muestra la clase sin permitir cambios (horario aprobado, año cerrado o usuario sin permiso). */
  soloLectura?: boolean;
}

const props = withDefaults(defineProps<Props>(), { soloLectura: false });

const emit = defineEmits<{ cerrar: [] }>();

const store = useArmadoHorarioStore();
const toast = useToast();
const confirmar = useConfirmar();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const idTitulo = useId();
const panel = ref<HTMLElement | null>(null);
let elementoPrevio: HTMLElement | null = null;

const cursoId = ref<ValorSelect>(null);
const horas = ref<ValorSelect>(null);
const docenteId = ref<ValorSelect>(null);
const disponibilidad = ref<VistaDisponibilidad | null>(null);
const docentesCurso = ref<VistaDocentesCurso | null>(null);
const consultando = ref(false);
// Identifica la última consulta lanzada: una respuesta tardía de una anterior se descarta.
let consultaVigente = 0;

const columna = computed(() => franjasDelDia(store.filas, props.seleccion.dia));
const elemento = computed(() => columna.value[props.seleccion.indiceFranja]);
const celda = computed(() => elemento.value?.celda);
const etiquetaDia = computed(
  () => DIAS_SEMANA.find((dia) => dia.valor === props.seleccion.dia)?.etiqueta ?? '',
);

const esNueva = computed(() => celda.value?.tipo === 'VACIA');
const claseActual = computed(() => (celda.value?.tipo === 'INICIO' ? celda.value : null));

function textoHoras(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'hora' : 'horas'}`;
}

// --- Clase nueva ---------------------------------------------------------------------------

const libres = computed(() => franjasLibresDesde(columna.value, props.seleccion.indiceFranja));

const cursoElegido = computed(
  () => store.vista?.cursos.find((curso) => curso.componenteId === cursoId.value) ?? null,
);

/** Horas que le faltan al curso elegido para cumplir lo que exige su plan. */
const horasRestantes = computed(() => {
  const curso = cursoElegido.value;
  if (!curso || curso.horasRequeridas === null) {
    return 0;
  }
  return Math.max(0, curso.horasRequeridas - curso.horasAsignadas);
});

const maximoHoras = computed(() => Math.min(libres.value, horasRestantes.value));

const opcionesCurso = computed<OpcionSelect[]>(() =>
  (store.vista?.cursos ?? []).map((curso) => {
    const sinHoras = curso.horasRequeridas === null;
    const completo = !sinHoras && curso.horasAsignadas >= (curso.horasRequeridas ?? 0);
    const avance = sinHoras
      ? 'sin horas definidas'
      : `${curso.horasAsignadas}/${curso.horasRequeridas} h`;
    return {
      valor: curso.componenteId,
      etiqueta: `${curso.nombre} · ${avance}`,
      deshabilitado: sinHoras || completo,
    };
  }),
);

const opcionesHoras = computed<OpcionSelect[]>(() =>
  Array.from({ length: maximoHoras.value }, (_, i) => ({
    valor: i + 1,
    etiqueta: textoHoras(i + 1),
  })),
);

const franjasElegidas = computed(() =>
  typeof horas.value === 'number'
    ? franjasDeClase(columna.value, props.seleccion.indiceFranja, horas.value)
    : [],
);

const rangoElegido = computed(() => describirRango(franjasElegidas.value));

const opcionesDocente = computed<OpcionSelect[]>(() =>
  (disponibilidad.value?.docentes ?? []).map(({ docente, cruces }) => ({
    valor: docente.id,
    etiqueta: cruces.length > 0 ? `${docente.nombre} · ocupado en ese horario` : docente.nombre,
    deshabilitado: cruces.length > 0,
  })),
);

const docenteFijo = computed(() => {
  const id = disponibilidad.value?.docenteFijoId ?? null;
  return id === null ? null : store.nombreDocente(id);
});

const sinDocentesHabilitados = computed(
  () => disponibilidad.value !== null && disponibilidad.value.docentes.length === 0,
);

const puedeGuardarClase = computed(
  () =>
    cursoId.value !== null &&
    typeof horas.value === 'number' &&
    docenteId.value !== null &&
    !store.guardando,
);

async function consultarDisponibilidad(): Promise<void> {
  limpiarError();
  disponibilidad.value = null;
  docenteId.value = null;
  if (typeof cursoId.value !== 'string' || franjasElegidas.value.length === 0) {
    return;
  }

  const numero = ++consultaVigente;
  consultando.value = true;
  try {
    const respuesta = await store.consultarDisponibilidad({
      componenteId: cursoId.value,
      dia: props.seleccion.dia,
      franjaIds: franjasElegidas.value.map((franja) => franja.id),
    });
    if (numero !== consultaVigente) {
      return;
    }
    disponibilidad.value = respuesta;

    // Si el curso ya tiene docente en este horario, es el único y queda elegido.
    const fijo = respuesta.docentes.find(
      (d) => d.docente.id === respuesta.docenteFijoId && d.cruces.length === 0,
    );
    docenteId.value = fijo?.docente.id ?? null;
  } catch (error) {
    if (numero === consultaVigente) {
      manejarError(error);
    }
  } finally {
    if (numero === consultaVigente) {
      consultando.value = false;
    }
  }
}

// Al cambiar de curso se propone 1 hora (o ninguna si no queda nada por colocar).
watch(cursoId, () => {
  horas.value = maximoHoras.value >= 1 ? 1 : null;
});

// Los docentes disponibles dependen del curso y de las franjas que ocuparía la clase.
watch([cursoId, horas], () => {
  void consultarDisponibilidad();
});

async function handleGuardarClase(): Promise<void> {
  if (!puedeGuardarClase.value || typeof cursoId.value !== 'string') {
    return;
  }
  limpiarError();
  try {
    await store.colocarClase({
      componenteId: cursoId.value,
      docenteId: String(docenteId.value),
      dia: props.seleccion.dia,
      franjaIds: franjasElegidas.value.map((franja) => franja.id),
    });
    toast.exito(`Clase de ${store.nombreCurso(cursoId.value)} agregada al horario.`);
    emit('cerrar');
  } catch (error) {
    manejarError(error);
  }
}

// --- Clase existente -----------------------------------------------------------------------

const franjasClase = computed(() =>
  claseActual.value
    ? franjasDeClase(columna.value, props.seleccion.indiceFranja, claseActual.value.alto)
    : [],
);

const rangoClase = computed(() => describirRango(franjasClase.value));
const nuevoDocenteId = ref<ValorSelect>(null);

const opcionesNuevoDocente = computed<OpcionSelect[]>(() =>
  (docentesCurso.value?.docentes ?? []).map(({ docente, cruces }) => {
    const esActual = docente.id === docentesCurso.value?.docenteActualId;
    const sufijo = esActual
      ? ' · docente actual'
      : cruces.length > 0
        ? ` · con cruce en ${textoClases(cruces.length)}`
        : '';
    return {
      valor: docente.id,
      etiqueta: `${docente.nombre}${sufijo}`,
      deshabilitado: !esActual && cruces.length > 0,
    };
  }),
);

function textoClases(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'clase' : 'clases'}`;
}

const puedeCambiarDocente = computed(
  () =>
    nuevoDocenteId.value !== null &&
    nuevoDocenteId.value !== docentesCurso.value?.docenteActualId &&
    !store.guardando,
);

async function cargarDocentesDelCurso(): Promise<void> {
  const clase = claseActual.value;
  if (!clase || props.soloLectura) {
    return;
  }
  consultando.value = true;
  try {
    docentesCurso.value = await store.consultarDocentesDeCurso(clase.componenteId);
    nuevoDocenteId.value = docentesCurso.value.docenteActualId;
  } catch (error) {
    manejarError(error);
  } finally {
    consultando.value = false;
  }
}

async function handleCambiarDocente(): Promise<void> {
  const clase = claseActual.value;
  if (!clase || !puedeCambiarDocente.value) {
    return;
  }
  limpiarError();
  try {
    await store.reasignarDocente(clase.componenteId, String(nuevoDocenteId.value));
    toast.exito(
      `Docente actualizado en todas las clases de ${store.nombreCurso(clase.componenteId)}.`,
    );
    emit('cerrar');
  } catch (error) {
    manejarError(error);
  }
}

async function handleLiberar(): Promise<void> {
  const clase = claseActual.value;
  if (!clase) {
    return;
  }
  const aceptado = await confirmar({
    titulo: 'Liberar clase',
    mensaje: `Se quitará la clase de ${store.nombreCurso(clase.componenteId)} del ${etiquetaDia.value.toLowerCase()} (${rangoClase.value}). El curso conserva su docente.`,
    textoConfirmar: 'Liberar',
    peligro: true,
  });
  if (!aceptado) {
    return;
  }
  limpiarError();
  try {
    await store.liberarClase(
      props.seleccion.dia,
      franjasClase.value.map((franja) => franja.id),
    );
    toast.exito('Clase liberada.');
    emit('cerrar');
  } catch (error) {
    manejarError(error);
  }
}

// --- Foco y teclado ------------------------------------------------------------------------

function handleTeclas(evento: KeyboardEvent): void {
  if (evento.key === 'Escape') {
    evento.stopPropagation();
    emit('cerrar');
  }
}

onMounted(() => {
  elementoPrevio = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  panel.value?.focus();
  panel.value?.scrollIntoView?.({ block: 'nearest' });
  void cargarDocentesDelCurso();
});

// El foco vuelve a la celda que abrió el panel, si todavía está en pantalla.
onBeforeUnmount(() => {
  if (elementoPrevio?.isConnected) {
    elementoPrevio.focus();
  }
});
</script>

<template>
  <aside
    ref="panel"
    class="panel-clase"
    tabindex="-1"
    :aria-labelledby="idTitulo"
    @keydown="handleTeclas"
  >
    <header class="panel-clase__cabecera">
      <div>
        <h2 :id="idTitulo" class="panel-clase__titulo">
          <template v-if="claseActual">{{ store.nombreCurso(claseActual.componenteId) }}</template>
          <template v-else>Agregar clase</template>
        </h2>
        <p class="panel-clase__subtitulo">
          {{ etiquetaDia }} ·
          <template v-if="claseActual">{{ rangoClase }}</template>
          <template v-else>
            {{ rangoElegido || `${elemento?.franja.horaInicio} – ${elemento?.franja.horaFin}` }}
          </template>
        </p>
      </div>
      <button
        type="button"
        class="panel-clase__cerrar"
        aria-label="Cerrar panel"
        @click="emit('cerrar')"
      >
        <X class="panel-clase__icono-cerrar" aria-hidden="true" />
      </button>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="panel-clase__alerta">
      {{ mensaje }}
      <ul v-if="detalles.length" class="panel-clase__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <!-- Clase nueva -->
    <form
      v-if="esNueva && !soloLectura"
      class="panel-clase__cuerpo"
      @submit.prevent="handleGuardarClase"
    >
      <BaseSelect
        v-model="cursoId"
        :opciones="opcionesCurso"
        etiqueta="Curso"
        obligatorio
        placeholder="Seleccione un curso"
        :ayuda="libres === 0 ? 'No hay franjas libres desde aquí.' : undefined"
      />

      <BaseSelect
        v-model="horas"
        :opciones="opcionesHoras"
        etiqueta="Cantidad de horas"
        obligatorio
        placeholder="Seleccione primero un curso"
        :deshabilitado="cursoId === null || maximoHoras < 1"
        :ayuda="
          cursoId !== null
            ? `Quedan ${textoHoras(horasRestantes)} del curso y ${textoHoras(libres)} libres seguidas desde esta franja.`
            : undefined
        "
      />

      <BaseSelect
        v-model="docenteId"
        :opciones="opcionesDocente"
        etiqueta="Docente"
        obligatorio
        placeholder="Seleccione un docente"
        :deshabilitado="disponibilidad === null || opcionesDocente.length === 0"
        :ayuda="docenteFijo ? `${docenteFijo} ya dicta este curso en esta sección.` : undefined"
      />

      <BaseAlerta v-if="sinDocentesHabilitados" tipo="advertencia">
        Este curso no tiene docentes habilitados.
      </BaseAlerta>

      <div class="panel-clase__acciones">
        <BaseBoton variante="cancelar" @click="emit('cerrar')">Cancelar</BaseBoton>
        <BaseBoton tipo="submit" :deshabilitado="!puedeGuardarClase" :cargando="store.guardando">
          Guardar clase
        </BaseBoton>
      </div>
    </form>

    <!-- Clase existente -->
    <div v-else-if="claseActual" class="panel-clase__cuerpo">
      <dl class="panel-clase__datos">
        <div>
          <dt>Docente</dt>
          <dd>{{ store.nombreDocente(claseActual.docenteId) }}</dd>
        </div>
        <div>
          <dt>Duración</dt>
          <dd>{{ textoHoras(claseActual.alto) }}</dd>
        </div>
      </dl>

      <template v-if="!soloLectura">
        <BaseSelect
          v-model="nuevoDocenteId"
          :opciones="opcionesNuevoDocente"
          etiqueta="Cambiar docente"
          :deshabilitado="docentesCurso === null"
        />
        <BaseAlerta tipo="info">
          El docente es del curso en esta sección: cambiarlo afecta todas las clases de
          {{ store.nombreCurso(claseActual.componenteId) }}.
        </BaseAlerta>

        <div class="panel-clase__acciones">
          <BaseBoton variante="eliminar" :deshabilitado="store.guardando" @click="handleLiberar">
            Liberar clase
          </BaseBoton>
          <BaseBoton
            :deshabilitado="!puedeCambiarDocente"
            :cargando="store.guardando"
            @click="handleCambiarDocente"
          >
            Guardar docente
          </BaseBoton>
        </div>
      </template>
    </div>

    <p v-else class="panel-clase__vacio">Esta franja está libre.</p>
  </aside>
</template>

<style scoped>
.panel-clase {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding: var(--espacio-xxl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra-tarjeta);
}

.panel-clase:focus {
  outline: none;
}

.panel-clase__cabecera {
  display: flex;
  gap: var(--espacio-lg);
  align-items: flex-start;
  justify-content: space-between;
}

.panel-clase__titulo {
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-texto);
}

.panel-clase__subtitulo {
  margin-top: var(--espacio-xs);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.panel-clase__cerrar {
  display: flex;
  flex-shrink: 0;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
}

.panel-clase__cerrar:hover {
  color: var(--color-texto);
}

.panel-clase__cerrar:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.panel-clase__icono-cerrar {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.panel-clase__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.panel-clase__datos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.panel-clase__datos dt {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel-clase__datos dd {
  margin: 0;
  font-size: var(--texto-normal);
  color: var(--color-texto);
}

.panel-clase__detalles {
  padding-left: var(--espacio-lg);
  margin-top: var(--espacio-xs);
}

.panel-clase__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  justify-content: flex-end;
}

.panel-clase__vacio {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
</style>
