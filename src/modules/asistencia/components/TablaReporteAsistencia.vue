<script setup lang="ts">
import { useId } from 'vue';

import type { ResumenAlumno } from '@/modules/asistencia/types/Asistencia';

interface Props {
  alumnos: ResumenAlumno[];
}

defineProps<Props>();

const idTitulo = useId();

const SIN_DATO = '—';

/** `Apellido paterno Apellido materno, Nombres`; el materno puede faltar. */
function nombreCompleto(alumno: ResumenAlumno): string {
  const apellidos = [alumno.apellidoPaterno, alumno.apellidoMaterno].filter(Boolean).join(' ');
  return `${apellidos}, ${alumno.nombres}`;
}

function porcentaje(alumno: ResumenAlumno): string {
  return alumno.porcentajeAsistencia === null ? SIN_DATO : `${alumno.porcentajeAsistencia}%`;
}

/** Tono de la pastilla del porcentaje: desde 90 % bien, desde 80 % atención, por debajo alerta. */
function tonoPorcentaje(alumno: ResumenAlumno): string {
  const valor = alumno.porcentajeAsistencia;
  if (valor === null) {
    return 'neutro';
  }
  return valor >= 90 ? 'exito' : valor >= 80 ? 'advertencia' : 'error';
}

function justificadas(alumno: ResumenAlumno): string {
  return alumno.incidencias === 0 ? SIN_DATO : `${alumno.justificadas}/${alumno.incidencias}`;
}
</script>

<template>
  <div class="tabla-reporte">
    <!-- El título no va en un <caption>: un caption con `display: flex` se encoge a la primera columna. -->
    <div class="tabla-reporte__encabezado">
      <h2 :id="idTitulo" class="tabla-reporte__titulo">Resumen de asistencia por alumno</h2>
      <span class="tabla-reporte__cuenta">
        Mostrando {{ alumnos.length }} {{ alumnos.length === 1 ? 'estudiante' : 'estudiantes' }}
      </span>
    </div>
    <table class="tabla-reporte__tabla" :aria-labelledby="idTitulo">
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">Estudiante</th>
          <th scope="col" class="tabla-reporte__numero">Presente</th>
          <th scope="col" class="tabla-reporte__numero">Tardanzas</th>
          <th scope="col" class="tabla-reporte__numero">Inasistencias</th>
          <th scope="col" class="tabla-reporte__numero">% Asistencia</th>
          <th scope="col" class="tabla-reporte__numero">Justificadas</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(alumno, indice) in alumnos" :key="alumno.matriculaId">
          <td class="tabla-reporte__orden">{{ String(indice + 1).padStart(2, '0') }}</td>
          <td>
            <span class="tabla-reporte__nombre">{{ nombreCompleto(alumno) }}</span>
            <span class="tabla-reporte__dni">DNI: {{ alumno.dni }}</span>
          </td>
          <td class="tabla-reporte__numero">{{ alumno.presentes }}</td>
          <td class="tabla-reporte__numero tabla-reporte__numero--tardanza">
            {{ alumno.tardanzas }}
          </td>
          <td class="tabla-reporte__numero tabla-reporte__numero--inasistencia">
            {{ alumno.inasistencias }}
          </td>
          <td class="tabla-reporte__numero">
            <span
              class="tabla-reporte__pastilla"
              :class="`tabla-reporte__pastilla--${tonoPorcentaje(alumno)}`"
            >
              {{ porcentaje(alumno) }}
            </span>
          </td>
          <td class="tabla-reporte__numero">
            <span class="tabla-reporte__pastilla tabla-reporte__pastilla--neutro">
              {{ justificadas(alumno) }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* Solo se desplaza en horizontal si la pantalla es angosta; en vertical la página entera es la que baja. */
.tabla-reporte {
  overflow-x: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.tabla-reporte__tabla {
  width: 100%;
  font-size: var(--texto-normal);
  color: var(--color-texto);
  border-collapse: collapse;
}

.tabla-reporte__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-lg);
  border-bottom: 1px solid var(--color-borde);
}

.tabla-reporte__titulo {
  margin: 0;
  font-size: var(--texto-seccion);
  font-weight: 700;
}

.tabla-reporte__cuenta {
  font-size: var(--texto-secundario);
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.tabla-reporte__tabla th,
.tabla-reporte__tabla td {
  height: var(--alto-fila-tabla);
  padding: var(--espacio-sm) var(--espacio-lg);
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--color-borde);
}

.tabla-reporte__tabla th {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background-color: var(--color-fondo);
}

.tabla-reporte__tabla tbody tr:last-child td {
  border-bottom: none;
}

.tabla-reporte__tabla .tabla-reporte__numero {
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.tabla-reporte__orden {
  width: 56px;
  font-variant-numeric: tabular-nums;
  color: var(--color-texto-secundario);
}

.tabla-reporte__nombre,
.tabla-reporte__dni {
  display: block;
}

.tabla-reporte__dni {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.tabla-reporte__numero--tardanza {
  color: var(--color-advertencia-texto);
}

.tabla-reporte__numero--inasistencia {
  color: var(--color-error);
}

.tabla-reporte__pastilla {
  --pastilla-color: var(--color-texto-secundario);

  display: inline-block;
  padding: 2px var(--espacio-md);
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--pastilla-color);
  background-color: color-mix(in srgb, var(--pastilla-color) 12%, transparent);
  border-radius: 999px;
}

.tabla-reporte__pastilla--exito {
  --pastilla-color: var(--color-exito-texto);
}

.tabla-reporte__pastilla--advertencia {
  --pastilla-color: var(--color-advertencia-texto);
}

.tabla-reporte__pastilla--error {
  --pastilla-color: var(--color-error);
}
</style>
