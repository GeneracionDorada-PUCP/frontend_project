<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Download, RefreshCw, Search } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import type { SeccionVacantes } from '@/modules/matricula/types/Matricula';
import { formatearFecha, formatearSoles } from '@/modules/matricula/utils/formato';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type {
  AnioFinanciero,
  FiltroReportePagos,
  ReportePagos,
} from '@/modules/financiero/types/PagosAdmin';
import { ETIQUETA_TIPO_PAGO } from '@/modules/financiero/utils/cobros';
import {
  descargarArchivo,
  ETIQUETA_SITUACION_FINANCIERA,
  TONO_SITUACION_FINANCIERA,
} from '@/modules/financiero/utils/pagosAdmin';

interface Props {
  anios: AnioFinanciero[];
  anioInicialId: string;
}

const props = defineProps<Props>();

const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

/** Espera antes de buscar mientras se escribe, para no consultar en cada tecla. */
const ESPERA_BUSQUEDA_MS = 350;

const reporte = ref<ReportePagos | null>(null);
const secciones = ref<SeccionVacantes[]>([]);
const cargando = ref(false);
const exportando = ref(false);
const filtro = ref<Required<FiltroReportePagos>>({
  anioEscolarId: props.anioInicialId,
  gradoId: '',
  seccionId: '',
  tipoPago: '',
  estado: '',
  buscar: '',
  fechaDesde: '',
  fechaHasta: '',
});

const opcionesAnio = computed<OpcionSeleccion[]>(() =>
  props.anios.map((a) => ({ valor: a.id, texto: `Año escolar ${a.anio}` })),
);

const opcionesGrado = computed<OpcionSeleccion[]>(() => {
  const grados = new Map(secciones.value.map((s) => [s.gradoId, s.gradoNombre]));
  return [
    { valor: '', texto: 'Todos los grados' },
    ...[...grados].map(([valor, texto]) => ({ valor, texto })),
  ];
});

const opcionesSeccion = computed<OpcionSeleccion[]>(() => [
  { valor: '', texto: 'Todas las secciones' },
  ...secciones.value
    .filter((s) => !filtro.value.gradoId || s.gradoId === filtro.value.gradoId)
    .map((s) => ({ valor: s.id, texto: `${s.gradoNombre} — ${s.nombre}` })),
]);

const OPCIONES_TIPO: OpcionSeleccion[] = [
  { valor: '', texto: 'Pensiones, matrícula y actividades' },
  { valor: 'PENSION', texto: ETIQUETA_TIPO_PAGO.PENSION },
  { valor: 'MATRICULA', texto: ETIQUETA_TIPO_PAGO.MATRICULA },
  { valor: 'COBRO_ADICIONAL', texto: ETIQUETA_TIPO_PAGO.COBRO_ADICIONAL },
];

const OPCIONES_ESTADO: OpcionSeleccion[] = [
  { valor: '', texto: 'Todos los estados' },
  { valor: 'PAGADO', texto: 'Pagado' },
  { valor: 'PENDIENTE', texto: 'Pendiente (en plazo)' },
  { valor: 'VENCIDO', texto: 'Vencido' },
  { valor: 'NO_PARTICIPANTE', texto: 'No participa (actividades)' },
];

const errorFechas = computed(() =>
  filtro.value.fechaDesde &&
  filtro.value.fechaHasta &&
  filtro.value.fechaDesde > filtro.value.fechaHasta
    ? 'La fecha "desde" no puede ser posterior a la fecha "hasta".'
    : undefined,
);

async function cargarSecciones(): Promise<void> {
  secciones.value = filtro.value.anioEscolarId
    ? await pagosStore.listarSecciones(filtro.value.anioEscolarId)
    : [];
}

async function cargarReporte(): Promise<void> {
  if (errorFechas.value) {
    return;
  }
  limpiarError();
  cargando.value = true;
  try {
    reporte.value = await pagosStore.generarReporte(filtro.value);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

async function handleExportar(): Promise<void> {
  exportando.value = true;
  limpiarError();
  try {
    const archivo = await pagosStore.exportarReporte(filtro.value);
    descargarArchivo(archivo, `reporte-pagos-${reporte.value?.anio ?? ''}.xlsx`);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    exportando.value = false;
  }
}

function handleVerDetalle(matriculaId: string): void {
  void router.push({ name: 'director-pagos-estudiante', params: { matriculaId } });
}

function handleLimpiarFiltros(): void {
  filtro.value = {
    ...filtro.value,
    gradoId: '',
    seccionId: '',
    tipoPago: '',
    estado: '',
    buscar: '',
    fechaDesde: '',
    fechaHasta: '',
  };
}

watch(
  () => filtro.value.anioEscolarId,
  async () => {
    filtro.value.gradoId = '';
    filtro.value.seccionId = '';
    await cargarSecciones().catch(manejarError);
  },
);
watch(
  () => filtro.value.gradoId,
  () => {
    filtro.value.seccionId = '';
  },
);
watch(
  () => [
    filtro.value.anioEscolarId,
    filtro.value.gradoId,
    filtro.value.seccionId,
    filtro.value.tipoPago,
    filtro.value.estado,
    filtro.value.fechaDesde,
    filtro.value.fechaHasta,
  ],
  () => void cargarReporte(),
);

let temporizador: ReturnType<typeof setTimeout> | undefined;
watch(
  () => filtro.value.buscar,
  () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => void cargarReporte(), ESPERA_BUSQUEDA_MS);
  },
);

onMounted(async () => {
  try {
    await cargarSecciones();
  } catch (error: unknown) {
    manejarError(error);
  }
  await cargarReporte();
});
</script>

<template>
  <div class="pagina">
    <section class="panel" aria-label="Filtros del reporte">
      <div class="filtros">
        <CampoSeleccion
          v-model="filtro.anioEscolarId"
          etiqueta="Año escolar"
          :opciones="opcionesAnio"
        />
        <CampoSeleccion v-model="filtro.gradoId" etiqueta="Grado" :opciones="opcionesGrado" />
        <CampoSeleccion v-model="filtro.seccionId" etiqueta="Sección" :opciones="opcionesSeccion" />
        <CampoSeleccion
          v-model="filtro.tipoPago"
          etiqueta="Tipo de cobro"
          :opciones="OPCIONES_TIPO"
        />
        <CampoSeleccion v-model="filtro.estado" etiqueta="Estado" :opciones="OPCIONES_ESTADO" />
        <BaseInput v-model="filtro.fechaDesde" tipo="date" etiqueta="Vence desde" />
        <BaseInput
          v-model="filtro.fechaHasta"
          tipo="date"
          etiqueta="Vence hasta"
          :error="errorFechas"
        />
        <BaseInput
          v-model="filtro.buscar"
          tipo="search"
          etiqueta="Estudiante"
          placeholder="Nombre, DNI o código"
        />
      </div>
      <div class="panel__encabezado">
        <p v-if="reporte" class="panel__nota">
          Montos calculados al {{ formatearFecha(reporte.fechaCorte) }}; la mora de las pensiones
          vencidas se actualiza a esa fecha.
        </p>
        <div class="pagina__acciones">
          <BaseBoton variante="secundario" :icono="RefreshCw" @click="handleLimpiarFiltros">
            Limpiar filtros
          </BaseBoton>
          <BaseBoton
            :icono="Download"
            :cargando="exportando"
            :deshabilitado="!reporte || reporte.resumen.cantidad === 0"
            @click="handleExportar"
          >
            Exportar a Excel
          </BaseBoton>
        </div>
      </div>
    </section>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando && !reporte" texto="Generando el reporte..." />

    <template v-if="reporte">
      <div class="indicadores">
        <article class="indicador indicador--exito">
          <h3 class="indicador__titulo">Recaudado</h3>
          <p class="indicador__valor">{{ formatearSoles(reporte.resumen.montoRecaudado) }}</p>
          <p class="indicador__detalle">{{ reporte.resumen.cantidadPagadas }} pagos registrados</p>
        </article>
        <article class="indicador indicador--advertencia">
          <h3 class="indicador__titulo">Pendiente en plazo</h3>
          <p class="indicador__valor">{{ formatearSoles(reporte.resumen.montoPendiente) }}</p>
          <p class="indicador__detalle">
            {{ reporte.resumen.cantidadPendientes }} obligaciones por vencer
          </p>
        </article>
        <article class="indicador indicador--error">
          <h3 class="indicador__titulo">Vencido</h3>
          <p class="indicador__valor">{{ formatearSoles(reporte.resumen.montoVencido) }}</p>
          <p class="indicador__detalle">
            {{ reporte.resumen.cantidadVencidas }} obligaciones vencidas (incluye mora)
          </p>
        </article>
        <article class="indicador">
          <h3 class="indicador__titulo">Mora</h3>
          <p class="indicador__valor">{{ formatearSoles(reporte.resumen.moraTotal) }}</p>
          <p class="indicador__detalle">
            Total emitido {{ formatearSoles(reporte.resumen.montoEmitido) }}
          </p>
        </article>
      </div>

      <section class="panel" aria-labelledby="titulo-por-tipo">
        <h2 id="titulo-por-tipo" class="panel__titulo">Por tipo de cobro</h2>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Tipo</th>
                <th scope="col" class="tabla__numero">Recaudado</th>
                <th scope="col" class="tabla__numero">Pendiente</th>
                <th scope="col" class="tabla__numero">Vencido</th>
                <th scope="col" class="tabla__numero">Mora</th>
                <th scope="col" class="tabla__numero">No participa</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="tipo in reporte.porTipo" :key="tipo.tipoPago">
                <td>{{ ETIQUETA_TIPO_PAGO[tipo.tipoPago] }}</td>
                <td class="tabla__numero">{{ formatearSoles(tipo.montoRecaudado) }}</td>
                <td class="tabla__numero">{{ formatearSoles(tipo.montoPendiente) }}</td>
                <td class="tabla__numero">{{ formatearSoles(tipo.montoVencido) }}</td>
                <td class="tabla__numero">{{ formatearSoles(tipo.moraTotal) }}</td>
                <td class="tabla__numero">{{ tipo.cantidadNoParticipantes }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="titulo-estudiantes">
        <header class="panel__encabezado">
          <h2 id="titulo-estudiantes" class="panel__titulo">Obligaciones por estudiante</h2>
          <span class="panel__nota">{{ reporte.estudiantes.length }} estudiantes</span>
        </header>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col">Grado y sección</th>
                <th scope="col" class="tabla__numero">Recaudado</th>
                <th scope="col" class="tabla__numero">Pendiente</th>
                <th scope="col" class="tabla__numero">Vencido</th>
                <th scope="col" class="tabla__numero">Mora</th>
                <th scope="col">Situación</th>
                <th scope="col"><span class="visualmente-oculto">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in reporte.estudiantes" :key="fila.matriculaId">
                <td>
                  {{ fila.estudiante }}
                  <span class="tabla__secundario">{{ fila.codigoEstudiante }}</span>
                </td>
                <td>{{ fila.grado }} — {{ fila.seccion }}</td>
                <td class="tabla__numero">{{ formatearSoles(fila.montoRecaudado) }}</td>
                <td class="tabla__numero">{{ formatearSoles(fila.montoPendiente) }}</td>
                <td class="tabla__numero">
                  {{ formatearSoles(fila.montoVencido) }}
                  <span v-if="fila.cantidadVencidas > 0" class="tabla__secundario">
                    {{ fila.cantidadVencidas }} cuota{{ fila.cantidadVencidas === 1 ? '' : 's' }}
                  </span>
                </td>
                <td class="tabla__numero">{{ formatearSoles(fila.moraTotal) }}</td>
                <td>
                  <span
                    class="pastilla"
                    :class="`pastilla--${TONO_SITUACION_FINANCIERA[fila.situacion]}`"
                  >
                    {{ ETIQUETA_SITUACION_FINANCIERA[fila.situacion] }}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    class="boton-tabla"
                    @click="handleVerDetalle(fila.matriculaId)"
                  >
                    <Search aria-hidden="true" /> Ver detalle
                  </button>
                </td>
              </tr>
              <tr v-if="reporte.estudiantes.length === 0">
                <td colspan="8" class="tabla__vacio">
                  No hay obligaciones que coincidan con los filtros.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
