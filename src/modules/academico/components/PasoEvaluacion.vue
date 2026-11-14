<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowLeft, ArrowRight, CircleCheck } from '@lucide/vue';

import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import type { TipoRegistro } from '@/modules/academico/types/ConfiguracionEvaluacion';
import {
  crearPeriodosSugeridos,
  formatearFechaPeriodo,
} from '@/modules/academico/utils/periodosAcademicos';
import {
  ETIQUETA_CONDICION,
  ETIQUETA_NIVEL,
  filasARangos,
  filasSugeridas,
  notaMinimaAprobatoria,
  SIGNIFICADO_NIVEL_LOGRO,
  validarFilas,
  type FilaEquivalencia,
} from '@/modules/academico/utils/equivalencias';
import TablaEquivalencias from '@/modules/academico/components/TablaEquivalencias.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const emit = defineEmits<{ cancelar: []; siguiente: [] }>();

const store = useConfiguracionAcademicaStore();
const { mensaje, detalles, tipoAlerta, limpiarError } = useErrorApi();

const regimen = ref<TipoRegistro | null>(null);
const filas = ref<FilaEquivalencia[]>([]);
const intentoGuardar = ref(false);

/** Vuelve a armar el borrador con lo que hay guardado (o con los valores sugeridos del MINEDU). */
function cargarBorrador(): void {
  const config = store.configuracion;
  const anioId = store.anioSeleccionadoId;
  const borrador = anioId ? store.borradoresRegimenPorAnio[anioId] : undefined;
  filas.value = filasSugeridas(store.niveles);

  const tipoRegistro = borrador?.tipoRegistro ?? (config?.configurada ? config.tipoRegistro : null);
  const equivalencias = borrador?.equivalencias ?? config?.equivalencias ?? [];
  if (tipoRegistro !== null && tipoRegistro !== undefined) {
    regimen.value = tipoRegistro;
    for (const equivalencia of equivalencias) {
      const fila = filas.value.find((item) => item.nivelLogroId === equivalencia.nivelLogroId);
      if (fila) {
        fila.minimo = String(Math.ceil(equivalencia.valorMinimo));
        fila.maximo = String(Math.floor(equivalencia.valorMaximo));
      }
    }
  } else {
    regimen.value = null;
  }
  intentoGuardar.value = false;
  limpiarError();
}

watch(() => [store.configuracion, store.niveles, store.anioSeleccionadoId], cargarBorrador, {
  immediate: true,
});

const bloqueado = computed(() => store.configuracion?.bloqueado === true);
const esCuantitativo = computed(() => regimen.value === 'CUANTITATIVO');
const erroresTabla = computed(() => (esCuantitativo.value ? validarFilas(filas.value) : []));
const minimaAprobatoria = computed(() => notaMinimaAprobatoria(filas.value));
const puedeGuardar = computed(
  () => regimen.value !== null && erroresTabla.value.length === 0 && store.niveles.length > 0,
);
const modalidadPeriodo = computed(() => store.anioSeleccionado?.numPeriodos ?? 'BIMESTRE');
const nombrePeriodo = computed(
  () =>
    ({ BIMESTRE: 'Bimestre', TRIMESTRE: 'Trimestre', SEMESTRE: 'Semestre' })[
      modalidadPeriodo.value
    ],
);
const periodosVista = computed(() => {
  const anioId = store.anioSeleccionadoId;
  const borrador = anioId ? store.borradoresPeriodosPorAnio[anioId] : undefined;
  if (borrador) {
    return borrador;
  }
  const existentes = anioId ? (store.periodosPorAnio[anioId] ?? []) : [];
  if (existentes.length > 0) {
    return existentes.map(({ orden, fechaInicio, fechaFin }) => ({
      orden,
      fechaInicio: fechaInicio.slice(0, 10),
      fechaFin: fechaFin.slice(0, 10),
    }));
  }
  const anio = store.anioSeleccionado;
  if (!anio) {
    return [];
  }
  return crearPeriodosSugeridos(
    anio.fechaInicio ?? `${anio.anio}-03-01`,
    anio.fechaFin ?? `${anio.anio}-12-20`,
    modalidadPeriodo.value,
  );
});

function restablecerSugeridos(): void {
  filas.value = filasSugeridas(store.niveles);
}

function prepararContinuar(): boolean {
  intentoGuardar.value = true;
  limpiarError();
  if (regimen.value === null || !puedeGuardar.value) {
    return false;
  }
  const anioId = store.anioSeleccionadoId;
  if (!anioId) {
    return false;
  }
  store.guardarBorradorRegimen(anioId, {
    tipoRegistro: regimen.value,
    equivalencias: esCuantitativo.value ? filasARangos(filas.value) : undefined,
  });
  return true;
}

function handleContinuar(): void {
  if (prepararContinuar()) {
    emit('siguiente');
  }
}

watch(
  [regimen, filas],
  () => {
    const anioId = store.anioSeleccionadoId;
    if (!anioId || regimen.value === null || !puedeGuardar.value) {
      return;
    }
    store.guardarBorradorRegimen(anioId, {
      tipoRegistro: regimen.value,
      equivalencias: esCuantitativo.value ? filasARangos(filas.value) : undefined,
    });
  },
  { deep: true },
);

function handleCancelar(): void {
  emit('cancelar');
}
</script>

<template>
  <section class="paso">
    <h2 class="paso__titulo">Paso 1: Sistema de calificación y tabla de equivalencias</h2>
    <p class="paso__subtitulo">
      Define el régimen de notas institucional aplicable a todo el colegio y la correspondencia
      oficial hacia la escala cualitativa.
    </p>

    <BaseAlerta
      v-if="bloqueado"
      tipo="advertencia"
      titulo="El régimen de calificación no se puede modificar"
    >
      {{ store.configuracion?.motivosBloqueo.join(' ') }} Para evitar inconsistencias en las actas
      históricas, el régimen y la tabla quedan solo de lectura.
    </BaseAlerta>

    <BaseAlerta
      v-else-if="esCuantitativo"
      tipo="info"
      titulo="Regla institucional y conversión unidireccional"
    >
      El régimen aplica para todos los grados de Secundaria. Con la escala cuantitativa vigesimal (0
      a 20), el sistema convierte las notas hacia AD, A, B y C mediante la tabla de rangos; no
      existe conversión inversa de cualitativo a numérico.
    </BaseAlerta>

    <BaseAlerta v-else tipo="info" titulo="Regla institucional y registro directo">
      Con la escala cualitativa oficial, los docentes registran directamente los niveles AD, A, B y
      C según la norma técnica del MINEDU; no se requiere tabla de equivalencias.
    </BaseAlerta>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="paso__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <h3 class="paso__seccion">1. Selecciona el régimen de calificación institucional</h3>
    <p class="paso__ayuda">
      Aplica uniformemente a todos los grados de Secundaria del año
      {{ store.anioSeleccionado?.anio }}.
    </p>

    <fieldset class="opciones" :disabled="bloqueado">
      <legend class="sr-only">Régimen de calificación</legend>

      <label class="opcion" :class="{ 'opcion--elegida': regimen === 'CUALITATIVO' }">
        <input
          v-model="regimen"
          type="radio"
          name="regimen"
          value="CUALITATIVO"
          class="opcion__radio"
        />
        <span class="opcion__contenido">
          <span class="opcion__titulo">Escala Cualitativa Oficial (AD, A, B, C)</span>
          <span class="opcion__texto">
            Evaluación formativa directa según la norma técnica del MINEDU. Los docentes registran
            directamente niveles de logro, sin notas numéricas intermedias ni tabla de conversión.
          </span>
          <span class="opcion__etiqueta">Registro directo por letras</span>
        </span>
      </label>

      <label class="opcion" :class="{ 'opcion--elegida': regimen === 'CUANTITATIVO' }">
        <input
          v-model="regimen"
          type="radio"
          name="regimen"
          value="CUANTITATIVO"
          class="opcion__radio"
        />
        <span class="opcion__contenido">
          <span class="opcion__titulo"
            >Escala Cuantitativa Vigesimal (0 a 20) con equivalencia oficial</span
          >
          <span class="opcion__texto">
            Registro de notas vigesimales con correspondencia automática hacia AD, A, B y C para la
            generación de libretas y actas.
          </span>
          <span class="opcion__etiqueta">Requiere tabla de equivalencias</span>
        </span>
      </label>
    </fieldset>

    <p v-if="intentoGuardar && regimen === null" class="paso__error" role="alert">
      Seleccione un régimen de calificación para continuar.
    </p>

    <div
      v-if="regimen !== null"
      class="configuracion-secundaria"
      :class="{ 'configuracion-secundaria--cualitativa': !esCuantitativo }"
    >
      <section class="tarjeta" :class="{ 'tarjeta--cualitativa': !esCuantitativo }">
        <header class="tarjeta__cabecera">
          <div>
            <h3 class="paso__seccion">
              <template v-if="esCuantitativo"
                >2. Tabla de equivalencias (0 a 20 → AD, A, B, C)</template
              >
              <template v-else
                >2. Niveles de logro oficiales del MINEDU (cualitativa directa)</template
              >
            </h3>
            <p class="paso__ayuda">
              <template v-if="esCuantitativo">
                Define los intervalos continuos de notas vigesimales asignadas a cada nivel de
                logro.
              </template>
              <template v-else
                >Definición curricular del Currículo Nacional para el registro docente
                directo.</template
              >
            </p>
          </div>
          <p v-if="esCuantitativo && minimaAprobatoria !== null" class="paso__minima">
            Nota mínima aprobatoria: <strong>{{ minimaAprobatoria.toFixed(0) }}</strong>
          </p>
        </header>

        <TablaEquivalencias v-if="esCuantitativo" v-model="filas" :deshabilitado="bloqueado" />

        <table v-else class="niveles">
          <thead>
            <tr>
              <th scope="col">Nivel oficial</th>
              <th scope="col">Significado pedagógico MINEDU</th>
              <th scope="col">Condición</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="nivel in store.niveles" :key="nivel.id">
              <td>
                <span
                  class="tabla-equivalencias__nivel"
                  :class="`tabla-equivalencias__nivel--${nivel.nombre}`"
                >
                  {{ ETIQUETA_NIVEL[nivel.nombre] ?? nivel.nombre }}
                </span>
              </td>
              <td class="tabla-equivalencias__descripcion">
                {{ SIGNIFICADO_NIVEL_LOGRO[nivel.nombre] ?? nivel.descripcion }}
              </td>
              <td>
                <span
                  class="tabla-equivalencias__condicion"
                  :class="`tabla-equivalencias__condicion--${nivel.condicion}`"
                >
                  {{ ETIQUETA_CONDICION[nivel.condicion] }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <footer v-if="esCuantitativo" class="tarjeta__pie">
          <p v-if="erroresTabla.length === 0" class="validacion validacion--ok">
            <CircleCheck class="validacion__icono" aria-hidden="true" />
            Consistencia validada: la tabla cubre de 0.00 a 20.00 sin vacíos ni solapamientos.
          </p>
          <ul v-else class="validacion validacion--error" role="alert">
            <li v-for="error in erroresTabla" :key="error">{{ error }}</li>
          </ul>
          <button v-if="!bloqueado" type="button" class="enlace" @click="restablecerSugeridos">
            Restablecer valores sugeridos
          </button>
        </footer>
      </section>
      <aside v-if="!esCuantitativo" class="tarjeta-periodos">
        <header>
          <h3>Periodos académicos</h3>
          <span>{{ store.anioSeleccionado?.numPeriodos ?? 'BIMESTRE' }}</span>
        </header>
        <table>
          <thead>
            <tr>
              <th>Periodo académico</th>
              <th>Fecha inicio</th>
              <th>Fecha fin</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="periodo in periodosVista" :key="periodo.orden">
              <td>{{ nombrePeriodo }} {{ periodo.orden }}</td>
              <td>{{ formatearFechaPeriodo(periodo.fechaInicio) }}</td>
              <td>{{ formatearFechaPeriodo(periodo.fechaFin) }}</td>
            </tr>
          </tbody>
        </table>
        <p>Configura las fechas desde el Paso 2.</p>
      </aside>
    </div>

    <p v-if="store.niveles.length === 0" class="paso__error" role="alert">
      El catálogo de niveles de logro no está cargado en el sistema. Comuníquese con el
      administrador técnico.
    </p>

    <div class="acciones">
      <BaseBoton variante="secundario" :icono="ArrowLeft" @click="handleCancelar"
        >Cancelar</BaseBoton
      >
      <div class="acciones__derecha">
        <BaseBoton
          :icono="ArrowRight"
          posicion-icono="derecha"
          :deshabilitado="!puedeGuardar"
          @click="handleContinuar"
        >
          Continuar a Paso 2: Periodos académicos
        </BaseBoton>
      </div>
    </div>
  </section>
</template>

<style scoped>
th {
  padding: var(--espacio-sm) var(--espacio-md);
  color: var(--color-texto-secundario);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: left;
  text-transform: uppercase;
}

td {
  padding: var(--espacio-md);
  border-top: 1px solid var(--color-borde);
  vertical-align: middle;
}

.tabla-equivalencias {
  overflow-x: auto;
}

.tabla-equivalencias__nivel {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  font-weight: 600;
  white-space: nowrap;
}

.tabla-equivalencias__nivel--AD {
  background: #dcfce7;
  color: #15803d;
}

.tabla-equivalencias__nivel--A {
  background: #dbeafe;
  color: #1d4ed8;
}

.tabla-equivalencias__nivel--B {
  background: #fef3c7;
  color: #b45309;
}

.tabla-equivalencias__nivel--C {
  background: #fee2e2;
  color: #b91c1c;
}

.tabla-equivalencias__descripcion {
  min-width: 220px;
  color: var(--color-texto-secundario);
}

.tabla-equivalencias__condicion {
  font-weight: 600;
}

.tabla-equivalencias__condicion--APROBADO {
  color: var(--color-exito);
}

.tabla-equivalencias__condicion--APROBADO_REGULAR {
  color: #b45309;
}

.tabla-equivalencias__condicion--DESAPROBADO {
  color: var(--color-error);
}

.paso {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.paso__titulo {
  margin: 0;
  font-size: var(--texto-seccion);
}

.paso__subtitulo,
.paso__ayuda {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.paso__seccion {
  margin: 0;
  font-size: var(--texto-subtitulo);
}

.paso__error {
  margin: 0;
  color: var(--color-error);
  font-size: var(--texto-secundario);
}

.paso__detalles {
  margin: var(--espacio-xs) 0 0;
  padding-left: var(--espacio-lg);
}

.paso__minima {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  white-space: nowrap;
}

.opciones {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--espacio-md);
  margin: 0;
  padding: 0;
  border: 0;
}

.opcion {
  display: flex;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  cursor: pointer;
}

.opcion--elegida {
  border: 2px solid var(--color-primario);
  padding: calc(var(--espacio-lg) - 1px);
}

.opciones:disabled .opcion {
  cursor: not-allowed;
  opacity: 0.8;
}

.opcion__radio {
  flex: none;
  margin-top: 4px;
  accent-color: var(--color-primario);
}

.opcion__contenido {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.opcion__titulo {
  font-weight: 700;
}

.opcion__texto {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.opcion__etiqueta {
  align-self: flex-start;
  padding: 2px 10px;
  border-radius: var(--radio);
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.tarjeta {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.configuracion-secundaria {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--espacio-md);
}

.configuracion-secundaria--cualitativa {
  grid-template-columns: minmax(0, 1.25fr) minmax(320px, 0.9fr);
  align-items: start;
}

.tarjeta--cualitativa {
  padding-bottom: var(--espacio-sm);
}

.tarjeta--cualitativa .tarjeta__cabecera {
  padding: var(--espacio-md);
}

.tarjeta--cualitativa .niveles th,
.tarjeta--cualitativa .niveles td {
  padding: var(--espacio-sm);
}

.tarjeta-periodos {
  overflow-x: auto;
  padding: var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.tarjeta-periodos header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
  margin-bottom: var(--espacio-sm);
}

.tarjeta-periodos h3 {
  margin: 0;
  font-size: var(--texto-subtitulo);
}
.tarjeta-periodos header span {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.tarjeta-periodos table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--texto-pequeno);
}
.tarjeta-periodos th,
.tarjeta-periodos td {
  padding: var(--espacio-sm) 4px;
  border-bottom: 1px solid var(--color-borde);
  text-align: left;
  white-space: nowrap;
}
.tarjeta-periodos th {
  color: var(--color-texto-secundario);
}
.tarjeta-periodos p {
  margin: var(--espacio-sm) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.tarjeta__cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
}

.tarjeta__pie {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
}

.validacion {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  margin: 0;
  font-size: var(--texto-secundario);
}

.validacion--ok {
  color: var(--color-exito);
}

.validacion--error {
  margin: 0;
  padding-left: var(--espacio-lg);
  color: var(--color-error);
}

.validacion__icono {
  width: 16px;
  height: 16px;
}

.enlace {
  border: 0;
  background: none;
  color: var(--color-primario);
  font-family: inherit;
  font-size: var(--texto-secundario);
  text-decoration: underline;
  cursor: pointer;
  white-space: nowrap;
}

.niveles {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--texto-secundario);
}

.niveles th,
.niveles td {
  padding: var(--espacio-md);
  text-align: left;
}

.acciones {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding-top: var(--espacio-md);
}

.acciones__derecha {
  display: flex;
  gap: var(--espacio-md);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

@media (max-width: 720px) {
  .opciones {
    grid-template-columns: 1fr;
  }

  .acciones {
    flex-direction: column;
    align-items: stretch;
  }

  .acciones__derecha {
    flex-direction: column;
  }

  .configuracion-secundaria--cualitativa {
    grid-template-columns: 1fr;
  }
}
</style>
