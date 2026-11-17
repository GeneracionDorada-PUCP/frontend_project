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
          <th class="centro">Obs.</th>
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
          <td colspan="2" style="background: #f8fafc; font-weight: 600;">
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
  padding: 32px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
}
.documento__tabla-asistencia,
.documento__tabla-comportamiento,
.documento__tabla-apreciaciones {
  width: 100%;
  margin-top: 16px;
  border-collapse: collapse;
  border: 1px solid #334155;
}
.documento__tabla-asistencia th,
.documento__tabla-asistencia td,
.documento__tabla-comportamiento th,
.documento__tabla-comportamiento td,
.documento__tabla-apreciaciones th,
.documento__tabla-apreciaciones td {
  border: 1px solid #334155;
  padding: 6px 8px;
  font-size: 11px;
}
.documento__cabecera {
  display: flex;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 3px solid #1e40af;
}
.documento__cabecera strong {
  display: block;
  font-size: 18px;
}
.documento__datos {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin: 16px 0;
}
.documento__datos dt {
  color: #64748b;
  font-size: 11px;
  text-transform: uppercase;
}
.documento__datos dd {
  margin: 0;
  font-weight: 600;
}
h2 {
  margin: 16px 0 8px;
  color: #1e40af;
  font-size: 14px;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  padding: 6px 8px;
  border: 1px solid #cbd5e1;
  text-align: center;
}
th {
  background: #f1f5f9;
  font-size: 11px;
}
.izquierda {
  text-align: left;
}
.final {
  font-weight: 700;
}
.documento__nota {
  margin: 16px 0 0;
  color: #64748b;
  font-size: 11px;
}
</style>
