<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight, Plus } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import { formatearFecha, formatearSoles } from '@/modules/matricula/utils/formato';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type { AnioFinanciero, CobroAdicional } from '@/modules/financiero/types/PagosAdmin';
import { porcentaje } from '@/modules/financiero/utils/pagosAdmin';

interface Props {
  anios: AnioFinanciero[];
  anioInicialId: string;
}

const props = defineProps<Props>();

const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const pagosStore = usePagosAdminStore();

const anioId = ref(props.anioInicialId);
const cobros = ref<CobroAdicional[]>([]);
const cargando = ref(true);

const opcionesAnio = computed<OpcionSeleccion[]>(() =>
  props.anios.map((a) => ({ valor: a.id, texto: `Año escolar ${a.anio}` })),
);

const anioCerrado = computed(
  () => props.anios.find((a) => a.id === anioId.value)?.estado === 'CERRADO',
);

function seccionesDe(cobro: CobroAdicional): string {
  return cobro.secciones.map((s) => `${s.grado} ${s.nombre}`).join(', ');
}

async function cargar(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    cobros.value = await pagosStore.listarCobros(anioId.value);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

function handleNuevo(): void {
  void router.push({ name: 'admin-pagos-cobro-nuevo', query: { anio: anioId.value } });
}

function handleVer(cobro: CobroAdicional): void {
  void router.push({ name: 'admin-pagos-cobro-detalle', params: { id: cobro.id } });
}

watch(anioId, () => void cargar());
onMounted(cargar);
</script>

<template>
  <div class="pagina">
    <section class="panel">
      <div class="panel__encabezado">
        <div class="filtros filtros--compacto">
          <CampoSeleccion v-model="anioId" etiqueta="Año escolar" :opciones="opcionesAnio" />
        </div>
        <BaseBoton :icono="Plus" :deshabilitado="anioCerrado" @click="handleNuevo">
          Nuevo cobro adicional
        </BaseBoton>
      </div>
      <p class="panel__nota">
        Registra pagos por actividades (paseos, talleres, eventos) y asígnalos a grados y secciones.
        Si vence la fecha límite sin pago, el alumno queda como no participante y no se genera mora.
      </p>
    </section>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando cobros adicionales..." />

    <BaseEstadoVacio
      v-else-if="cobros.length === 0"
      mensaje="Aún no hay cobros adicionales en este año"
      descripcion="Publica uno para que los apoderados lo vean en «Pagos y pensiones»."
      :texto-accion="anioCerrado ? undefined : 'Nuevo cobro adicional'"
      @accion="handleNuevo"
    />

    <section v-else class="panel" aria-label="Cobros adicionales publicados">
      <div class="tabla">
        <table>
          <thead>
            <tr>
              <th scope="col">Actividad</th>
              <th scope="col">Secciones</th>
              <th scope="col" class="tabla__numero">Monto</th>
              <th scope="col">Fecha límite</th>
              <th scope="col">Pagaron</th>
              <th scope="col" class="tabla__numero">Recaudado</th>
              <th scope="col">Estado</th>
              <th scope="col"><span class="visualmente-oculto">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="cobro in cobros"
              :key="cobro.id"
              class="tabla__fila-accion"
              @click="handleVer(cobro)"
            >
              <td>
                {{ cobro.nombre }}
                <span v-if="cobro.descripcion" class="tabla__secundario">
                  {{ cobro.descripcion }}
                </span>
              </td>
              <td>{{ seccionesDe(cobro) }}</td>
              <td class="tabla__numero">{{ formatearSoles(cobro.monto) }}</td>
              <td>{{ formatearFecha(cobro.fechaLimitePago) }}</td>
              <td>
                {{ cobro.pagados }} de {{ cobro.totalAlumnos }}
                <div
                  class="progreso"
                  role="progressbar"
                  :aria-valuenow="porcentaje(cobro.pagados, cobro.totalAlumnos)"
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  <div
                    class="progreso__barra"
                    :style="{ width: `${porcentaje(cobro.pagados, cobro.totalAlumnos)}%` }"
                  ></div>
                </div>
              </td>
              <td class="tabla__numero">{{ formatearSoles(cobro.montoRecaudado) }}</td>
              <td>
                <span
                  class="pastilla"
                  :class="cobro.estado === 'VIGENTE' ? 'pastilla--info' : 'pastilla--neutro'"
                >
                  {{ cobro.estado === 'VIGENTE' ? 'Vigente' : 'Cerrado' }}
                </span>
              </td>
              <td>
                <button type="button" class="boton-tabla" @click.stop="handleVer(cobro)">
                  Ver alumnos <ArrowRight aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
<style scoped>
.filtros--compacto {
  min-width: 220px;
}
</style>
