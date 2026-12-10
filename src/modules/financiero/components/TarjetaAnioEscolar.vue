<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Info, Lock } from '@lucide/vue';
import { isAxiosError } from 'axios';

import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import { useConfiguracionFinancieraStore } from '../stores/configuracionFinancieraStore';
import type {
  ActualizarAnioEscolarPayload,
  AnioEscolarDetallado,
  ModalidadPeriodoApi,
} from '../types/ConfiguracionFinanciera';

interface CuotaEditable {
  numeroCuota: number;
  concepto: string;
  fechaVencimiento: string;
}

interface FormularioAnio {
  fechaInicio: string;
  fechaFin: string;
  numPeriodos: ModalidadPeriodoApi;
  montoMatricula: string;
  montoPension: string;
  numeroPensiones: string;
  aplicaMora: boolean;
  porcentajeMora: string;
  diasGracia: string;
  cronograma: CuotaEditable[];
}

const props = withDefaults(
  defineProps<{
    anioEscolar: AnioEscolarDetallado;
    hayActivo?: boolean;
    soloLectura?: boolean;
    inicialmenteAbierta?: boolean;
  }>(),
  {
    hayActivo: false,
    soloLectura: false,
    inicialmenteAbierta: undefined,
  },
);

const emit = defineEmits<{
  (e: 'guardado', anioActualizado: AnioEscolarDetallado): void;
  (e: 'solicitarPonerEnCurso', anio: AnioEscolarDetallado): void;
  (e: 'solicitarCerrar', anio: AnioEscolarDetallado): void;
}>();

const meses = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const bloqueadoPorMatriculas = computed(() => {
  return props.anioEscolar.activo === 'POR_ABRIR' && props.anioEscolar.tieneMatriculas === true;
});

const esEditable = computed(() => {
  return (
    props.anioEscolar.activo === 'POR_ABRIR' &&
    !props.soloLectura &&
    !bloqueadoPorMatriculas.value
  );
});

const abierta = ref(
  props.inicialmenteAbierta !== undefined
    ? props.inicialmenteAbierta
    : props.anioEscolar.activo === 'POR_ABRIR',
);

watch(
  () => props.inicialmenteAbierta,
  (val) => {
    if (val !== undefined) {
      abierta.value = val;
    }
  },
);

function toggleAbierta(): void {
  abierta.value = !abierta.value;
}

const guardando = ref(false);
const mensajeExito = ref('');
const mensajeError = ref('');
const alertaErrorGuardado = ref<HTMLElement | null>(null);

const mesInicio = ref<number | ''>('');
const fechaBaseCronograma = ref('');
const errorFechaBase = ref('');

const camposEditados = ref<Record<string, boolean>>({});

function marcarEditado(campo: string): void {
  camposEditados.value[campo] = true;
}

function convertirFechaParaPantalla(fecha: string): string {
  if (!fecha) {return '';}
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!partes) {return fecha;}
  return `${partes[3]}/${partes[2]}/${partes[1]}`;
}

function convertirFechaParaApi(fecha: string): string {
  if (!fecha) {return '';}
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fecha);
  if (!partes) {return fecha;}
  return `${partes[3]}-${partes[2]}-${partes[1]}`;
}

function inicializarFormulario(): FormularioAnio {
  const anio = props.anioEscolar;
  const config = anio.configuracion_pensiones;

  const cuotas: CuotaEditable[] = (config?.cronograma_pension ?? []).map((c) => ({
    numeroCuota: c.numero_cuota,
    concepto: c.concepto,
    fechaVencimiento: convertirFechaParaPantalla(c.fecha_vencimiento),
  }));

  return {
    fechaInicio: anio.fecha_inicio ? anio.fecha_inicio.slice(0, 10) : '',
    fechaFin: anio.fecha_fin ? anio.fecha_fin.slice(0, 10) : '',
    numPeriodos: anio.num_periodos ?? 'BIMESTRE',
    montoMatricula: config?.monto_matricula?.toString() ?? '',
    montoPension: config?.monto_pension?.toString() ?? '',
    numeroPensiones: config?.numero_pensiones?.toString() ?? '',
    aplicaMora: config?.aplica_mora ?? false,
    porcentajeMora: config?.porcentaje_mora?.toString() ?? '',
    diasGracia: config?.dias_gracia?.toString() ?? '',
    cronograma: cuotas,
  };
}

const formulario = ref<FormularioAnio>(inicializarFormulario());

const configuracionStore = useConfiguracionFinancieraStore();

/** Guarda cambios del año escolar a través del store del módulo. */
function actualizarAnio(payload: ActualizarAnioEscolarPayload): Promise<AnioEscolarDetallado> {
  return configuracionStore.actualizarAnioEscolar(props.anioEscolar.id, payload);
}

// --- Periodo de matrícula: se puede ajustar aunque el año ya tenga matrículas ---
const periodoEditable = computed(
  () => props.anioEscolar.activo !== 'CERRADO' && !props.soloLectura,
);
const inicioMatricula = ref(props.anioEscolar.fecha_inicio_matricula ?? '');
const finMatricula = ref(props.anioEscolar.fecha_fin_matricula ?? '');
const intentoPeriodo = ref(false);
const guardandoPeriodo = ref(false);
const mensajePeriodo = ref('');
const errorPeriodoGuardado = ref('');

const errorInicioMatricula = computed(() =>
  intentoPeriodo.value && !inicioMatricula.value ? 'Indica la fecha de inicio de la matrícula.' : '',
);
const errorFinMatricula = computed(() => {
  if (!intentoPeriodo.value) {
    return '';
  }
  if (!finMatricula.value) {
    return 'Indica la fecha de fin de la matrícula.';
  }
  if (inicioMatricula.value && finMatricula.value < inicioMatricula.value) {
    return 'El fin de la matrícula no puede ser anterior a su inicio.';
  }
  if (finMatricula.value > formulario.value.fechaFin) {
    return 'La matrícula debe terminar antes de que finalice el año escolar.';
  }
  return '';
});

async function handleGuardarPeriodo(): Promise<void> {
  intentoPeriodo.value = true;
  mensajePeriodo.value = '';
  errorPeriodoGuardado.value = '';
  if (errorInicioMatricula.value || errorFinMatricula.value || guardandoPeriodo.value) {
    return;
  }
  guardandoPeriodo.value = true;
  try {
    const resultado = await actualizarAnio({
      fecha_inicio_matricula: inicioMatricula.value,
      fecha_fin_matricula: finMatricula.value,
    });
    mensajePeriodo.value = `Periodo de matrícula ${props.anioEscolar.anio} guardado.`;
    intentoPeriodo.value = false;
    emit('guardado', resultado);
  } catch (error: unknown) {
    let mensaje = 'No se pudo guardar el periodo de matrícula.';
    if (isAxiosError(error)) {
      const resp = error.response?.data as { message?: string | string[] } | undefined;
      mensaje = Array.isArray(resp?.message) ? resp.message.join(' ') : (resp?.message ?? mensaje);
    }
    errorPeriodoGuardado.value = mensaje;
  } finally {
    guardandoPeriodo.value = false;
  }
}

// Inicializar mesInicio y fechaBaseCronograma desde cuotas existentes
function cargarFechasBase(): void {
  const primera = formulario.value.cronograma[0];
  if (primera?.fechaVencimiento) {
    const partes = primera.fechaVencimiento.split('/');
    if (partes.length === 3) {
      mesInicio.value = Number(partes[1]);
      fechaBaseCronograma.value = `${partes[2]}-${partes[1]}-${partes[0]}`;
    }
  } else {
    mesInicio.value = '';
    fechaBaseCronograma.value = '';
  }
}

watch(
  () => props.anioEscolar,
  () => {
    formulario.value = inicializarFormulario();
    camposEditados.value = {};
    mensajeExito.value = '';
    mensajeError.value = '';
    errorFechaBase.value = '';
    cargarFechasBase();
  },
  { immediate: true },
);

function handleInputFecha(event: Event, indice: number): void {
  const input = event.target as HTMLInputElement;
  const digitos = input.value.replace(/\D/g, '').slice(0, 8);
  const eliminando = (event as InputEvent).inputType?.startsWith('delete') ?? false;

  let fecha = digitos.slice(0, 2);
  if (digitos.length > 2 || (digitos.length === 2 && !eliminando)) {
    fecha += '/' + digitos.slice(2, 4);
  }
  if (digitos.length > 4 || (digitos.length === 4 && !eliminando)) {
    fecha += '/' + digitos.slice(4, 8);
  }

  const cuota = formulario.value.cronograma[indice];
  if (cuota) {
    cuota.fechaVencimiento = fecha;
  }
  input.value = fecha;
  marcarEditado(`fecha-${indice}`);
}

function handleCambiarMesInicio(): void {
  const anio = props.anioEscolar.anio;
  if (mesInicio.value === '' || !anio) {return;}

  formulario.value.cronograma.forEach((cuota, indice) => {
    const nombreMes = meses[(mesInicio.value as number) + indice - 1];
    if (nombreMes) {
      cuota.concepto = `Pensión ${nombreMes} ${anio}`;
    }
  });
}

function handleAutocompletarFechas(): void {
  errorFechaBase.value = '';
  if (!esEditable.value || !fechaBaseCronograma.value) {return;}

  const [anioTexto, mesTexto, diaTexto] = fechaBaseCronograma.value.split('-');
  const anio = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const cantidad = Number(formulario.value.numeroPensiones);

  if (
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    cantidad > 12 ||
    formulario.value.cronograma.length !== cantidad
  ) {
    errorFechaBase.value = 'Primero indica un número válido de pensiones.';
    return;
  }

  if (anio !== props.anioEscolar.anio) {
    errorFechaBase.value = `La fecha debe pertenecer al año escolar ${props.anioEscolar.anio}.`;
    return;
  }

  if (mes + cantidad - 1 > 12) {
    errorFechaBase.value = 'Las fechas generadas no pueden superar diciembre del año escolar.';
    return;
  }

  if (mesInicio.value === '') {
    mesInicio.value = mes;
    handleCambiarMesInicio();
  } else if (mesInicio.value !== mes) {
    errorFechaBase.value = 'La fecha inicial debe corresponder al mes de inicio de pensiones.';
    return;
  }

  formulario.value.cronograma.forEach((cuota, indice) => {
    const mesCuota = mes + indice;
    const ultimoDia = new Date(Date.UTC(anio, mesCuota, 0)).getUTCDate();
    const diaCuota = Math.min(dia, ultimoDia);

    const diaFormateado = String(diaCuota).padStart(2, '0');
    const mesFormateado = String(mesCuota).padStart(2, '0');

    cuota.fechaVencimiento = `${diaFormateado}/${mesFormateado}/${anio}`;
    marcarEditado(`fecha-${indice}`);
  });
}

watch(
  () => formulario.value.numeroPensiones,
  (valor) => {
    if (!/^\d+$/.test(valor)) {return;}
    const cantidad = Number(valor);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 12) {return;}

    if (mesInicio.value !== '' && mesInicio.value + cantidad - 1 > 12) {
      mesInicio.value = '';
    }

    const cuotasActuales = formulario.value.cronograma;
    if (cuotasActuales.length === cantidad) {return;}

    formulario.value.cronograma = Array.from({ length: cantidad }, (_, indice) => {
      const mes = mesInicio.value !== '' ? meses[mesInicio.value + indice - 1] : undefined;
      const conceptoGenerado = mes ? `Pensión ${mes} ${props.anioEscolar.anio}` : '';
      return {
        numeroCuota: indice + 1,
        concepto: cuotasActuales[indice]?.concepto ?? conceptoGenerado,
        fechaVencimiento: cuotasActuales[indice]?.fechaVencimiento ?? '',
      };
    });
  },
);

function esDecimalValido(valor: string, maximo?: number): boolean {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(valor)) {return false;}
  const numero = Number(valor.replace(',', '.'));
  return Number.isFinite(numero) && numero >= 0 && (maximo === undefined || numero <= maximo);
}

function esEnteroNoNegativo(valor: string): boolean {
  return /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor));
}

function obtenerFechaValida(valor: string, anioEscolar: number): number | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);
  if (!partes) {return null;}
  const dia = Number(partes[1]);
  const mes = Number(partes[2]);
  const anio = Number(partes[3]);

  if (anio !== anioEscolar) {return null;}
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null;
  }
  return fecha.getTime();
}

const errores = computed(() => {
  const f = formulario.value;
  const anio = props.anioEscolar.anio;

  let errorFechaInicio = '';
  let errorFechaFin = '';

  if (!f.fechaInicio) {
    errorFechaInicio = 'La fecha de inicio es obligatoria.';
  }
  if (!f.fechaFin) {
    errorFechaFin = 'La fecha de fin es obligatoria.';
  } else if (f.fechaInicio && f.fechaFin && f.fechaInicio >= f.fechaFin) {
    errorFechaFin = 'La fecha de fin debe ser posterior a la fecha de inicio.';
  }

  const numeroPensionesValido =
    esEnteroNoNegativo(f.numeroPensiones) &&
    Number(f.numeroPensiones) >= 1 &&
    Number(f.numeroPensiones) <= 12;

  const cronogramaErrores = f.cronograma.map((cuota, indice) => {
    const fechaActual = obtenerFechaValida(cuota.fechaVencimiento, anio);
    const fechaAnterior =
      indice > 0 ? obtenerFechaValida(f.cronograma[indice - 1]!.fechaVencimiento, anio) : null;

    let errorFecha = '';
    if (fechaActual === null) {
      errorFecha = `Ingresa una fecha válida del año ${anio} en formato DD/MM/AAAA.`;
    } else if (fechaAnterior !== null && fechaActual <= fechaAnterior) {
      errorFecha = 'La fecha debe ser posterior a la cuota anterior.';
    }

    return {
      concepto: cuota.concepto.trim() ? '' : 'Ingresa el concepto de la pensión.',
      fechaVencimiento: errorFecha,
    };
  });

  return {
    fechaInicio: errorFechaInicio,
    fechaFin: errorFechaFin,
    montoMatricula: esDecimalValido(f.montoMatricula)
      ? ''
      : 'Ingresa un monto válido con máximo dos decimales.',
    montoPension: esDecimalValido(f.montoPension)
      ? ''
      : 'Ingresa un monto válido con máximo dos decimales.',
    numeroPensiones: numeroPensionesValido ? '' : 'El número de pensiones debe estar entre 1 y 12.',
    porcentajeMora:
      !f.aplicaMora || esDecimalValido(f.porcentajeMora, 100)
        ? ''
        : 'La tasa debe estar entre 0 % y 100 %, con máximo dos decimales.',
    diasGracia:
      !f.aplicaMora || esEnteroNoNegativo(f.diasGracia)
        ? ''
        : 'Ingresa un número entero no negativo.',
    cronograma: cronogramaErrores,
    cronogramaGeneral:
      numeroPensionesValido && f.cronograma.length !== Number(f.numeroPensiones)
        ? 'La cantidad de cuotas no coincide con el número de pensiones.'
        : '',
  };
});

const hayCamposEditados = computed(() => Object.keys(camposEditados.value).length > 0);

const formularioValido = computed(() => {
  const err = errores.value;
  return (
    !err.fechaInicio &&
    !err.fechaFin &&
    !err.montoMatricula &&
    !err.montoPension &&
    !err.numeroPensiones &&
    !err.porcentajeMora &&
    !err.diasGracia &&
    !err.cronogramaGeneral &&
    formulario.value.cronograma.length > 0 &&
    err.cronograma.every((c) => !c.concepto && !c.fechaVencimiento)
  );
});

async function handleGuardar(): Promise<void> {
  if (!esEditable.value || !formularioValido.value || guardando.value) {return;}

  const f = formulario.value;
  const payload: ActualizarAnioEscolarPayload = {
    fecha_inicio: f.fechaInicio,
    fecha_fin: f.fechaFin,
    num_periodos: f.numPeriodos,
    monto_matricula: Number(f.montoMatricula.replace(',', '.')),
    monto_pension: Number(f.montoPension.replace(',', '.')),
    numero_pensiones: Number(f.numeroPensiones),
    aplica_mora: f.aplicaMora,
    porcentaje_mora: f.aplicaMora ? Number(f.porcentajeMora.replace(',', '.')) : 0,
    dias_gracia: f.aplicaMora ? Number(f.diasGracia) : 0,
    cronograma: f.cronograma.map((c) => ({
      numero_cuota: c.numeroCuota,
      concepto: c.concepto.trim(),
      fecha_vencimiento: convertirFechaParaApi(c.fechaVencimiento),
    })),
  };

  guardando.value = true;
  mensajeExito.value = '';
  mensajeError.value = '';

  try {
    const resultado = await actualizarAnio(payload);
    mensajeExito.value = `Los cambios para el año escolar ${props.anioEscolar.anio} se guardaron correctamente.`;
    camposEditados.value = {};
    emit('guardado', resultado);
  } catch (error: unknown) {
    let mensaje = 'No se pudo guardar la configuración del año escolar.';
    if (isAxiosError(error)) {
      const resp = error.response?.data as { message?: string | string[] } | undefined;
      if (Array.isArray(resp?.message)) {
        mensaje = resp.message.join(' ');
      } else if (typeof resp?.message === 'string') {
        mensaje = resp.message;
      }
    }
    mensajeError.value = mensaje;
    await nextTick();
    alertaErrorGuardado.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <article
    class="tarjeta-anio"
    :class="`tarjeta-anio--${anioEscolar.activo.toLowerCase()}`"
    :aria-label="`Año escolar ${anioEscolar.anio}`"
  >
    <!-- Cabecera de la tarjeta colapsable -->
    <header
      class="tarjeta-anio__cabecera"
      :class="{ 'tarjeta-anio__cabecera--cerrada': !abierta }"
      role="button"
      :aria-expanded="abierta"
      tabindex="0"
      @click="toggleAbierta"
      @keydown.enter.self="toggleAbierta"
      @keydown.space.prevent.self="toggleAbierta"
    >
      <div class="tarjeta-anio__identificador">
        <button
          type="button"
          class="boton-chevron"
          :aria-expanded="abierta"
          :aria-label="abierta ? 'Colapsar configuración' : 'Desplegar configuración'"
          @click.stop="toggleAbierta"
        >
          <ChevronDown v-if="abierta" class="icono-chevron" aria-hidden="true" />
          <ChevronRight v-else class="icono-chevron" aria-hidden="true" />
        </button>

        <h2 class="tarjeta-anio__numero">{{ anioEscolar.anio }}</h2>

        <span
          class="tarjeta-anio__badge"
          :class="`tarjeta-anio__badge--${anioEscolar.activo.toLowerCase()}`"
        >
          {{
            anioEscolar.activo === 'POR_ABRIR'
              ? 'AÑO POR ABRIR'
              : anioEscolar.activo === 'ACTIVO'
                ? 'AÑO EN CURSO'
                : 'AÑO CERRADO'
          }}
        </span>
      </div>

      <!-- Botones de transición de estado -->
      <div class="tarjeta-anio__acciones-estado" @click.stop>
        <template v-if="anioEscolar.activo === 'POR_ABRIR'">
          <div class="contenedor-boton-transicion">
            <button
              type="button"
              class="boton-estado boton-estado--en-curso"
              :disabled="hayActivo"
              @click.stop="emit('solicitarPonerEnCurso', anioEscolar)"
            >
              Poner año en curso
            </button>
            <p v-if="hayActivo" class="aviso-transicion-bloqueada" role="note">
              Debes cerrar el año escolar en curso antes de poner este año en curso.
            </p>
          </div>
        </template>

        <template v-else-if="anioEscolar.activo === 'ACTIVO'">
          <button
            type="button"
            class="boton-estado boton-estado--cerrar"
            @click.stop="emit('solicitarCerrar', anioEscolar)"
          >
            Cerrar año escolar
          </button>
        </template>
      </div>
    </header>

    <!-- Cuerpo de la tarjeta desplegable -->
    <div v-show="abierta" class="tarjeta-anio__cuerpo">
      <!-- Banner informativo si la edición está bloqueada por matrículas registradas -->
      <div
        v-if="bloqueadoPorMatriculas"
        class="banner-bloqueo banner-bloqueo--matriculas"
        role="status"
      >
        <Lock class="icono-bloqueo" aria-hidden="true" />
        <div>
          <strong>Edición bloqueada</strong>
          <p>
            Edición bloqueada: este año escolar ya cuenta con al menos una matrícula registrada, por
            lo que su configuración no puede modificarse.
          </p>
        </div>
      </div>

      <!-- Banner informativo de estado bloqueado si no es editable y no es por matrículas -->
      <div
        v-else-if="!esEditable"
        class="banner-bloqueo"
        :class="{
          'banner-bloqueo--activo': anioEscolar.activo === 'ACTIVO',
          'banner-bloqueo--cerrado': anioEscolar.activo === 'CERRADO',
        }"
        role="status"
      >
        <Lock class="icono-bloqueo" aria-hidden="true" />
        <div>
          <strong v-if="anioEscolar.activo === 'ACTIVO'">Año escolar en curso</strong>
          <strong v-else>Año escolar cerrado</strong>
          <p v-if="anioEscolar.activo === 'ACTIVO'">
            Este año lectivo se encuentra actualmente en curso. La configuración académica y
            financiera está bloqueada para preservar la consistencia operativa.
          </p>
          <p v-else>
            Este año escolar se encuentra cerrado. Toda la información histórica se presenta en modo
            de solo lectura.
          </p>
        </div>
      </div>

    <!-- Mensajes de respuesta al guardar -->
    <div v-if="mensajeExito" class="mensaje-alerta mensaje-alerta--exito" role="status">
      <CheckCircle2 class="icono-alerta" aria-hidden="true" />
      <span>{{ mensajeExito }}</span>
    </div>

    <div
      v-if="mensajeError"
      ref="alertaErrorGuardado"
      class="mensaje-alerta mensaje-alerta--error"
      role="alert"
      tabindex="-1"
    >
      <AlertCircle class="icono-alerta" aria-hidden="true" />
      <span>{{ mensajeError }}</span>
    </div>

    <!-- Periodo de matrícula de las familias -->
    <section class="seccion-bloque" :aria-labelledby="`periodo-matricula-${anioEscolar.id}`">
      <h3 :id="`periodo-matricula-${anioEscolar.id}`" class="seccion-bloque__titulo">
        Periodo de matrícula
      </h3>
      <p class="seccion-bloque__descripcion">
        Fechas en que las familias pueden iniciar la matrícula o inscribir a un estudiante nuevo.
        Se puede ampliar aunque el año ya tenga matrículas.
      </p>
      <p
        v-if="!anioEscolar.fecha_inicio_matricula && !periodoEditable"
        class="seccion-bloque__descripcion"
      >
        Sin periodo registrado.
      </p>
      <div v-else class="grilla-datos-anio">
        <div class="campo">
          <label :for="`inicio-matricula-${anioEscolar.id}`">
            Inicio de matrícula <span v-if="periodoEditable" class="obligatorio">*</span>
          </label>
          <CampoFecha
            v-if="periodoEditable"
            :id="`inicio-matricula-${anioEscolar.id}`"
            v-model="inicioMatricula"
            :error="errorInicioMatricula || undefined"
          />
          <input
            v-else
            :id="`inicio-matricula-${anioEscolar.id}`"
            type="text"
            :value="convertirFechaParaPantalla(inicioMatricula)"
            readonly
            class="input-solo-lectura"
          />
        </div>
        <div class="campo">
          <label :for="`fin-matricula-${anioEscolar.id}`">
            Fin de matrícula <span v-if="periodoEditable" class="obligatorio">*</span>
          </label>
          <CampoFecha
            v-if="periodoEditable"
            :id="`fin-matricula-${anioEscolar.id}`"
            v-model="finMatricula"
            :error="errorFinMatricula || undefined"
          />
          <input
            v-else
            :id="`fin-matricula-${anioEscolar.id}`"
            type="text"
            :value="convertirFechaParaPantalla(finMatricula)"
            readonly
            class="input-solo-lectura"
          />
        </div>
        <div v-if="periodoEditable" class="campo campo--accion">
          <button
            type="button"
            class="boton-periodo"
            :disabled="guardandoPeriodo"
            @click="handleGuardarPeriodo"
          >
            {{ guardandoPeriodo ? 'Guardando...' : 'Guardar periodo' }}
          </button>
        </div>
      </div>
      <p v-if="mensajePeriodo" class="mensaje-alerta mensaje-alerta--exito" role="status">
        <CheckCircle2 class="icono-alerta" aria-hidden="true" />
        <span>{{ mensajePeriodo }}</span>
      </p>
      <p v-if="errorPeriodoGuardado" class="mensaje-alerta mensaje-alerta--error" role="alert">
        <AlertCircle class="icono-alerta" aria-hidden="true" />
        <span>{{ errorPeriodoGuardado }}</span>
      </p>
    </section>

    <!-- Bloque 1: Datos del año escolar -->
    <section class="seccion-bloque">
      <h3 class="seccion-bloque__titulo">Datos del año escolar</h3>
      <p class="seccion-bloque__descripcion">
        Periodo de vigencia lectiva y distribución de periodos académicos.
      </p>

      <div class="grilla-datos-anio">
        <div class="campo">
          <label :for="`anio-num-${anioEscolar.id}`">Año escolar</label>
          <input
            :id="`anio-num-${anioEscolar.id}`"
            type="text"
            :value="anioEscolar.anio"
            readonly
            class="input-solo-lectura"
          />
        </div>

        <div class="campo">
          <label :for="`fecha-inicio-${anioEscolar.id}`">
            Fecha de inicio <span v-if="esEditable" class="obligatorio">*</span>
          </label>
          <CampoFecha
            v-if="esEditable"
            :id="`fecha-inicio-${anioEscolar.id}`"
            v-model="formulario.fechaInicio"
            :deshabilitado="!esEditable"
            :error="camposEditados.fechaInicio ? errores.fechaInicio : undefined"
            @update:model-value="marcarEditado('fechaInicio')"
          />
          <input
            v-else
            :id="`fecha-inicio-${anioEscolar.id}`"
            type="text"
            :value="convertirFechaParaPantalla(formulario.fechaInicio)"
            readonly
            class="input-solo-lectura"
          />
        </div>

        <div class="campo">
          <label :for="`fecha-fin-${anioEscolar.id}`">
            Fecha de fin <span v-if="esEditable" class="obligatorio">*</span>
          </label>
          <CampoFecha
            v-if="esEditable"
            :id="`fecha-fin-${anioEscolar.id}`"
            v-model="formulario.fechaFin"
            :deshabilitado="!esEditable"
            :error="camposEditados.fechaFin ? errores.fechaFin : undefined"
            @update:model-value="marcarEditado('fechaFin')"
          />
          <input
            v-else
            :id="`fecha-fin-${anioEscolar.id}`"
            type="text"
            :value="convertirFechaParaPantalla(formulario.fechaFin)"
            readonly
            class="input-solo-lectura"
          />
        </div>

        <div class="campo">
          <label :for="`periodos-${anioEscolar.id}`">
            Modalidad de periodos <span v-if="esEditable" class="obligatorio">*</span>
          </label>
          <select
            :id="`periodos-${anioEscolar.id}`"
            v-model="formulario.numPeriodos"
            :disabled="!esEditable"
            @change="marcarEditado('numPeriodos')"
          >
            <option value="BIMESTRE">Bimestres (4 periodos)</option>
            <option value="TRIMESTRE">Trimestres (3 periodos)</option>
            <option value="SEMESTRE">Semestres (2 periodos)</option>
          </select>
        </div>
      </div>
    </section>

    <!-- Bloque 2: Configuración financiera integrada -->
    <section class="seccion-bloque">
      <h3 class="seccion-bloque__titulo">Configuración financiera</h3>
      <p class="seccion-bloque__descripcion">
        Define los montos de matrícula, pensiones mensuales, tasa de mora y fechas de vencimiento.
      </p>

      <div class="bloques-financieros">
        <!-- Montos de pago -->
        <div class="sub-tarjeta">
          <h4>Montos de pago</h4>
          <p class="sub-tarjeta__desc">Importes institucionales correspondientes al año escolar.</p>

          <div class="grilla-montos">
            <div class="campo">
              <label :for="`matricula-${anioEscolar.id}`">
                Monto de matrícula (S/) <span v-if="esEditable" class="obligatorio">*</span>
              </label>
              <input
                :id="`matricula-${anioEscolar.id}`"
                v-model="formulario.montoMatricula"
                type="text"
                inputmode="decimal"
                placeholder="Ej: 600.00"
                :readonly="!esEditable"
                @input="marcarEditado('montoMatricula')"
              />
              <small
                v-if="camposEditados.montoMatricula && errores.montoMatricula"
                class="texto-error"
              >
                {{ errores.montoMatricula }}
              </small>
            </div>

            <div class="campo">
              <label :for="`pension-${anioEscolar.id}`">
                Pensión mensual (S/) <span v-if="esEditable" class="obligatorio">*</span>
              </label>
              <input
                :id="`pension-${anioEscolar.id}`"
                v-model="formulario.montoPension"
                type="text"
                inputmode="decimal"
                placeholder="Ej: 650.00"
                :readonly="!esEditable"
                @input="marcarEditado('montoPension')"
              />
              <small v-if="camposEditados.montoPension && errores.montoPension" class="texto-error">
                {{ errores.montoPension }}
              </small>
            </div>

            <div class="campo">
              <label :for="`num-pensiones-${anioEscolar.id}`">
                Número de pensiones <span v-if="esEditable" class="obligatorio">*</span>
              </label>
              <input
                :id="`num-pensiones-${anioEscolar.id}`"
                v-model="formulario.numeroPensiones"
                type="text"
                inputmode="numeric"
                maxlength="2"
                placeholder="Ej: 10"
                :readonly="!esEditable"
                @input="marcarEditado('numeroPensiones')"
              />
              <small
                v-if="camposEditados.numeroPensiones && errores.numeroPensiones"
                class="texto-error"
              >
                {{ errores.numeroPensiones }}
              </small>
            </div>
          </div>
        </div>

        <!-- Configuración de mora -->
        <div class="sub-tarjeta">
          <h4>Configuración de mora</h4>
          <p class="sub-tarjeta__desc">Condiciones aplicables en caso de pagos extemporáneos.</p>

          <div class="campo-mora">
            <label class="opcion-mora">
              <input v-model="formulario.aplicaMora" type="checkbox" :disabled="!esEditable" />
              <span>Aplicar mora a las pensiones vencidas</span>
            </label>
          </div>

          <div v-if="formulario.aplicaMora" class="grilla-mora">
            <div class="campo">
              <label :for="`tasa-mora-${anioEscolar.id}`">
                Tasa de mora mensual (%) <span v-if="esEditable" class="obligatorio">*</span>
              </label>
              <input
                :id="`tasa-mora-${anioEscolar.id}`"
                v-model="formulario.porcentajeMora"
                type="text"
                inputmode="decimal"
                placeholder="Ej: 5"
                :readonly="!esEditable"
                @input="marcarEditado('porcentajeMora')"
              />
              <small
                v-if="camposEditados.porcentajeMora && errores.porcentajeMora"
                class="texto-error"
              >
                {{ errores.porcentajeMora }}
              </small>
            </div>

            <div class="campo">
              <label :for="`dias-gracia-${anioEscolar.id}`">
                Días de gracia <span v-if="esEditable" class="obligatorio">*</span>
              </label>
              <input
                :id="`dias-gracia-${anioEscolar.id}`"
                v-model="formulario.diasGracia"
                type="text"
                inputmode="numeric"
                placeholder="Ej: 5"
                :readonly="!esEditable"
                @input="marcarEditado('diasGracia')"
              />
              <small v-if="camposEditados.diasGracia && errores.diasGracia" class="texto-error">
                {{ errores.diasGracia }}
              </small>
            </div>
          </div>
        </div>
      </div>

      <!-- Cronograma de pensiones -->
      <div class="sub-tarjeta sub-tarjeta--cronograma">
        <h4>Cronograma de pensiones</h4>
        <p class="sub-tarjeta__desc">
          Fechas de vencimiento y conceptos de cada cuota de pensión.
        </p>

        <!-- Controles de autocompletado si es editable -->
        <div v-if="esEditable" class="cronograma__controles">
          <div class="campo selector-mes">
            <label :for="`mes-inicio-${anioEscolar.id}`">
              Mes de inicio de pensiones <span class="obligatorio">*</span>
            </label>
            <select
              :id="`mes-inicio-${anioEscolar.id}`"
              v-model="mesInicio"
              @change="handleCambiarMesInicio"
            >
              <option value="">Selecciona un mes</option>
              <option
                v-for="(mes, indice) in meses"
                :key="mes"
                :value="indice + 1"
                :disabled="
                  Number(formulario.numeroPensiones) >= 1 &&
                  indice + Number(formulario.numeroPensiones) > 12
                "
              >
                {{ mes }}
              </option>
            </select>
            <small>Los conceptos se completarán automáticamente con el nombre del mes.</small>
          </div>

          <div class="campo fecha-base">
            <label :for="`fecha-base-${anioEscolar.id}`">
              Autocompletar fechas de vencimiento desde
            </label>
            <input
              :id="`fecha-base-${anioEscolar.id}`"
              v-model="fechaBaseCronograma"
              type="date"
              @change="handleAutocompletarFechas"
            />
            <small>Las demás fechas aumentarán un mes por cada cuota.</small>
            <small v-if="errorFechaBase" class="texto-error">{{ errorFechaBase }}</small>
          </div>
        </div>

        <!-- Tabla de cuotas -->
        <div class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th style="width: 70px">N.º</th>
                <th>
                  Concepto
                  <span v-if="esEditable" class="obligatorio">*</span>
                </th>
                <th style="width: 240px">
                  Fecha de vencimiento
                  <span v-if="esEditable" class="obligatorio">*</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(cuota, indice) in formulario.cronograma" :key="cuota.numeroCuota">
                <td class="columna-cuota">{{ cuota.numeroCuota }}</td>
                <td>
                  <input
                    v-model="cuota.concepto"
                    type="text"
                    class="campo-tabla"
                    placeholder="Ej: Pensión Marzo"
                    :disabled="!esEditable"
                    @input="marcarEditado(`concepto-${indice}`)"
                  />
                  <small
                    v-if="camposEditados[`concepto-${indice}`] && errores.cronograma[indice]?.concepto"
                    class="texto-error"
                  >
                    {{ errores.cronograma[indice]?.concepto }}
                  </small>
                </td>
                <td>
                  <input
                    v-model="cuota.fechaVencimiento"
                    type="text"
                    inputmode="numeric"
                    maxlength="10"
                    class="campo-tabla"
                    placeholder="DD/MM/AAAA"
                    :disabled="!esEditable"
                    @input="handleInputFecha($event, indice)"
                  />
                  <small
                    v-if="
                      camposEditados[`fecha-${indice}`] &&
                      errores.cronograma[indice]?.fechaVencimiento
                    "
                    class="texto-error"
                  >
                    {{ errores.cronograma[indice]?.fechaVencimiento }}
                  </small>
                </td>
              </tr>

              <tr v-if="formulario.cronograma.length === 0">
                <td colspan="3" class="sin-datos">
                  Indica el número de pensiones para visualizar y configurar el cronograma.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Botón de guardar cambios cuando el año es editable -->
    <footer v-if="esEditable" class="tarjeta-anio__pie">
      <p v-if="hayCamposEditados && formularioValido" class="nota-guardado">
        <Info class="icono-nota" aria-hidden="true" />
        Tienes cambios pendientes de guardar. Haz clic en "Guardar cambios" para confirmarlos.
      </p>
      <button
        type="button"
        class="boton-guardar"
        :disabled="guardando || !formularioValido"
        @click="handleGuardar"
      >
        {{ guardando ? 'Guardando cambios...' : 'Guardar cambios' }}
      </button>
    </footer>
    </div>
  </article>
</template>

<style scoped>
.tarjeta-anio {
  background: var(--color-superficie);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  margin-bottom: var(--espaciado-2xl);
  overflow: hidden;
  transition: box-shadow var(--transicion-foco) ease;
}

.tarjeta-anio:hover {
  box-shadow: var(--sombra-md);
}

/* Bordes coloreados según estado */
.tarjeta-anio--por_abrir {
  border: 1.5px solid var(--color-advertencia);
}

.tarjeta-anio--activo {
  border: 1.5px solid var(--color-exito);
}

.tarjeta-anio--cerrado {
  border: 1.5px solid var(--color-borde-campo);
}

/* Cabecera */
.tarjeta-anio__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  background: var(--color-fondo);
  border-bottom: 1px solid var(--color-borde);
  cursor: pointer;
  user-select: none;
  transition: background-color var(--transicion-hover) ease;
}

.tarjeta-anio__cabecera:hover {
  background-color: var(--color-superficie-neutra);
}

.tarjeta-anio__cabecera--cerrada {
  border-bottom: none;
}

.boton-chevron {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-sm);
  border: 1px solid var(--color-borde-campo);
  background: var(--color-superficie);
  color: var(--color-icono-utilitario);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
  padding: 0;
}

.boton-chevron:hover {
  background: var(--color-fondo);
  border-color: var(--color-primario);
  color: var(--color-texto);
}

.icono-chevron {
  width: var(--icono-md);
  height: var(--icono-md);
}

.tarjeta-anio__identificador {
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
}

.tarjeta-anio__numero {
  margin: 0;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

/* Badge pill */
.tarjeta-anio__badge {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}

.tarjeta-anio__badge--por_abrir {
  background-color: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.tarjeta-anio__badge--activo {
  background-color: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}

.tarjeta-anio__badge--cerrado {
  background-color: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}

/* Botones de transición */
.tarjeta-anio__acciones-estado {
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
}

.contenedor-boton-transicion {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
}

.boton-estado {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  border-radius: var(--radio-sm);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
  border: none;
}

.boton-estado--en-curso {
  background-color: var(--color-exito);
  color: var(--color-texto-inverso);
}

.boton-estado--en-curso:hover:not(:disabled) {
  filter: brightness(0.92);
}

.boton-estado--en-curso:disabled {
  background-color: var(--color-deshabilitado-fondo);
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.boton-estado--cerrar {
  background-color: var(--color-error);
  color: var(--color-texto-inverso);
}

.boton-estado--cerrar:hover {
  filter: brightness(0.92);
}

.aviso-transicion-bloqueada {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
  max-width: 280px;
  text-align: right;
  line-height: 1.3;
}

/* Banner de modo solo lectura / bloqueo */
.banner-bloqueo {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  padding: var(--espaciado-md) var(--espaciado-2xl);
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  border-bottom: 1px solid var(--color-borde);
}

.banner-bloqueo--activo {
  background-color: var(--color-exito-10);
  color: var(--color-exito);
  border-color: var(--color-exito-35);
}

.banner-bloqueo--cerrado {
  background-color: var(--color-fondo);
  color: var(--color-texto-secundario);
  border-color: var(--color-borde);
}

.banner-bloqueo--matriculas {
  background-color: var(--color-advertencia-10);
  color: var(--color-advertencia-texto);
  border-color: var(--color-advertencia-35);
}

.icono-bloqueo {
  width: var(--icono-md);
  height: var(--icono-md);
  flex-shrink: 0;
  margin-top: 2px;
}

.banner-bloqueo strong {
  display: block;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  margin-bottom: 2px;
}

.banner-bloqueo p {
  margin: 0;
}

/* Mensajes de alerta */
.mensaje-alerta {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  margin: var(--espaciado-lg) var(--espaciado-2xl) 0;
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
}

.mensaje-alerta--exito {
  background-color: var(--color-exito-10);
  border: 1px solid var(--color-exito-35);
  border-left: 4px solid var(--color-exito);
  color: var(--color-exito);
}

.mensaje-alerta--error {
  background-color: var(--color-error-10);
  border: 1px solid var(--color-error-35);
  border-left: 4px solid var(--color-error);
  color: var(--color-error);
}

.icono-alerta {
  width: var(--icono-md);
  height: var(--icono-md);
  flex-shrink: 0;
}

/* Secciones de contenido */
.seccion-bloque {
  padding: var(--espaciado-2xl);
  border-bottom: 1px solid var(--color-borde);
}

.seccion-bloque__titulo {
  margin: 0 0 var(--espaciado-xs);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.seccion-bloque__descripcion {
  margin: 0 0 var(--espaciado-xl);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.grilla-datos-anio {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--espaciado-lg);
}

@media (max-width: 900px) {
  .grilla-datos-anio {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 550px) {
  .grilla-datos-anio {
    grid-template-columns: 1fr;
  }
}

/* Campos de formulario */
.campo {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
}

.campo label {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
}

.campo input,
.campo select {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-md);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--fuente-secundario);
  box-sizing: border-box;
}

.campo input:focus,
.campo select:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.campo input[readonly],
.campo input:disabled,
.campo select:disabled,
.input-solo-lectura {
  background-color: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  cursor: default;
}

.obligatorio {
  color: var(--color-error);
  font-weight: var(--peso-fuerte);
  margin-left: 2px;
}

.texto-error {
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
}

/* Bloques financieros */
.bloques-financieros {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espaciado-xl);
  margin-bottom: var(--espaciado-xl);
}

@media (max-width: 800px) {
  .bloques-financieros {
    grid-template-columns: 1fr;
  }
}

.sub-tarjeta {
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: var(--espaciado-xl);
}

.sub-tarjeta h4 {
  margin: 0 0 var(--espaciado-xs);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.sub-tarjeta__desc {
  margin: 0 0 var(--espaciado-lg);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.sub-tarjeta--cronograma {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: var(--espaciado-xl);
}

.grilla-montos {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--espaciado-md);
}

@media (max-width: 600px) {
  .grilla-montos {
    grid-template-columns: 1fr;
  }
}

.campo-mora {
  margin-bottom: var(--espaciado-lg);
}

.opcion-mora {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
  cursor: pointer;
}

.opcion-mora input {
  width: var(--icono-sm);
  height: var(--icono-sm);
  accent-color: var(--color-primario);
}

.grilla-mora {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espaciado-md);
}

/* Cronograma */
.cronograma__controles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espaciado-lg);
  margin-bottom: var(--espaciado-xl);
  background: var(--color-fondo);
  padding: var(--espaciado-lg);
  border-radius: var(--radio-sm);
  border: 1px solid var(--color-borde);
}

@media (max-width: 650px) {
  .cronograma__controles {
    grid-template-columns: 1fr;
  }
}

.cronograma__controles small:not(.texto-error) {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.tabla-contenedor {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  text-align: left;
  font-size: var(--fuente-secundario);
}

th {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
}

.columna-cuota {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  text-align: center;
}

.campo-tabla {
  width: 100%;
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  box-sizing: border-box;
}

.campo-tabla:disabled {
  background-color: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}

.sin-datos {
  text-align: center;
  color: var(--color-texto-secundario);
  padding: var(--espaciado-2xl);
}

/* Pie de la tarjeta */
.tarjeta-anio__pie {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--espaciado-lg);
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  background: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
}

.nota-guardado {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-info);
}

.icono-nota {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.boton-guardar {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-xl);
  border: none;
  border-radius: var(--radio-sm);
  background: var(--color-primario);
  color: var(--color-texto-inverso);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  cursor: pointer;
  transition: background-color var(--transicion-hover) ease;
}

.boton-guardar:hover:not(:disabled) {
  background: var(--color-secundario);
}

.boton-guardar:disabled {
  background-color: var(--color-deshabilitado-fondo);
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}
.campo--accion {
  justify-content: flex-end;
}

.boton-periodo {
  height: var(--alto-control, 2.5rem);
  padding: 0 var(--espaciado-md, 1rem);
  font: inherit;
  font-weight: 600;
  color: var(--color-texto-inverso, #fff);
  cursor: pointer;
  background-color: var(--color-primario);
  border: none;
  border-radius: var(--radio-sm, 0.375rem);
}

.boton-periodo:disabled {
  cursor: wait;
  opacity: 0.7;
}
</style>
