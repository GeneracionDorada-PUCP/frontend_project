<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CalendarDays, CalendarX, FilterX, LoaderCircle, RefreshCw } from '@lucide/vue';

import { opcionesDeAnios } from '@/modules/estructura-escolar/utils/estadoAnio';
import {
  useArmadoHorarioStore,
  type FiltroEstadoHorario,
} from '@/modules/horarios/stores/armadoHorarioStore';
import type { EstadoHorario } from '@/modules/horarios/types/Horario';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePaginacion } from '@/shared/composables/usePaginacion';
import { useRefrescoPeriodico } from '@/shared/composables/useRefrescoPeriodico';

/** Valor de la opción que deja un filtro sin restringir (todos los grados o todas las secciones). */
const SIN_FILTRO = '';

const route = useRoute();
const router = useRouter();
const store = useArmadoHorarioStore();
// La lista llega completa y filtrada; se pagina aquí para no mostrar todas las secciones de golpe.
const {
  pagina,
  total: totalSecciones,
  tamanoPagina,
  elementosPagina: seccionesPagina,
  reiniciar: reiniciarPaginacion,
} = usePaginacion(() => store.resultados);
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// Dejar un filtro sin restringir ("Todos") es una elección: el selector debe mostrarla rellenada y
// no volver a "-- Seleccionar --", que queda para el campo que aún no se tocó.
const gradoTodos = ref(false);
const seccionTodas = ref(false);

const opcionesAnio = computed<OpcionSelect[]>(() => opcionesDeAnios(store.anios));

const opcionesGrado = computed<OpcionSelect[]>(() => [
  { valor: SIN_FILTRO, etiqueta: 'Todos los grados' },
  ...store.grados.map((grado) => ({ valor: grado.id, etiqueta: grado.nombre })),
]);

// Las secciones A, B… se repiten en cada grado: se ofrece cada nombre una sola vez.
const opcionesSeccion = computed<OpcionSelect[]>(() => [
  { valor: SIN_FILTRO, etiqueta: 'Todas las secciones' },
  ...store.nombresSecciones.map((nombre) => ({ valor: nombre, etiqueta: `Sección ${nombre}` })),
]);

const opcionesEstado: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos los estados' },
  { valor: 'PUBLICADO', etiqueta: 'Aprobado' },
  { valor: 'BORRADOR', etiqueta: 'Borrador' },
  { valor: 'SIN_HORARIO', etiqueta: 'Sin horario' },
];

/** Las cargas al servidor (abrir, elegir un año nuevo, «Actualizar») muestran su error; el resto se filtra en memoria. */
async function conAviso(accion: () => Promise<void>): Promise<void> {
  limpiarError();
  try {
    await accion();
  } catch (error) {
    manejarError(error);
  }
}

const anioElegido = computed<ValorSelect>({
  get: () => store.anioSeleccionadoId,
  set: (id) => {
    if (typeof id === 'string' && id !== store.anioSeleccionadoId) {
      void conAviso(() => store.seleccionarAnio(id));
    }
  },
});

const gradoElegido = computed<ValorSelect>({
  get: () => store.gradoFiltroId ?? (gradoTodos.value ? SIN_FILTRO : null),
  set: (id) => {
    const nuevo = typeof id === 'string' && id !== SIN_FILTRO ? id : null;
    gradoTodos.value = nuevo === null;
    if (nuevo !== store.gradoFiltroId) {
      store.seleccionarGrado(nuevo);
    }
  },
});

const seccionElegida = computed<ValorSelect>({
  get: () => store.seccionFiltroNombre ?? (seccionTodas.value ? SIN_FILTRO : null),
  set: (nombre) => {
    const nueva = typeof nombre === 'string' && nombre !== SIN_FILTRO ? nombre : null;
    seccionTodas.value = nueva === null;
    store.seleccionarSeccion(nueva);
  },
});

const estadoElegido = computed<ValorSelect>({
  get: () => store.estadoFiltro,
  set: (estado) => {
    if (typeof estado === 'string' && estado !== store.estadoFiltro) {
      store.seleccionarEstado(estado as FiltroEstadoHorario);
    }
  },
});

/** «Actualizar»: vuelve a pedir años, grados y las secciones del año elegido sin perder los filtros. */
async function actualizar(): Promise<void> {
  await conAviso(() => store.actualizar());
  marcarActualizado();
}

/** «Limpiar filtros»: los selectores vuelven a mostrarse como al abrir la pantalla. */
async function limpiarFiltros(): Promise<void> {
  gradoTodos.value = false;
  seccionTodas.value = false;
  await conAviso(() => store.limpiarFiltros());
}

// Los registros se guardan en memoria: se muestran al instante al volver y esto los renueva solos, sin
// cargadores ni avisos, para traer lo que otras personas armaron o aprobaron.
const { marcarActualizado } = useRefrescoPeriodico(() => store.actualizar({ silencioso: true }));

// Al cambiar el año o el grado, las secciones ofrecidas son otras: la elección anterior ya no vale.
watch(
  () => [store.anioSeleccionadoId, store.gradoFiltroId],
  () => {
    seccionTodas.value = false;
  },
);

/** Cómo se muestra el estado del horario de una sección en la lista. */
function badgeDe(estado: EstadoHorario | null): { estado: EstadoBadge; etiqueta: string } {
  if (estado === 'PUBLICADO') {
    return { estado: 'activo', etiqueta: 'Aprobado' };
  }
  if (estado === 'BORRADOR') {
    return { estado: 'pendiente', etiqueta: 'Borrador' };
  }
  return { estado: 'inactivo', etiqueta: 'Sin horario' };
}

function textoAccion(estado: EstadoHorario | null): string {
  if (estado === null) {
    return 'Armar horario';
  }
  return estado === 'BORRADOR' ? 'Continuar armado' : 'Ver horario';
}

// Cada cambio de filtro actualiza la lista: la paginación vuelve a la primera página.
watch(
  () => [store.anioSeleccionadoId, store.gradoFiltroId, store.seccionFiltroNombre, store.estadoFiltro],
  reiniciarPaginacion,
);

function handleAbrir(seccionId: string): void {
  void router.push({ name: 'admin-horario-seccion', params: { seccionId } });
}

onMounted(async () => {
  try {
    const preferido = typeof route.query.anio === 'string' ? route.query.anio : undefined;
    await store.inicializar(preferido);
  } catch (error) {
    manejarError(error);
    return;
  }
  // Los filtros y las secciones se conservan al volver desde un horario. Si en él pudo cambiar un
  // estado, se actualizan los resultados en segundo plano, sin esperar ni tapar la tabla.
  void store.actualizarResultados();
});
</script>

<template>
  <div class="secciones">
    <PageHeader
      titulo="Horario Escolar Semanal"
      subtitulo="Planificación académica por sección y asignación de bloques horarios."
    />

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="secciones__alerta">
      {{ mensaje }}
    </BaseAlerta>

    <div class="secciones__filtros" role="search">
      <BaseSelect
        v-model="anioElegido"
        :opciones="opcionesAnio"
        etiqueta="Año escolar"
        obligatorio
        placeholder="Seleccionar año"
        :deshabilitado="store.anios.length === 0"
      />
      <BaseSelect
        v-model="gradoElegido"
        :opciones="opcionesGrado"
        etiqueta="Grado"
        placeholder="-- Seleccionar --"
      />
      <BaseSelect
        v-model="seccionElegida"
        :opciones="opcionesSeccion"
        etiqueta="Sección"
        placeholder="-- Seleccionar --"
        :cargando="store.cargandoSecciones"
        :deshabilitado="store.secciones.length === 0"
      />
      <BaseSelect v-model="estadoElegido" :opciones="opcionesEstado" etiqueta="Estado" />
      <div class="secciones__acciones">
        <BaseBoton
          variante="secundario"
          :icono="FilterX"
          :deshabilitado="!store.hayFiltros"
          @click="limpiarFiltros"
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

    <!-- Solo la primera consulta tapa la lista: después las filas se quedan y se actualizan. -->
    <div
      v-if="store.cargandoSecciones || store.actualizando"
      class="secciones__cargando"
      role="status"
    >
      <LoaderCircle class="secciones__giro" aria-hidden="true" />
      <p>{{ store.actualizando ? 'Actualizando secciones…' : 'Cargando secciones…' }}</p>
    </div>

    <BaseEstadoVacio
      v-else-if="store.anioSeleccionadoId === null"
      :icono="CalendarDays"
      mensaje="No se ha seleccionado ningún horario"
      descripcion="Seleccione el año escolar para ver las secciones y consultar o editar su grilla horaria."
    />

    <BaseEstadoVacio
      v-else-if="store.resultados.length === 0"
      :icono="CalendarX"
      mensaje="No hay secciones para los filtros elegidos."
    />

    <div v-else class="secciones__panel">
      <div class="secciones__tabla-contenedor">
        <table class="secciones__tabla">
          <thead>
            <tr>
              <th scope="col">Sección</th>
              <th scope="col">Aforo</th>
              <th scope="col">Horario</th>
              <th scope="col" class="secciones__columna-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in seccionesPagina" :key="fila.seccion.id">
              <td>{{ fila.seccion.gradoNombre }} · Sección {{ fila.seccion.nombre }}</td>
              <td>{{ fila.seccion.aforo }}</td>
              <td><BaseBadgeEstado v-bind="badgeDe(fila.estadoHorario)" /></td>
              <td class="secciones__columna-acciones">
                <BaseBoton
                  :variante="fila.estadoHorario === null ? 'primario' : 'secundario'"
                  @click="handleAbrir(fila.seccion.id)"
                >
                  {{ textoAccion(fila.estadoHorario) }}
                </BaseBoton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="secciones__pie-paginacion">
        <BasePaginacion
          v-model:pagina="pagina"
          :total="totalSecciones"
          :tamano-pagina="tamanoPagina"
          nombre="secciones"
        />
      </footer>
    </div>
  </div>
</template>

<style scoped>
.secciones__alerta {
  margin-bottom: var(--espacio-lg);
}

.secciones__acciones {
  display: flex;
  grid-column: 1 / -1;
  gap: var(--espacio-md);
  justify-content: flex-end;
}

.secciones__filtros {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--espacio-lg);
  align-items: start;
  padding: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

@media (max-width: 899px) {
  .secciones__filtros {
    grid-template-columns: minmax(0, 1fr);
  }

  .secciones__acciones {
    grid-column: 1;
  }
}

.secciones__cargando {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}

.secciones__giro {
  width: 40px;
  height: 40px;
  color: var(--color-primario);
  animation: secciones-giro 1s linear infinite;
}

@keyframes secciones-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .secciones__giro {
    animation-duration: 3s;
  }
}

.secciones__panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.secciones__tabla-contenedor {
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
}

.secciones__pie-paginacion {
  padding: var(--espaciado-lg) var(--espacio-lg);
  border-top: 1px solid var(--color-borde-suave);
}

.secciones__tabla {
  width: 100%;
  font-size: var(--texto-normal);
  color: var(--color-texto);
  border-collapse: collapse;
}

.secciones__tabla th,
.secciones__tabla td {
  height: var(--alto-fila-tabla, 56px);
  padding: var(--espacio-sm) var(--espacio-lg);
  text-align: left;
  border-bottom: 1px solid var(--color-borde-suave);
}

.secciones__tabla th {
  height: 48px;
  font-size: var(--texto-secundario);
  font-weight: 600;
  color: var(--color-texto-secundario);
  background-color: transparent;
  border-bottom: 1px solid var(--color-borde);
}

.secciones__tabla tbody tr:last-child td {
  border-bottom: none;
}

.secciones__tabla .secciones__columna-acciones {
  text-align: right;
}
</style>
