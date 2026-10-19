<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CalendarX } from '@lucide/vue';

import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { EstadoHorario } from '@/modules/horarios/types/Horario';
import type { EstadoAnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePermisos } from '@/shared/composables/usePermisos';

const ETIQUETA_ANIO: Record<EstadoAnioEscolar, string> = {
  POR_ABRIR: 'por abrir',
  ACTIVO: 'activo',
  CERRADO: 'cerrado',
};

/** Valor de la opción que quita el filtro por grado. */
const TODOS_LOS_GRADOS = '';

const route = useRoute();
const router = useRouter();
const store = useArmadoHorarioStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const puedeArmar = usePermisos(['Administrador']);

const opcionesAnio = computed<OpcionSelect[]>(() =>
  store.anios.map((anio) => ({
    valor: anio.id,
    etiqueta: `${anio.anio} (${ETIQUETA_ANIO[anio.activo]})`,
  })),
);

const opcionesGrado = computed<OpcionSelect[]>(() => [
  { valor: TODOS_LOS_GRADOS, etiqueta: 'Todos los grados' },
  ...store.grados.map((grado) => ({ valor: grado.id, etiqueta: grado.nombre })),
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
      void cambiarFiltro(() => store.seleccionarAnio(id));
    }
  },
});

const gradoElegido = computed<ValorSelect>({
  get: () => store.gradoFiltroId ?? TODOS_LOS_GRADOS,
  set: (id) => {
    const nuevo = typeof id === 'string' && id !== TODOS_LOS_GRADOS ? id : null;
    if (nuevo !== store.gradoFiltroId) {
      void cambiarFiltro(() => store.seleccionarGrado(nuevo));
    }
  },
});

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

function handleAbrir(seccionId: string): void {
  void router.push({ name: 'admin-horario-seccion', params: { seccionId } });
}

onMounted(async () => {
  try {
    const preferido = typeof route.query.anio === 'string' ? route.query.anio : undefined;
    await store.inicializar(preferido);
  } catch (error) {
    manejarError(error);
  }
});
</script>

<template>
  <div class="secciones">
    <PageHeader
      titulo="Armado de horarios"
      subtitulo="Elija una sección para ver o armar su horario semanal."
      :migas="[
        { etiqueta: 'Inicio', destino: { name: 'inicio' } },
        { etiqueta: 'Horarios' },
        { etiqueta: 'Armado de horarios' },
      ]"
    />

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="secciones__alerta">
      {{ mensaje }}
    </BaseAlerta>

    <div class="secciones__filtros">
      <BaseSelect
        v-model="anioElegido"
        :opciones="opcionesAnio"
        etiqueta="Año escolar"
        placeholder="Sin años registrados"
        :deshabilitado="store.anios.length === 0"
      />
      <BaseSelect v-model="gradoElegido" :opciones="opcionesGrado" etiqueta="Grado" />
    </div>

    <BaseEstadoVacio
      v-if="!store.cargando && store.secciones.length === 0"
      :icono="CalendarX"
      mensaje="No hay secciones para el año y grado elegidos."
    />

    <div v-else class="secciones__tabla-contenedor">
      <table class="secciones__tabla" :aria-busy="store.cargando">
        <thead>
          <tr>
            <th scope="col">Sección</th>
            <th scope="col">Aforo</th>
            <th scope="col">Horario</th>
            <th scope="col"><span class="secciones__solo-lectores">Acción</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in store.secciones" :key="fila.seccion.id">
            <td>{{ fila.seccion.gradoNombre }} · Sección {{ fila.seccion.nombre }}</td>
            <td>{{ fila.seccion.aforo }}</td>
            <td><BaseBadgeEstado v-bind="badgeDe(fila.estadoHorario)" /></td>
            <td class="secciones__accion">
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
    </div>
  </div>
</template>

<style scoped>
.secciones__alerta {
  margin-bottom: var(--espacio-lg);
}

.secciones__filtros {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 280px));
  gap: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
}

.secciones__tabla-contenedor {
  overflow-x: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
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
  padding: 0 var(--espacio-lg);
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

.secciones__accion {
  text-align: right;
}

.secciones__solo-lectores {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
