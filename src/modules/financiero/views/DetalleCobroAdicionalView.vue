<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Receipt, Search } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import {
  formatearFecha,
  formatearFechaDeInstante,
  formatearSoles,
} from '@/modules/matricula/utils/formato';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type {
  AlumnoCobro,
  DetalleCobroAdicional,
  EstadoAlumnoCobro,
} from '@/modules/financiero/types/PagosAdmin';
import {
  ETIQUETA_ESTADO_ALUMNO_COBRO,
  porcentaje,
  TONO_ESTADO_ALUMNO_COBRO,
} from '@/modules/financiero/utils/pagosAdmin';

type FiltroEstado = EstadoAlumnoCobro | 'TODOS';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

const cobro = ref<DetalleCobroAdicional | null>(null);
const cargando = ref(true);
const filtroEstado = ref<FiltroEstado>('TODOS');
const buscar = ref('');

const FILTROS: { valor: FiltroEstado; texto: string }[] = [
  { valor: 'TODOS', texto: 'Todos' },
  { valor: 'PAGADO', texto: 'Pagaron' },
  { valor: 'PENDIENTE', texto: 'Pendientes' },
  { valor: 'NO_PARTICIPANTE', texto: 'No participan' },
];

const alumnosFiltrados = computed<AlumnoCobro[]>(() => {
  const termino = buscar.value.trim().toLowerCase();
  return (cobro.value?.alumnos ?? []).filter(
    (a) =>
      (filtroEstado.value === 'TODOS' || a.estado === filtroEstado.value) &&
      (!termino ||
        a.estudiante.toLowerCase().includes(termino) ||
        a.codigoEstudiante.toLowerCase().includes(termino)),
  );
});

function cantidad(filtro: FiltroEstado): number {
  if (!cobro.value) {
    return 0;
  }
  switch (filtro) {
    case 'PAGADO':
      return cobro.value.pagados;
    case 'PENDIENTE':
      return cobro.value.pendientes;
    case 'NO_PARTICIPANTE':
      return cobro.value.noParticipantes;
    default:
      return cobro.value.totalAlumnos;
  }
}

function handleVerComprobante(comprobanteId: string): void {
  void router.push({ name: 'comprobante-pago', params: { id: comprobanteId } });
}

onMounted(async () => {
  try {
    cobro.value = await pagosStore.obtenerCobro(String(route.params.id));
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="pagina">
    <RouterLink :to="{ name: 'admin-pagos', query: { vista: 'cobros' } }" class="volver">
      <ArrowLeft aria-hidden="true" /> Volver a cobros adicionales
    </RouterLink>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando el cobro..." />

    <template v-if="cobro">
      <header class="pagina__encabezado">
        <div>
          <p class="pagina__antetitulo">COBRO ADICIONAL</p>
          <h1 class="pagina__titulo">{{ cobro.nombre }}</h1>
          <p v-if="cobro.descripcion" class="pagina__subtitulo">{{ cobro.descripcion }}</p>
        </div>
        <span
          class="pastilla"
          :class="cobro.estado === 'VIGENTE' ? 'pastilla--info' : 'pastilla--neutro'"
        >
          {{ cobro.estado === 'VIGENTE' ? 'Vigente' : 'Cerrado (plazo vencido)' }}
        </span>
      </header>

      <section class="panel">
        <dl class="datos">
          <div>
            <dt>Monto por alumno</dt>
            <dd>{{ formatearSoles(cobro.monto) }}</dd>
          </div>
          <div>
            <dt>Periodo de pago</dt>
            <dd>
              {{ formatearFecha(cobro.fechaInicioPago) }} al
              {{ formatearFecha(cobro.fechaLimitePago) }}
            </dd>
          </div>
          <div>
            <dt>Secciones</dt>
            <dd>{{ cobro.secciones.map((s) => `${s.grado} ${s.nombre}`).join(', ') }}</dd>
          </div>
          <div>
            <dt>Publicado</dt>
            <dd>{{ formatearFechaDeInstante(cobro.fechaCreacion) }}</dd>
          </div>
        </dl>
      </section>

      <div class="indicadores">
        <article class="indicador indicador--exito">
          <h2 class="indicador__titulo">Pagaron</h2>
          <p class="indicador__valor">{{ cobro.pagados }} de {{ cobro.totalAlumnos }}</p>
          <p class="indicador__detalle">
            {{ porcentaje(cobro.pagados, cobro.totalAlumnos) }} % ·
            {{ formatearSoles(cobro.montoRecaudado) }} recaudado
          </p>
        </article>
        <article class="indicador indicador--advertencia">
          <h2 class="indicador__titulo">Pendientes</h2>
          <p class="indicador__valor">{{ cobro.pendientes }}</p>
          <p class="indicador__detalle">{{ formatearSoles(cobro.montoPorCobrar) }} por cobrar</p>
        </article>
        <article class="indicador">
          <h2 class="indicador__titulo">No participan</h2>
          <p class="indicador__valor">{{ cobro.noParticipantes }}</p>
          <p class="indicador__detalle">Venció el plazo sin pago (sin mora)</p>
        </article>
      </div>

      <section class="panel" aria-labelledby="titulo-alumnos">
        <header class="panel__encabezado">
          <h2 id="titulo-alumnos" class="panel__titulo">Alumnos</h2>
          <BaseInput
            v-model="buscar"
            tipo="search"
            placeholder="Buscar por nombre o código"
          />
        </header>
        <nav class="pestanas" aria-label="Filtrar alumnos por estado">
          <button
            v-for="opcion in FILTROS"
            :key="opcion.valor"
            type="button"
            class="pestanas__boton"
            :class="{ 'pestanas__boton--activa': filtroEstado === opcion.valor }"
            @click="filtroEstado = opcion.valor"
          >
            {{ opcion.texto }} ({{ cantidad(opcion.valor) }})
          </button>
        </nav>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Alumno</th>
                <th scope="col">Grado y sección</th>
                <th scope="col">Estado</th>
                <th scope="col">Fecha de pago</th>
                <th scope="col"><span class="visualmente-oculto">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="alumno in alumnosFiltrados" :key="alumno.obligacionId">
                <td>
                  {{ alumno.estudiante }}
                  <span class="tabla__secundario">{{ alumno.codigoEstudiante }}</span>
                </td>
                <td>{{ alumno.grado }} — {{ alumno.seccion }}</td>
                <td>
                  <span
                    class="pastilla"
                    :class="`pastilla--${TONO_ESTADO_ALUMNO_COBRO[alumno.estado]}`"
                  >
                    {{ ETIQUETA_ESTADO_ALUMNO_COBRO[alumno.estado] }}
                  </span>
                </td>
                <td>{{ formatearFechaDeInstante(alumno.fechaPago) }}</td>
                <td>
                  <BaseBoton
                    v-if="alumno.comprobanteId"
                    variante="secundario"
                    tamano="sm"
                    class="boton-tabla"
                    :icono="Receipt"
                    @click="handleVerComprobante(alumno.comprobanteId)"
                  >
                    Comprobante
                  </BaseBoton>
                </td>
              </tr>
              <tr v-if="alumnosFiltrados.length === 0">
                <td colspan="5" class="tabla__vacio">No hay alumnos en este filtro.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
<style scoped>
.buscador {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-width: 260px;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.buscador svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-texto-secundario);
}

.buscador input {
  flex: 1;
  font: inherit;
  border: none;
  outline: none;
}

/* Alinear los datos del cobro */
.datos > div {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
}

.datos dt,
.datos dd {
  width: 100%;
  margin-left: 0;
  text-align: left;
}

.datos dd {
  margin-top: var(--espaciado-xs);
}
</style>
