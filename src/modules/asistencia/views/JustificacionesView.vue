<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  ClipboardCheck,
  FileCheck2,
  FilterX,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  SearchX,
} from '@lucide/vue';

import PestanasAsistencia from '@/modules/asistencia/components/PestanasAsistencia.vue';
import {
  useJustificacionesStore,
  type FiltroJustificacion,
  type FiltroTipoIncidencia,
} from '@/modules/asistencia/stores/justificacionesStore';
import type {
  IncidenciaJustificable,
  MotivoJustificacion,
} from '@/modules/asistencia/types/Asistencia';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BasePersona from '@/shared/components/data/BasePersona.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePaginacion } from '@/shared/composables/usePaginacion';
import { useRefrescoPeriodico } from '@/shared/composables/useRefrescoPeriodico';
import { useToast } from '@/shared/composables/useToast';
import { nombreCompleto } from '@/shared/utils/personas';

const motivos: { valor: MotivoJustificacion; etiqueta: string }[] = [
  { valor: 'ENFERMEDAD', etiqueta: 'Enfermedad' },
  { valor: 'CITA_MEDICA', etiqueta: 'Cita médica' },
  { valor: 'EMERGENCIA_FAMILIAR', etiqueta: 'Emergencia familiar' },
  { valor: 'FALLECIMIENTO_DE_FAMILIAR', etiqueta: 'Fallecimiento de un familiar' },
  { valor: 'PROBLEMA_DE_TRANSPORTE', etiqueta: 'Problema de transporte' },
  { valor: 'VIAJE_FAMILIAR', etiqueta: 'Viaje familiar' },
  { valor: 'OTRO', etiqueta: 'Otro' },
];
const opcionesMotivo = motivos as OpcionSelect[];

const opcionesTipo: OpcionSelect[] = [
  { valor: 'todas', etiqueta: 'Todas las incidencias' },
  { valor: 'AUSENTE', etiqueta: 'Inasistencias' },
  { valor: 'TARDANZA', etiqueta: 'Tardanzas' },
];

const opcionesJustificacion: OpcionSelect[] = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'SIN_JUSTIFICAR', etiqueta: 'Sin justificar' },
  { valor: 'JUSTIFICADAS', etiqueta: 'Justificadas' },
];

const store = useJustificacionesStore();
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// La lista llega completa y filtrada; se pagina aquí para no mostrar todas las incidencias de golpe.
const {
  pagina,
  total: totalIncidencias,
  tamanoPagina,
  elementosPagina: incidenciasPagina,
  reiniciar: reiniciarPaginacion,
} = usePaginacion(() => store.resultados);

const modalAbierto = ref(false);
const seleccionada = ref<IncidenciaJustificable | null>(null);
const motivo = ref<MotivoJustificacion | null>(null);

const tipoElegido = computed<ValorSelect>({
  get: () => store.tipo,
  set: (valor) => {
    if (typeof valor === 'string') {
      store.tipo = valor as FiltroTipoIncidencia;
    }
  },
});

const justificacionElegida = computed<ValorSelect>({
  get: () => store.justificacion,
  set: (valor) => {
    if (typeof valor === 'string') {
      store.justificacion = valor as FiltroJustificacion;
    }
  },
});

function fecha(fechaIso: string): string {
  return fechaIso.split('-').reverse().join('/');
}

/** «inasistencia» o «tardanza», para que los avisos y las ventanas digan de cuál se trata. */
function nombreDeLaIncidencia(item: IncidenciaJustificable): string {
  return item.estado === 'AUSENTE' ? 'inasistencia' : 'tardanza';
}

function etiquetaMotivo(value: MotivoJustificacion): string {
  return motivos.find((item) => item.valor === value)?.etiqueta ?? value;
}

function badgeIncidencia(item: IncidenciaJustificable): { estado: EstadoBadge; etiqueta: string } {
  return item.estado === 'AUSENTE'
    ? { estado: 'falta', etiqueta: 'Inasistencia' }
    : { estado: 'tardanza', etiqueta: 'Tardanza' };
}

/** «Actualizar»: vuelve a pedir la lista sin perder los filtros; un fallo se muestra en la alerta. */
async function actualizar(): Promise<void> {
  limpiarError();
  try {
    await store.actualizar();
    marcarActualizado();
  } catch (error) {
    manejarError(error);
  }
}

// Los registros se guardan en memoria: se muestran al instante al volver y esto los renueva solos, sin
// cargadores ni avisos, para traer lo que otras personas registraron.
const { marcarActualizado } = useRefrescoPeriodico(() => store.actualizar({ silencioso: true }));

// Cada cambio de filtro actualiza la lista: la paginación vuelve a la primera página.
watch(() => [store.desde, store.hasta, store.tipo, store.justificacion], reiniciarPaginacion);

function abrir(item: IncidenciaJustificable): void {
  seleccionada.value = item;
  motivo.value = item.justificacion?.motivo ?? null;
  modalAbierto.value = true;
}

async function guardar(): Promise<void> {
  const incidencia = seleccionada.value;
  if (!incidencia || !motivo.value) {
    return;
  }
  limpiarError();
  try {
    await store.guardar(incidencia, motivo.value);
    toast.exito(
      incidencia.justificacion
        ? `Justificación de la ${nombreDeLaIncidencia(incidencia)} actualizada correctamente`
        : incidencia.estado === 'AUSENTE'
          ? 'Inasistencia justificada correctamente'
          : 'Tardanza justificada correctamente',
    );
    modalAbierto.value = false;
  } catch (error) {
    // La ventana tapa la alerta de la pantalla: el error se avisa con un aviso que se ve por encima.
    manejarError(error);
    toast.error(mensaje.value);
    limpiarError();
  }
}

onMounted(async () => {
  try {
    await store.inicializar();
  } catch (error) {
    manejarError(error);
  }
});
</script>

<template>
  <div class="justificaciones">
    <PageHeader
      titulo="Justificaciones de asistencia"
      subtitulo="Registre o modifique el motivo de las inasistencias y tardanzas de su sección."
    />
    <PestanasAsistencia />

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="justificaciones__alerta">
      {{ mensaje }}
    </BaseAlerta>

    <div class="justificaciones__filtros" role="search">
      <BaseInput
        v-model="store.desde"
        tipo="date"
        etiqueta="Desde"
        :error="store.rangoInvertido ? '«Desde» no puede ser posterior a «Hasta».' : undefined"
      />
      <BaseInput v-model="store.hasta" tipo="date" etiqueta="Hasta" />
      <BaseSelect v-model="tipoElegido" :opciones="opcionesTipo" etiqueta="Incidencia" />
      <BaseSelect
        v-model="justificacionElegida"
        :opciones="opcionesJustificacion"
        etiqueta="Justificación"
      />
      <div class="justificaciones__acciones">
        <BaseBoton
          variante="secundario"
          :icono="FilterX"
          :deshabilitado="!store.hayFiltros"
          @click="store.limpiarFiltros"
        >
          Limpiar filtros
        </BaseBoton>
        <BaseBoton
          variante="secundario"
          :icono="RefreshCw"
          :cargando="store.actualizando"
          @click="actualizar"
        >
          Actualizar
        </BaseBoton>
      </div>
    </div>

    <div class="justificaciones__resumen">
      <div>
        <ClipboardCheck aria-hidden="true" />
        <span>{{ store.resumen.total }} incidencias registradas</span>
      </div>
      <span>{{ store.resumen.sinJustificar }} sin justificar</span>
    </div>

    <!-- Solo la primera consulta tapa la lista: después las filas se quedan y se actualizan. -->
    <div
      v-if="store.cargando || store.actualizando"
      class="justificaciones__cargando"
      role="status"
    >
      <LoaderCircle class="justificaciones__giro" aria-hidden="true" />
      <p>{{ store.actualizando ? 'Actualizando incidencias…' : 'Cargando incidencias…' }}</p>
    </div>

    <BaseEstadoVacio
      v-else-if="store.hayFiltros && store.resultados.length === 0"
      :icono="SearchX"
      mensaje="No hay incidencias para los filtros elegidos."
    />

    <BaseEstadoVacio
      v-else-if="store.resultados.length === 0"
      :icono="FileCheck2"
      mensaje="No hay inasistencias ni tardanzas registradas"
      descripcion="Las incidencias de su sección aparecerán aquí."
    />

    <div v-else class="justificaciones__panel">
      <div class="justificaciones__tabla-contenedor">
        <table class="justificaciones__tabla">
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Estudiante</th>
              <th scope="col">Incidencia</th>
              <th scope="col">Motivo</th>
              <th scope="col" class="justificaciones__columna-acciones">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in incidenciasPagina" :key="item.registroAsistenciaId">
              <td>{{ fecha(item.fecha) }}</td>
              <td>
                <BasePersona :persona="item" :subtitulo="`DNI ${item.dni}`" />
              </td>
              <td><BaseBadgeEstado v-bind="badgeIncidencia(item)" /></td>
              <td>
                <template v-if="item.justificacion">
                  {{ etiquetaMotivo(item.justificacion.motivo) }}
                  <small>
                    Registrada {{ fecha(item.justificacion.fecha) }} por
                    {{ item.justificacion.justificadaPor }}
                  </small>
                </template>
                <span v-else>Sin justificar</span>
              </td>
              <td class="justificaciones__columna-acciones">
                <BaseBoton
                  :variante="item.justificacion ? 'secundario' : 'primario'"
                  :icono="item.justificacion ? Pencil : Plus"
                  @click="abrir(item)"
                >
                  {{ item.justificacion ? 'Editar' : 'Justificar' }}
                </BaseBoton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="justificaciones__pie-paginacion">
        <BasePaginacion
          v-model:pagina="pagina"
          :total="totalIncidencias"
          :tamano-pagina="tamanoPagina"
          nombre="incidencias"
        />
      </footer>
    </div>

    <BaseModal
      v-model="modalAbierto"
      :titulo="
        seleccionada?.justificacion
          ? 'Editar justificación'
          : `Justificar ${seleccionada ? nombreDeLaIncidencia(seleccionada) : 'incidencia'}`
      "
    >
      <div v-if="seleccionada" class="justificaciones__formulario">
        <p>
          <strong>{{ nombreCompleto(seleccionada) }}</strong> · {{ fecha(seleccionada.fecha) }} ·
          {{ seleccionada.estado === 'AUSENTE' ? 'Inasistencia' : 'Tardanza' }}
        </p>
        <BaseSelect
          v-model="motivo"
          etiqueta="Motivo"
          :opciones="opcionesMotivo"
          obligatorio
          placeholder="Seleccione un motivo"
        />
        <small v-if="seleccionada.justificacion">
          Registrada {{ fecha(seleccionada.justificacion.fecha) }} por
          {{ seleccionada.justificacion.justificadaPor }}. Último cambio:
          {{ seleccionada.justificacion.fechaModificacion || '—' }}.
        </small>
      </div>
      <template #pie>
        <BaseBoton
          variante="secundario"
          :deshabilitado="store.guardando"
          @click="modalAbierto = false"
        >
          Cancelar
        </BaseBoton>
        <BaseBoton :deshabilitado="store.guardando || !motivo" @click="guardar">
          {{ store.guardando ? 'Guardando…' : 'Guardar justificación' }}
        </BaseBoton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.justificaciones {
  display: grid;
  gap: var(--espacio-lg);
}

.justificaciones__alerta {
  margin: 0;
}

.justificaciones__filtros {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--espacio-lg);
  align-items: start;
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.justificaciones__acciones {
  display: flex;
  grid-column: 1 / -1;
  gap: var(--espacio-md);
  justify-content: flex-end;
}

@media (max-width: 899px) {
  .justificaciones__filtros {
    grid-template-columns: minmax(0, 1fr);
  }

  .justificaciones__acciones {
    grid-column: 1;
  }
}

.justificaciones__resumen {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto);
  background-color: var(--color-primario-5);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.justificaciones__resumen div {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
}

.justificaciones__resumen svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-primario);
}

.justificaciones__cargando {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}

.justificaciones__giro {
  width: 40px;
  height: 40px;
  color: var(--color-primario);
  animation: justificaciones-giro 1s linear infinite;
}

@keyframes justificaciones-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .justificaciones__giro {
    animation-duration: 3s;
  }
}

.justificaciones__panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.justificaciones__tabla-contenedor {
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
}

.justificaciones__pie-paginacion {
  padding: var(--espaciado-lg) var(--espacio-lg);
  border-top: 1px solid var(--color-borde-suave);
}

.justificaciones__tabla {
  width: 100%;
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  border-collapse: collapse;
}

.justificaciones__tabla th,
.justificaciones__tabla td {
  height: var(--alto-fila-persona, 64px);
  padding: var(--espacio-sm) var(--espacio-lg);
  text-align: left;
  border-bottom: 1px solid var(--color-borde-suave);
}

.justificaciones__tabla th {
  height: 48px;
  font-size: var(--texto-secundario);
  font-weight: 600;
  color: var(--color-texto-secundario);
  background-color: transparent;
  border-bottom: 1px solid var(--color-borde);
}

.justificaciones__tabla tbody tr:last-child td {
  border-bottom: none;
}

.justificaciones__tabla .justificaciones__columna-acciones {
  text-align: right;
}

.justificaciones__tabla small {
  display: block;
  margin-top: 3px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.justificaciones__formulario {
  display: grid;
  gap: var(--espacio-lg);
}

.justificaciones__formulario p {
  margin: 0;
}
</style>
