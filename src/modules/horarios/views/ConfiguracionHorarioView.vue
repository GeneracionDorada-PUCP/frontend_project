<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import { Plus, Trash2 } from '@lucide/vue';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { useConfiguracionHorarioStore } from '@/modules/horarios/stores/configuracionHorarioStore';
import type { FilaVistaPrevia, RecesoHorario } from '@/modules/horarios/types/ConfiguracionHorario';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useToast } from '@/shared/composables/useToast';

const store = useConfiguracionHorarioStore();
const router = useRouter();
const toast = useToast();
const anios = ref<AnioEscolar[]>([]);
const anioId = ref<string | null>(null);
const horaInicio = ref('08:00');
const duracion = ref(45);
const cantidad = ref(8);
const recesos = ref<RecesoHorario[]>([]);
const hayConfiguracion = ref(false);
const error = ref('');
const errorValidacion = ref('');
const original = ref('');

const anioSeleccionado = computed(
  () => anios.value.find((anio) => anio.id === anioId.value) ?? null,
);
const fechaHoyLima = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());
const editable = computed(
  () =>
    anioSeleccionado.value !== null &&
    anioSeleccionado.value.activo !== 'CERRADO' &&
    fechaHoyLima <
      (store.configuracion?.fechaInicioClases ??
        anioSeleccionado.value.fechaInicio?.slice(0, 10) ??
        '9999-12-31'),
);
const puedeGuardar = computed(
  () =>
    editable.value &&
    Boolean(anioId.value) &&
    original.value !== estadoFormulario.value &&
    !errorValidacion.value,
);
const estadoFormulario = computed(() =>
  JSON.stringify({
    horaInicio: horaInicio.value,
    duracion: duracion.value,
    cantidad: cantidad.value,
    recesos: recesos.value,
  }),
);

function construirVistaPrevia(): FilaVistaPrevia[] {
  const resultado: FilaVistaPrevia[] = [];
  const inicioPartes = horaInicio.value.split(':').map(Number);
  let cursor = (inicioPartes[0] ?? 0) * 60 + (inicioPartes[1] ?? 0);
  const listaRecesos = [...recesos.value].sort((a, b) => a.despuesDeHora - b.despuesDeHora);
  const hora = (minutos: number) =>
    `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
  for (let orden = 1; orden <= Math.min(Number(cantidad.value) || 0, 24); orden += 1) {
    const fin = cursor + (Number(duracion.value) || 0);
    resultado.push({
      orden,
      horaInicio: hora(cursor),
      horaFin: hora(fin),
      tipo: 'Hora pedagógica',
      receso: false,
    });
    cursor = fin;
    const receso = listaRecesos.find((item) => Number(item.despuesDeHora) === orden);
    if (receso) {
      const finReceso = cursor + (Number(receso.duracionMin) || 0);
      resultado.push({
        orden: null,
        horaInicio: hora(cursor),
        horaFin: hora(finReceso),
        tipo: `Receso (${receso.duracionMin} min)`,
        receso: true,
        duracionMin: Number(receso.duracionMin),
      });
      cursor = finReceso;
    }
  }
  return resultado;
}

const filas = computed(construirVistaPrevia);
const horaFin = computed(() => {
  const pedagogicas = filas.value.filter((fila) => !fila.receso);
  return pedagogicas[pedagogicas.length - 1]?.horaFin ?? '—';
});
const opcionesAnios = computed(() =>
  anios.value.map((anio) => ({
    valor: anio.id,
    etiqueta: `${anio.anio}${anio.activo === 'ACTIVO' ? ' · Vigente' : anio.activo === 'CERRADO' ? ' · Cerrado' : ''}`,
  })),
);
const opcionesHorasReceso = computed(() =>
  Array.from({ length: Math.max(0, Number(cantidad.value) - 1) }, (_, indice) => ({
    valor: indice + 1,
    etiqueta: String(indice + 1),
  })),
);

function validar(): string {
  if (!horaInicio.value) return 'La hora de inicio es obligatoria.';
  if (!Number.isInteger(Number(duracion.value)) || Number(duracion.value) <= 0)
    return 'La duración de la hora pedagógica debe ser mayor que 0 minutos.';
  if (!Number.isInteger(Number(cantidad.value)) || Number(cantidad.value) <= 0)
    return 'La cantidad de horas pedagógicas debe ser mayor que 0.';
  if (
    recesos.value.some(
      (receso) =>
        !Number.isInteger(Number(receso.despuesDeHora)) ||
        Number(receso.despuesDeHora) < 1 ||
        Number(receso.despuesDeHora) >= Number(cantidad.value),
    )
  )
    return `El receso debe ir después de una hora pedagógica entre 1 y ${Number(cantidad.value) - 1}.`;
  const posiciones = recesos.value.map((receso) => Number(receso.despuesDeHora));
  const duplicada = posiciones.find((posicion, indice) => posiciones.indexOf(posicion) !== indice);
  if (duplicada) return `Ya existe un receso después de la hora pedagógica ${duplicada}.`;
  if (
    recesos.value.some(
      (receso) => !Number.isInteger(Number(receso.duracionMin)) || Number(receso.duracionMin) <= 0,
    )
  )
    return 'La duración de cada receso debe ser mayor que 0 minutos.';
  if (filas.value.some((fila) => fila.horaFin > '23:59'))
    return 'La jornada no puede terminar después de las 23:59.';
  return '';
}

function cargarFormulario(datos: {
  horaInicio: string;
  duracionHoraMin: number;
  cantidadHoras: number;
  recesos: RecesoHorario[];
}): void {
  horaInicio.value = datos.horaInicio;
  duracion.value = datos.duracionHoraMin;
  cantidad.value = datos.cantidadHoras;
  recesos.value = datos.recesos.map((receso) => ({ ...receso }));
  original.value = estadoFormulario.value;
  errorValidacion.value = '';
}

async function cargarConfiguracion(id: string): Promise<void> {
  error.value = '';
  try {
    await store.consultar(id);
    const datos = store.configuracion;
    if (datos) {
      hayConfiguracion.value = true;
      cargarFormulario(datos);
    }
  } catch (fallo) {
    if (axios.isAxiosError(fallo) && fallo.response?.status === 404) {
      hayConfiguracion.value = false;
      store.configuracion = null;
      cargarFormulario({ horaInicio: '08:00', duracionHoraMin: 45, cantidadHoras: 8, recesos: [] });
    } else {
      error.value = 'No se pudo cargar la configuración de horario.';
    }
  }
}

async function handleGuardar(): Promise<void> {
  error.value = '';
  errorValidacion.value = validar();
  if (errorValidacion.value || !anioId.value) return;
  try {
    await store.guardar(anioId.value, {
      horaInicio: horaInicio.value,
      duracionHoraMin: Number(duracion.value),
      cantidadHoras: Number(cantidad.value),
      recesos: recesos.value.map((receso) => ({
        despuesDeHora: Number(receso.despuesDeHora),
        duracionMin: Number(receso.duracionMin),
      })),
    });
    hayConfiguracion.value = true;
    if (store.configuracion) cargarFormulario(store.configuracion);
    void router.push({ name: 'admin-horarios' });
    toast.exito('La configuración de horario se guardó correctamente.');
  } catch (fallo) {
    error.value =
      axios.isAxiosError(fallo) && typeof fallo.response?.data?.message === 'string'
        ? fallo.response.data.message
        : 'No se pudo guardar la configuración de horario.';
  }
}

function handleAgregarReceso(): void {
  const posicionesUsadas = new Set(recesos.value.map((receso) => Number(receso.despuesDeHora)));
  const posicion = opcionesHorasReceso.value.find(
    (opcion) => !posicionesUsadas.has(Number(opcion.valor)),
  )?.valor;
  if (posicion !== undefined)
    recesos.value.push({ despuesDeHora: Number(posicion), duracionMin: 15 });
}

function handleCancelar(): void {
  void router.push({ name: 'admin-horarios' });
  }

watch(anioId, (id) => {
  if (id) void cargarConfiguracion(id);
});
watch(
  [horaInicio, duracion, cantidad, recesos],
  () => {
    errorValidacion.value = validar();
  },
  { deep: true },
);

onMounted(async () => {
  try {
    anios.value = await estructuraEscolarService.listarAniosEscolares();
    const vigente =
      anios.value.find((anio) => anio.activo === 'ACTIVO') ??
      anios.value.find((anio) => anio.activo !== 'CERRADO');
    anioId.value = vigente?.id ?? null;
    if (!vigente) error.value = 'No hay años escolares disponibles para configurar.';
  } catch {
    error.value = 'No se pudieron cargar los años escolares.';
  }
});
</script>

<template>
  <main class="configuracion-horario">
    <PageHeader
      titulo="Configuración de horario"
      subtitulo="Define la jornada escolar: inicio, duración de la hora pedagógica y recesos."
      :migas="[
        { etiqueta: 'Inicio', destino: { name: 'inicio' } },
        { etiqueta: 'Horarios', destino: { name: 'admin-horarios' } },
        { etiqueta: 'Configuración de horario' },
      ]"
    />
    <BaseAlerta tipo="info"
      ><strong>Regla acordada:</strong> La jornada solo se puede modificar antes de que inicien las
      clases. Si ya existen horarios armados, cambiarlos los modificará a todos.</BaseAlerta
    >
    <BaseAlerta v-if="error" tipo="error" class="aviso">{{ error }}</BaseAlerta>
    <BaseAlerta v-else-if="anioSeleccionado?.activo === 'CERRADO'" tipo="advertencia" class="aviso"
      >El año escolar está cerrado y no se puede modificar.</BaseAlerta
    >
    <BaseAlerta
      v-else-if="store.configuracion?.motivoBloqueo === 'CLASES_INICIADAS'"
      tipo="advertencia"
      class="aviso"
      >Las clases de este año iniciaron el {{ store.configuracion.fechaInicioClases }}; la jornada
      ya no se puede modificar.</BaseAlerta
    >
    <BaseAlerta
      v-else-if="
        !hayConfiguracion &&
        anioSeleccionado?.fechaInicio &&
        fechaHoyLima >= anioSeleccionado.fechaInicio.slice(0, 10)
      "
      tipo="advertencia"
      class="aviso"
      >Las clases de este año iniciaron el {{ anioSeleccionado.fechaInicio.slice(0, 10) }}; la
      jornada ya no se puede modificar.</BaseAlerta
    >
    <BaseAlerta
      v-else-if="hayConfiguracion && store.configuracion?.horariosArmados"
      tipo="info"
      class="aviso"
      >Hay {{ store.configuracion.horariosArmados }} horarios armados con esta jornada; cambiar las
      horas los modificará a todos.</BaseAlerta
    >
    <section class="selector-anio">
      <BaseSelect
        v-model="anioId"
        etiqueta="Año escolar"
        obligatorio
        :opciones="opcionesAnios"
        placeholder="Seleccionar año escolar"
      />
    </section>
    <div v-if="anioId" class="paneles">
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
            :deshabilitado="!editable"
            @update:model-value="duracion = Number($event)"
          />
          <BaseInput
            :model-value="String(cantidad)"
            tipo="number"
            etiqueta="Cantidad de horas"
            obligatorio
            min="1"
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
            :deshabilitado="!editable || opcionesHorasReceso.length <= recesos.length"
            @click="handleAgregarReceso"
            >Agregar receso</BaseBoton
          >
        </div>
        <div v-for="(receso, indice) in recesos" :key="indice" class="receso-fila">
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
            :deshabilitado="!editable"
            @update:model-value="receso.duracionMin = Number($event)"
          />
          <button
            class="quitar"
            type="button"
            :disabled="!editable"
            :aria-label="`Quitar receso ${indice + 1}`"
            @click="recesos.splice(indice, 1)"
          >
            <Trash2 aria-hidden="true" /><span>Quitar</span>
          </button>
        </div>
        <p v-if="!hayConfiguracion" class="estado-vacio">
          Aún no hay una jornada definida para {{ anioSeleccionado?.anio }}. Revisa los valores
          iniciales y guarda la configuración.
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
      <BaseBoton variante="secundario" :deshabilitado="store.guardando" @click="handleCancelar"
        >Cancelar</BaseBoton
      ><BaseBoton :deshabilitado="!puedeGuardar" :cargando="store.guardando" @click="handleGuardar"
        >Guardar</BaseBoton
      >
    </div>
  </main>
</template>

<style scoped>
.configuracion-horario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}
.aviso {
  margin-top: calc(var(--espacio-sm) * -1);
}
.selector-anio {
  max-width: 340px;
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
  border: 1px solid var(--color-borde, #e2e8f0);
  border-radius: var(--radio-lg, 12px);
  box-shadow: var(--sombra-sm);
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
  background: var(--color-borde, #e2e8f0);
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
  border-bottom: 1px solid var(--color-borde, #e2e8f0);
}
th {
  font-size: var(--texto-secundario);
}
td:first-child {
  text-align: center;
}
.fila-receso {
  background: color-mix(in srgb, var(--color-primario) 5%, white);
}
.insignia-receso {
  display: inline-block;
  padding: 3px 10px;
  color: var(--color-primario);
  background: color-mix(in srgb, var(--color-primario) 12%, white);
  border-radius: 999px;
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
