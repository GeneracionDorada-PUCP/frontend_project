<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import {
  CalendarClock,
  CalendarOff,
  CircleCheck,
  FileX,
  LoaderCircle,
  Save,
  SquarePen,
  Users,
} from '@lucide/vue';

import PestanasAsistencia from '@/modules/asistencia/components/PestanasAsistencia.vue';
import TablaAsistencia from '@/modules/asistencia/components/TablaAsistencia.vue';
import TarjetasResumenAsistencia from '@/modules/asistencia/components/TarjetasResumenAsistencia.vue';
import { useAsistenciaStore } from '@/modules/asistencia/stores/asistenciaStore';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { obtenerCodigoError } from '@/shared/api/errores';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

// Errores de guardado que indican que lo que ve el tutor ya no es el estado real de hoy (lista de
// alumnos distinta, registro creado o ausente, cambio de día): se vuelve a pedir el día para no dejar
// un «Guardar» que siempre falla.
const CODIGOS_QUE_REQUIEREN_RECARGA = [
  'ALUMNOS_INCOMPLETOS',
  'REGISTRO_YA_EXISTE',
  'REGISTRO_NO_EXISTE',
  'MATRICULA_AJENA',
  'SIN_CLASES_HOY',
  'FUERA_DEL_ANIO',
];

// Un campo de fecha nativo avisa en cada tecla una vez que lo escrito ya es una fecha válida: esta espera
// evita abrir la confirmación mientras el tutor todavía está tecleando.
const ESPERA_CAMBIO_FECHA_MS = 600;

const store = useAsistenciaStore();
const confirmar = useConfirmar();
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// Una consulta fallida deja en la tienda el día anterior; con este aviso la pantalla no lo presenta como vigente.
const errorDeCarga = ref(false);
// La tienda sobrevive al cierre de sesión y a salir de la pantalla: su día solo se muestra cuando
// esta visita ya lo cargó, para no enseñar la sección de otro tutor ni un día viejo mientras llega el actual.
const diaCargado = ref(false);
const diaVisible = computed(() => store.dia !== null && diaCargado.value);

// Cambiar la clave vuelve a montar el campo de fecha: el campo nativo conserva lo tecleado aunque el
// valor enlazado no cambie, así que al cancelar es la forma de que muestre otra vez el día cargado.
const claveCampoFecha = ref(0);
let temporizadorFecha: ReturnType<typeof setTimeout> | undefined;
let confirmandoFecha = false;

// Solo el borrador de hoy sin registrar se pierde al cambiar de fecha; en los demás modos no hay nada sin guardar.
const hayMarcasSinGuardar = computed(
  () =>
    store.modo === 'pendiente' &&
    Object.values(store.borrador).some((entrada) => entrada.estado || entrada.observacion.trim()),
);

// Salir de la pantalla (por una pestaña, el menú o «atrás») descarta lo pendiente: las marcas de hoy sin
// registrar y, al corregir el registro, los cambios que ya se podrían guardar.
const haySinGuardar = computed(
  () => hayMarcasSinGuardar.value || (store.modo === 'editando' && store.puedeGuardar),
);

onBeforeRouteLeave(() => {
  if (!haySinGuardar.value) {
    return true;
  }
  return confirmar({
    titulo: 'Salir sin guardar',
    mensaje: 'Tiene cambios sin guardar en la asistencia de hoy. Si sale de esta pantalla, se perderán.',
    textoConfirmar: 'Salir',
    textoCancelar: 'Seguir aquí',
    peligro: true,
  });
});

const ocupado = computed(() => store.cargando || store.guardando);
const seccion = computed(() =>
  store.dia ? `${store.dia.seccion.grado} ${store.dia.seccion.nombre}` : '',
);
// Con `errorDeCarga` el día que quedó cargado antes no se muestra: ni sección, ni tabla, ni botones.
const mostrarDia = computed(() => diaVisible.value && !errorDeCarga.value);
const hayLista = computed(() => (store.dia?.alumnos.length ?? 0) > 0);
const conLista = computed(() =>
  ['pendiente', 'registrado', 'editando', 'consulta'].includes(store.modo ?? ''),
);
// El aviso de cierre aplica solo a los modos de hoy; el resto son consulta o días sin registro posible.
const mostrarAvisoCierre = computed(
  () => mostrarDia.value && ['pendiente', 'registrado', 'editando'].includes(store.modo ?? ''),
);

/** `2026-10-29` como `29-oct`; se arma del texto para que la zona horaria no mueva el día. */
function fechaCorta(fecha: string): string {
  const [, mes, dia] = fecha.split('-');
  return `${Number(dia)}-${MESES_CORTOS[Number(mes) - 1] ?? ''}`;
}

/** `2026-03-16` como `16/03/2026`; también del texto, sin `Date`, para que la zona horaria no mueva el día. */
function fechaCompleta(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

const titulo = computed(() =>
  store.dia && diaVisible.value
    ? `Asistencia diaria — ${seccion.value} — ${fechaCorta(store.dia.fecha)}`
    : 'Asistencia diaria',
);

const insignia = computed<{ estado: EstadoBadge; etiqueta: string } | null>(() => {
  switch (store.modo) {
    case 'pendiente':
      return { estado: 'pendiente', etiqueta: 'Pendiente de registro' };
    case 'registrado':
    case 'consulta':
      return { estado: 'activo', etiqueta: 'Registrado' };
    case 'editando':
      return { estado: 'justificado', etiqueta: 'Editando registro' };
    default:
      return null;
  }
});

async function cargarDia(fecha?: string): Promise<void> {
  limpiarError();
  errorDeCarga.value = false;
  try {
    await store.cargar(fecha);
    diaCargado.value = true;
  } catch (error) {
    errorDeCarga.value = true;
    manejarError(error);
  }
}

async function confirmarCambioDeFecha(fecha: string): Promise<void> {
  confirmandoFecha = true;
  let aceptado = false;
  try {
    aceptado = await confirmar({
      titulo: 'Cambiar de fecha',
      mensaje: 'Hay marcas sin guardar en la asistencia de hoy. Si cambia de fecha, se perderán.',
      textoConfirmar: 'Cambiar de fecha',
      textoCancelar: 'Seguir aquí',
      peligro: true,
    });
  } finally {
    confirmandoFecha = false;
  }
  if (aceptado) {
    await cargarDia(fecha);
  } else {
    claveCampoFecha.value += 1;
  }
}

function handleCambiarFecha(fecha: string): void {
  if (!fecha) {
    return;
  }
  if (!hayMarcasSinGuardar.value) {
    void cargarDia(fecha);
    return;
  }
  // Con una confirmación abierta, lo que llegue del campo se descarta; al cerrarla el campo se repone.
  if (confirmandoFecha) {
    return;
  }
  clearTimeout(temporizadorFecha);
  // Si el tutor vuelve a escribir la fecha ya cargada, no hay cambio que confirmar.
  if (fecha === store.dia?.fecha) {
    return;
  }
  temporizadorFecha = setTimeout(() => void confirmarCambioDeFecha(fecha), ESPERA_CAMBIO_FECHA_MS);
}

async function handleGuardar(): Promise<void> {
  limpiarError();
  const corrigiendo = store.modo === 'editando';
  try {
    await store.guardar();
    toast.exito(corrigiendo ? 'Cambios guardados' : 'Asistencia guardada');
  } catch (error) {
    manejarError(error);
    const codigo = obtenerCodigoError(error);
    if (codigo && CODIGOS_QUE_REQUIEREN_RECARGA.includes(codigo)) {
      try {
        await store.cargar();
      } catch (errorRecarga) {
        errorDeCarga.value = true;
        manejarError(errorRecarga);
      }
    }
  }
}

onMounted(() => cargarDia());
onBeforeUnmount(() => clearTimeout(temporizadorFecha));
</script>

<template>
  <div class="asistencia">
    <PageHeader
      :titulo="titulo"
      subtitulo="Registro oficial de asistencia para la sección correspondiente a la fecha seleccionada."
      :migas="[{ etiqueta: 'Inicio', destino: { name: 'inicio' } }, { etiqueta: 'Asistencia' }]"
    >
      <template v-if="mostrarDia && insignia" #acciones>
        <BaseBadgeEstado v-bind="insignia" />
        <span v-if="store.modo === 'consulta'" class="asistencia__solo-lectura">Solo lectura</span>
      </template>
    </PageHeader>

    <PestanasAsistencia />

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="asistencia__alerta">
      {{ mensaje }}
    </BaseAlerta>

    <!-- Texto fijo a propósito: qué es «hoy» y cuándo cierra el día lo decide el servidor (hora de Lima). -->
    <BaseAlerta v-if="mostrarAvisoCierre" tipo="info" class="asistencia__alerta">
      Puede registrar o corregir la asistencia de hoy hasta las 11:59 p. m. (hora de Lima). Después,
      el día se cierra y solo podrá consultarse.
    </BaseAlerta>

    <div v-if="store.cargando && !diaVisible" class="asistencia__cargando" role="status">
      <LoaderCircle class="asistencia__giro" aria-hidden="true" />
      <p>Cargando asistencia…</p>
    </div>

    <template v-if="store.dia && diaVisible">
      <section class="asistencia__barra" aria-label="Opciones del registro">
        <BaseInput
          :key="claveCampoFecha"
          tipo="date"
          etiqueta="Fecha de registro"
          :model-value="store.dia.fecha"
          :min="store.dia.anioEscolar.inicio"
          :max="store.dia.anioEscolar.fin"
          :deshabilitado="store.guardando || store.modo === 'editando'"
          @update:model-value="handleCambiarFecha"
        />
        <span v-if="mostrarDia" class="asistencia__seccion">
          <Users aria-hidden="true" />
          Sección: {{ seccion }}
        </span>

        <div v-if="mostrarDia" class="asistencia__acciones">
          <!-- Solo llena el borrador en pantalla; nada se guarda hasta pulsar «Guardar». -->
          <BaseBoton
            v-if="store.modo === 'pendiente' || store.modo === 'editando'"
            variante="secundario"
            :icono="CircleCheck"
            :deshabilitado="ocupado || !hayLista"
            @click="store.marcarTodosPresente"
          >
            Marcar todos como Presente
          </BaseBoton>
          <template v-if="store.modo === 'pendiente'">
            <BaseBoton
              :icono="Save"
              :deshabilitado="!store.puedeGuardar || store.cargando"
              :cargando="store.guardando"
              @click="handleGuardar"
            >
              Guardar
            </BaseBoton>
          </template>
          <BaseBoton
            v-else-if="store.modo === 'registrado'"
            variante="secundario"
            :icono="SquarePen"
            :deshabilitado="ocupado"
            @click="store.iniciarEdicion"
          >
            Editar registro
          </BaseBoton>
          <template v-else-if="store.modo === 'editando'">
            <BaseBoton variante="secundario" :deshabilitado="ocupado" @click="store.cancelar">
              Cancelar
            </BaseBoton>
            <BaseBoton
              :icono="Save"
              :deshabilitado="!store.puedeGuardar || store.cargando"
              :cargando="store.guardando"
              @click="handleGuardar"
            >
              Guardar cambios
            </BaseBoton>
          </template>
        </div>
      </section>

      <!-- Con un día ya en pantalla, el cambio de fecha deja ese día atenuado y avisa que llega otro. -->
      <div
        v-if="store.cargando"
        class="asistencia__cargando asistencia__cargando--compacto"
        role="status"
      >
        <LoaderCircle class="asistencia__giro" aria-hidden="true" />
        <p>Cargando asistencia…</p>
      </div>

      <div
        v-if="mostrarDia"
        class="asistencia__dia"
        :class="{ 'asistencia__dia--cargando': store.cargando }"
        :aria-busy="store.cargando ? 'true' : undefined"
      >
        <!-- Los días que no admiten marcar ni consultar solo muestran su mensaje. -->
        <BaseEstadoVacio
          v-if="store.modo === 'fueraDelAnio'"
          :icono="CalendarOff"
          mensaje="Fuera del año escolar"
          :descripcion="`El año escolar va del ${fechaCompleta(store.dia.anioEscolar.inicio)} al ${fechaCompleta(store.dia.anioEscolar.fin)}. No se registra asistencia fuera de esas fechas.`"
        />
        <BaseEstadoVacio
          v-else-if="store.modo === 'sinClases'"
          :icono="CalendarOff"
          mensaje="No hay clases"
          descripcion="Los sábados y domingos no hay clases."
        />
        <BaseEstadoVacio
          v-else-if="store.modo === 'futuro'"
          :icono="CalendarClock"
          mensaje="Aún no es esa fecha"
          descripcion="Solo se puede registrar la asistencia del día de hoy."
        />
        <BaseEstadoVacio
          v-else-if="store.modo === 'sinRegistro'"
          :icono="FileX"
          mensaje="Sin registro"
          descripcion="No se registró la asistencia de ese día y ya no se puede completar."
        />
        <BaseEstadoVacio
          v-else-if="conLista && !hayLista"
          :icono="Users"
          mensaje="La sección no tiene alumnos con matrícula confirmada."
        />
        <template v-else-if="conLista">
          <TarjetasResumenAsistencia :totales="store.totales" />
          <TablaAsistencia
            :alumnos="store.dia.alumnos"
            :borrador="store.borrador"
            :editable="store.modo === 'pendiente' || store.modo === 'editando'"
            :ocupado="ocupado"
            @marcar="store.marcar"
            @observar="store.observar"
          />
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.asistencia__alerta {
  margin-bottom: var(--espacio-lg);
}

.asistencia__solo-lectura {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.asistencia__barra {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
  padding: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.asistencia__seccion {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  font-size: var(--texto-secundario);
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.asistencia__seccion svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.asistencia__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  margin-left: auto;
}

.asistencia__cargando {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}

.asistencia__giro {
  width: 40px;
  height: 40px;
  color: var(--color-primario);
  animation: asistencia-giro 1s linear infinite;
}

/* Variante en fila y de poca altura: avisa la carga mientras el día anterior sigue a la vista. */
.asistencia__cargando--compacto {
  flex-direction: row;
  justify-content: center;
  padding: var(--espacio-md) var(--espacio-lg);
  margin-bottom: var(--espacio-lg);
}

.asistencia__cargando--compacto .asistencia__giro {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.asistencia__dia--cargando {
  opacity: 0.5;
  transition: opacity 0.15s;
}

@keyframes asistencia-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .asistencia__giro {
    animation-duration: 3s;
  }
}

@media (max-width: 599px) {
  .asistencia__acciones {
    width: 100%;
    margin-left: 0;
  }
}
</style>
