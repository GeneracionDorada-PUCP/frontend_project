<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { CalendarOff, FileSpreadsheet, Info, LoaderCircle, Users } from '@lucide/vue';

import PestanasAsistencia from '@/modules/asistencia/components/PestanasAsistencia.vue';
import TablaReporteAsistencia from '@/modules/asistencia/components/TablaReporteAsistencia.vue';
import TarjetasResumenReporte from '@/modules/asistencia/components/TarjetasResumenReporte.vue';
import { useReporteAsistenciaStore } from '@/modules/asistencia/stores/reporteAsistenciaStore';
import { ID_PERIODO_ANIO } from '@/modules/asistencia/types/Asistencia';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

const store = useReporteAsistenciaStore();
const auth = useAuthStore();
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// La tienda sobrevive al cierre de sesión y a salir de la pantalla: su reporte solo se muestra cuando esta
// visita ya lo cargó, para no enseñar la sección de otro tutor mientras llega el actual.
const reporteCargado = ref(false);
// Una consulta fallida deja en la tienda el reporte anterior; con este aviso la pantalla no lo presenta como vigente.
const errorDeCarga = ref(false);

const reporte = computed(() => (reporteCargado.value ? store.reporte : null));
const seccion = computed(() =>
  reporte.value ? `${reporte.value.seccion.grado} ${reporte.value.seccion.nombre}` : '',
);
const anio = computed(() => reporte.value?.periodos[0]?.inicio.slice(0, 4) ?? '');
const hayAlumnos = computed(() => (reporte.value?.alumnos.length ?? 0) > 0);

const opciones = computed<OpcionSelect[]>(() => {
  if (!reporte.value || reporte.value.periodos.length === 0) {
    return [];
  }
  return [
    {
      valor: ID_PERIODO_ANIO,
      etiqueta: `Todo el año ${anio.value}`,
      // Sin ningún bimestre iniciado no hay nada que acumular y el servidor lo rechazaría.
      deshabilitado: !reporte.value.periodos.some((periodo) => periodo.seleccionable),
    },
    ...reporte.value.periodos.map((periodo) => ({
      valor: periodo.id,
      etiqueta: `Bimestre ${ROMANOS[periodo.orden - 1] ?? periodo.orden} - ${periodo.inicio.slice(0, 4)}`,
      deshabilitado: !periodo.seleccionable,
    })),
  ];
});

// Periodo que el tutor pidió y aún no está en pantalla (llegando o fallido). El desplegable lo muestra en
// seguida y es contra él que se compara una nueva elección: así se puede volver al periodo anterior mientras
// llega el otro y se puede reintentar el que falló.
const periodoPedido = ref<string | null>(null);
let ultimaPeticion = 0;

const periodoElegido = computed<ValorSelect>({
  get: () => periodoPedido.value ?? store.periodoElegidoId,
  set: (valor) => {
    if (typeof valor === 'string' && valor !== periodoElegido.value) {
      periodoPedido.value = valor;
      void cargar(valor);
    }
  },
});

/** `2026-10-29` como `29 de octubre de 2026`; se arma del texto para que la zona horaria no mueva el día. */
function fechaLarga(fecha: string): string {
  const [anioFecha, mes, dia] = fecha.split('-');
  return `${Number(dia)} de ${MESES[Number(mes) - 1] ?? ''} de ${anioFecha}`;
}

async function cargar(periodoId?: string): Promise<void> {
  ultimaPeticion += 1;
  const peticion = ultimaPeticion;
  limpiarError();
  errorDeCarga.value = false;
  try {
    await store.cargar(periodoId);
    reporteCargado.value = true;
    if (peticion === ultimaPeticion) {
      periodoPedido.value = null;
    }
  } catch (error) {
    errorDeCarga.value = true;
    manejarError(error);
  }
}

function handleReintentar(): void {
  void cargar(periodoPedido.value ?? undefined);
}

async function handleExportar(): Promise<void> {
  limpiarError();
  try {
    const { blob, nombreArchivo } = await store.exportar();
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast.exito('Reporte exportado correctamente');
  } catch (error) {
    manejarError(error);
  }
}

onMounted(() => cargar());
</script>

<template>
  <div class="reporte">
    <PageHeader
      titulo="Reporte de Inasistencias y Tardanzas"
      subtitulo="Consolidado oficial de incidencias acumuladas del aula asignada para el periodo lectivo."
      :migas="[{ etiqueta: 'Inicio', destino: { name: 'inicio' } }, { etiqueta: 'Asistencia' }]"
    >
      <template #acciones>
        <span class="reporte__solo-lectura">
          <Info aria-hidden="true" />
          Vista de solo lectura
        </span>
      </template>
    </PageHeader>

    <PestanasAsistencia />

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="reporte__alerta">
      {{ mensaje }}
    </BaseAlerta>
    <BaseBoton
      v-if="errorDeCarga && !store.cargando"
      variante="secundario"
      class="reporte__reintentar"
      @click="handleReintentar"
    >
      Reintentar
    </BaseBoton>

    <div v-if="store.cargando && !reporte" class="reporte__cargando" role="status">
      <LoaderCircle class="reporte__giro" aria-hidden="true" />
      <p>Cargando reporte…</p>
    </div>

    <template v-if="reporte">
      <section class="reporte__barra" aria-label="Opciones del reporte">
        <div class="reporte__campo">
          <span class="reporte__etiqueta">Sección</span>
          <span class="reporte__valor">
            <Users aria-hidden="true" />
            {{ seccion }}
          </span>
        </div>
        <BaseSelect
          v-model="periodoElegido"
          etiqueta="Periodo"
          :opciones="opciones"
          :deshabilitado="store.exportando"
        />
        <BaseBoton
          class="reporte__exportar"
          variante="secundario"
          :icono="FileSpreadsheet"
          :deshabilitado="!store.hayDatos || store.cargando || errorDeCarga"
          :cargando="store.exportando"
          @click="handleExportar"
        >
          Exportar a Excel
        </BaseBoton>
      </section>

      <!-- Con un reporte ya en pantalla, el cambio de periodo lo deja atenuado y avisa que llega otro. -->
      <div
        v-if="store.cargando"
        class="reporte__cargando reporte__cargando--compacto"
        role="status"
      >
        <LoaderCircle class="reporte__giro" aria-hidden="true" />
        <p>Cargando reporte…</p>
      </div>

      <div
        class="reporte__contenido"
        :class="{ 'reporte__contenido--cargando': store.cargando }"
        :aria-busy="store.cargando ? 'true' : undefined"
      >
        <template v-if="!errorDeCarga">
          <BaseEstadoVacio
            v-if="!store.hayDatos"
            :icono="CalendarOff"
            mensaje="Aún no hay periodos con datos"
            descripcion="El reporte estará disponible cuando empiece el primer periodo del año escolar."
          />
          <BaseEstadoVacio
            v-else-if="!hayAlumnos"
            :icono="Users"
            mensaje="La sección no tiene alumnos con matrícula confirmada."
          />
          <template v-else>
            <TarjetasResumenReporte :resumen="reporte.resumen" />
            <TablaReporteAsistencia :alumnos="reporte.alumnos" />
            <p class="reporte__pie">
              <span>
                Sección: {{ seccion }}
                <template v-if="auth.nombreCompleto"> — Tutor a cargo: {{ auth.nombreCompleto }}</template>
              </span>
              <span v-if="reporte.fechaCorte">
                Datos actualizados al {{ fechaLarga(reporte.fechaCorte) }}
              </span>
            </p>
          </template>
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.reporte__alerta {
  margin-bottom: var(--espacio-lg);
}

.reporte__reintentar {
  margin-bottom: var(--espacio-lg);
}

.reporte__solo-lectura {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-xs) var(--espacio-md);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.reporte__solo-lectura svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.reporte__barra {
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

/* Mismo aspecto que un campo con etiqueta (como el selector de periodo), pero de solo lectura. */
.reporte__campo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.reporte__etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 500;
  line-height: 1.5;
  color: var(--color-texto);
}

.reporte__valor {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  font-size: var(--texto-normal);
  color: var(--color-texto);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.reporte__valor svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-texto-secundario);
}

.reporte__exportar {
  margin-left: auto;
}

.reporte__cargando {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}

.reporte__giro {
  width: 40px;
  height: 40px;
  color: var(--color-primario);
  animation: reporte-giro 1s linear infinite;
}

/* Variante en fila y de poca altura: avisa la carga mientras el reporte anterior sigue a la vista. */
.reporte__cargando--compacto {
  flex-direction: row;
  justify-content: center;
  padding: var(--espacio-md) var(--espacio-lg);
  margin-bottom: var(--espacio-lg);
}

.reporte__cargando--compacto .reporte__giro {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.reporte__contenido--cargando {
  opacity: 0.5;
  transition: opacity 0.15s;
}

.reporte__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  justify-content: space-between;
  padding: var(--espacio-md) var(--espacio-lg);
  margin: var(--espacio-lg) 0 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

@keyframes reporte-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .reporte__giro {
    animation-duration: 3s;
  }
}

@media (max-width: 599px) {
  .reporte__exportar {
    width: 100%;
    margin-left: 0;
  }
}
</style>
