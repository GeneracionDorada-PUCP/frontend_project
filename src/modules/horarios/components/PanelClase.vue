<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { CalendarDays, Clock, DoorOpen, Info, Lock, Save, ShieldCheck } from '@lucide/vue';

import BaseDrawer from '@/modules/horarios/components/BaseDrawer.vue';
import type { SeleccionCelda } from '@/modules/horarios/components/GrillaHorario.vue';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import {
  DIAS_SEMANA,
  type Franja,
  type VistaDisponibilidad,
  type VistaDocentesCurso,
  type VistaEspacios,
} from '@/modules/horarios/types/Horario';
import {
  AULA_BASE_ELEGIDA,
  espacioIdAEnviar,
  opcionesDeEspacio,
  textoNoDisponibles,
  valorInicialDeEspacio,
} from '@/modules/horarios/utils/espaciosClase';
import {
  describirRango,
  duracionMinutos,
  franjasDeClase,
  franjasDelDia,
  franjasLibresDesde,
} from '@/modules/horarios/utils/grilla';
import { obtenerCodigoError } from '@/shared/api/errores';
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

const abierto = ref(true);

const cursoId = ref<ValorSelect>(null);
const horas = ref<ValorSelect>(null);
const docenteId = ref<ValorSelect>(null);
const disponibilidad = ref<VistaDisponibilidad | null>(null);
const docentesCurso = ref<VistaDocentesCurso | null>(null);
// Cada lista de docentes se pide al servidor: mientras llega, su selector muestra una carga.
const consultandoDisponibilidad = ref(false);
const cargandoDocentesCurso = ref(false);
const espacios = ref<VistaEspacios | null>(null);
const espacioElegido = ref<ValorSelect>(AULA_BASE_ELEGIDA);
const cargandoEspacios = ref(false);
// Igual que `consultaVigente`: una respuesta tardía de otra consulta de espacios se descarta.
let consultaEspaciosVigente = 0;
// Verdadero cuando el servidor rechazó el guardado por un cruce de horario.
const hayConflicto = ref(false);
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

function textoClases(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'clase' : 'clases'}`;
}

function mostrarError(error: unknown): void {
  hayConflicto.value = obtenerCodigoError(error) === 'CRUCE';
  manejarError(error);
}

function limpiar(): void {
  hayConflicto.value = false;
  limpiarError();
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

// Un docente ocupado en esas franjas no se puede elegir: se rotula como tal en la lista.
const opcionesDocente = computed<OpcionSelect[]>(() =>
  (disponibilidad.value?.docentes ?? []).map(({ docente, cruces }) => ({
    valor: docente.id,
    etiqueta: docente.nombre,
    deshabilitado: cruces.length > 0,
    insignia: cruces.length > 0 ? { estado: 'falta', etiqueta: 'Ocupado' } : undefined,
  })),
);

const docenteFijo = computed(() => {
  const id = disponibilidad.value?.docenteFijoId ?? null;
  return id === null ? null : store.nombreDocente(id);
});

/** El curso ya tiene docente en esta sección, pero dejó de estar disponible (por ejemplo, quedó inactivo). */
const docenteFijoNoDisponible = computed(() => {
  const consulta = disponibilidad.value;
  if (consulta === null || consulta.docenteFijoId === null) {
    return false;
  }
  return !consulta.docentes.some((d) => d.docente.id === consulta.docenteFijoId);
});

const sinDocentesHabilitados = computed(
  () =>
    disponibilidad.value !== null &&
    disponibilidad.value.docentes.length === 0 &&
    !docenteFijoNoDisponible.value,
);

/** El aula base está ocupada a esa hora por otra sección: hay que elegir otro espacio. */
const aulaBaseOcupada = computed(() => espacios.value?.aulaBaseOcupada ?? null);

const puedeGuardarClase = computed(
  () =>
    !(aulaBaseOcupada.value !== null && espacioElegido.value === AULA_BASE_ELEGIDA) &&
    cursoId.value !== null &&
    typeof horas.value === 'number' &&
    docenteId.value !== null &&
    !store.guardando,
);

/** Quita lo mostrado de la consulta anterior: avisos, docentes disponibles y docente elegido. */
function reiniciarDisponibilidad(): void {
  limpiar();
  disponibilidad.value = null;
  docenteId.value = null;
}

/** Si el curso ya tiene docente en este horario, es el único y queda elegido. */
function docenteElegidoPorDefecto(
  respuesta: Awaited<ReturnType<typeof store.consultarDisponibilidad>>,
): string | null {
  const fijo = respuesta.docentes.find(
    (d) => d.docente.id === respuesta.docenteFijoId && d.cruces.length === 0,
  );
  return fijo?.docente.id ?? null;
}

async function consultarDisponibilidad(): Promise<void> {
  reiniciarDisponibilidad();
  if (typeof cursoId.value !== 'string' || franjasElegidas.value.length === 0) {
    consultandoDisponibilidad.value = false;
    return;
  }

  const numero = ++consultaVigente;
  consultandoDisponibilidad.value = true;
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
    docenteId.value = docenteElegidoPorDefecto(respuesta);
  } catch (error) {
    if (numero === consultaVigente) {
      mostrarError(error);
    }
  } finally {
    if (numero === consultaVigente) {
      consultandoDisponibilidad.value = false;
    }
  }
}

/** Pide los espacios que se pueden elegir para esas franjas; sin franjas no hay nada que ofrecer. */
async function consultarEspacios(franjas: readonly Franja[]): Promise<void> {
  const numero = ++consultaEspaciosVigente;
  espacios.value = null;
  if (franjas.length === 0) {
    cargandoEspacios.value = false;
    return;
  }
  cargandoEspacios.value = true;
  try {
    const respuesta = await store.consultarEspacios({
      dia: props.seleccion.dia,
      franjaIds: franjas.map((franja) => franja.id),
    });
    if (numero === consultaEspaciosVigente) {
      espacios.value = respuesta;
    }
  } catch (error) {
    if (numero === consultaEspaciosVigente) {
      mostrarError(error);
    }
  } finally {
    if (numero === consultaEspaciosVigente) {
      cargandoEspacios.value = false;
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

// Los espacios libres dependen solo de las franjas que ocuparía la clase; al cambiarlas se vuelve al aula base.
watch(
  () => franjasElegidas.value.map((franja) => franja.id).join(','),
  () => {
    if (esNueva.value) {
      espacioElegido.value = AULA_BASE_ELEGIDA;
      void consultarEspacios(franjasElegidas.value);
    }
  },
);

async function handleGuardarClase(): Promise<void> {
  if (!puedeGuardarClase.value || typeof cursoId.value !== 'string') {
    return;
  }
  limpiar();
  try {
    await store.colocarClase({
      componenteId: cursoId.value,
      docenteId: String(docenteId.value),
      dia: props.seleccion.dia,
      franjaIds: franjasElegidas.value.map((franja) => franja.id),
      // Sin espacio propio la clase usa el aula base de la sección: no se envía nada.
      ...(espacioIdAEnviar(espacioElegido.value) === null
        ? {}
        : { espacioId: espacioIdAEnviar(espacioElegido.value) }),
    });
    toast.exito(`Clase de ${store.nombreCurso(cursoId.value)} agregada al horario.`);
    emit('cerrar');
  } catch (error) {
    mostrarError(error);
  }
}

// --- Clase existente -----------------------------------------------------------------------

const franjasClase = computed(() =>
  claseActual.value
    ? franjasDeClase(columna.value, props.seleccion.indiceFranja, claseActual.value.alto)
    : [],
);

const nuevoDocenteId = ref<ValorSelect>(null);

const opcionCursoActual = computed<OpcionSelect[]>(() =>
  claseActual.value
    ? [
        {
          valor: claseActual.value.componenteId,
          etiqueta: store.nombreCurso(claseActual.value.componenteId),
        },
      ]
    : [],
);

const opcionesNuevoDocente = computed<OpcionSelect[]>(() =>
  (docentesCurso.value?.docentes ?? []).map(({ docente, cruces }) => {
    const esActual = docente.id === docentesCurso.value?.docenteActualId;
    return {
      valor: docente.id,
      etiqueta: docente.nombre,
      deshabilitado: !esActual && cruces.length > 0,
      insignia: esActual
        ? { estado: 'activo' as const, etiqueta: 'Actual' }
        : cruces.length > 0
          ? { estado: 'falta' as const, etiqueta: `Cruce en ${textoClases(cruces.length)}` }
          : undefined,
    };
  }),
);

/** El espacio elegido es distinto del que tiene hoy la clase. */
const puedeCambiarEspacio = computed(
  () =>
    claseActual.value !== null &&
    espacios.value !== null &&
    espacioElegido.value !== valorInicialDeEspacio(claseActual.value.espacio) &&
    !store.guardando,
);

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
  cargandoDocentesCurso.value = true;
  try {
    docentesCurso.value = await store.consultarDocentesDeCurso(clase.componenteId);
    nuevoDocenteId.value = docentesCurso.value.docenteActualId;
  } catch (error) {
    mostrarError(error);
  } finally {
    cargandoDocentesCurso.value = false;
  }
}

async function reasignarDocenteDelCurso(componenteId: string): Promise<void> {
  const nuevoId = String(nuevoDocenteId.value);
  await store.reasignarDocente(componenteId, nuevoId);
  // Ya quedó guardado: si el cambio de espacio falla, reintentar no debe repetir la reasignación.
  if (docentesCurso.value) {
    docentesCurso.value = { ...docentesCurso.value, docenteActualId: nuevoId };
  }
  toast.exito(`Docente actualizado en todas las clases de ${store.nombreCurso(componenteId)}.`);
}

async function handleCambiarClase(): Promise<void> {
  const clase = claseActual.value;
  if (!clase || !(puedeCambiarDocente.value || puedeCambiarEspacio.value)) {
    return;
  }
  const cambiaEspacio = puedeCambiarEspacio.value;
  limpiar();
  try {
    if (puedeCambiarDocente.value) {
      await reasignarDocenteDelCurso(clase.componenteId);
    }
    if (cambiaEspacio) {
      await store.cambiarEspacioClase(
        props.seleccion.dia,
        franjasClase.value.map((franja) => franja.id),
        espacioIdAEnviar(espacioElegido.value),
      );
      toast.exito(`Espacio de la clase de ${store.nombreCurso(clase.componenteId)} actualizado.`);
    }
    emit('cerrar');
  } catch (error) {
    mostrarError(error);
  }
}

/** Qué pasa con el docente del curso al liberar la clase que se está viendo. */
function efectoDeLiberarEnElDocente(componenteId: string): string {
  // Si es la última clase del curso, este queda libre y se podrá elegir otro docente.
  const horasDelCurso = store.vista?.cursos.find(
    (curso) => curso.componenteId === componenteId,
  )?.horasAsignadas;
  return horasDelCurso === franjasClase.value.length
    ? 'Es la última clase del curso: al volver a colocarlo podrá elegir otro docente.'
    : 'El curso conserva su docente mientras tenga otras clases.';
}

async function handleLiberar(): Promise<void> {
  const clase = claseActual.value;
  if (!clase) {
    return;
  }
  const efectoEnElDocente = efectoDeLiberarEnElDocente(clase.componenteId);

  const aceptado = await confirmar({
    titulo: 'Liberar clase',
    mensaje: `Se quitará la clase de ${store.nombreCurso(clase.componenteId)} del ${etiquetaDia.value.toLowerCase()} (${describirRango(franjasClase.value)}). ${efectoEnElDocente}`,
    textoConfirmar: 'Liberar',
    peligro: true,
  });
  if (!aceptado) {
    return;
  }
  limpiar();
  try {
    await store.liberarClase(
      props.seleccion.dia,
      franjasClase.value.map((franja) => franja.id),
    );
    toast.exito('Clase liberada.');
    emit('cerrar');
  } catch (error) {
    mostrarError(error);
  }
}

// --- Lo que se muestra ---------------------------------------------------------------------

// La tarjeta de horario muestra las franjas de la clase o, si aún no se eligieron horas, la franja
// donde se hizo clic.
const franjasMostradas = computed(() => {
  if (claseActual.value) {
    return franjasClase.value;
  }
  if (franjasElegidas.value.length > 0) {
    return franjasElegidas.value;
  }
  return elemento.value ? [elemento.value.franja] : [];
});

const rango = computed(() => describirRango(franjasMostradas.value));

const duracion = computed(
  () =>
    `${duracionMinutos(franjasMostradas.value)} minutos (${textoHoras(franjasMostradas.value.length)})`,
);

const titulo = computed(() => {
  if (claseActual.value) {
    return props.soloLectura ? 'Detalle de la asignación' : 'Editar asignación de bloque';
  }
  return props.soloLectura ? 'Franja libre' : 'Nueva asignación de bloque';
});

const puedeGuardar = computed(() =>
  esNueva.value ? puedeGuardarClase.value : puedeCambiarDocente.value || puedeCambiarEspacio.value,
);

function handleGuardar(): Promise<void> {
  return esNueva.value ? handleGuardarClase() : handleCambiarClase();
}

function handleCerrar(): void {
  emit('cerrar');
}

// --- Espacio / aula ------------------------------------------------------------------------

const opcionesEspacio = computed(() =>
  opcionesDeEspacio(espacios.value, esNueva.value ? undefined : claseActual.value?.espacio),
);

const noDisponibles = computed(() => espacios.value?.noDisponibles ?? []);

/** La sección no tiene aula base y la clase tampoco tendría espacio propio: se avisa, aunque se pueda guardar. */
const avisoSinAula = computed(
  () => store.sinAulaBase && espacioElegido.value === AULA_BASE_ELEGIDA,
);

/** Aula que se muestra en solo lectura: la de la clase o, en una franja libre, la base de la sección. */
const aulaSoloLectura = computed(() => {
  const espacio = claseActual.value?.espacio;
  if (claseActual.value) {
    return espacio
      ? {
          nombre: espacio.nombre,
          detalle:
            espacio.origen === 'PROPIA' ? 'Espacio propio de la clase' : 'Aula base de la sección',
        }
      : { nombre: 'Sin aula', detalle: 'La sección no tiene aula base ni la clase espacio propio' };
  }
  const base = store.aulaBase;
  return base
    ? { nombre: base.nombre, detalle: 'Aula base de la sección' }
    : { nombre: 'Sin aula base', detalle: 'La sección no tiene aula base' };
});

function cargarEspaciosDeLaClase(): void {
  if (!claseActual.value || props.soloLectura) {
    return;
  }
  espacioElegido.value = valorInicialDeEspacio(claseActual.value.espacio);
  void consultarEspacios(franjasClase.value);
}

onMounted(() => {
  void cargarDocentesDelCurso();
  cargarEspaciosDeLaClase();
});
</script>

<template>
  <BaseDrawer
    v-model="abierto"
    :titulo="titulo"
    :subtitulo="`${etiquetaDia} ${rango}`"
    :icono-subtitulo="CalendarDays"
    @cerrar="handleCerrar"
  >
    <BaseAlerta
      v-if="mensaje"
      :tipo="tipoAlerta"
      :titulo="hayConflicto ? 'Incompatibilidad detectada' : undefined"
    >
      {{ mensaje }}
      <ul v-if="detalles.length" class="panel__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <section class="panel__horario" aria-label="Horario de la franja">
      <div class="panel__horario-cabecera">
        <span class="panel__horario-titulo">
          <Lock aria-hidden="true" />
          Horario de la fila
        </span>
        <span class="panel__marca">Heredado de la fila</span>
      </div>
      <div class="panel__horario-caja">
        <Clock class="panel__horario-icono" aria-hidden="true" />
        <div class="panel__horario-datos">
          <strong>{{ rango }}</strong>
          <span>Duración: {{ duracion }}</span>
        </div>
        <span class="panel__horario-dia">{{ etiquetaDia }}</span>
      </div>
      <p class="panel__nota">
        <Info aria-hidden="true" />
        El horario y la duración los define la jornada del año escolar.
      </p>
    </section>

    <!-- Clase nueva -->
    <template v-if="esNueva && !soloLectura">
      <BaseSelect
        v-model="cursoId"
        :opciones="opcionesCurso"
        etiqueta="Curso asignado"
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
        etiqueta="Docente titular"
        obligatorio
        placeholder="Seleccione un docente"
        :cargando="consultandoDisponibilidad"
        :deshabilitado="disponibilidad === null || opcionesDocente.length === 0"
        :ayuda="docenteFijo ? `${docenteFijo} ya dicta este curso en esta sección.` : undefined"
      />

      <BaseAlerta v-if="docenteFijoNoDisponible" tipo="advertencia">
        {{ docenteFijo }} ya dicta este curso en esta sección, pero ya no está disponible. Elija
        otro docente.
      </BaseAlerta>
      <BaseAlerta v-else-if="sinDocentesHabilitados" tipo="advertencia">
        Este curso no tiene docentes habilitados.
      </BaseAlerta>
    </template>

    <!-- Clase existente -->
    <template v-else-if="claseActual">
      <BaseSelect
        :model-value="claseActual.componenteId"
        :opciones="opcionCursoActual"
        etiqueta="Curso asignado"
        deshabilitado
      />

      <template v-if="!soloLectura">
        <BaseSelect
          v-model="nuevoDocenteId"
          :opciones="opcionesNuevoDocente"
          etiqueta="Docente titular"
          :cargando="cargandoDocentesCurso"
          :deshabilitado="docentesCurso === null"
        />
        <BaseAlerta tipo="info">
          El docente es del curso en esta sección: cambiarlo afecta todas las clases de
          {{ store.nombreCurso(claseActual.componenteId) }}.
        </BaseAlerta>
      </template>
      <div v-else class="panel__campo">
        <span class="panel__campo-etiqueta">Docente titular</span>
        <p class="panel__solo-texto">{{ store.nombreDocente(claseActual.docenteId) }}</p>
      </div>
    </template>

    <p v-else class="panel__vacio">Esta franja está libre.</p>

    <template v-if="store.vista">
      <template v-if="!soloLectura && (esNueva || claseActual)">
        <BaseSelect
          v-model="espacioElegido"
          :opciones="opcionesEspacio"
          etiqueta="Espacio / Aula"
          :cargando="cargandoEspacios"
          :deshabilitado="espacios === null"
          :ayuda="
            esNueva && espacios === null
              ? 'Elija primero el curso y las horas.'
              : `Aforo de la sección: ${store.vista.seccion.aforo}. Solo se ofrecen los espacios libres que alcanzan.`
          "
        />
        <details v-if="noDisponibles.length > 0" class="panel__no-disponibles">
          <summary>{{ textoNoDisponibles(noDisponibles.length) }}</summary>
          <ul>
            <li v-for="item in noDisponibles" :key="item.espacio.id">
              <strong>{{ item.espacio.nombre }}</strong> · {{ item.motivo.mensaje }}
            </li>
          </ul>
        </details>
        <BaseAlerta v-if="avisoSinAula" tipo="advertencia">
          Esta sección no tiene aula base. Elija un espacio para esta clase o configure el aula base
          de la sección; sin aula no se podrá aprobar el horario.
        </BaseAlerta>
      </template>
      <div v-else class="panel__campo">
        <span class="panel__campo-etiqueta">Espacio / Aula</span>
        <div class="panel__aula">
          <DoorOpen class="panel__aula-icono" aria-hidden="true" />
          <div class="panel__aula-datos">
            <strong>{{ aulaSoloLectura.nombre }}</strong>
            <span>{{ aulaSoloLectura.detalle }} · Aforo {{ store.vista.seccion.aforo }}</span>
          </div>
          <Lock class="panel__aula-candado" aria-hidden="true" />
        </div>
        <p v-if="claseActual && store.esAprobado" class="panel__nota">
          <Info aria-hidden="true" />
          Para cambiar el espacio de una clase, reabra el horario.
        </p>
      </div>
    </template>

    <aside v-if="!soloLectura" class="panel__regla" aria-label="Regla institucional">
      <ShieldCheck class="panel__regla-icono" aria-hidden="true" />
      <div>
        <strong>Regla institucional</strong>
        <span>Ningún docente puede impartir clases en dos secciones a la misma hora.</span>
      </div>
    </aside>

    <template #pie>
      <template v-if="!soloLectura">
        <BaseBoton
          bloque
          :icono="Save"
          :deshabilitado="!puedeGuardar"
          :cargando="store.guardando"
          @click="handleGuardar"
        >
          Guardar asignación
        </BaseBoton>
        <BaseBoton
          v-if="claseActual"
          bloque
          variante="eliminar"
          :deshabilitado="store.guardando"
          @click="handleLiberar"
        >
          Liberar clase
        </BaseBoton>
      </template>
      <BaseBoton bloque variante="cancelar" @click="handleCerrar">
        {{ soloLectura ? 'Cerrar' : 'Cancelar' }}
      </BaseBoton>
      <p v-if="!soloLectura" class="panel__pie-nota">
        Los cruces impiden la publicación definitiva para salvaguardar la coherencia docente.
      </p>
    </template>
  </BaseDrawer>
</template>

<style scoped>
.panel__detalles {
  padding-left: var(--espacio-lg);
  margin-top: var(--espacio-xs);
}

.panel__horario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  background-color: var(--color-primario-suave);
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, transparent);
  border-radius: var(--radio);
}

.panel__horario-cabecera {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
}

.panel__horario-titulo {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-primario);
}

.panel__horario-titulo svg {
  width: 16px;
  height: 16px;
}

.panel__marca {
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.panel__horario-caja {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md);
  background-color: var(--color-superficie);
  border-radius: var(--radio);
}

.panel__horario-icono {
  flex-shrink: 0;
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-primario);
}

.panel__horario-datos {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.panel__horario-datos strong {
  font-size: var(--texto-normal);
  color: var(--color-texto);
}

.panel__horario-datos span,
.panel__horario-dia {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel__nota {
  display: flex;
  gap: var(--espacio-sm);
  align-items: flex-start;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel__nota svg {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  margin-top: 2px;
  color: var(--color-primario);
}

.panel__campo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.panel__campo-etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 500;
  line-height: 1.5;
  color: var(--color-texto);
}

.panel__solo-texto {
  font-size: var(--texto-normal);
  color: var(--color-texto);
}

.panel__aula {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md);
  background-color: var(--color-campo-deshabilitado);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.panel__aula-icono,
.panel__aula-candado {
  flex-shrink: 0;
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-texto-secundario);
}

.panel__aula-datos {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.panel__aula-datos strong {
  font-size: var(--texto-secundario);
  color: var(--color-texto);
}

.panel__aula-datos span {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel__no-disponibles {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel__no-disponibles summary {
  cursor: pointer;
}

.panel__no-disponibles ul {
  padding-left: var(--espacio-lg);
  margin-top: var(--espacio-xs);
}

.panel__regla {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md) var(--espacio-lg);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.panel__regla-icono {
  flex-shrink: 0;
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-primario);
}

.panel__regla div {
  display: flex;
  flex-direction: column;
}

.panel__regla strong {
  font-size: var(--texto-secundario);
  color: var(--color-texto);
}

.panel__regla span {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel__vacio {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.panel__pie-nota {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
