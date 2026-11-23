<script setup lang="ts">
/**
 * Panel del docente para finalizar su curso en el bimestre (AC-H25 / RC-CIE-01).
 * Muestra el estado del curso, lo que falta para poder finalizar y pide confirmación antes de
 * enviar la finalización. La validación definitiva la repite el backend al finalizar.
 *
 * @author Sergio Ingunza (A4)
 * @since 2026-10-31
 */
import { computed, ref, watch } from 'vue';
import { CircleCheck, Flag, RefreshCw } from '@lucide/vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { finalizacionCursoService } from '../services/finalizacionCursoService';
import type { ResumenCursoNotas } from '../types/EvaluacionesNotas';
import ConfirmarCierreCursoModal from './evaluaciones/ConfirmarCierreCursoModal.vue';
import type {
  EstadoAsignacionPeriodo,
  MotivoBloqueoFinalizacion,
  ValidacionFinalizacion,
  VerificacionFinalizacionCurso,
} from '../types/FinalizacionCurso';

interface Props {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  /** Nombre del bimestre para los textos, por ejemplo "Periodo 1". */
  periodoNombre: string;
  /** Resumen que se muestra en la confirmación del cierre. */
  curso: ResumenCursoNotas;
}

const props = defineProps<Props>();
const emit = defineEmits<{ estado: [estado: EstadoAsignacionPeriodo] }>();

const TITULOS_MOTIVO: Record<MotivoBloqueoFinalizacion['codigo'], string> = {
  CONFIGURACION_INCOMPLETA: 'Configuración curricular',
  COMPETENCIA_SIN_HOJAS: 'Competencias sin entregables',
  NOTA_PENDIENTE: 'Notas pendientes',
  EXONERACION_NO_VERIFICABLE: 'Exoneraciones no verificables',
  COBERTURA_ANUAL_INSUFICIENTE: 'Cobertura anual insuficiente',
};

const verificacion = ref<VerificacionFinalizacionCurso | null>(null);
const validacion = ref<ValidacionFinalizacion | null>(null);
const cargando = ref(false);
const finalizando = ref(false);
const competenciaMarcando = ref<string | null>(null);
const confirmacionAbierta = ref(false);
const exito = ref('');
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
let version = 0;

const finalizado = computed(() => verificacion.value?.estado === 'FINALIZADO');
const periodoAbierto = computed(() => verificacion.value?.periodoEstado === 'ABIERTO');
const puedeFinalizar = computed(
  () =>
    !finalizado.value &&
    periodoAbierto.value &&
    validacion.value?.puedeFinalizar === true &&
    !cargando.value &&
    !finalizando.value,
);
const gruposMotivos = computed(() => {
  const grupos = new Map<MotivoBloqueoFinalizacion['codigo'], MotivoBloqueoFinalizacion[]>();
  for (const motivo of validacion.value?.motivos ?? []) {
    grupos.set(motivo.codigo, [...(grupos.get(motivo.codigo) ?? []), motivo]);
  }
  return [...grupos.entries()].map(([codigo, motivos]) => ({
    codigo,
    titulo: TITULOS_MOTIVO[codigo],
    motivos,
  }));
});
const fechaFinalizacion = computed(() => {
  const fecha = verificacion.value?.fechaFinalizacion;
  return fecha ? new Date(fecha).toLocaleDateString('es-PE') : '';
});

async function handleVerificar(): Promise<void> {
  const actual = ++version;
  cargando.value = true;
  limpiarError();
  try {
    const respuesta = await finalizacionCursoService.verificar(
      props.asignacionCursoId,
      props.periodoAcademicoId,
    );
    if (actual !== version) {
      return;
    }
    verificacion.value = respuesta;
    validacion.value = respuesta.validacion;
    emit('estado', respuesta.estado);
  } catch (error) {
    if (actual === version) {
      manejarError(error);
    }
  } finally {
    if (actual === version) {
      cargando.value = false;
    }
  }
}

function handleConfirmar(): void {
  confirmacionAbierta.value = false;
  void handleFinalizar();
}

async function handleFinalizar(): Promise<void> {
  if (!puedeFinalizar.value) {
    return;
  }
  const actual = version;
  finalizando.value = true;
  limpiarError();
  exito.value = '';
  try {
    const estado = await finalizacionCursoService.finalizar(
      props.asignacionCursoId,
      props.periodoAcademicoId,
    );
    if (actual !== version) {
      return;
    }
    verificacion.value = { ...estado, validacion: null, competencias: [] };
    validacion.value = null;
    exito.value = `El curso quedó finalizado para el ${props.periodoNombre}.`;
    emit('estado', estado.estado);
  } catch (error) {
    if (actual !== version) {
      return;
    }
    // Algo cambió entre la verificación y el envío: se muestran los motivos actualizados.
    const bloqueo = finalizacionCursoService.validacionDeBloqueo(error);
    if (bloqueo) {
      validacion.value = bloqueo;
    } else {
      manejarError(error);
    }
  } finally {
    if (actual === version) {
      finalizando.value = false;
    }
  }
}

async function handleMarcarNoTrabajada(competenciaId: string): Promise<void> {
  competenciaMarcando.value = competenciaId;
  limpiarError();
  try {
    await finalizacionCursoService.marcarNoTrabajada(
      props.asignacionCursoId,
      props.periodoAcademicoId,
      competenciaId,
    );
    await handleVerificar();
  } catch (error) {
    manejarError(error);
  } finally {
    competenciaMarcando.value = null;
  }
}

watch(
  () => [props.asignacionCursoId, props.periodoAcademicoId],
  () => {
    verificacion.value = null;
    validacion.value = null;
    exito.value = '';
    void handleVerificar();
  },
  { immediate: true },
);
</script>

<template>
  <section class="finalizacion academico-panel" aria-labelledby="finalizacion-titulo">
    <header class="finalizacion__cabecera">
      <div>
        <h3 id="finalizacion-titulo">Finalizar curso · {{ periodoNombre }}</h3>
        <p>
          Al finalizar, las notas y entregables de este bimestre quedan en solo lectura para el
          cierre del Director.
        </p>
      </div>
      <span
        v-if="verificacion"
        class="finalizacion__estado"
        :class="finalizado ? 'finalizacion__estado--finalizado' : 'finalizacion__estado--proceso'"
        role="status"
      >
        {{ finalizado ? 'Finalizado' : 'En proceso' }}
      </span>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader
      v-if="cargando && !verificacion"
      texto="Verificando el curso…"
      tamano="seccion"
    />

    <template v-else-if="verificacion">
      <BaseAlerta v-if="finalizado" tipo="exito">
        {{ exito || 'Este curso ya está finalizado para el bimestre.' }}
        <span v-if="fechaFinalizacion"> Fecha de finalización: {{ fechaFinalizacion }}.</span>
      </BaseAlerta>
      <BaseAlerta v-else-if="!periodoAbierto" tipo="advertencia">
        El bimestre no está abierto; ya no se puede finalizar el curso.
      </BaseAlerta>

      <template v-if="!finalizado && validacion">
        <BaseAlerta v-if="!validacion.esEvaluable" tipo="info">
          Este curso no es evaluable por competencias: no se exigen notas por competencia.
        </BaseAlerta>
        <dl
          v-if="validacion.esEvaluable && validacion.resumen.resultados"
          class="finalizacion__resumen"
        >
          <div>
            <dt>Estudiantes</dt>
            <dd>{{ validacion.resumen.estudiantes }}</dd>
          </div>
          <div>
            <dt>Competencias</dt>
            <dd>{{ validacion.resumen.competencias }}</dd>
          </div>
          <div>
            <dt>Calificados</dt>
            <dd>{{ validacion.resumen.calificados }}</dd>
          </div>
          <div>
            <dt>Exonerados</dt>
            <dd>{{ validacion.resumen.exonerados }}</dd>
          </div>
          <div>
            <dt>Pendientes</dt>
            <dd>{{ validacion.resumen.pendientes + validacion.resumen.noVerificables }}</dd>
          </div>
        </dl>

        <section
          v-if="validacion.esEvaluable && verificacion.competencias.length"
          class="finalizacion__competencias"
        >
          <h4>Competencias del periodo</h4>
          <ul>
            <li v-for="competencia in verificacion.competencias" :key="competencia.id">
              <span>{{ competencia.nombre }}</span>
              <span v-if="competencia.noTrabajada" class="finalizacion__no-trabajada"
                >No trabajada</span
              >
              <BaseBoton
                v-else
                variante="secundario"
                :cargando="competenciaMarcando === competencia.id"
                :deshabilitado="Boolean(competenciaMarcando) || finalizando || !periodoAbierto"
                @click="handleMarcarNoTrabajada(competencia.id)"
              >
                Marcar como no trabajada
              </BaseBoton>
            </li>
          </ul>
        </section>

        <div v-if="validacion.puedeFinalizar" class="finalizacion__listo" role="status">
          <CircleCheck :size="18" aria-hidden="true" />
          Todo está completo. Puedes finalizar el curso.
        </div>
        <div v-else class="finalizacion__motivos">
          <p class="finalizacion__aviso">
            Aún no puedes finalizar el curso. Resuelve lo siguiente:
          </p>
          <section v-for="grupo in gruposMotivos" :key="grupo.codigo" class="finalizacion__grupo">
            <h4>{{ grupo.titulo }} ({{ grupo.motivos.length }})</h4>
            <ul>
              <li v-for="(motivo, indice) in grupo.motivos" :key="`${grupo.codigo}-${indice}`">
                {{ motivo.mensaje }}
              </li>
            </ul>
          </section>
        </div>
      </template>

      <footer v-if="!finalizado" class="finalizacion__pie">
        <BaseBoton
          variante="secundario"
          :icono="RefreshCw"
          :cargando="cargando"
          :deshabilitado="cargando || finalizando"
          @click="handleVerificar"
        >
          Verificar de nuevo
        </BaseBoton>
        <BaseBoton
          :icono="Flag"
          :cargando="finalizando"
          :deshabilitado="!puedeFinalizar"
          @click="confirmacionAbierta = true"
        >
          Finalizar curso
        </BaseBoton>
      </footer>
    </template>

    <ConfirmarCierreCursoModal
      v-model="confirmacionAbierta"
      :curso="curso"
      :validacion="validacion"
      :periodo-nombre="periodoNombre"
      :finalizando="finalizando"
      @confirmar="handleConfirmar"
    />
  </section>
</template>

<style scoped>
.finalizacion {
  display: grid;
  gap: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
}
.finalizacion__cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espacio-md);
}
.finalizacion__cabecera h3 {
  margin: 0;
  font-size: var(--fuente-titulo-3);
}
.finalizacion__cabecera p {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.finalizacion__estado {
  padding: var(--espacio-xs) var(--espacio-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}
.finalizacion__estado--proceso {
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
}
.finalizacion__estado--finalizado {
  background: var(--color-exito-15);
  color: var(--color-exito);
}
.finalizacion__vacio,
.finalizacion__aviso {
  margin: 0;
  color: var(--color-texto-secundario);
}
.finalizacion__resumen {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: var(--espacio-md);
  margin: 0;
}
.finalizacion__resumen div {
  padding: var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}
.finalizacion__resumen dt {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.finalizacion__resumen dd {
  margin: 0;
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
}
.finalizacion__listo {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  color: var(--color-exito);
  font-weight: var(--peso-enfasis);
}
.finalizacion__motivos {
  display: grid;
  gap: var(--espacio-md);
}
.finalizacion__grupo h4 {
  margin: 0 0 var(--espacio-xs);
}
.finalizacion__grupo ul {
  display: grid;
  gap: var(--espacio-xs);
  max-height: 260px;
  margin: 0;
  padding-left: var(--espacio-xl);
  overflow-y: auto;
}
.finalizacion__pie {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--espacio-md);
}
.finalizacion__competencias ul {
  display: grid;
  gap: var(--espacio-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
.finalizacion__competencias li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) 0;
  border-bottom: 1px solid var(--color-borde);
}
.finalizacion__no-trabajada {
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
}
</style>
