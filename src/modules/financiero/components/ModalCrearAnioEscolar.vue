<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { AlertCircle, X } from '@lucide/vue';
import { isAxiosError } from 'axios';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import { configuracionFinancieraService } from '../services/configuracionFinancieraService';
import type {
  CrearAnioEscolarPayload,
  ModalidadPeriodoApi,
} from '../types/ConfiguracionFinanciera';

interface CuotaEditable {
  numeroCuota: number;
  concepto: string;
  fechaVencimiento: string;
}

const props = defineProps<{
  abierto: boolean;
  anioSugerido: number;
}>();

const emit = defineEmits<{
  (e: 'update:abierto', valor: boolean): void;
  (e: 'creado'): void;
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

const anio = ref(props.anioSugerido.toString());
const fechaInicio = ref('');
const fechaFin = ref('');
/** Periodo en que las familias pueden matricular a sus hijos en este año. */
const inicioMatricula = ref('');
const finMatricula = ref('');
const numPeriodos = ref<ModalidadPeriodoApi>('BIMESTRE');

const montoMatricula = ref('');
const montoPension = ref('');
const numeroPensiones = ref('10');
const aplicaMora = ref(false);
const porcentajeMora = ref('');
const diasGracia = ref('');

const cronograma = ref<CuotaEditable[]>([]);
const mesInicio = ref<number | ''>(3); // Marzo por defecto
const fechaBaseCronograma = ref('');
const errorFechaBase = ref('');

const guardando = ref(false);
const errorEnvio = ref('');
const camposEditados = ref<Record<string, boolean>>({});

function marcarEditado(campo: string): void {
  camposEditados.value[campo] = true;
}

function convertirFechaParaApi(fecha: string): string {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fecha);
  if (!partes) {return fecha;}
  return `${partes[3]}-${partes[2]}-${partes[1]}`;
}

function regenerarCronograma(): void {
  const anioNum = Number(anio.value) || props.anioSugerido;
  const cantidad = Number(numeroPensiones.value);

  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 12) {
    cronograma.value = [];
    return;
  }

  const baseMes = mesInicio.value !== '' ? Number(mesInicio.value) : 3;

  cronograma.value = Array.from({ length: cantidad }, (_, indice) => {
    const mesIndex = baseMes + indice - 1;
    const nombreMes = meses[mesIndex] ?? `Mes ${indice + 1}`;
    const cuotaMes = mesIndex + 1;

    // Sugerir fin de mes si el año es válido
    let sugerida = '';
    if (cuotaMes <= 12) {
      const ultimoDia = new Date(Date.UTC(anioNum, cuotaMes, 0)).getUTCDate();
      sugerida = `${String(ultimoDia).padStart(2, '0')}/${String(cuotaMes).padStart(2, '0')}/${anioNum}`;
    }

    return {
      numeroCuota: indice + 1,
      concepto: `Pensión ${nombreMes} ${anioNum}`,
      fechaVencimiento: sugerida,
    };
  });
}

// Inicializar cuando se abre
watch(
  () => props.abierto,
  (estaAbierto) => {
    if (estaAbierto) {
      anio.value = props.anioSugerido.toString();
      fechaInicio.value = `${props.anioSugerido}-03-01`;
      fechaFin.value = `${props.anioSugerido}-12-20`;
      inicioMatricula.value = `${props.anioSugerido - 1}-12-01`;
      finMatricula.value = `${props.anioSugerido}-02-28`;
      numPeriodos.value = 'BIMESTRE';
      montoMatricula.value = '';
      montoPension.value = '';
      numeroPensiones.value = '10';
      aplicaMora.value = false;
      porcentajeMora.value = '';
      diasGracia.value = '';
      mesInicio.value = 3;
      fechaBaseCronograma.value = `${props.anioSugerido}-03-31`;
      errorFechaBase.value = '';
      errorEnvio.value = '';
      camposEditados.value = {};
      regenerarCronograma();
    }
  },
  { immediate: true },
);

watch(
  () => [numeroPensiones.value, mesInicio.value, anio.value],
  () => {
    if (props.abierto) {
      regenerarCronograma();
    }
  },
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

  const cuota = cronograma.value[indice];
  if (cuota) {
    cuota.fechaVencimiento = fecha;
  }
  input.value = fecha;
  marcarEditado(`fecha-${indice}`);
}

function handleAutocompletarFechas(): void {
  errorFechaBase.value = '';
  if (!fechaBaseCronograma.value) {return;}

  const [anioTexto, mesTexto, diaTexto] = fechaBaseCronograma.value.split('-');
  const anioNum = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const cantidad = Number(numeroPensiones.value);

  if (anioNum !== Number(anio.value)) {
    errorFechaBase.value = `La fecha base debe corresponder al año ${anio.value}.`;
    return;
  }

  if (mes + cantidad - 1 > 12) {
    errorFechaBase.value = 'Las fechas generadas superan diciembre del año escolar.';
    return;
  }

  mesInicio.value = mes;

  cronograma.value.forEach((cuota, indice) => {
    const mesCuota = mes + indice;
    const ultimoDia = new Date(Date.UTC(anioNum, mesCuota, 0)).getUTCDate();
    const diaCuota = Math.min(dia, ultimoDia);

    const diaFmt = String(diaCuota).padStart(2, '0');
    const mesFmt = String(mesCuota).padStart(2, '0');

    cuota.fechaVencimiento = `${diaFmt}/${mesFmt}/${anioNum}`;
    const nombreMes = meses[mesCuota - 1];
    if (nombreMes) {
      cuota.concepto = `Pensión ${nombreMes} ${anioNum}`;
    }
  });
}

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
  const a = Number(partes[3]);

  if (a !== anioEscolar) {return null;}
  const fecha = new Date(Date.UTC(a, mes - 1, dia));
  if (fecha.getUTCFullYear() !== a || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) {
    return null;
  }
  return fecha.getTime();
}

const errores = computed(() => {
  const anioNum = Number(anio.value);
  const anioValido = Number.isInteger(anioNum) && anioNum >= 2000 && anioNum <= 2100;

  let errorFechaInicio = '';
  let errorFechaFin = '';

  if (!fechaInicio.value) {
    errorFechaInicio = 'La fecha de inicio es requerida.';
  }
  if (!fechaFin.value) {
    errorFechaFin = 'La fecha de fin es requerida.';
  } else if (fechaInicio.value && fechaFin.value && fechaInicio.value >= fechaFin.value) {
    errorFechaFin = 'La fecha de fin debe ser posterior a la fecha de inicio.';
  }

  let errorInicioMatricula = '';
  let errorFinMatricula = '';
  if (!inicioMatricula.value) {
    errorInicioMatricula = 'Indica desde cuándo pueden matricular las familias.';
  }
  if (!finMatricula.value) {
    errorFinMatricula = 'Indica hasta cuándo pueden matricular las familias.';
  } else if (inicioMatricula.value && finMatricula.value < inicioMatricula.value) {
    errorFinMatricula = 'El fin de la matrícula no puede ser anterior a su inicio.';
  } else if (fechaFin.value && finMatricula.value > fechaFin.value) {
    errorFinMatricula = 'La matrícula debe terminar antes de que finalice el año escolar.';
  }

  const numPensionesValido =
    esEnteroNoNegativo(numeroPensiones.value) &&
    Number(numeroPensiones.value) >= 1 &&
    Number(numeroPensiones.value) <= 12;

  const cronogramaErrores = cronograma.value.map((cuota, indice) => {
    const fechaActual = obtenerFechaValida(cuota.fechaVencimiento, anioNum);
    const fechaAnterior =
      indice > 0 ? obtenerFechaValida(cronograma.value[indice - 1]!.fechaVencimiento, anioNum) : null;

    let errorFecha = '';
    if (fechaActual === null) {
      errorFecha = `Fecha inválida (DD/MM/AAAA) para el año ${anioNum}.`;
    } else if (fechaAnterior !== null && fechaActual <= fechaAnterior) {
      errorFecha = 'Debe ser posterior a la cuota anterior.';
    }

    return {
      concepto: cuota.concepto.trim() ? '' : 'El concepto es obligatorio.',
      fechaVencimiento: errorFecha,
    };
  });

  return {
    anio: anioValido ? '' : 'Ingresa un año válido (ej: 2027).',
    fechaInicio: errorFechaInicio,
    fechaFin: errorFechaFin,
    inicioMatricula: errorInicioMatricula,
    finMatricula: errorFinMatricula,
    montoMatricula: esDecimalValido(montoMatricula.value)
      ? ''
      : 'Ingresa un importe válido (hasta 2 decimales).',
    montoPension: esDecimalValido(montoPension.value)
      ? ''
      : 'Ingresa un importe válido (hasta 2 decimales).',
    numeroPensiones: numPensionesValido ? '' : 'Debe estar entre 1 y 12.',
    porcentajeMora:
      !aplicaMora.value || esDecimalValido(porcentajeMora.value, 100)
        ? ''
        : 'La tasa debe estar entre 0 % y 100 %.',
    diasGracia:
      !aplicaMora.value || esEnteroNoNegativo(diasGracia.value)
        ? ''
        : 'Ingresa un número entero no negativo.',
    cronograma: cronogramaErrores,
    cronogramaGeneral:
      numPensionesValido && cronograma.value.length !== Number(numeroPensiones.value)
        ? 'La cantidad de cuotas no coincide con el número de pensiones.'
        : '',
  };
});

const formularioValido = computed(() => {
  const err = errores.value;
  return (
    !err.anio &&
    !err.fechaInicio &&
    !err.fechaFin &&
    !err.inicioMatricula &&
    !err.finMatricula &&
    !err.montoMatricula &&
    !err.montoPension &&
    !err.numeroPensiones &&
    !err.porcentajeMora &&
    !err.diasGracia &&
    !err.cronogramaGeneral &&
    cronograma.value.length > 0 &&
    err.cronograma.every((c) => !c.concepto && !c.fechaVencimiento)
  );
});

function cerrar(): void {
  emit('update:abierto', false);
}

async function handleCrear(): Promise<void> {
  if (!formularioValido.value || guardando.value) {return;}

  guardando.value = true;
  errorEnvio.value = '';

  const payload: CrearAnioEscolarPayload = {
    anio: Number(anio.value),
    fecha_inicio: fechaInicio.value,
    fecha_fin: fechaFin.value,
    fecha_inicio_matricula: inicioMatricula.value,
    fecha_fin_matricula: finMatricula.value,
    num_periodos: numPeriodos.value,
    monto_matricula: Number(montoMatricula.value.replace(',', '.')),
    monto_pension: Number(montoPension.value.replace(',', '.')),
    porcentaje_mora: aplicaMora.value ? Number(porcentajeMora.value.replace(',', '.')) : 0,
    numero_pensiones: Number(numeroPensiones.value),
    aplica_mora: aplicaMora.value,
    dias_gracia: aplicaMora.value ? Number(diasGracia.value) : 0,
    cronograma: cronograma.value.map((c) => ({
      numero_cuota: c.numeroCuota,
      concepto: c.concepto.trim(),
      fecha_vencimiento: convertirFechaParaApi(c.fechaVencimiento),
    })),
  };

  try {
    await configuracionFinancieraService.crearAnioEscolar(payload);
    emit('creado');
    cerrar();
  } catch (error: unknown) {
    let mensaje = 'No se pudo crear el año escolar.';
    if (isAxiosError(error)) {
      const resp = error.response?.data as { message?: string | string[] } | undefined;
      if (Array.isArray(resp?.message)) {
        mensaje = resp.message.join(' ');
      } else if (typeof resp?.message === 'string') {
        mensaje = resp.message;
      }
    }
    errorEnvio.value = mensaje;
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="abierto" class="modal-fondo" @mousedown.self="cerrar">
      <div
        class="modal-crear"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-crear-titulo"
      >
        <header class="modal-crear__cabecera">
          <div>
            <h2 id="modal-crear-titulo" class="modal-crear__titulo">Crear nuevo año escolar</h2>
            <p class="modal-crear__subtitulo">
              Configura los datos del periodo lectivo institucional y sus condiciones financieras.
              El año se creará en estado <strong>POR ABRIR</strong>.
            </p>
          </div>
          <button type="button" class="modal-crear__cerrar" aria-label="Cerrar" @click="cerrar">
            <X class="icono-cerrar" aria-hidden="true" />
          </button>
        </header>

        <div class="modal-crear__cuerpo">
          <!-- Alerta de error -->
          <div v-if="errorEnvio" class="alerta-error" role="alert">
            <AlertCircle class="icono-alerta" aria-hidden="true" />
            <span>{{ errorEnvio }}</span>
          </div>

          <!-- SECCIÓN 1: DATOS DEL AÑO -->
          <section class="seccion-form">
            <h3 class="seccion-form__titulo">1. Datos del año escolar</h3>
            <div class="grilla-campos-anio">
              <div class="campo">
                <label for="crear-anio">Año lectivo <span class="obligatorio">*</span></label>
                <input
                  id="crear-anio"
                  v-model="anio"
                  type="number"
                  placeholder="Ej: 2027"
                  @input="marcarEditado('anio')"
                />
                <small v-if="camposEditados.anio && errores.anio" class="texto-error">
                  {{ errores.anio }}
                </small>
              </div>

              <div class="campo">
                <label for="crear-fecha-inicio">
                  Fecha de inicio <span class="obligatorio">*</span>
                </label>
                <CampoFecha
                  id="crear-fecha-inicio"
                  v-model="fechaInicio"
                  :error="camposEditados.fechaInicio ? errores.fechaInicio : undefined"
                  @update:model-value="marcarEditado('fechaInicio')"
                />
              </div>

              <div class="campo">
                <label for="crear-fecha-fin">Fecha de fin <span class="obligatorio">*</span></label>
                <CampoFecha
                  id="crear-fecha-fin"
                  v-model="fechaFin"
                  :error="camposEditados.fechaFin ? errores.fechaFin : undefined"
                  @update:model-value="marcarEditado('fechaFin')"
                />
              </div>

              <div class="campo">
                <label for="crear-modalidad">
                  Modalidad de periodos <span class="obligatorio">*</span>
                </label>
                <select id="crear-modalidad" v-model="numPeriodos">
                  <option value="BIMESTRE">Bimestres (4 periodos)</option>
                  <option value="TRIMESTRE">Trimestres (3 periodos)</option>
                  <option value="SEMESTRE">Semestres (2 periodos)</option>
                </select>
              </div>
            </div>

            <h4 class="seccion-form__subtitulo">Periodo de matrícula</h4>
            <p class="seccion-form__ayuda">
              Fechas en que las familias pueden iniciar la matrícula o inscribir a un estudiante nuevo.
            </p>
            <div class="grilla-campos-anio">
              <div class="campo">
                <label for="crear-inicio-matricula">
                  Inicio de matrícula <span class="obligatorio">*</span>
                </label>
                <CampoFecha
                  id="crear-inicio-matricula"
                  v-model="inicioMatricula"
                  :error="camposEditados.inicioMatricula ? errores.inicioMatricula : undefined"
                  @update:model-value="marcarEditado('inicioMatricula')"
                />
              </div>
              <div class="campo">
                <label for="crear-fin-matricula">
                  Fin de matrícula <span class="obligatorio">*</span>
                </label>
                <CampoFecha
                  id="crear-fin-matricula"
                  v-model="finMatricula"
                  :error="camposEditados.finMatricula ? errores.finMatricula : undefined"
                  @update:model-value="marcarEditado('finMatricula')"
                />
              </div>
            </div>
          </section>

          <!-- SECCIÓN 2: CONFIGURACIÓN FINANCIERA -->
          <section class="seccion-form">
            <h3 class="seccion-form__titulo">2. Configuración financiera</h3>

            <div class="grilla-financiera">
              <div class="campo">
                <label for="crear-matricula">
                  Monto de matrícula (S/) <span class="obligatorio">*</span>
                </label>
                <input
                  id="crear-matricula"
                  v-model="montoMatricula"
                  type="text"
                  inputmode="decimal"
                  placeholder="Ej: 600.00"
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
                <label for="crear-pension">
                  Pensión mensual (S/) <span class="obligatorio">*</span>
                </label>
                <input
                  id="crear-pension"
                  v-model="montoPension"
                  type="text"
                  inputmode="decimal"
                  placeholder="Ej: 650.00"
                  @input="marcarEditado('montoPension')"
                />
                <small v-if="camposEditados.montoPension && errores.montoPension" class="texto-error">
                  {{ errores.montoPension }}
                </small>
              </div>

              <div class="campo">
                <label for="crear-num-pensiones">
                  Número de pensiones <span class="obligatorio">*</span>
                </label>
                <input
                  id="crear-num-pensiones"
                  v-model="numeroPensiones"
                  type="text"
                  inputmode="numeric"
                  maxlength="2"
                  placeholder="Ej: 10"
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

            <!-- Mora -->
            <div class="bloque-mora">
              <label class="opcion-mora">
                <input v-model="aplicaMora" type="checkbox" />
                <span>Aplicar mora a las pensiones vencidas</span>
              </label>

              <div v-if="aplicaMora" class="grilla-mora">
                <div class="campo">
                  <label for="crear-porcentaje-mora">
                    Tasa de mora mensual (%) <span class="obligatorio">*</span>
                  </label>
                  <input
                    id="crear-porcentaje-mora"
                    v-model="porcentajeMora"
                    type="text"
                    inputmode="decimal"
                    placeholder="Ej: 5"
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
                  <label for="crear-dias-gracia">
                    Días de gracia <span class="obligatorio">*</span>
                  </label>
                  <input
                    id="crear-dias-gracia"
                    v-model="diasGracia"
                    type="text"
                    inputmode="numeric"
                    placeholder="Ej: 5"
                    @input="marcarEditado('diasGracia')"
                  />
                  <small
                    v-if="camposEditados.diasGracia && errores.diasGracia"
                    class="texto-error"
                  >
                    {{ errores.diasGracia }}
                  </small>
                </div>
              </div>
            </div>
          </section>

          <!-- SECCIÓN 3: CRONOGRAMA DE PENSIONES -->
          <section class="seccion-form">
            <h3 class="seccion-form__titulo">3. Cronograma de pensiones</h3>
            <p class="seccion-form__subtitulo">
              Genera automáticamente las fechas de vencimiento o edita cada cuota individualmente.
            </p>

            <div class="cronograma-herramientas">
              <div class="campo">
                <label for="crear-mes-inicio">Mes de inicio de pensiones</label>
                <select id="crear-mes-inicio" v-model="mesInicio">
                  <option
                    v-for="(mes, idx) in meses"
                    :key="mes"
                    :value="idx + 1"
                    :disabled="idx + Number(numeroPensiones) > 12"
                  >
                    {{ mes }}
                  </option>
                </select>
              </div>

              <div class="campo">
                <label for="crear-fecha-base">Autocompletar fechas de vencimiento desde</label>
                <input
                  id="crear-fecha-base"
                  v-model="fechaBaseCronograma"
                  type="date"
                  @change="handleAutocompletarFechas"
                />
                <small v-if="errorFechaBase" class="texto-error">{{ errorFechaBase }}</small>
              </div>
            </div>

            <!-- Tabla de cuotas -->
            <div class="tabla-scroll">
              <table>
                <thead>
                  <tr>
                    <th style="width: 60px">N.º</th>
                    <th>Concepto <span class="obligatorio">*</span></th>
                    <th style="width: 220px">Fecha de vencimiento <span class="obligatorio">*</span></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(cuota, indice) in cronograma" :key="cuota.numeroCuota">
                    <td class="centrado">{{ cuota.numeroCuota }}</td>
                    <td>
                      <input
                        v-model="cuota.concepto"
                        type="text"
                        class="input-tabla"
                        placeholder="Ej: Pensión Marzo"
                        @input="marcarEditado(`concepto-${indice}`)"
                      />
                      <small
                        v-if="
                          camposEditados[`concepto-${indice}`] &&
                          errores.cronograma[indice]?.concepto
                        "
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
                        class="input-tabla"
                        placeholder="DD/MM/AAAA"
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

                  <tr v-if="cronograma.length === 0">
                    <td colspan="3" class="sin-filas">
                      Indica el número de pensiones para generar el cronograma.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <footer class="modal-crear__pie">
          <BaseBoton
            variante="cancelar"
            class="boton-cancelar"
            :deshabilitado="guardando"
            @click="cerrar"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton
            variante="primario"
            class="boton-crear"
            :deshabilitado="guardando || !formularioValido"
            :cargando="guardando"
            @click="handleCrear"
          >
            {{ guardando ? 'Creando año escolar...' : 'Crear año escolar' }}
          </BaseBoton>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-fondo {
  position: fixed;
  inset: 0;
  z-index: var(--capa-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-xl);
  background-color: var(--color-overlay);
  backdrop-filter: blur(4px);
}

.modal-crear {
  display: flex;
  flex-direction: column;
  width: var(--modal-ancho-lg);
  max-width: 95vw;
  max-height: 90vh;
  background-color: var(--color-superficie);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-modal);
  overflow: hidden;
}

.modal-crear__cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espaciado-lg);
  padding: var(--espaciado-2xl);
  background-color: var(--color-fondo);
  border-bottom: 1px solid var(--color-borde);
}

.modal-crear__titulo {
  margin: 0 0 var(--espaciado-xs);
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.modal-crear__subtitulo {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  line-height: var(--interlineado-base);
}

.modal-crear__cerrar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  padding: 0;
  background: none;
  border: none;
  color: var(--color-icono-utilitario);
  cursor: pointer;
  border-radius: var(--radio-sm);
  transition: background-color var(--transicion-hover) ease, color var(--transicion-hover) ease;
}

.modal-crear__cerrar:hover {
  color: var(--color-texto);
  background-color: var(--color-superficie-neutra);
}

.icono-cerrar {
  width: var(--icono-md);
  height: var(--icono-md);
}

.modal-crear__cuerpo {
  padding: var(--espaciado-2xl);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-2xl);
}

.alerta-error {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  background-color: var(--color-error-10);
  border: 1px solid var(--color-error-35);
  border-left: 4px solid var(--color-error);
  color: var(--color-error);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
}

.icono-alerta {
  width: var(--icono-md);
  height: var(--icono-md);
  flex-shrink: 0;
}

.seccion-form {
  border-bottom: 1px solid var(--color-borde);
  padding-bottom: var(--espaciado-2xl);
}

.seccion-form:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.seccion-form__titulo {
  margin: 0 0 var(--espaciado-lg);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.seccion-form__subtitulo {
  margin: -10px 0 var(--espaciado-lg);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.grilla-campos-anio {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--espaciado-lg);
}

@media (max-width: 768px) {
  .grilla-campos-anio {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.grilla-financiera {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--espaciado-lg);
  margin-bottom: var(--espaciado-lg);
}

@media (max-width: 650px) {
  .grilla-financiera {
    grid-template-columns: 1fr;
  }
}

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
  background-color: var(--color-superficie);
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

.obligatorio {
  color: var(--color-error);
  font-weight: var(--peso-fuerte);
  margin-left: 2px;
}

.texto-error {
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
}

.bloque-mora {
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: var(--espaciado-lg);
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
  gap: var(--espaciado-lg);
  margin-top: var(--espaciado-md);
}

.cronograma-herramientas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espaciado-lg);
  background: var(--color-fondo);
  padding: var(--espaciado-lg);
  border-radius: var(--radio-md);
  border: 1px solid var(--color-borde);
  margin-bottom: var(--espaciado-lg);
}

@media (max-width: 600px) {
  .cronograma-herramientas {
    grid-template-columns: 1fr;
  }
}

.tabla-scroll {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: var(--espaciado-sm) var(--espaciado-md);
  border-bottom: 1px solid var(--color-borde);
  text-align: left;
  font-size: var(--fuente-secundario);
}

th {
  position: sticky;
  top: 0;
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
  z-index: 1;
}

.centrado {
  text-align: center;
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
}

.input-tabla {
  width: 100%;
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  box-sizing: border-box;
}

.sin-filas {
  text-align: center;
  color: var(--color-texto-secundario);
  padding: var(--espaciado-xl);
}

.modal-crear__pie {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  background-color: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
}

.boton-cancelar {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-xl);
  background: var(--boton-cancelar-fondo);
  border: none;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto-inverso);
  cursor: pointer;
  transition: filter var(--transicion-hover) ease;
}

.boton-cancelar:hover:not(:disabled) {
  filter: brightness(0.92);
}

.boton-crear {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-xl);
  background-color: var(--color-primario);
  border: none;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto-inverso);
  cursor: pointer;
  transition: background-color var(--transicion-hover) ease;
}

.boton-crear:hover:not(:disabled) {
  background-color: var(--color-secundario);
}

.boton-crear:disabled,
.boton-cancelar:disabled {
  background-color: var(--color-deshabilitado-fondo);
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}
.seccion-form__subtitulo {
  margin-top: var(--espaciado-lg, 1.5rem);
  font-size: var(--fuente-cuerpo, 1rem);
  font-weight: 600;
  color: var(--color-texto);
}

.seccion-form__ayuda {
  margin: var(--espaciado-xs, 0.25rem) 0 var(--espaciado-sm, 0.5rem);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}
</style>
