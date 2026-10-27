<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CalendarDays, CalendarX, LoaderCircle, Search } from '@lucide/vue';

import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { EstadoHorario } from '@/modules/horarios/types/Horario';
import type { EstadoAnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { InsigniaOpcion, OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePaginacion } from '@/shared/composables/usePaginacion';
import { usePermisos } from '@/shared/composables/usePermisos';

/** Cómo se rotula cada estado de un año escolar junto a su opción en la lista. */
const INSIGNIA_ANIO: Record<EstadoAnioEscolar, InsigniaOpcion> = {
  ACTIVO: { estado: 'activo', etiqueta: 'Vigente' },
  POR_ABRIR: { estado: 'pendiente', etiqueta: 'En planificación' },
  CERRADO: { estado: 'inactivo', etiqueta: 'Cerrado' },
};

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
const puedeArmar = usePermisos(['Administrador']);

const errorAnio = ref('');
// Dejar un filtro sin restringir ("Todos") es una elección: el selector debe mostrarla rellenada y
// no volver a "-- Seleccionar --", que queda para el campo que aún no se tocó.
const gradoTodos = ref(false);
const seccionTodas = ref(false);

function handleConfigurarJornada(): void {
  void router.push({ name: 'admin-configuracion-horario' });
}

const opcionesAnio = computed<OpcionSelect[]>(() =>
  store.anios.map((anio) => ({
    valor: anio.id,
    etiqueta: String(anio.anio),
    insignia: INSIGNIA_ANIO[anio.activo],
  })),
);

const opcionesGrado = computed<OpcionSelect[]>(() => [
  { valor: SIN_FILTRO, etiqueta: 'Todos los grados' },
  ...store.grados.map((grado) => ({ valor: grado.id, etiqueta: grado.nombre })),
]);

// Si ya se eligió un grado, basta el nombre de la sección; si no, se aclara de qué grado es.
const opcionesSeccion = computed<OpcionSelect[]>(() => [
  { valor: SIN_FILTRO, etiqueta: 'Todas las secciones' },
  ...store.secciones.map(({ seccion, estadoHorario }) => ({
    valor: seccion.id,
    insignia: badgeDe(estadoHorario),
    etiqueta:
      store.gradoFiltroId === null
        ? `${seccion.gradoNombre} · Sección ${seccion.nombre}`
        : `Sección ${seccion.nombre}`,
  })),
]);

async function cambiarFiltro(accion: () => Promise<void>): Promise<void> {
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
      errorAnio.value = '';
      void cambiarFiltro(() => store.seleccionarAnio(id));
    }
  },
});

const gradoElegido = computed<ValorSelect>({
  get: () => store.gradoFiltroId ?? (gradoTodos.value ? SIN_FILTRO : null),
  set: (id) => {
    const nuevo = typeof id === 'string' && id !== SIN_FILTRO ? id : null;
    gradoTodos.value = nuevo === null;
    if (nuevo !== store.gradoFiltroId) {
      void cambiarFiltro(() => store.seleccionarGrado(nuevo));
    }
  },
});

const seccionElegida = computed<ValorSelect>({
  get: () => store.seccionFiltroId ?? (seccionTodas.value ? SIN_FILTRO : null),
  set: (id) => {
    const nueva = typeof id === 'string' && id !== SIN_FILTRO ? id : null;
    seccionTodas.value = nueva === null;
    store.seleccionarSeccion(nueva);
  },
});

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
    return puedeArmar.value ? 'Armar horario' : 'Ver';
  }
  return estado === 'BORRADOR' && puedeArmar.value ? 'Continuar armado' : 'Ver horario';
}

async function handleBuscar(): Promise<void> {
  limpiarError();
  if (store.anioSeleccionadoId === null) {
    errorAnio.value = 'Seleccione el año académico';
    return;
  }
  errorAnio.value = '';
  try {
    if (await store.buscar()) {
      reiniciarPaginacion();
    }
  } catch (error) {
    manejarError(error);
  }
}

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
  // Los filtros y la búsqueda se conservan al volver desde un horario. Si en él pudo cambiar un
  // estado, se actualizan los resultados en segundo plano, sin esperar ni tapar la tabla.
  void store.actualizarResultados();
});
</script>

<template>
  <div class="secciones">
    <PageHeader
      titulo="Horario Escolar Semanal"
      subtitulo="Planificación académica por sección y asignación de bloques horarios."
      :migas="[{ etiqueta: 'Inicio', destino: { name: 'inicio' } }, { etiqueta: 'Horarios' }]"
    >
      <template #acciones>
        <BaseBoton variante="secundario" @click="handleConfigurarJornada"
          >Configurar jornada</BaseBoton
        >
      </template>
    </PageHeader>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="secciones__alerta">
      {{ mensaje }}
    </BaseAlerta>

    <form class="secciones__filtros" role="search" @submit.prevent="handleBuscar">
      <BaseSelect
        v-model="anioElegido"
        :opciones="opcionesAnio"
        etiqueta="Año académico"
        obligatorio
        placeholder="-- Seleccionar --"
        :error="errorAnio"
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
      <div class="secciones__buscar">
        <!-- Ocupa el lugar de la etiqueta para que el botón quede a la altura de los controles. -->
        <span class="secciones__espaciador" aria-hidden="true">&nbsp;</span>
        <BaseBoton tipo="submit" :icono="Search" :cargando="store.buscando"> Buscar </BaseBoton>
      </div>
    </form>

    <div v-if="store.buscando" class="secciones__cargando" role="status">
      <LoaderCircle class="secciones__giro" aria-hidden="true" />
      <p>Buscando secciones…</p>
    </div>

    <BaseEstadoVacio
      v-else-if="!store.buscado"
      :icono="CalendarDays"
      mensaje="No se ha seleccionado ningún horario"
      descripcion="Seleccione el año académico y, si lo desea, el grado y la sección; luego pulse Buscar para consultar o editar la grilla horaria."
    />

    <BaseEstadoVacio
      v-else-if="store.resultados.length === 0"
      :icono="CalendarX"
      mensaje="No hay secciones para los filtros elegidos."
    />

    <div v-else class="secciones__tabla-contenedor">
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
                :variante="fila.estadoHorario === null && puedeArmar ? 'primario' : 'secundario'"
                @click="handleAbrir(fila.seccion.id)"
              >
                {{ textoAccion(fila.estadoHorario) }}
              </BaseBoton>
            </td>
          </tr>
        </tbody>
      </table>
      <BasePaginacion
        v-model:pagina="pagina"
        :total="totalSecciones"
        :tamano-pagina="tamanoPagina"
        etiqueta="secciones"
        class="secciones__paginacion"
      />
    </div>
  </div>
</template>

<style scoped>
.secciones__alerta {
  margin-bottom: var(--espacio-lg);
}

.secciones__filtros {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  gap: var(--espacio-lg);
  align-items: start;
  padding: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.secciones__buscar {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

/* Misma tipografía que la etiqueta de los selectores, para que el botón quede alineado con ellos. */
.secciones__espaciador {
  font-size: var(--texto-secundario);
  line-height: 1.5;
}

@media (max-width: 899px) {
  .secciones__filtros {
    grid-template-columns: minmax(0, 1fr);
  }

  .secciones__espaciador {
    display: none;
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

.secciones__tabla-contenedor {
  overflow-x: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.secciones__paginacion {
  padding: var(--espacio-md) var(--espacio-lg);
  border-top: 1px solid var(--color-borde);
}

.secciones__tabla {
  width: 100%;
  font-size: var(--texto-normal);
  color: var(--color-texto);
  border-collapse: collapse;
}

.secciones__tabla th,
.secciones__tabla td {
  height: var(--alto-fila-tabla);
  padding: var(--espacio-sm) var(--espacio-lg);
  text-align: left;
  border-bottom: 1px solid var(--color-borde);
}

.secciones__tabla th {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
}

.secciones__tabla tbody tr:last-child td {
  border-bottom: none;
}

.secciones__tabla .secciones__columna-acciones {
  text-align: right;
}
</style>
