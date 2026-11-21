<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { FilaCierreGeneral } from '../../types/CierreGeneral';
import { pendienteCurso } from '../../utils/seguimientoCierre';
import DetallePreparacionCierre from './DetallePreparacionCierre.vue';

const props = defineProps<{ filas: FilaCierreGeneral[]; ultimoPeriodo: boolean; contexto: string }>();
const seccion = ref('');
const docente = ref('');
const seleccionada = ref<FilaCierreGeneral | null>(null);
const detalleAbierto = ref(false);
const claveSeccion = (fila: FilaCierreGeneral) => `${fila.grado} · ${fila.seccion}`;
const secciones = computed(() => [...new Set(props.filas.map(claveSeccion))].sort());
const docentes = computed(() => [...new Set(props.filas.map(f => f.docente))].sort());
const opcionesSecciones = computed(() => [{ valor: '', etiqueta: 'Todas las secciones' }, ...secciones.value.map(s => ({ valor: s, etiqueta: s }))]);
const opcionesDocentes = computed(() => [{ valor: '', etiqueta: 'Todos los docentes' }, ...docentes.value.map(d => ({ valor: d, etiqueta: d }))]);
const grupos = computed(() => secciones.value.filter(s => !seccion.value || s === seccion.value).map(nombre => {
  const filas = props.filas.filter(f => claveSeccion(f) === nombre && (!docente.value || f.docente === docente.value))
    .sort((a, b) => Number(b.bloquea) - Number(a.bloquea) || a.curso.localeCompare(b.curso));
  return { nombre, filas, finalizadas: filas.filter(f => f.estadoFinalizacion === 'FINALIZADO').length };
}).filter(g => g.filas.length));
watch(() => props.contexto, () => {
  seccion.value = ''; docente.value = ''; detalleAbierto.value = false; seleccionada.value = null;
});
function verDetalle(fila: FilaCierreGeneral) { seleccionada.value = fila; detalleAbierto.value = true; }
</script>

<template>
  <section class="seguimiento academico-panel" aria-label="Seguimiento por sección">
    <h3>Seguimiento por sección</h3>
    <div class="filtros">
      <BaseSelect v-model="seccion" etiqueta="Sección" :opciones="opcionesSecciones" />
      <BaseSelect v-model="docente" etiqueta="Docente" :opciones="opcionesDocentes" />
    </div>
    <p>Los filtros solo cambian la consulta. El cierre institucional considera todas las asignaciones.</p>
    <div class="tabla">
      <table aria-label="Resumen por sección">
        <thead><tr><th>Sección</th><th>Asignaciones</th><th>Finalizadas</th><th>Por finalizar</th><th>Bloquean el cierre</th></tr></thead>
        <tbody><tr v-for="grupo in grupos" :key="grupo.nombre">
          <td>{{ grupo.nombre }}</td><td>{{ grupo.filas.length }}</td><td>{{ grupo.finalizadas }}</td>
          <td>{{ grupo.filas.filter(f => f.estadoFinalizacion !== 'FINALIZADO' && f.configuracion !== 'NO_EVALUABLE').length }}</td>
          <td>{{ grupo.filas.filter(f => f.bloquea).length }}</td>
        </tr></tbody>
      </table>
    </div>
    <section v-for="grupo in grupos" :key="grupo.nombre" :aria-label="`Cursos de ${grupo.nombre}`">
      <h4>{{ grupo.nombre }}</h4>
      <div class="tabla">
        <table aria-label="Cursos del bimestre">
          <thead><tr><th>Curso</th><th>Sección</th><th>Docente</th><th>Estado</th><th>Pendientes</th><th>Acción</th></tr></thead>
          <tbody><tr v-for="fila in grupo.filas" :key="fila.asignacionCursoId">
            <td>{{ fila.curso }}</td><td>{{ grupo.nombre }}</td><td>{{ fila.docente }}</td>
            <td>{{ fila.configuracion === 'NO_EVALUABLE' ? 'No evaluable' : fila.estadoFinalizacion === 'FINALIZADO' ? 'Finalizado' : 'Finalización pendiente' }}</td>
            <td><span :class="{ pendiente: fila.bloquea }">{{ pendienteCurso(fila) }}</span></td>
            <td><BaseBoton variante="secundario" :aria-label="`Ver detalle de ${fila.curso}, ${grupo.nombre}`" @click="verDetalle(fila)">Ver detalle</BaseBoton></td>
          </tr></tbody>
        </table>
      </div>
    </section>
    <p v-if="!grupos.length">No hay asignaciones que coincidan con los filtros.</p>
    <DetallePreparacionCierre v-model="detalleAbierto" :fila="seleccionada" :ultimo-periodo="ultimoPeriodo" />
  </section>
</template>

<style scoped>
.seguimiento { padding: var(--espaciado-lg); display: grid; gap: var(--espaciado-md); }
h3, h4, p { margin: 0; }
.filtros { display: flex; flex-wrap: wrap; gap: var(--espaciado-md); }
.tabla { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: var(--fuente-secundario); }
th, td { padding: var(--espaciado-md) var(--espaciado-lg); text-align: left; border-bottom: 1px solid var(--color-borde); }
th { background: var(--color-superficie-neutra); color: var(--color-texto-secundario); font-size: var(--fuente-secundario); font-weight: var(--peso-enfasis); }
.pendiente { color: var(--color-advertencia-texto); }
section > h4 { padding: var(--espaciado-md) 0; }
</style>
