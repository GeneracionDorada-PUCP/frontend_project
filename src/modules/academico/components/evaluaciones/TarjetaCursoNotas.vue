<script setup lang="ts">
import { computed } from 'vue';
import { Award, Eye, SquarePen } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { ValidacionFinalizacion } from '../../types/FinalizacionCurso';
import type {
  EstadoCompetenciasTarjeta,
  ResumenCursoNotas,
  SituacionCurso,
} from '../../types/EvaluacionesNotas';
import { conteo, formatearFecha } from '../../utils/periodosEtiquetas';
import { situacionCurso } from '../../utils/situacionCurso';

interface Props {
  curso: ResumenCursoNotas;
  validacion?: ValidacionFinalizacion;
  estadoCompetencias?: EstadoCompetenciasTarjeta;
}

const props = defineProps<Props>();
const emit = defineEmits<{ abrir: []; abrirCompetencias: [] }>();

const INSIGNIAS: Record<SituacionCurso, { texto: string; clase: string }> = {
  SIN_ENTREGABLES: { texto: 'Sin entregables', clase: 'neutro' },
  PENDIENTE: { texto: 'Notas pendientes', clase: 'advertencia' },
  LISTO: { texto: 'Listo para cerrar', clase: 'exito' },
  REQUISITOS: { texto: 'Faltan requisitos para cerrar', clase: 'advertencia' },
  FINALIZADO: { texto: 'Curso cerrado', clase: 'neutro' },
  CERRADO: { texto: 'Periodo cerrado', clase: 'neutro' },
  POR_ABRIR: { texto: 'Periodo por abrir', clase: 'info' },
};

const situacion = computed(() => situacionCurso(props.curso, props.validacion));
const insignia = computed(() => INSIGNIAS[situacion.value]);
const soloConsulta = computed(
  () =>
    ['CERRADO', 'POR_ABRIR'].includes(situacion.value) ||
    (situacion.value === 'FINALIZADO' &&
      (props.estadoCompetencias?.consolidacionFinalizada === true ||
        props.estadoCompetencias?.sinCompetenciasEvaluables === true)),
);
const textoAccion = computed(() => {
  if (situacion.value === 'POR_ABRIR') {
    return 'Ver entregables';
  }
  if (soloConsulta.value) {
    return 'Ver resultados';
  }
  if (situacion.value === 'FINALIZADO') {
    return 'Consolidar competencias · etapa 2/2';
  }
  if (situacion.value === 'LISTO') {
    return 'Revisar cierre · etapa 1/2';
  }
  return 'Registrar notas · etapa 1/2';
});
const textoEtapa = computed(() => {
  if (situacion.value === 'FINALIZADO') {
    return soloConsulta.value
      ? 'Etapa 2/2 completada · resultados disponibles'
      : 'Etapa 2/2 · consolidación por competencias';
  }
  if (situacion.value === 'LISTO') {
    return 'Etapa 1/2 completada · falta cerrar contenidos';
  }
  if (situacion.value === 'CERRADO') {
    return 'Etapas completadas · periodo cerrado';
  }
  return 'Etapa 1/2 · registro de contenidos';
});
const primerMotivo = computed(() => {
  if (situacion.value !== 'REQUISITOS') {
    return null;
  }
  const motivos = props.validacion?.motivos ?? [];
  if (motivos.length === 0) {
    return null;
  }
  const tieneEmpates = motivos.some(
    (m) =>
      m.codigo === 'NOTA_PENDIENTE' &&
      (m.mensaje.includes('empate bimodal') || m.mensaje.includes('resolución colegiada')),
  );
  if (tieneEmpates) {
    return 'Existen estudiantes con empates bimodal o competencias pendientes de resolución colegiada.';
  }
  const tieneNotasPendientes = motivos.some((m) => m.codigo === 'NOTA_PENDIENTE');
  if (tieneNotasPendientes) {
    return 'Existen estudiantes con entregables pendientes de calificar.';
  }
  const tieneExoneraciones = motivos.some((m) => m.codigo === 'EXONERACION_NO_VERIFICABLE');
  if (tieneExoneraciones) {
    return 'Existen estudiantes con exoneraciones que requieren regularización.';
  }
  return motivos[0]?.mensaje ?? null;
});
const pendientesEstudiantes = computed(
  () => props.curso.estudiantes - props.curso.estudiantesCompletos,
);

const pendientesDocentes = computed(() => props.estadoCompetencias?.pendientesContenido ?? []);

const motivoNoFinalizable = computed<string | null>(() => {
  if (situacion.value === 'FINALIZADO' || situacion.value === 'CERRADO') {
    return null;
  }
  if (situacion.value === 'LISTO') {
    return 'Todos los contenidos están registrados. Solo falta cerrar esta etapa.';
  }
  if (situacion.value === 'POR_ABRIR') {
    return 'El periodo académico aún no ha iniciado.';
  }
  if (situacion.value === 'SIN_ENTREGABLES') {
    return 'No se pueden cerrar las notas: no hay entregables creados en este periodo.';
  }
  if (situacion.value === 'REQUISITOS') {
    const motivos = props.validacion?.motivos ?? [];
    if (motivos.length > 0) {
      const tieneCompetenciaPendiente = motivos.some(
        (m) =>
          m.codigo === 'COMPETENCIA_SIN_HOJAS' ||
          m.codigo === 'CONFIGURACION_INCOMPLETA',
      );
      const tieneBorradores = motivos.some((m) =>
        `${m.mensaje} ${m.hojas?.join(' ') ?? ''}`.toLocaleLowerCase().includes('borrador'),
      );
      if (tieneCompetenciaPendiente && tieneBorradores) {
        return 'No se pueden cerrar las notas: faltan evaluar competencias exigibles y publicar entregables en borrador.';
      }
      if (tieneCompetenciaPendiente) {
        return 'No se pueden cerrar las notas: faltan evaluar competencias exigibles.';
      }
      if (tieneBorradores) {
        return 'No se pueden cerrar las notas: faltan publicar entregables en borrador.';
      }
      const tieneEmpates = motivos.some(
        (m) =>
          m.codigo === 'NOTA_PENDIENTE' &&
          (m.mensaje.includes('empate bimodal') || m.mensaje.includes('resolución colegiada')),
      );
      if (tieneEmpates) {
        return 'No se pueden cerrar las notas: existen estudiantes con empates bimodal o competencias pendientes de resolución colegiada.';
      }
      const tieneNotasPendientes = motivos.some((m) => m.codigo === 'NOTA_PENDIENTE');
      if (tieneNotasPendientes) {
        return 'No se pueden cerrar las notas: existen estudiantes con entregables pendientes de calificar.';
      }
      const tieneExoneraciones = motivos.some((m) => m.codigo === 'EXONERACION_NO_VERIFICABLE');
      if (tieneExoneraciones) {
        return 'No se pueden cerrar las notas: existen estudiantes con exoneraciones que requieren regularización.';
      }
      return motivos[0]?.mensaje ?? 'No se pueden cerrar las notas: existen requisitos pendientes.';
    }
    return 'No se pueden cerrar las notas: existen requisitos pendientes.';
  }
  const pendientes =
    pendientesEstudiantes.value > 0
      ? ` (${pendientesEstudiantes.value} estudiantes con notas pendientes)`
      : '';
  return `No se pueden cerrar las notas: faltan registrar notas${pendientes} y/o evaluar todas las competencias del grado.`;
});
const mensajeConsolidacion = computed(() => {
  if (situacion.value !== 'FINALIZADO' || soloConsulta.value) {
    return null;
  }
  if (pendientesDocentes.value.length > 0) {
    const pendientes = pendientesDocentes.value
      .map((item) => (item.docente ? `${item.nombre} (${item.docente})` : item.nombre))
      .join(', ');
    return `Falta que otro docente valide sus contenidos: ${pendientes}.`;
  }
  return 'Los contenidos están cerrados. Falta validar las competencias o resolver algún empate.';
});
</script>

<template>
  <article class="tarjeta-curso" :class="`tarjeta-curso--${insignia.clase}`">
    <div class="tarjeta-curso__cuerpo">
      <header class="tarjeta-curso__cabecera">
        <h2>{{ curso.curso }} — {{ curso.grado }} {{ curso.seccion }}</h2>
        <span class="tarjeta-curso__estudiantes">{{
          conteo(curso.estudiantes, 'estudiante')
        }}</span>
        <span class="tarjeta-curso__insignia" :class="`insignia--${insignia.clase}`">
          <span class="tarjeta-curso__punto" aria-hidden="true" />
          {{ insignia.texto }}
        </span>
      </header>

      <p class="tarjeta-curso__etapa">{{ textoEtapa }}</p>

      <ul class="tarjeta-curso__datos">
        <li v-if="curso.areaCurricular">
          Área curricular: <strong>{{ curso.areaCurricular }}</strong>
        </li>
        <li>{{ conteo(curso.entregablesHoja, 'entregable creado', 'entregables creados') }}</li>
        <li :class="{ 'dato--exito': situacion === 'LISTO' }">
          {{ curso.entregablesCompletos }} de
          {{ conteo(curso.entregablesHoja, 'entregable completo', 'entregables completos') }}
        </li>
        <li v-if="curso.entregablesBorrador" class="dato--advertencia">
          {{ curso.entregablesBorrador }} en borrador
        </li>
        <li v-if="curso.estadoFinalizacion === 'FINALIZADO'">
          Cerrado el {{ formatearFecha(curso.fechaFinalizacion) }}
        </li>
        <li
          v-else-if="curso.entregablesHoja"
          :class="{ 'dato--advertencia': pendientesEstudiantes }"
        >
          {{ curso.estudiantesCompletos }} de {{ curso.estudiantes }} estudiantes sin pendientes
        </li>
      </ul>

      <p v-if="primerMotivo" class="tarjeta-curso__motivo">{{ primerMotivo }}</p>
      <p v-if="motivoNoFinalizable" class="tarjeta-curso__motivo">{{ motivoNoFinalizable }}</p>
      <p v-if="mensajeConsolidacion" class="tarjeta-curso__motivo">
        {{ mensajeConsolidacion }}
      </p>

      <div class="tarjeta-curso__avance">
        <div class="tarjeta-curso__avance-etiqueta">
          <span>Progreso de registro de notas</span>
          <strong>{{ curso.porcentaje }}%</strong>
        </div>
        <div
          class="tarjeta-curso__barra"
          role="progressbar"
          :aria-valuenow="curso.porcentaje"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`Progreso de notas de ${curso.curso} ${curso.seccion}`"
        >
          <span :style="{ width: `${curso.porcentaje}%` }" />
        </div>
      </div>
    </div>

    <div class="tarjeta-curso__acciones">
      <BaseBoton
        :variante="soloConsulta ? 'secundario' : 'primario'"
        :icono="soloConsulta ? Eye : SquarePen"
        @click="
          situacion === 'FINALIZADO' && !soloConsulta
            ? emit('abrirCompetencias')
            : emit('abrir')
        "
      >
        {{ textoAccion }}
      </BaseBoton>
      <BaseBoton
        v-if="false"
        variante="secundario"
        :icono="Award"
        :deshabilitado="curso.periodoEstado !== 'ABIERTO'"
        :title="curso.periodoEstado !== 'ABIERTO' ? 'El periodo no está abierto' : 'Consultar y consolidar aportes de Física, Química y Biología'"
        @click="curso.periodoEstado === 'ABIERTO' && emit('abrirCompetencias')"
      >
        Cierre por competencias
      </BaseBoton>
    </div>
  </article>
</template>

<style scoped>
.tarjeta-curso {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-xl);
  padding: var(--espacio-xl) var(--espacio-xxl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}
.tarjeta-curso__cuerpo {
  display: grid;
  flex: 1 1 480px;
  gap: var(--espacio-md);
  min-width: 0;
}
.tarjeta-curso__cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}
.tarjeta-curso__cabecera h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}
.tarjeta-curso__estudiantes {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  font-weight: 600;
}
.tarjeta-curso__insignia {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border: 1px solid transparent;
  border-radius: var(--radio-pildora);
  font-size: var(--texto-pequeno);
  font-weight: 600;
}
.tarjeta-curso__punto {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.insignia--advertencia {
  border-color: #fde68a;
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}
.insignia--exito {
  border-color: #bbf7d0;
  background: #f0fdf4;
  color: var(--color-exito-texto);
}
.insignia--neutro {
  border-color: var(--color-borde);
  background: #f1f5f9;
  color: var(--color-texto-secundario);
}
.insignia--info {
  border-color: #bfdbfe;
  background: var(--color-primario-suave);
  color: var(--color-primario);
}
.tarjeta-curso__datos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs) var(--espacio-md);
  margin: 0;
  padding: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  list-style: none;
}
.tarjeta-curso__datos li:not(:last-child)::after {
  content: '|';
  margin-left: var(--espacio-md);
  color: var(--color-borde);
}
.tarjeta-curso__datos strong {
  font-weight: 500;
}
.dato--exito {
  color: var(--color-exito-texto);
}
.dato--advertencia {
  color: var(--color-advertencia-texto);
}
.tarjeta-curso__motivo {
  margin: 0;
  color: var(--color-advertencia-texto);
  font-size: var(--texto-pequeno);
}
.tarjeta-curso__avance {
  display: grid;
  gap: var(--espacio-xs);
  max-width: 640px;
}
.tarjeta-curso__avance-etiqueta {
  display: flex;
  justify-content: space-between;
  font-size: var(--texto-pequeno);
}
.tarjeta-curso__avance-etiqueta strong {
  color: var(--color-primario);
}
.tarjeta-curso__barra {
  overflow: hidden;
  height: 7px;
  border-radius: var(--radio-pildora);
  background: #e2e8f0;
}
.tarjeta-curso__barra span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--color-primario);
}
.tarjeta-curso--exito .tarjeta-curso__barra span {
  background: var(--color-exito);
}
.tarjeta-curso--exito .tarjeta-curso__avance-etiqueta strong {
  color: var(--color-exito-texto);
}
.tarjeta-curso--neutro .tarjeta-curso__barra span {
  background: #94a3b8;
}
.tarjeta-curso--neutro .tarjeta-curso__avance-etiqueta strong {
  color: var(--color-texto-secundario);
}
.tarjeta-curso__acciones {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: center;
  justify-content: flex-end;
}
.tarjeta-curso__cierre-wrap {
  display: inline-flex;
}
.tarjeta-curso__cierre-wrap--deshabilitado {
  cursor: not-allowed;
}
.tarjeta-curso__cierre-wrap--deshabilitado :deep(.base-boton) {
  pointer-events: none;
}
.tarjeta-curso__boton-cerrar {
  background-color: #16a34a !important;
  border-color: #16a34a !important;
  color: #ffffff !important;
  font-weight: 600;
}
.tarjeta-curso__boton-cerrar:hover {
  background-color: #15803d !important;
  border-color: #15803d !important;
}
.tarjeta-curso__boton-cerrar--deshabilitado {
  background-color: #f1f5f9 !important;
  border-color: #cbd5e1 !important;
  color: #94a3b8 !important;
  cursor: not-allowed !important;
  box-shadow: none !important;
}
@media (max-width: 720px) {
  .tarjeta-curso__acciones {
    width: 100%;
    justify-content: stretch;
  }
}
</style>
