<script setup lang="ts">
import { computed } from 'vue';

import { NOMBRE_INSTITUCION } from '@/shared/config/institucion';
import type { CeldaCompetenciaLibreta, LibretaNotas } from '../../types/LibretaNotas';
import { etiquetaPeriodoRomano } from '../../utils/periodosEtiquetas';

interface Props {
  libreta: LibretaNotas;
}

const props = defineProps<Props>();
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
  return estado === 'NO_VERIFICABLE' ? 'Por verificar' : '';
}

function textoCompetencia(celda: CeldaCompetenciaLibreta): string {
  return textoCelda(celda.estado, celda.nivelLogro ?? celda.resultado);
}
</script>

<template>
  <article class="documento">
    <header class="documento__cabecera">
      <div>
        <strong>{{ NOMBRE_INSTITUCION }}</strong>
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
