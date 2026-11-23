<script setup lang="ts">
import { computed } from 'vue';

import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';
import type { CeldaCompetenciaLibreta, LibretaNotas } from '../../types/LibretaNotas';
import { etiquetaPeriodoRomano } from '../../utils/periodosEtiquetas';

interface Props {
  libreta: LibretaNotas;
}

const props = defineProps<Props>();
const institucion = useInstitucionStore();
const fechaEmision = new Date().toLocaleDateString('es-PE');
const total = computed(() => props.libreta.periodos.length);

function textoCelda(estado: string, resultado: string | null): string {
  if (estado === 'CALIFICADO') {
    return resultado ?? '';
  }
  if (estado === 'PENDIENTE') {
    return 'Pendiente';
  }
  if (estado === 'EXONERADO') {
    return 'EXO';
  }
  if (estado === 'NO_VERIFICABLE') {
    return 'Por verificar';
  }
  return estado === 'NO_TRABAJADA' ? 'No trabajada' : '';
}

function textoCompetencia(celda: CeldaCompetenciaLibreta): string {
  return textoCelda(celda.estado, celda.nivelLogro ?? celda.resultado);
}

function obtenerAsistenciaPeriodo(periodoId: string) {
  return props.libreta.asistencia?.find((a) => a.periodoAcademicoId === periodoId);
}

function obtenerComportamientoPeriodo(periodoId: string): string | null {
  return props.libreta.comportamiento?.find((c) => c.periodoAcademicoId === periodoId)?.nota ?? null;
}

function obtenerApreciacionPeriodo(periodoId: string): string | null {
  return props.libreta.apreciaciones?.find((a) => a.periodoAcademicoId === periodoId)?.texto ?? null;
}
</script>

<template>
  <article class="documento">
    <header class="documento__cabecera">
      <div>
        <strong>{{ institucion.nombre }}</strong>
        <span>Libreta de notas · Año lectivo {{ libreta.anio }}</span>
      </div>
      <span>Emitido: {{ fechaEmision }}</span>
    </header>

    <dl class="documento__datos">
      <div>
        <dt>Estudiante</dt>
        <dd>{{ libreta.estudiante.nombre }}</dd>
      </div>
      <div>
        <dt>Código / DNI</dt>
        <dd>{{ libreta.estudiante.codigo }} · {{ libreta.estudiante.dni ?? 'Sin DNI' }}</dd>
      </div>
      <div>
        <dt>Grado y sección</dt>
        <dd>{{ libreta.grado }} · {{ libreta.seccion }}</dd>
      </div>
      <div v-if="libreta.tutor">
        <dt>Tutor de aula</dt>
        <dd>{{ libreta.tutor }}</dd>
      </div>
    </dl>

    <h2>Resultados por curso</h2>
    <table>
      <thead>
        <tr>
          <th class="izquierda">Curso</th>
          <th class="izquierda">Docente</th>
          <th v-for="periodo in libreta.periodos" :key="periodo.id">
            {{ etiquetaPeriodoRomano(periodo.orden, total) }}
          </th>
          <th>Final*</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="curso in libreta.cursos" :key="curso.asignacionCursoId">
          <td class="izquierda">{{ curso.curso }}</td>
          <td class="izquierda">{{ curso.docente }}</td>
          <td v-for="bimestre in curso.bimestres" :key="bimestre.periodoAcademicoId">
            {{ textoCelda(bimestre.estado, bimestre.resultado) }}
          </td>
          <td class="final">{{ curso.calificacionFinal ?? '' }}</td>
        </tr>
      </tbody>
    </table>

    <template v-if="libreta.competencias.length">
      <h2>Resultados oficiales por competencia</h2>
      <table>
        <thead>
          <tr>
            <th class="izquierda">Competencia</th>
            <th v-for="periodo in libreta.periodos" :key="periodo.id">
              {{ etiquetaPeriodoRomano(periodo.orden, total) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="competencia in libreta.competencias" :key="competencia.competenciaId">
            <td class="izquierda">{{ competencia.competencia }}</td>
            <td v-for="celda in competencia.bimestres" :key="celda.periodoAcademicoId">
              {{ textoCompetencia(celda) }}
            </td>
          </tr>
        </tbody>
      </table>
    </template>

    <h2>Resumen de asistencia del estudiante</h2>
    <table class="documento__tabla-asistencia">
      <thead>
        <tr>
          <th rowspan="2" class="centro">Periodo</th>
          <th colspan="2" class="centro">Inasistencias</th>
          <th colspan="2" class="centro">Tardanzas</th>
        </tr>
        <tr>
          <th class="centro">Justificadas</th>
          <th class="centro">Injustificadas</th>
          <th class="centro">Justificadas</th>
          <th class="centro">Injustificadas</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="periodo in libreta.periodos" :key="periodo.id">
          <td class="centro"><strong>{{ periodo.orden }}</strong></td>
          <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.inasistenciasJustificadas ?? 0 }}</td>
          <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.inasistenciasInjustificadas ?? 0 }}</td>
          <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.tardanzasJustificadas ?? 0 }}</td>
          <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.tardanzasInjustificadas ?? 0 }}</td>
        </tr>
      </tbody>
    </table>

    <table class="documento__tabla-comportamiento">
      <thead>
        <tr>
          <th class="izquierda">COMPORTAMIENTO*</th>
          <th v-for="periodo in libreta.periodos" :key="periodo.id" class="centro">
            {{ etiquetaPeriodoRomano(periodo.orden, total) }}
          </th>
          <th class="centro">Final</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="izquierda">
            <small>*AD = Muy Bueno / A = Bueno / B = Regular / C = Deficiente</small>
          </td>
          <td v-for="periodo in libreta.periodos" :key="periodo.id" class="centro">
            {{ obtenerComportamientoPeriodo(periodo.id) ?? '—' }}
          </td>
          <td class="centro">—</td>
        </tr>
      </tbody>
    </table>

    <table class="documento__tabla-apreciaciones">
      <thead>
        <tr>
          <th class="izquierda">APRECIACIONES DEL TUTOR SOBRE EL COMPORTAMIENTO DEL ESTUDIANTE</th>
          <th class="centro" style="width: 160px;">FIRMA</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="periodo in libreta.periodos" :key="periodo.id">
          <td>
            <strong>{{ periodo.orden }}ª: </strong>
            {{ obtenerApreciacionPeriodo(periodo.id) ?? '—' }}
          </td>
          <td class="centro" style="height: 38px;"></td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td colspan="2" class="documento__tutor-pie">
            NOMBRE DEL TUTOR: {{ libreta.tutor || 'Docente Tutor No Asignado' }}
          </td>
        </tr>
      </tfoot>
    </table>

    <p class="documento__nota">
      * La calificación final es el promedio referencial de los periodos y aparece solo cuando todos
      tienen resultado. No constituye una nota anual oficial ni una decisión de promoción.
    </p>
  </article>
</template>

<style scoped>
.documento {
  width: 1040px;
  padding: var(--espaciado-3xl);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--fuente-secundario);
}
.documento__tabla-asistencia,
.documento__tabla-comportamiento,
.documento__tabla-apreciaciones {
  width: 100%;
  margin-top: var(--espaciado-lg);
  border-collapse: collapse;
  border: 1px solid var(--color-texto);
}
.documento__tabla-asistencia th,
.documento__tabla-asistencia td,
.documento__tabla-comportamiento th,
.documento__tabla-comportamiento td,
.documento__tabla-apreciaciones th,
.documento__tabla-apreciaciones td {
  border: 1px solid var(--color-texto);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
}
.documento__tutor-pie {
  background: var(--color-fondo);
  font-weight: var(--peso-enfasis);
}
.documento__cabecera {
  display: flex;
  justify-content: space-between;
  padding-bottom: var(--espaciado-md);
  border-bottom: 3px solid var(--color-primario);
}
.documento__cabecera strong {
  display: block;
  font-size: var(--fuente-titulo-3);
}
.documento__datos {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--espaciado-md);
  margin: var(--espaciado-lg) 0;
}
.documento__datos dt {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.documento__datos dd {
  margin: 0;
  font-weight: var(--peso-enfasis);
}
h2 {
  margin: var(--espaciado-lg) 0 var(--espaciado-sm);
  color: var(--color-primario);
  font-size: var(--fuente-secundario);
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border: 1px solid var(--color-borde-campo);
  text-align: center;
}
th {
  background: var(--color-superficie-neutra);
  font-size: var(--fuente-pequeno);
}
.izquierda {
  text-align: left;
}
.final {
  font-weight: var(--peso-fuerte);
}
.documento__nota {
  margin: var(--espaciado-lg) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
</style>
