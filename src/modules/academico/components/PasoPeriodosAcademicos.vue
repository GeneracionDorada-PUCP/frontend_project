<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ArrowLeft, ArrowRight, Pencil, Check } from '@lucide/vue';
import type { PeriodoAcademicoConfiguracion } from '@/modules/academico/types/PeriodosAcademicos';
import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import {
  cantidadPeriodos,
  crearPeriodosSugeridos,
  formatearFechaPeriodo,
  type ModalidadPeriodo,
} from '@/modules/academico/utils/periodosAcademicos';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const props = withDefaults(
  defineProps<{
    anioEscolarId: string;
    anio: number;
    fechaInicio: string;
    fechaFin: string;
    modalidad: ModalidadPeriodo;
    soloLectura?: boolean;
  }>(),
  { soloLectura: false },
);
const emit = defineEmits<{ anterior: []; siguiente: [] }>();
const configuracionStore = useConfiguracionAcademicaStore();
const { mensaje, tipoAlerta, limpiarError } = useErrorApi();
const periodos = ref<PeriodoAcademicoConfiguracion[]>([]);
const editando = ref<number | null>(null);
const nombres = computed(
  () => ({ BIMESTRE: 'Bimestre', TRIMESTRE: 'Trimestre', SEMESTRE: 'Semestre' })[props.modalidad],
);
const cantidad = computed(() => cantidadPeriodos(props.modalidad));
const fechasValidas = computed(() => {
  const inicioAnio = dateOnly(props.fechaInicio);
  const finAnio = dateOnly(props.fechaFin);
  return (
    periodos.value.length === cantidad.value &&
    periodos.value.every((periodo, i) => {
      const inicio = dateOnly(periodo.fechaInicio);
      const fin = dateOnly(periodo.fechaFin);
      const anterior = i > 0 ? periodos.value[i - 1] : undefined;
      return (
        Number.isFinite(inicio.getTime()) &&
        Number.isFinite(fin.getTime()) &&
        inicio < fin &&
        inicio >= inicioAnio &&
        fin <= finAnio &&
        (i === 0 || (anterior !== undefined && inicio > dateOnly(anterior.fechaFin)))
      );
    })
  );
});
const etiquetaValidacion = computed(() =>
  !fechasValidas.value
    ? 'Revisa las fechas: deben estar dentro del año escolar, respetar el orden y no superponerse.'
    : 'Validación de consistencia: el término es posterior al inicio, los periodos están dentro del año escolar y no se superponen.',
);

function dateOnly(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00`);
}
function estadoPeriodo(periodo: PeriodoAcademicoConfiguracion): string {
  if (periodo.estado === 'ABIERTO') {
    return 'En curso';
  }
  if (periodo.estado === 'CERRADO') {
    return 'Finalizado';
  }
  if (periodo.estado === 'POR_ABRIR') {
    return 'Programado';
  }

  // Solo aplica a periodos nuevos aún no persistidos en la BD.
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const inicio = dateOnly(periodo.fechaInicio);
  const fin = dateOnly(periodo.fechaFin);
  if (hoy < inicio) {
    return 'Programado';
  }
  if (hoy <= fin) {
    return 'En curso';
  }
  return 'Finalizado';
}
function cargarDesdeStore(): void {
  const borrador = configuracionStore.borradoresPeriodosPorAnio[props.anioEscolarId];
  const existentes = configuracionStore.periodosPorAnio[props.anioEscolarId] ?? [];
  periodos.value = borrador
    ? borrador.map((periodo) => ({ ...periodo }))
    : existentes.length === cantidad.value
      ? existentes.map(({ orden, fechaInicio, fechaFin }) => ({
          orden,
          fechaInicio: fechaInicio.slice(0, 10),
          fechaFin: fechaFin.slice(0, 10),
          estado: existentes.find((periodo) => periodo.orden === orden)?.estado,
        }))
      : props.soloLectura
        ? []
        : crearPeriodosSugeridos(props.fechaInicio, props.fechaFin, props.modalidad);
}
function continuar(): void {
  limpiarError();
  if (!fechasValidas.value) {
    return;
  }
  configuracionStore.guardarBorradorPeriodos(props.anioEscolarId, periodos.value);
  editando.value = null;
  emit('siguiente');
}
watch(
  periodos,
  (borrador) => configuracionStore.guardarBorradorPeriodos(props.anioEscolarId, borrador),
  { deep: true },
);
onMounted(cargarDesdeStore);
</script>

<template>
  <section class="paso-periodos">
    <div class="panel">
      <header class="panel__cabecera">
        <h2>Periodos académicos ({{ cantidad }} {{ nombres }}{{ cantidad > 1 ? 's' : '' }})</h2>
        <span>Los intervalos respetan semanas de descanso escolar</span>
      </header>
      <div class="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th>Periodo académico</th>
              <th>Fecha inicio</th>
              <th>Fecha fin</th>
              <th>Estado</th>
              <th v-if="!soloLectura">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="periodo in periodos" :key="periodo.orden">
              <th>{{ nombres }} {{ periodo.orden }}</th>
              <td>
                <input
                  v-if="editando === periodo.orden && !soloLectura"
                  v-model="periodo.fechaInicio"
                  type="date"
                  :aria-label="`Inicio ${nombres} ${periodo.orden}`"
                /><span v-else>{{ formatearFechaPeriodo(periodo.fechaInicio) }}</span>
              </td>
              <td>
                <input
                  v-if="editando === periodo.orden && !soloLectura"
                  v-model="periodo.fechaFin"
                  type="date"
                  :aria-label="`Fin ${nombres} ${periodo.orden}`"
                /><span v-else>{{ formatearFechaPeriodo(periodo.fechaFin) }}</span>
              </td>
              <td>
                <span
                  class="estado"
                  :class="`estado--${estadoPeriodo(periodo).toLowerCase().replace(' ', '-')}`"
                  >{{ estadoPeriodo(periodo) }}</span
                >
              </td>
              <td v-if="!soloLectura">
                <button
                  type="button"
                  class="editar"
                  :class="{ 'editar-listo': editando === periodo.orden }"
                  @click="editando = editando === periodo.orden ? null : periodo.orden"
                >
                  <Check v-if="editando === periodo.orden" :size="15" />
                  <Pencil v-else :size="15" />
                  {{ editando === periodo.orden ? 'Listo' : 'Editar' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <BaseAlerta :tipo="fechasValidas ? 'info' : 'advertencia'">{{
        etiquetaValidacion
      }}</BaseAlerta>
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    </div>
    <footer class="acciones">
      <BaseBoton variante="secundario" :icono="ArrowLeft" @click="emit('anterior')"
        >Atrás</BaseBoton
      >
      <BaseBoton
        v-if="!soloLectura"
        :icono="ArrowRight"
        posicion-icono="derecha"
        :deshabilitado="!fechasValidas"
        @click="continuar"
        >Continuar</BaseBoton
      >
      <BaseBoton v-else :icono="ArrowRight" posicion-icono="derecha" @click="emit('siguiente')"
        >Continuar</BaseBoton
      >
    </footer>
  </section>
</template>

<style scoped>
.paso-periodos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}
.panel {
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}
.panel__cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: var(--espacio-md);
}
.panel__cabecera h2 {
  margin: 0;
  font-size: var(--texto-subtitulo);
}
.panel__cabecera span {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  margin-bottom: var(--espacio-md);
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--texto-secundario);
}
thead {
  background: #f7f9fc;
}
th,
td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-borde);
}
tbody tr:nth-child(even) {
  background: #f7f9fc;
}
tbody tr:last-child > * {
  border-bottom: 0;
}
tbody th {
  font-weight: 600;
}
input[type='date'] {
  padding: 6px 8px;
  border: 1px solid var(--color-campo-borde);
  border-radius: 6px;
  font: inherit;
  color: var(--color-texto);
}
.estado {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 20px;
  background: #e0f2fe;
  color: #0369a1;
  font-size: 11px;
}
.estado--en-curso {
  background: #dcfce7;
  color: #15803d;
}
.estado--finalizado {
  background: #e5e7eb;
  color: #475569;
}
.editar {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: none;
  color: var(--color-primario);
  font: inherit;
  cursor: pointer;
}
.editar-listo {
  color: #16a34a;
}
.acciones,
.acciones__derecha {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
}
.acciones__derecha {
  margin-left: auto;
}
@media (max-width: 700px) {
  .panel__cabecera,
  .acciones {
    align-items: flex-start;
    flex-direction: column;
  }
  .acciones__derecha {
    margin-left: 0;
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
