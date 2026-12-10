<script setup lang="ts">
import { computed } from 'vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { FilaCierreGeneral } from '../../types/CierreGeneral';
import { clasificarDetalle, pendienteCurso, textoLegible } from '../../utils/seguimientoCierre';

const props = defineProps<{ fila: FilaCierreGeneral | null; ultimoPeriodo: boolean }>();
const abierto = defineModel<boolean>({ default: false });
const grupos = computed(() => {
  const grupos = new Map<string, { motivo: string; informativo: boolean; estudiantes: Map<string, string[]> }>();
  for (const detalle of props.fila?.detalleBloqueos ?? []) {
    const clasificacion = clasificarDetalle(detalle, props.fila!, props.ultimoPeriodo);
    const clave = `${clasificacion.informativo}:${clasificacion.motivo}`;
    const grupo = grupos.get(clave) ?? { ...clasificacion, estudiantes: new Map<string, string[]>() };
    const estudiante = textoLegible(detalle.estudiante || (detalle.matriculaId ? 'Estudiante sin nombre en la respuesta' : 'Curso / planificación'));
    const lineas = grupo.estudiantes.get(estudiante) ?? [];
    lineas.push(textoLegible([detalle.competencia, ...detalle.entregables.map(e => e.titulo)].filter(Boolean).join(' · ')));
    grupo.estudiantes.set(estudiante, lineas);
    grupos.set(clave, grupo);
  }
  return [...grupos.values()].sort((a, b) => Number(a.informativo) - Number(b.informativo));
});
</script>

<template>
  <BaseModal v-model="abierto" titulo="Detalle de preparación del cierre" tamano="amplio">
    <div v-if="fila" class="detalle">
      <h3>{{ fila.curso }} · {{ fila.grado }} {{ fila.seccion }}</h3>
      <p>Docente responsable: <strong>{{ fila.docente }}</strong></p>
      <p>{{ pendienteCurso(fila) }}</p>
      <p v-if="fila.estadoFinalizacion === 'EN_PROCESO' && fila.configuracion === 'CONFIGURADA'">
        En proceso significa que falta la finalización docente; no demuestra que existan errores de notas.
      </p>
      <section v-for="grupo in grupos" :key="grupo.motivo">
        <h4>{{ grupo.informativo ? 'Información' : 'Pendiente por revisar' }} · {{ grupo.motivo }}</h4>
        <ul>
          <li v-for="[estudiante, lineas] in grupo.estudiantes" :key="estudiante">
            <strong>{{ estudiante }}</strong>
            <ul><li v-for="linea in [...new Set(lineas)]" :key="linea">{{ linea }}</li></ul>
          </li>
        </ul>
      </section>
      <section v-if="fila.observaciones.length">
        <h4>{{ fila.configuracion === 'INCOMPLETA' ? 'Configuración que requiere atención' : 'Observaciones informativas' }}</h4>
        <ul><li v-for="(observacion, indice) in fila.observaciones" :key="indice">{{ textoLegible(observacion) }}</li></ul>
      </section>
      <p v-if="!grupos.length">No se registraron pendientes detallados para este curso.</p>
      <p v-if="!ultimoPeriodo">Una competencia no trabajada no exige por defecto un instrumento en este bimestre. Un resultado pendiente sin instrumento requiere revisión; no equivale automáticamente a una competencia no trabajada.</p>
      <p>Consulta de solo lectura. El docente registra y valida sus notas; el Director realiza el cierre institucional cuando se cumplan todos los requisitos del periodo.</p>
      <p>Los detalles son diagnósticos del seguimiento; no sustituyen la validación de finalización docente.</p>
    </div>
  </BaseModal>
</template>

<style scoped>
.detalle { display: grid; gap: var(--espaciado-md); }
h3, h4, p { margin: 0; }
section { padding: var(--espaciado-md); border: 1px solid var(--color-borde); border-radius: var(--radio-sm); }
li { margin-top: var(--espaciado-xs); }
</style>
