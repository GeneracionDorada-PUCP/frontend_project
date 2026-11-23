<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, RefreshCw, Save } from '@lucide/vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { consolidacionNotasService } from '../services/consolidacionNotasService';
import type {
  ConsolidacionNotasRespuesta,
  ResultadoConsolidacion,
} from '../types/ConsolidacionNotas';

const props = defineProps<{
  asignacionCursoId: string;
  periodoAcademicoId: string;
  periodoEstado: string;
}>();

const resultado = ref<ConsolidacionNotasRespuesta | null>(null);
const cargando = ref(false);
const guardando = ref(false);
const guardado = ref('');
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const resultadosOrdenados = computed(() =>
  [...(resultado.value?.resultados ?? [])].sort((a, b) =>
    `${a.estudiante} ${a.competencia}`.localeCompare(`${b.estudiante} ${b.competencia}`),
  ),
);

const resumen = computed(() => {
  const filas = resultadosOrdenados.value;
  return {
    total: filas.length,
    completos: filas.filter((fila) => fila.completo).length,
    pendientes: filas.filter((fila) => fila.estado === 'PENDIENTE').length,
    noVerificables: filas.filter((fila) => fila.estado === 'NO_VERIFICABLE').length,
  };
});

function etiquetaEstado(estado: ResultadoConsolidacion['estado']): string {
  return {
    CALIFICADO: 'Calificado',
    PENDIENTE: 'Pendiente',
    EXONERADO_SIN_NOTA: 'Exonerado sin nota',
    NO_VERIFICABLE: 'No verificable',
    NO_TRABAJADA: 'No trabajada',
  }[estado];
}

async function cargar(): Promise<void> {
  cargando.value = true;
  guardado.value = '';
  limpiarError();
  try {
    resultado.value = await consolidacionNotasService.previsualizar({
      asignacionCursoId: props.asignacionCursoId,
      periodoAcademicoId: props.periodoAcademicoId,
    });
  } catch (error) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

async function guardar(): Promise<void> {
  if (!resultado.value?.completo || props.periodoEstado !== 'ABIERTO' || guardando.value) {
    return;
  }
  guardando.value = true;
  guardado.value = '';
  limpiarError();
  try {
    resultado.value = await consolidacionNotasService.guardar({
      asignacionCursoId: props.asignacionCursoId,
      periodoAcademicoId: props.periodoAcademicoId,
    });
    guardado.value = 'Resultados oficiales guardados correctamente.';
  } catch (error) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

watch(
  () => [props.asignacionCursoId, props.periodoAcademicoId],
  () => {
    resultado.value = null;
    void cargar();
  },
  { immediate: true },
);
</script>

<template>
  <section class="consolidacion-panel" aria-labelledby="titulo-consolidacion">
    <header class="consolidacion-panel__encabezado">
      <div>
        <span class="consolidacion-panel__eyebrow">A3 · PV-01 / PV-06</span>
        <h2 id="titulo-consolidacion">Resultados consolidados</h2>
        <p>
          Consulta el resultado oficial por estudiante y competencia para el período seleccionado.
        </p>
      </div>
      <div class="consolidacion-panel__acciones">
        <BaseBoton :icono="RefreshCw" :cargando="cargando" @click="cargar">Actualizar</BaseBoton>
        <BaseBoton
          :icono="Save"
          :cargando="guardando"
          :deshabilitado="!resultado?.completo || periodoEstado !== 'ABIERTO' || guardando"
          @click="guardar"
        >
          Guardar resultados oficiales
        </BaseBoton>
      </div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <div v-if="guardado" class="consolidacion-panel__confirmacion" role="status">
      <Check :size="17" /> {{ guardado }}
    </div>
    <BaseAlerta v-if="resultado?.observaciones.length" tipo="advertencia">
      {{ resultado.observaciones.join(' · ') }}
    </BaseAlerta>

    <BaseLoader v-if="cargando" texto="Calculando resultados…" tamano="seccion" />
    <template v-else-if="resultado">
      <div class="consolidacion-resumen" aria-label="Resumen de consolidación">
        <div>
          <strong>{{ resumen.completos }}/{{ resumen.total }}</strong
          ><span>completos</span>
        </div>
        <div>
          <strong>{{ resumen.pendientes }}</strong
          ><span>pendientes</span>
        </div>
        <div>
          <strong>{{ resumen.noVerificables }}</strong
          ><span>no verificables</span>
        </div>
        <span class="consolidacion-resumen__origen">{{
          resultado.origen === 'PERSISTIDO'
            ? 'Resultado oficial persistido'
            : 'Vista previa calculada'
        }}</span>
      </div>

      <div v-if="resultadosOrdenados.length" class="consolidacion-tabla-wrap">
        <table class="consolidacion-tabla">
          <thead>
            <tr>
              <th>Estudiante</th>
              <th>Competencia</th>
              <th>Resultado</th>
              <th>Estado</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="fila in resultadosOrdenados"
              :key="`${fila.matriculaId}-${fila.competenciaId}`"
            >
              <td>{{ fila.estudiante }}</td>
              <td>{{ fila.competencia }}</td>
              <td class="consolidacion-tabla__resultado">
                {{ fila.promedioMostrado ?? fila.nivelLogro?.nombre ?? '—' }}
              </td>
              <td>
                <span
                  class="consolidacion-estado"
                  :class="`consolidacion-estado--${fila.estado.toLowerCase()}`"
                  >{{ etiquetaEstado(fila.estado) }}</span
                >
              </td>
              <td class="consolidacion-tabla__detalle">
                <span v-if="fila.hojasPendientes.length"
                  >{{ fila.hojasPendientes.length }} hoja(s) pendiente(s)</span
                >
                <span v-else-if="fila.hojasNoVerificables.length"
                  >{{ fila.hojasNoVerificables.length }} no verificable(s)</span
                >
                <span v-else>{{
                  fila.exoneraciones ? `${fila.exoneraciones} exoneración(es)` : 'Sin observaciones'
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <BaseEstadoVacio v-else mensaje="No hay resultados para el período seleccionado." />
    </template>
  </section>
</template>

<style scoped>
.consolidacion-panel {
  display: grid;
  gap: var(--espacio-lg);
}
.consolidacion-panel__encabezado {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--espacio-lg);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.consolidacion-panel__eyebrow {
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}
.consolidacion-panel h2 {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto);
  font-size: var(--fuente-titulo-2);
}
.consolidacion-panel p {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
}
.consolidacion-panel__acciones {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--espacio-sm);
}
.consolidacion-panel__confirmacion {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-exito-35);
  border-radius: var(--radio-md);
  background: var(--color-exito-15);
  color: var(--color-exito);
}
.consolidacion-panel__estado {
  padding: var(--espacio-xl);
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio-md);
  color: var(--color-texto-secundario);
  text-align: center;
}
.consolidacion-resumen {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-fondo);
}
.consolidacion-resumen div {
  display: grid;
  gap: 2px;
  min-width: 105px;
  padding-right: var(--espacio-md);
  border-right: 1px solid var(--color-borde);
}
.consolidacion-resumen strong {
  color: var(--color-primario);
  font-size: var(--fuente-titulo-3);
}
.consolidacion-resumen span {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.consolidacion-resumen__origen {
  margin-left: auto;
  font-weight: var(--peso-enfasis);
}
.consolidacion-tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}
.consolidacion-tabla {
  width: 100%;
  min-width: 760px;
  border-collapse: collapse;
  background: var(--color-superficie);
}
.consolidacion-tabla th,
.consolidacion-tabla td {
  padding: 12px 14px;
  border-bottom: 1px solid var(--color-borde);
  text-align: left;
  vertical-align: middle;
}
.consolidacion-tabla th {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  background: var(--color-fondo);
}
.consolidacion-tabla td {
  color: var(--color-texto);
  font-size: var(--fuente-secundario);
}
.consolidacion-tabla__resultado {
  font-weight: var(--peso-fuerte);
}
.consolidacion-tabla__detalle {
  color: var(--color-texto-secundario) !important;
  font-size: var(--fuente-pequeno) !important;
}
.consolidacion-estado {
  display: inline-flex;
  padding: 4px 8px;
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  white-space: nowrap;
}
.consolidacion-estado--calificado {
  color: var(--color-exito);
  background: var(--color-exito-15);
}
.consolidacion-estado--pendiente {
  color: var(--color-advertencia-texto);
  background: var(--color-advertencia-15);
}
.consolidacion-estado--exonerado_sin_nota {
  color: var(--color-info);
  background: var(--color-info-15);
}
.consolidacion-estado--no_verificable {
  color: var(--color-error);
  background: var(--color-error-15);
}
@media (max-width: 720px) {
  .consolidacion-panel__encabezado {
    flex-direction: column;
  }
  .consolidacion-panel__acciones {
    justify-content: flex-start;
    width: 100%;
  }
  .consolidacion-resumen__origen {
    width: 100%;
    margin-left: 0;
  }
}
</style>
