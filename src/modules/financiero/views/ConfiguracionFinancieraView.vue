
<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { configuracionFinancieraService } from '../services/configuracionFinancieraService';
import { isAxiosError } from 'axios';

import type {
  AnioEscolarFinanciero,
  ConfiguracionFinanciera,
  GuardarConfiguracionFinanciera,
} from '../types/ConfiguracionFinanciera';

// Años escolares disponibles
const aniosEscolares = ref<AnioEscolarFinanciero[]>([]);
const anioSeleccionadoId = ref('');

// Configuración del año seleccionado
const configuracion = ref<ConfiguracionFinanciera | null>(null);

// Estados de carga y errores
const cargandoAnios = ref(false);
const cargandoConfiguracion = ref(false);
const errorAnios = ref('');
const errorConfiguracion = ref('');

interface CuotaEditable {
  numeroCuota: number;
  concepto: string;
  fechaVencimiento: string;
}

interface FormularioFinanciero {
  montoMatricula: string;
  montoPension: string;
  numeroPensiones: string;
  aplicaMora: boolean;
  porcentajeMora: string;
  diasGracia: string;
  cronograma: CuotaEditable[];
}

function crearFormularioVacio(): FormularioFinanciero {
  return {
    montoMatricula: '',
    montoPension: '',
    numeroPensiones: '',
    aplicaMora: false,
    porcentajeMora: '',
    diasGracia: '',
    cronograma: [],
  };
}

const formulario = ref<FormularioFinanciero>(crearFormularioVacio());

const modoEdicion = ref(false);
const guardando = ref(false);
const mensajeGuardado = ref('');
const errorGuardado = ref('');
const alertaErrorGuardado = ref<HTMLElement | null>(null);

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

const mesInicio = ref<number | ''>('');
const fechaBaseCronograma = ref('');
const errorFechaBase = ref('');

/**
 * Autocompleta las fechas de vencimiento, aumentando
 * un mes por cada pensión.
 */
function handleAutocompletarFechas(): void {
  errorFechaBase.value = '';

  if (
    !modoEdicion.value ||
    !configuracion.value ||
    !fechaBaseCronograma.value
  ) {
    return;
  }

  const [anioTexto, mesTexto, diaTexto] =
    fechaBaseCronograma.value.split('-');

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
    errorFechaBase.value =
      'Primero indica un número válido de pensiones.';
    return;
  }

  if (anio !== configuracion.value.anio) {
    errorFechaBase.value =
      'La fecha debe pertenecer al año escolar seleccionado.';
    return;
  }

  if (mes + cantidad - 1 > 12) {
    errorFechaBase.value =
      'Las fechas generadas no pueden superar diciembre del año escolar.';
    return;
  }

  if (mesInicio.value === '') {
    mesInicio.value = mes;
    handleCambiarMesInicio();
  } else if (mesInicio.value !== mes) {
    errorFechaBase.value =
      'La fecha inicial debe corresponder al mes de inicio de pensiones.';
    return;
  }

  formulario.value.cronograma.forEach((cuota, indice) => {
    const mesCuota = mes + indice;

    // Último día del mes correspondiente.
    const ultimoDia = new Date(
      Date.UTC(anio, mesCuota, 0),
    ).getUTCDate();

    // Ajustar el día si el mes tiene menos días.
    const diaCuota = Math.min(dia, ultimoDia);

    const diaFormateado = String(diaCuota).padStart(2, '0');
    const mesFormateado = String(mesCuota).padStart(2, '0');

    cuota.fechaVencimiento =
      `${diaFormateado}/${mesFormateado}/${anio}`;
  });
}

/**
 * Genera automáticamente los conceptos de las pensiones
 * a partir del mes seleccionado.
 */
function handleCambiarMesInicio(): void {
  const anio = configuracion.value?.anio;

  if (mesInicio.value === '' || anio === undefined) {
    return;
  }

  formulario.value.cronograma.forEach((cuota, indice) => {
    const nombreMes = meses[mesInicio.value as number + indice - 1];

    if (nombreMes) {
      cuota.concepto = `Pensión ${nombreMes} ${anio}`;
    }
  });
}

function convertirFechaParaPantalla(fecha: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);

  if (!partes) {
    return fecha;
  }

  return `${partes[3]}/${partes[2]}/${partes[1]}`;
}

/**
 * Da formato DD/MM/AAAA mientras se escribe.
 */
function handleInputFecha(event: Event, indice: number): void {
  const input = event.target as HTMLInputElement;

  const digitos = input.value
    .replace(/\D/g, '')
    .slice(0, 8);

  const eliminando =
    (event as InputEvent).inputType?.startsWith('delete') ?? false;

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

function prepararFormulario(
  datos: ConfiguracionFinanciera,
): FormularioFinanciero {
  return {
    montoMatricula: datos.montoMatricula?.toString() ?? '',
    montoPension: datos.montoPension?.toString() ?? '',
    numeroPensiones: datos.numeroPensiones?.toString() ?? '',
    aplicaMora: datos.aplicaMora ?? false,
    porcentajeMora: datos.porcentajeMora?.toString() ?? '',
    diasGracia: datos.diasGracia?.toString() ?? '',
    cronograma: datos.cronograma.map((cuota) => ({
      numeroCuota: cuota.numeroCuota,
      concepto: cuota.concepto,
      fechaVencimiento: convertirFechaParaPantalla(
        cuota.fechaVencimiento,
      ),
    })),
  };
}

const camposEditados = ref<Record<string, boolean>>({});

function marcarEditado(campo: string): void {
  camposEditados.value[campo] = true;
}

const hayCamposEditados = computed(
  () => Object.keys(camposEditados.value).length > 0,
);

/**
 * Valida importes con un máximo de dos decimales.
 * Acepta punto o coma como separador decimal.
 */
function esDecimalValido(valor: string, maximo?: number): boolean {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(valor)) {
    return false;
  }

  const numero = Number(valor.replace(',', '.'));

  return (
    Number.isFinite(numero) &&
    numero >= 0 &&
    (maximo === undefined || numero <= maximo)
  );
}

/**
 * Valida números enteros no negativos.
 */
function esEnteroNoNegativo(valor: string): boolean {
  return /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor));
}

/**
 * Verifica que la fecha exista y corresponda al año escolar.
 * Recibe DD/MM/AAAA.
 */
function obtenerFechaValida(
  valor: string,
  anioEscolar: number | undefined,
): number | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);

  if (!partes || anioEscolar === undefined) {
    return null;
  }

  const dia = Number(partes[1]);
  const mes = Number(partes[2]);
  const anio = Number(partes[3]);

  if (anio !== anioEscolar) {
    return null;
  }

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

/**
 * Calcula los errores del formulario.
 */
const erroresFormulario = computed(() => {
  const datos = formulario.value;
  const anio = configuracion.value?.anio;

  const numeroPensionesValido =
    esEnteroNoNegativo(datos.numeroPensiones) &&
    Number(datos.numeroPensiones) >= 1 &&
    Number(datos.numeroPensiones) <= 12;

  const cronograma = datos.cronograma.map((cuota, indice) => {
    const fechaActual = obtenerFechaValida(
      cuota.fechaVencimiento,
      anio,
    );

    const fechaAnterior =
      indice > 0
        ? obtenerFechaValida(
            datos.cronograma[indice - 1]!.fechaVencimiento,
            anio,
          )
        : null;

    let errorFecha = '';

    if (fechaActual === null) {
      errorFecha = `Ingresa una fecha válida del año ${anio ?? ''} en formato DD/MM/AAAA.`;
    } else if (
      fechaAnterior !== null &&
      fechaActual <= fechaAnterior
    ) {
      errorFecha =
        'La fecha debe ser posterior a la cuota anterior.';
    }

    return {
      concepto: cuota.concepto.trim()
        ? ''
        : 'Ingresa el concepto de la pensión.',
      fechaVencimiento: errorFecha,
    };
  });

  return {
    montoMatricula: esDecimalValido(datos.montoMatricula)
      ? ''
      : 'Ingresa un monto válido con máximo dos decimales.',

    montoPension: esDecimalValido(datos.montoPension)
      ? ''
      : 'Ingresa un monto válido con máximo dos decimales.',

    numeroPensiones: numeroPensionesValido
      ? ''
      : 'El número de pensiones debe estar entre 1 y 12.',

    porcentajeMora:
      !datos.aplicaMora ||
      esDecimalValido(datos.porcentajeMora, 100)
        ? ''
        : 'La tasa debe estar entre 0 % y 100 %, con máximo dos decimales.',

    diasGracia:
      !datos.aplicaMora ||
      esEnteroNoNegativo(datos.diasGracia)
        ? ''
        : 'Ingresa un número entero no negativo.',

    cronograma,

    cronogramaGeneral:
      numeroPensionesValido &&
      datos.cronograma.length !== Number(datos.numeroPensiones)
        ? 'La cantidad de cuotas no coincide con el número de pensiones.'
        : '',
  };
});

/**
 * Indica si todos los datos del formulario son válidos.
 */
const formularioValido = computed(() => {
  const errores = erroresFormulario.value;

  return (
    !!configuracion.value &&
    !errorFechaBase.value &&
    mesInicio.value !== '' &&
    Number(mesInicio.value) +
      Number(formulario.value.numeroPensiones) - 1 <= 12 &&
    !errores.montoMatricula &&
    !errores.montoPension &&
    !errores.numeroPensiones &&
    !errores.porcentajeMora &&
    !errores.diasGracia &&
    !errores.cronogramaGeneral &&
    errores.cronograma.every(
      (cuota) => !cuota.concepto && !cuota.fechaVencimiento,
    )
  );
});

/**
 * Ajusta las filas del cronograma cuando cambia
 * el número de pensiones, conservando las existentes.
 */
watch(
  () => formulario.value.numeroPensiones,
  (valor) => {
    if (!/^\d+$/.test(valor)) {
      return;
    }

    const cantidad = Number(valor);

    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 12) {
      return;
    }

    // Evitar que el cronograma sobrepase diciembre.
    if (
      mesInicio.value !== '' &&
      mesInicio.value + cantidad - 1 > 12
    ) {
      mesInicio.value = '';
    }

    const cuotasActuales = formulario.value.cronograma;

    if (cuotasActuales.length === cantidad) {
      return;
    }

    formulario.value.cronograma = Array.from(
      { length: cantidad },
      (_, indice) => {
        const mes =
          mesInicio.value !== ''
            ? meses[mesInicio.value + indice - 1]
            : undefined;

        const conceptoGenerado =
          mes && configuracion.value
            ? `Pensión ${mes} ${configuracion.value.anio}`
            : '';

        return {
          numeroCuota: indice + 1,
          concepto:
            cuotasActuales[indice]?.concepto ?? conceptoGenerado,
          fechaVencimiento:
            cuotasActuales[indice]?.fechaVencimiento ?? '',
        };
      },
    );
  },
);

/**
 * Recupera todos los años escolares registrados.
 */
async function cargarAniosEscolares(): Promise<void> {
  cargandoAnios.value = true;
  errorAnios.value = '';

  try {
    const anios = await configuracionFinancieraService.listarAniosEscolares();

    aniosEscolares.value = [...anios].sort((a, b) => b.anio - a.anio);

    if (aniosEscolares.value.length > 0) {
      anioSeleccionadoId.value = aniosEscolares.value[0]!.id;
    }
  } catch {
    errorAnios.value = 'No se pudieron cargar los años escolares.';
  } finally {
    cargandoAnios.value = false;
  }
}

// Evita mostrar una respuesta anterior si se cambia rápidamente de año.
let consultaActual = 0;

/**
 * Recupera la configuración financiera del año seleccionado.
 */
async function cargarConfiguracion(): Promise<void> {
  const anioEscolarId = anioSeleccionadoId.value;
  const numeroConsulta = ++consultaActual;

  configuracion.value = null;
  errorConfiguracion.value = '';
  formulario.value = crearFormularioVacio();
  mesInicio.value = '';
  camposEditados.value = {};
  modoEdicion.value = false;
  mensajeGuardado.value = '';
  errorGuardado.value = '';
  fechaBaseCronograma.value = '';
  errorFechaBase.value = '';

  if (!anioEscolarId) {
    return;
  }

  cargandoConfiguracion.value = true;

  try {
    const resultado =
      await configuracionFinancieraService.obtenerConfiguracionFinanciera(
        anioEscolarId,
      );

    if (numeroConsulta === consultaActual) {
      configuracion.value = resultado;

      const primeraFecha = resultado.cronograma[0]?.fechaVencimiento;

      mesInicio.value = primeraFecha
        ? Number(primeraFecha.slice(5, 7))
        : '';

      fechaBaseCronograma.value = primeraFecha ?? '';

      formulario.value = prepararFormulario(resultado);
      modoEdicion.value = !resultado.configurado && resultado.puedeEditar;
    }
  } catch {
    if (numeroConsulta === consultaActual) {
      errorConfiguracion.value =
        'No se pudo recuperar la configuración financiera.';
    }
  } finally {
    if (numeroConsulta === consultaActual) {
      cargandoConfiguracion.value = false;
    }
  }
}

// Consultar nuevamente al cambiar el año escolar.
watch(anioSeleccionadoId, cargarConfiguracion);

// Cargar los años al abrir la pantalla.
onMounted(() => {
  void cargarAniosEscolares();
});

function handleEditar(): void {
  if (!configuracion.value?.puedeEditar) {
    return;
  }
  modoEdicion.value = true;
  camposEditados.value = {};
  errorGuardado.value = '';
  mensajeGuardado.value = '';
}


function handleCancelar(): void {
  if (!configuracion.value) {
    return;
  }

  formulario.value = prepararFormulario(configuracion.value);

  const primeraFecha =
    configuracion.value.cronograma[0]?.fechaVencimiento;

  mesInicio.value = primeraFecha
    ? Number(primeraFecha.slice(5, 7))
    : '';

  fechaBaseCronograma.value = primeraFecha ?? '';
  errorFechaBase.value = '';

  modoEdicion.value = false;
  camposEditados.value = {};
  errorGuardado.value = '';
  mensajeGuardado.value = '';
}

/**
 * Convierte DD/MM/AAAA al formato YYYY-MM-DD
 * requerido por el backend.
 */
function convertirFechaParaApi(fecha: string): string {
  const [dia, mes, anio] = fecha.split('/');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Envía la configuración financiera validada al backend.
 */
async function handleGuardar(): Promise<void> {
  if (
    !configuracion.value ||
    !modoEdicion.value ||
    !formularioValido.value ||
    !configuracion.value.puedeEditar ||
    guardando.value
  ) {
    return;
  }

  const anio = configuracion.value.anio;

  const confirmado = window.confirm(
    `¿Deseas guardar la configuración financiera del año ${anio}?`,
  );

  if (!confirmado) {
    return;
  }

  const datos: GuardarConfiguracionFinanciera = {
    montoMatricula: Number(
      formulario.value.montoMatricula.replace(',', '.'),
    ),
    montoPension: Number(
      formulario.value.montoPension.replace(',', '.'),
    ),
    numeroPensiones: Number(formulario.value.numeroPensiones),

    aplicaMora: formulario.value.aplicaMora,

    porcentajeMora: formulario.value.aplicaMora
      ? Number(formulario.value.porcentajeMora.replace(',', '.'))
      : 0,

    diasGracia: formulario.value.aplicaMora
      ? Number(formulario.value.diasGracia)
      : 0,

    cronograma: formulario.value.cronograma.map((cuota) => ({
      numeroCuota: cuota.numeroCuota,
      concepto: cuota.concepto.trim(),
      fechaVencimiento: convertirFechaParaApi(
        cuota.fechaVencimiento,
      ),
    })),
  };

  guardando.value = true;
  mensajeGuardado.value = '';
  errorGuardado.value = '';

  try {
    const resultado =
      await configuracionFinancieraService.guardarConfiguracionFinanciera(
        anioSeleccionadoId.value,
        datos,
      );

    configuracion.value = resultado;
    formulario.value = prepararFormulario(resultado);

    const primeraFecha =
      resultado.cronograma[0]?.fechaVencimiento;

    mesInicio.value = primeraFecha
      ? Number(primeraFecha.slice(5, 7))
      : '';

    fechaBaseCronograma.value = primeraFecha ?? '';
    errorFechaBase.value = '';

    modoEdicion.value = false;
    camposEditados.value = {};

    mensajeGuardado.value =
      'La configuración financiera se guardó correctamente.';
  } catch (error: unknown) {
    let mensaje =
      'No se pudo guardar la configuración financiera.';

    if (isAxiosError(error)) {
      const respuesta = error.response?.data as
        | { message?: string | string[] }
        | undefined;

      if (Array.isArray(respuesta?.message)) {
        mensaje = respuesta.message.join(' ');
      } else if (typeof respuesta?.message === 'string') {
        mensaje = respuesta.message;
      }
    }

    errorGuardado.value = mensaje;

    // Esperar a que Vue muestre el mensaje.
    await nextTick();

    // Llevar al Director directamente al error.
    alertaErrorGuardado.value?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });

    alertaErrorGuardado.value?.focus({
      preventScroll: true,
    });
  } finally {
    guardando.value = false;
  }
}

</script>

<template>
  <section class="configuracion-financiera">
    <!-- Encabezado -->
    <header class="encabezado">
      <div>
        <h1>Configuración financiera</h1>
        <p>
          Define los montos de matrícula, pensiones, mora y
          fechas de vencimiento del año escolar.
        </p>
      </div>

      <div class="selector-anio">
        <label for="anio-escolar">Año escolar</label>

        <select
          id="anio-escolar"
          v-model="anioSeleccionadoId"
          :disabled="cargandoAnios || aniosEscolares.length === 0 || guardando"
        >
          <option
            v-for="anio in aniosEscolares"
            :key="anio.id"
            :value="anio.id"
          >
            {{ anio.anio }}
          </option>
        </select>
      </div>
    </header>

    <!-- Mensajes -->
    <div v-if="cargandoAnios || cargandoConfiguracion" class="mensaje">
      Cargando configuración financiera...
    </div>

    <div v-else-if="errorAnios || errorConfiguracion" class="mensaje error">
      {{ errorAnios || errorConfiguracion }}
    </div>

    <div v-else-if="aniosEscolares.length === 0" class="mensaje">
      No existen años escolares registrados.
    </div>

    <template v-else-if="configuracion">
      <div v-if="!configuracion.configurado" class="mensaje advertencia">
        El año {{ configuracion.anio }} todavía no tiene
        una configuración financiera registrada.
      </div>

      <div
        v-if="!configuracion.puedeEditar && configuracion.motivoBloqueo"
        class="mensaje advertencia"
        role="status"
      >
        <strong>Configuración no editable</strong>
        <p>{{ configuracion.motivoBloqueo }}</p>
      </div>

      <div v-if="mensajeGuardado" class="mensaje informacion">
        {{ mensajeGuardado }}
      </div>

      <div class="bloques-superiores">
        <!-- Montos -->
        <section class="tarjeta">
          <h2>Montos de pago</h2>
          <p class="descripcion">
            Establece los importes correspondientes al año escolar.
          </p>

          <div class="grilla">
            <div class="campo">
              <label for="monto-matricula">Monto de matrícula (S/) <span class="obligatorio" aria-hidden="true">*</span> </label>
              <input
                id="monto-matricula"
                v-model="formulario.montoMatricula"
                type="text"
                inputmode="decimal"
                placeholder="Ej: 600.00"
                :readonly="!modoEdicion"
                @input="marcarEditado('montoMatricula')"
              />
              <small
                v-if="camposEditados.montoMatricula && erroresFormulario.montoMatricula"
                class="texto-error"
              >
                {{ erroresFormulario.montoMatricula }}
              </small>
            </div>

            <div class="campo">
              <label for="monto-pension">Pensión mensual (S/) <span class="obligatorio" aria-hidden="true">*</span> </label>
              <input
                id="monto-pension"
                v-model="formulario.montoPension"
                type="text"
                inputmode="decimal"
                placeholder="Ej: 650.00"
                :readonly="!modoEdicion"
                @input="marcarEditado('montoPension')"
              />
              <small
                v-if="camposEditados.montoPension && erroresFormulario.montoPension"
                class="texto-error"
              >
                {{ erroresFormulario.montoPension }}
              </small>
            </div>

            <div class="campo">
              <label for="numero-pensiones">Número de pensiones <span class="obligatorio" aria-hidden="true">*</span> </label>
              <input
                id="numero-pensiones"
                v-model="formulario.numeroPensiones"
                type="text"
                inputmode="numeric"
                maxlength="2"
                placeholder="Ej: 10"
                :readonly="!modoEdicion"
                @input="marcarEditado('numeroPensiones')"
              />
              <small
                v-if="camposEditados.numeroPensiones && erroresFormulario.numeroPensiones"
                class="texto-error"
              >
                {{ erroresFormulario.numeroPensiones }}
              </small>
            </div>
          </div>
        </section>

        <!-- Mora -->
        <section class="tarjeta">
          <h2>Configuración de mora</h2>
          <p class="descripcion">
            Define las condiciones aplicables a las pensiones vencidas.
          </p>

          <div class="campo-mora">
            <label class="opcion-mora">
              <input
                v-model="formulario.aplicaMora"
                type="checkbox"
                :disabled="!modoEdicion"
              />
              Aplicar mora a las pensiones vencidas
            </label>
          </div>

          <div v-if="formulario.aplicaMora" class="grilla">
            <div class="campo">
              <label for="porcentaje-mora">Tasa de mora mensual (%) <span class="obligatorio" aria-hidden="true">*</span> </label>
              <input
                id="porcentaje-mora"
                v-model="formulario.porcentajeMora"
                type="text"
                inputmode="decimal"
                placeholder="Ej: 5"
                :readonly="!modoEdicion"
                @input="marcarEditado('porcentajeMora')"
              />
              <small
                v-if="camposEditados.porcentajeMora && erroresFormulario.porcentajeMora"
                class="texto-error"
              >
                {{ erroresFormulario.porcentajeMora }}
              </small>
            </div>

            <div class="campo">
              <label for="dias-gracia">Días de gracia <span class="obligatorio" aria-hidden="true">*</span> </label>
              <input
                id="dias-gracia"
                v-model="formulario.diasGracia"
                type="text"
                inputmode="numeric"
                placeholder="Ej: 5"
                :readonly="!modoEdicion"
                @input="marcarEditado('diasGracia')"
              />
              <small
                v-if="camposEditados.diasGracia && erroresFormulario.diasGracia"
                class="texto-error"
              >
                {{ erroresFormulario.diasGracia }}
              </small>
            </div>
          </div>
        </section>
      </div>

      <!-- Cronograma -->
      <section class="tarjeta">
        <h2>Cronograma de pensiones</h2>
        <p class="descripcion">
          Fechas de vencimiento de cada pensión del año escolar.
        </p>
        <div class="cronograma__controles">
          <div class="campo selector-mes">
            <label for="mes-inicio">Mes de inicio de pensiones <span class="obligatorio" aria-hidden="true">*</span> </label>

            <select
              id="mes-inicio"
              v-model="mesInicio"
              :disabled="!modoEdicion"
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

            <small>
              Los conceptos se completarán automáticamente y podrás editarlos.
            </small>
          </div>

          <div class="campo fecha-base">
            <label for="fecha-base">
              Autocompletar fechas de vencimiento desde
            </label>

            <input
              id="fecha-base"
              v-model="fechaBaseCronograma"
              type="date"
              :disabled="!modoEdicion"
              @change="handleAutocompletarFechas"
            />

            <small>
              Las demás fechas se completarán automáticamente,
              aumentando un mes por pensión.
            </small>

            <small v-if="errorFechaBase" class="texto-error">
              {{ errorFechaBase }}
            </small>
          </div>
        </div>

        <div class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th>N.º</th>
                <th>
                  Concepto
                  <span class="obligatorio" aria-hidden="true">*</span>
                </th>

                <th>
                  Fecha de vencimiento
                  <span class="obligatorio" aria-hidden="true">*</span>
                </th>
              </tr>
            </thead>
 
            <tbody>
              <tr
                v-for="(cuota, indice) in formulario.cronograma"
                :key="cuota.numeroCuota"
              >
                <td>{{ cuota.numeroCuota }}</td>

                <td>
                  <input
                    v-model="cuota.concepto"
                    type="text"
                    class="campo-tabla"
                    placeholder="Ej: Pensión Marzo"
                    :disabled="!modoEdicion"
                    @input="marcarEditado(`concepto-${indice}`)"
                  />

                  <small
                    v-if="
                      camposEditados[`concepto-${indice}`] &&
                      erroresFormulario.cronograma[indice]?.concepto
                    "
                    class="texto-error"
                  >
                    {{ erroresFormulario.cronograma[indice]?.concepto }}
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
                    :disabled="!modoEdicion"
                    @input="handleInputFecha($event, indice)"
                  />

                  <small
                    v-if="
                      camposEditados[`fecha-${indice}`] &&
                      erroresFormulario.cronograma[indice]?.fechaVencimiento
                    "
                    class="texto-error"
                  >
                    {{ erroresFormulario.cronograma[indice]?.fechaVencimiento }}
                  </small>
                </td>
              </tr>

              <tr v-if="formulario.cronograma.length === 0">
                <td colspan="3" class="sin-datos">
                  Indica el número de pensiones para configurar
                  sus fechas de vencimiento.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Acciones de guardado -->
      <div
        v-if="hayCamposEditados && formularioValido"
        class="mensaje informacion"
      >
        Los datos ingresados son válidos.
        Todavía no se han guardado los cambios.
      </div>
      
      <div
        v-if="errorGuardado"
        ref="alertaErrorGuardado"
        class="mensaje error"
        role="alert"
        tabindex="-1"
      >
        {{ errorGuardado }}
      </div>

      <div class="acciones">
        <button
          v-if="
            configuracion.configurado &&
            configuracion.puedeEditar &&
            !modoEdicion
          "
          type="button"
          @click="handleEditar"
        >
          Editar configuración
        </button>

        <template v-if="modoEdicion">
          <button
            v-if="configuracion.configurado"
            type="button"
            class="boton-secundario"
            @click="handleCancelar"
          >
            Cancelar
          </button>

          <button
            type="button"
            :disabled="guardando || !formularioValido"
            @click="handleGuardar"
          >
            {{
              guardando
                ? 'Guardando...'
                : configuracion.configurado
                  ? 'Guardar cambios'
                  : 'Guardar configuración'
            }}
          </button>
        </template>
      </div>
    </template>
  </section>
</template>

<style scoped>
.configuracion-financiera {
  padding: 24px;
  color: #172b4d;
}

.encabezado {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 24px;
}

.encabezado h1 {
  margin: 0 0 8px;
  font-size: 30px;
  font-weight: 700;
}

.encabezado p,
.descripcion {
  color: #617797;
  line-height: 1.5;
}

.encabezado p {
  margin: 0;
}

.selector-anio {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 170px;
}

.selector-anio label,
.campo label {
  font-weight: 600;
  font-size: 14px;
}

.selector-anio select,
.campo input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: white;
  color: #172b4d;
  font: inherit;
  box-sizing: border-box;
}

.campo input[readonly] {
  background: #f8fafc;
}

.tarjeta {
  margin-bottom: 20px;
  padding: 24px;
  border: 1px solid #dce3ed;
  border-radius: 8px;
  background: white;
}

.tarjeta h2 {
  margin: 0;
  font-size: 20px;
}

.descripcion {
  margin: 8px 0 24px;
  font-size: 14px;
}

.grilla {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.campo-mora {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.campo-mora strong {
  color: #2145a5;
}

.mensaje {
  padding: 14px 18px;
  margin-bottom: 20px;
  border: 1px solid #c5d9ed;
  border-radius: 6px;
  background: #e3f0fa;
  color: #19476b;
  font-size: 14px;
}

.informacion {
  border-left: 4px solid #0875b7;
}

.advertencia {
  background: #fff4e5;
  border-color: #e7bc79;
  color: #8a5700;
}

.error {
  background: #feecec;
  border-color: #efb7b7;
  color: #a32525;
}

.tarjeta .mensaje {
  margin-top: 20px;
  margin-bottom: 0;
}

.tabla-contenedor {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 14px 16px;
  border-bottom: 1px solid #e2e8f0;
  text-align: left;
}

th {
  background: #f5f7fa;
  font-size: 14px;
}

td {
  font-size: 14px;
}

.sin-datos {
  text-align: center;
  color: #64748b;
}

.acciones {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 16px;
}

.acciones span {
  color: #64748b;
  font-size: 13px;
}

.acciones button {
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  background: #2145a5;
  color: white;
  font-weight: 600;
}

.acciones button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 700px) {
  .configuracion-financiera {
    padding: 16px;
  }

  .grilla {
    grid-template-columns: 1fr;
  }

  .tarjeta {
    padding: 16px;
  }
}

.campo small:not(.texto-error) {
  font-size: 12px;
  color: #64748b;
}

.opcion-mora {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.opcion-mora input {
  width: 18px;
  height: 18px;
  accent-color: #2145a5;
}

.campo-tabla {
  width: 100%;
  min-height: 38px;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  box-sizing: border-box;
  background: white;
  color: #172b4d;
  font: inherit;
}

.campo-tabla:focus,
.campo input:focus {
  outline: 2px solid #93c5fd;
  outline-offset: 1px;
}

.texto-error {
  display: block;
  margin-top: 5px;
  color: #b42318;
  font-size: 12px;
}

.selector-mes select {
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: white;
  color: #172b4d;
  font: inherit;
}

.selector-mes small {
  color: #64748b;
  font-size: 12px;
}

.campo input:read-only,
.campo-tabla:read-only,
.selector-mes select:disabled {
  background-color: #f1f5f9;
  color: #64748b;
  cursor: default;
}

.opcion-mora input:disabled {
  cursor: default;
}

.obligatorio {
  color: #dc2626;
  font-weight: 700;
  margin-left: 4px;
}

.acciones .boton-secundario {
  background: white;
  color: #2145a5;
  border: 1px solid #2145a5;
  cursor: pointer;
}

.acciones button:not(:disabled) {
  cursor: pointer;
}

.selector-mes,
.fecha-base {
  width: 100%;
  min-width: 0;
  max-width: none;
  margin-bottom: 0;
}

.selector-mes select,
.fecha-base input {
  width: 100%;
  box-sizing: border-box;
}

.fecha-base input {
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: white;
  color: #172b4d;
  font: inherit;
}

.fecha-base input:disabled {
  background: #f1f5f9;
  color: #64748b;
}

.fecha-base small:not(.texto-error) {
  font-size: 12px;
  color: #64748b;
}

.cronograma__controles {
  display: grid;
  grid-template-columns: repeat(2, minmax(280px, 1fr));
  gap: 24px;
  align-items: start;
  margin-bottom: 24px;
}

@media (max-width: 768px) {
  .cronograma__controles {
    grid-template-columns: 1fr;
  }
}

.bloques-superiores {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  margin-bottom: 20px;
}

.bloques-superiores > .tarjeta {
  margin-bottom: 0;
}

@media (max-width: 960px) {
  .bloques-superiores {
    grid-template-columns: 1fr;
  }
}
</style>
