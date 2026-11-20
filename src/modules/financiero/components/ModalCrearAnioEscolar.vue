<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { AlertCircle, X } from '@lucide/vue';
import { isAxiosError } from 'axios';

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
          <button type="button" class="boton-cancelar" :disabled="guardando" @click="cerrar">
            Cancelar
          </button>
          <button
            type="button"
            class="boton-crear"
            :disabled="guardando || !formularioValido"
            @click="handleCrear"
          >
            {{ guardando ? 'Creando año escolar...' : 'Crear año escolar' }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-fondo {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background-color: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(2px);
}

.modal-crear {
  display: flex;
  flex-direction: column;
  width: 860px;
  max-width: 95vw;
  max-height: 90vh;
  background-color: white;
  border-radius: 12px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.modal-crear__cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px;
  background-color: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.modal-crear__titulo {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}

.modal-crear__subtitulo {
  margin: 0;
  font-size: 13.5px;
  color: #64748b;
  line-height: 1.45;
}

.modal-crear__cerrar {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  border-radius: 6px;
}

.modal-crear__cerrar:hover {
  color: #0f172a;
  background-color: #e2e8f0;
}

.icono-cerrar {
  width: 20px;
  height: 20px;
}

.modal-crear__cuerpo {
  padding: 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.alerta-error {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background-color: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  border-radius: 6px;
  font-size: 13.5px;
}

.icono-alerta {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.seccion-form {
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 24px;
}

.seccion-form:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.seccion-form__titulo {
  margin: 0 0 16px;
  font-size: 16px;
  font-weight: 700;
  color: #1e293b;
}

.seccion-form__subtitulo {
  margin: -10px 0 16px;
  font-size: 12.5px;
  color: #64748b;
}

.grilla-campos-anio {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 768px) {
  .grilla-campos-anio {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.grilla-financiera {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

@media (max-width: 650px) {
  .grilla-financiera {
    grid-template-columns: 1fr;
  }
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.campo label {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}

.campo input,
.campo select {
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background-color: white;
  color: #1e293b;
  font-size: 14px;
  box-sizing: border-box;
}

.campo input:focus,
.campo select:focus {
  outline: 2px solid #93c5fd;
  outline-offset: 1px;
}

.obligatorio {
  color: #dc2626;
  font-weight: 700;
  margin-left: 2px;
}

.texto-error {
  font-size: 11.5px;
  color: #b91c1c;
}

.bloque-mora {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 16px;
}

.opcion-mora {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 500;
  color: #334155;
  cursor: pointer;
}

.opcion-mora input {
  width: 16px;
  height: 16px;
  accent-color: #2563eb;
}

.grilla-mora {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 14px;
}

.cronograma-herramientas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  background: #f8fafc;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  margin-bottom: 16px;
}

@media (max-width: 600px) {
  .cronograma-herramientas {
    grid-template-columns: 1fr;
  }
}

.tabla-scroll {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 8px 12px;
  border-bottom: 1px solid #e2e8f0;
  text-align: left;
  font-size: 13px;
}

th {
  position: sticky;
  top: 0;
  background: #f8fafc;
  color: #475569;
  font-weight: 600;
  z-index: 1;
}

.centrado {
  text-align: center;
  font-weight: 600;
  color: #64748b;
}

.input-tabla {
  width: 100%;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 13px;
  box-sizing: border-box;
}

.sin-filas {
  text-align: center;
  color: #64748b;
  padding: 20px;
}

.modal-crear__pie {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px;
  background-color: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

.boton-cancelar {
  padding: 10px 20px;
  background: white;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #475569;
  cursor: pointer;
}

.boton-cancelar:hover:not(:disabled) {
  background: #f1f5f9;
}

.boton-crear {
  padding: 10px 22px;
  background-color: #2563eb;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  color: white;
  cursor: pointer;
  transition: background 0.15s ease;
}

.boton-crear:hover:not(:disabled) {
  background-color: #1d4ed8;
}

.boton-crear:disabled,
.boton-cancelar:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>