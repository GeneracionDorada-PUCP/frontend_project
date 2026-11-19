<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeft, Plus, Trash2 } from '@lucide/vue';

import { opcionesDeAnios } from '@/modules/estructura-escolar/utils/estadoAnio';
import { useConfiguracionHorarioStore } from '@/modules/horarios/stores/configuracionHorarioStore';
import type {
  MotivoBloqueoJornada,
  RecesoHorario,
} from '@/modules/horarios/types/ConfiguracionHorario';
import {
  construirVistaPrevia,
  fechaEnLima,
  horasParaReceso,
  MAX_DURACION_HORA_MIN,
  MAX_DURACION_RECESO_MIN,
  MAX_HORAS_PEDAGOGICAS,
  motivoBloqueoDeAnio,
  PARAMETROS_INICIALES,
  validarJornada,
  type ParametrosJornada,
} from '@/modules/horarios/utils/jornada';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

/** Receso del formulario; la clave estable permite quitar uno sin desordenar los demás. */
interface RecesoFormulario extends RecesoHorario {
  clave: number;
}

const MENSAJE_ANIO_CERRADO = 'El año escolar está cerrado y no se puede modificar.';

const store = useConfiguracionHorarioStore();
const router = useRouter();
const toast = useToast();
const { mensaje: mensajeError, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const anioId = ref<string | null>(null);
const aniosCargados = ref(false);
const horaInicio = ref(PARAMETROS_INICIALES.horaInicio);
const duracion = ref(PARAMETROS_INICIALES.duracionHoraMin);
const cantidad = ref(PARAMETROS_INICIALES.cantidadHoras);
const recesos = ref<RecesoFormulario[]>([]);
const errorValidacion = ref('');
const original = ref('');
let siguienteClave = 0;

const fechaHoy = fechaEnLima();

const parametros = computed<ParametrosJornada>(() => ({
  horaInicio: horaInicio.value,
  duracionHoraMin: Number(duracion.value),
  cantidadHoras: Number(cantidad.value),
  recesos: recesos.value.map((receso) => ({
    despuesDeHora: Number(receso.despuesDeHora),
    duracionMin: Number(receso.duracionMin),
  })),
}));
const estadoFormulario = computed(() => JSON.stringify(parametros.value));

const anioSeleccionado = computed(
  () => store.anios.find((anio) => anio.id === anioId.value) ?? null,
);
const hayConfiguracion = computed(() => store.configuracion !== null);
const sinAnioDisponible = computed(() => aniosCargados.value && anioId.value === null);

// Con jornada guardada, el servidor informa si se puede modificar; sin ella, se decide por el año.
const motivoBloqueo = computed<MotivoBloqueoJornada | null>(() => {
  if (store.configuracion) {
    return store.configuracion.motivoBloqueo;
  }
  return anioSeleccionado.value ? motivoBloqueoDeAnio(anioSeleccionado.value, fechaHoy) : null;
});
const fechaInicioClases = computed(
  () =>
    store.configuracion?.fechaInicioClases ??
    anioSeleccionado.value?.fechaInicio?.slice(0, 10) ??
    '',
);
const mensajeBloqueo = computed(() => {
  if (motivoBloqueo.value === 'ANIO_CERRADO') {
    return MENSAJE_ANIO_CERRADO;
  }
  if (motivoBloqueo.value === 'CLASES_INICIADAS') {
    return `Las clases de este año iniciaron el ${fechaInicioClases.value}; la jornada ya no se puede modificar.`;
  }
  return '';
});
const editable = computed(
  () => anioSeleccionado.value !== null && !store.cargando && motivoBloqueo.value === null,
);
const puedeGuardar = computed(
  () =>
    editable.value &&
    Boolean(anioId.value) &&
    original.value !== estadoFormulario.value &&
    !errorValidacion.value,
);

const filas = computed(() => construirVistaPrevia(parametros.value));
const horaFin = computed(() => {
  const pedagogicas = filas.value.filter((fila) => !fila.receso);
  return pedagogicas[pedagogicas.length - 1]?.horaFin ?? '—';
});
const opcionesAnios = computed(() => opcionesDeAnios(store.anios));
const horasReceso = computed(() => horasParaReceso(cantidad.value));
const opcionesHorasReceso = computed(() =>
  horasReceso.value.map((hora) => ({ valor: hora, etiqueta: String(hora) })),
);

function cargarFormulario(datos: ParametrosJornada): void {
  horaInicio.value = datos.horaInicio;
  duracion.value = datos.duracionHoraMin;
  cantidad.value = datos.cantidadHoras;
  recesos.value = datos.recesos.map((receso) => ({ ...receso, clave: siguienteClave++ }));
  original.value = estadoFormulario.value;
  errorValidacion.value = '';
}

async function cargarConfiguracion(id: string): Promise<void> {
  limpiarError();
  try {
    await store.consultar(id);
  } catch (fallo) {
    if (anioId.value === id) {
      manejarError(fallo);
    }
    return;
  }
  // Si mientras tanto se eligió otro año, esta respuesta ya no corresponde a lo que se ve.
  if (anioId.value === id) {
    cargarFormulario(store.configuracion ?? PARAMETROS_INICIALES);
  }
}

async function handleGuardar(): Promise<void> {
  limpiarError();
  errorValidacion.value = validarJornada(parametros.value);
  if (errorValidacion.value || !anioId.value) {
    return;
  }
  try {
    await store.guardar(anioId.value, parametros.value);
  } catch (fallo) {
    manejarError(fallo);
    return;
  }
  if (store.configuracion) {
    cargarFormulario(store.configuracion);
  }
  void router.push({ name: 'director-administracion' });
  toast.exito('La configuración de horario se guardó correctamente.');
}

function handleAgregarReceso(): void {
  const usadas = new Set(recesos.value.map((receso) => Number(receso.despuesDeHora)));
  const posicion = horasReceso.value.find((hora) => !usadas.has(hora));
  if (posicion !== undefined) {
    recesos.value.push({ clave: siguienteClave++, despuesDeHora: posicion, duracionMin: 15 });
  }
}

function handleQuitarReceso(clave: number): void {
  recesos.value = recesos.value.filter((receso) => receso.clave !== clave);
}

function handleCancelar(): void {
  void router.push({ name: 'director-administracion' });
}

watch(anioId, (id) => {
  if (id) {
    void cargarConfiguracion(id);
  }
});
watch(parametros, () => {
  errorValidacion.value = validarJornada(parametros.value);
});

onMounted(async () => {
  try {
    await store.cargarAnios();
  } catch (fallo) {
    manejarError(fallo);
    return;
  }
  aniosCargados.value = true;
  const vigente =
    store.anios.find((anio) => anio.activo === 'ACTIVO') ??
    store.anios.find((anio) => anio.activo !== 'CERRADO');
  anioId.value = vigente?.id ?? null;
});
</script>

<template>
  <main class="configuracion-horario">
    <PageHeader
      titulo="Configuración de horario"
      subtitulo="Define la jornada escolar: inicio, duración de la hora pedagógica y recesos."
      :migas="[
        { etiqueta: 'Inicio', destino: { name: 'inicio' } },
        { etiqueta: 'Configuración', destino: { name: 'director-administracion' } },
        { etiqueta: 'Configuración de horario' },
      ]"
    >
      <template #acciones>
        <BaseBoton
          variante="secundario"
          :icono="ArrowLeft"
          :deshabilitado="store.guardando"
          @click="handleCancelar"
          >Volver a Configuración</BaseBoton
        >
      </template>
    </PageHeader>
    <div class="configuracion-horario__cuerpo">
      <BaseAlerta tipo="info"
        ><strong>Regla acordada:</strong> La jornada solo se puede modificar antes de que inicien
        las clases. Si ya existen horarios armados, cambiarlos los modificará a todos.</BaseAlerta
      >
      <BaseAlerta v-if="mensajeError" :tipo="tipoAlerta" class="aviso">{{
        mensajeError
      }}</BaseAlerta>
      <BaseAlerta v-else-if="sinAnioDisponible" tipo="error" class="aviso"
        >No hay años escolares disponibles para configurar.</BaseAlerta
      >
      <BaseAlerta v-else-if="mensajeBloqueo" tipo="advertencia" class="aviso">{{
        mensajeBloqueo
      }}</BaseAlerta>
      <BaseAlerta
        v-else-if="hayConfiguracion && store.configuracion?.horariosArmados"
        tipo="info"
        class="aviso"
        >Hay {{ store.configuracion.horariosArmados }} horarios armados con esta jornada; cambiar
        las horas los modificará a todos.</BaseAlerta
      >
      <section class="selector-anio">
        <BaseSelect
          v-model="anioId"
          etiqueta="Año escolar"
          :opciones="opcionesAnios"
          placeholder="Seleccionar año"
          :cargando="store.cargandoAnios"
        />
      </section>
      <BaseLoader v-if="anioId && store.cargando" texto="Cargando la jornada..." />
      <div v-else-if="anioId" class="paneles">
        <section class="panel">
          <h2>Parámetros de la jornada</h2>
          <div class="campos">
            <BaseInput
              v-model="horaInicio"
              tipo="time"
              etiqueta="Hora de inicio"
              obligatorio
              :deshabilitado="!editable"
            />
            <BaseInput
              :model-value="String(duracion)"
              tipo="number"
              etiqueta="Duración de la hora (min)"
              obligatorio
              min="1"
              :max="MAX_DURACION_HORA_MIN"
              :deshabilitado="!editable"
              @update:model-value="duracion = Number($event)"
            />
            <BaseInput
              :model-value="String(cantidad)"
              tipo="number"
              etiqueta="Cantidad de horas"
              obligatorio
              min="1"
              :max="MAX_HORAS_PEDAGOGICAS"
              :deshabilitado="!editable"
              @update:model-value="cantidad = Number($event)"
            />
            <BaseInput
              :model-value="horaFin"
              etiqueta="Hora de fin (calculada)"
              deshabilitado
              ayuda="Se recalcula al escribir. Solo lectura."
            />
          </div>
          <p v-if="errorValidacion" class="validacion">{{ errorValidacion }}</p>
          <div class="separador" />
          <div class="recesos-titulo">
            <h3>Recesos</h3>
            <BaseBoton
              variante="secundario"
              :icono="Plus"
              :deshabilitado="!editable || horasReceso.length <= recesos.length"
              @click="handleAgregarReceso"
              >Agregar receso</BaseBoton
            >
          </div>
          <div v-for="(receso, indice) in recesos" :key="receso.clave" class="receso-fila">
            <BaseSelect
              v-model="receso.despuesDeHora"
              etiqueta="Después de la hora"
              :opciones="opcionesHorasReceso"
              :deshabilitado="!editable"
            />
            <BaseInput
              :model-value="String(receso.duracionMin)"
              tipo="number"
              etiqueta="Duración (min)"
              min="1"
              :max="MAX_DURACION_RECESO_MIN"
              :deshabilitado="!editable"
              @update:model-value="receso.duracionMin = Number($event)"
            />
            <button
              class="quitar"
              type="button"
              :disabled="!editable"
              :aria-label="`Quitar receso ${indice + 1}`"
              @click="handleQuitarReceso(receso.clave)"
            >
              <Trash2 aria-hidden="true" /><span>Quitar</span>
            </button>
          </div>
          <p v-if="!hayConfiguracion && !store.cargando" class="estado-vacio">
            Aún no hay una jornada definida para {{ anioSeleccionado?.anio }}. Revise los valores
            iniciales y guarde la configuración.
          </p>
        </section>
        <section class="panel panel-vista">
          <h2>Vista previa de la jornada</h2>
          <div class="tabla-contenedor">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Inicio</th>
                  <th>Fin</th>
                  <th>Tipo</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(fila, indice) in filas"
                  :key="`${fila.orden ?? 'receso'}-${indice}`"
                  :class="{ 'fila-receso': fila.receso }"
                >
                  <td>{{ fila.orden ?? '—' }}</td>
                  <td>{{ fila.horaInicio }}</td>
                  <td>{{ fila.horaFin }}</td>
                  <td>
                    <span v-if="fila.receso" class="insignia-receso">{{ fila.tipo }}</span
                    ><span v-else>{{ fila.tipo }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <div class="acciones">
        <BaseBoton :deshabilitado="!puedeGuardar" :cargando="store.guardando" @click="handleGuardar"
          >Guardar</BaseBoton
        >
      </div>
    </div>
  </main>
</template>

<style scoped>
.configuracion-horario__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}
.aviso {
  margin-top: calc(var(--espacio-sm) * -1);
}
.selector-anio {
  max-width: 240px;
}
.paneles {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--espacio-xl);
}
.panel {
  min-width: 0;
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}
.panel h2 {
  margin: 0 0 var(--espacio-lg);
  font-size: var(--texto-subtitulo);
}
.campos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg);
}
.separador {
  height: 1px;
  margin: var(--espacio-xl) 0;
  background: var(--color-borde);
}
.recesos-titulo {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--espacio-md);
}
.recesos-titulo h3 {
  margin: 0;
  font-size: var(--texto-normal);
}
.receso-fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(130px, 0.55fr) auto;
  gap: var(--espacio-md);
  align-items: end;
  margin-bottom: var(--espacio-md);
}
.quitar {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
  justify-content: center;
  padding: 0 var(--espacio-xs) 8px;
  color: var(--color-error);
  background: none;
  border: 0;
  cursor: pointer;
}
.quitar svg {
  width: 18px;
  height: 18px;
}
.quitar:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.validacion {
  margin: var(--espacio-sm) 0 0;
  color: var(--color-error);
  font-size: var(--texto-secundario);
}
.estado-vacio {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.tabla-contenedor {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}
th,
td {
  padding: var(--espacio-sm) var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
}
th {
  font-size: var(--texto-secundario);
}
td:first-child {
  text-align: center;
}
.fila-receso {
  background: var(--color-fondo);
}
.insignia-receso {
  display: inline-block;
  padding: 3px 10px;
  color: var(--color-primario);
  background: var(--color-primario-suave);
  border-radius: var(--radio-pildora);
  font-size: var(--texto-secundario);
  font-weight: 600;
}
.acciones {
  display: flex;
  justify-content: flex-end;
  gap: var(--espacio-md);
  margin-top: var(--espacio-md);
}
@media (max-width: 900px) {
  .paneles {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 560px) {
  .campos {
    grid-template-columns: 1fr;
  }
  .receso-fila {
    grid-template-columns: 1fr 1fr;
  }
  .quitar {
    grid-column: 2;
    justify-self: end;
  }
}
</style>
