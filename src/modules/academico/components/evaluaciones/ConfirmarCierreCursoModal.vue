<script setup lang="ts">
import { computed } from 'vue';
import { AlertTriangle, BookOpen, Info, Lock, ShieldCheck } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { ValidacionFinalizacion } from '../../types/FinalizacionCurso';
import type { ResumenCursoNotas } from '../../types/EvaluacionesNotas';
import { resumirCoberturaAnual } from '../../utils/resumirMotivosCierre';

interface Props {
  curso: ResumenCursoNotas;
  validacion: ValidacionFinalizacion | null;
  periodoNombre: string;
  finalizando?: boolean;
}

const props = withDefaults(defineProps<Props>(), { finalizando: false });
const abierto = defineModel<boolean>({ default: false });
const emit = defineEmits<{ confirmar: [] }>();

const pendientes = computed(() => props.curso.registrosExigidos - props.curso.registrosCalificados);
const mensajeBloqueo = computed(() => {
  const motivos = props.validacion?.motivos ?? [];
  return (
    resumirCoberturaAnual(motivos) ??
    motivos[0]?.mensaje ??
    'Existen notas pendientes o requisitos sin completar.'
  );
});
</script>

<template>
  <BaseModal v-model="abierto" titulo="Confirmar cierre de contenidos" tamano="amplio">
    <div class="cierre">
      <div class="cierre__intro">
        <span class="cierre__icono"><ShieldCheck :size="24" aria-hidden="true" /></span>
        <p>
          Al cerrar los contenidos del <strong>{{ periodoNombre }} ({{ curso.anio }})</strong>, las
          hojas y notas del curso pasarán a modo solo lectura. La nota final por competencia se
          consolidará posteriormente con los aportes de todos los cursos del área.
        </p>
      </div>

      <section class="cierre__resumen" aria-label="Resumen del curso">
        <header>
          <span><BookOpen :size="16" aria-hidden="true" /> Curso</span>
          <strong>{{ curso.curso }}</strong>
        </header>
        <dl>
          <div>
            <dt>Grado y sección</dt>
            <dd>{{ curso.grado }} · {{ curso.seccion }}</dd>
          </div>
          <div>
            <dt>Periodo académico</dt>
            <dd>{{ periodoNombre }} · Año lectivo {{ curso.anio }}</dd>
          </div>
          <div>
            <dt>Estudiantes sin pendientes</dt>
            <dd>{{ curso.estudiantesCompletos }} de {{ curso.estudiantes }}</dd>
          </div>
          <div>
            <dt>Hojas de evaluación</dt>
            <dd>
              {{ curso.entregablesHoja }} entregables ({{ pendientes }} notas pendientes)
              <span v-if="curso.entregablesBorrador > 0" class="cierre__borradores-tag">
                · {{ curso.entregablesBorrador }} en borrador
              </span>
            </dd>
          </div>
          <div v-if="curso.entregablesBorrador > 0">
            <dt>Entregables en borrador</dt>
            <dd class="cierre__borradores-conteo">
              {{ curso.entregablesBorrador }}
              {{
                curso.entregablesBorrador === 1
                  ? 'borrador sin publicar'
                  : 'borradores sin publicar'
              }}
            </dd>
          </div>
        </dl>
      </section>

      <div v-if="validacion && !validacion.puedeFinalizar" class="cierre__aviso cierre__aviso--borradores">
        <AlertTriangle :size="18" aria-hidden="true" />
        <span>
          <strong>No se pueden cerrar las notas:</strong>
          {{ mensajeBloqueo }}
        </span>
      </div>

      <div v-if="curso.entregablesBorrador > 0" class="cierre__aviso cierre__aviso--borradores">
        <AlertTriangle :size="18" aria-hidden="true" />
        <span>
          <strong>Entregables en borrador:</strong> Este curso tiene
          <strong
            >{{ curso.entregablesBorrador }}
            {{
              curso.entregablesBorrador === 1 ? 'entregable en borrador' : 'entregables en borrador'
            }}</strong
          >. Una vez confirmado el cierre, no se podrán publicar, calificar ni modificar; quedarán
          archivados permanentemente.
        </span>
      </div>

      <p class="cierre__aviso">
        <Info :size="18" aria-hidden="true" />
        <span>
          <strong>Importante:</strong> esta acción solo cierra los contenidos de este curso.
          No sella la etapa de competencias: la nota final por periodo podrá ser revisada y editada
          por los docentes autorizados hasta el cierre institucional del periodo.
        </span>
      </p>
    </div>

    <template #pie>
      <BaseBoton variante="cancelar" data-autofocus @click="abierto = false">Cancelar</BaseBoton>
      <BaseBoton
        :icono="Lock"
        :cargando="finalizando"
        :deshabilitado="Boolean(validacion && !validacion.puedeFinalizar)"
        @click="emit('confirmar')"
      >
        Confirmar y cerrar contenidos
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.cierre {
  display: grid;
  gap: var(--espaciado-lg);
}
.cierre__intro {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
}
.cierre__intro p {
  margin: 0;
  color: var(--color-texto-secundario);
}
.cierre__icono {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  border-radius: var(--radio-sm);
  background: var(--color-primario-10);
  color: var(--color-primario);
}
.cierre__resumen {
  display: grid;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-fondo);
}
.cierre__resumen header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--espaciado-sm);
  padding-bottom: var(--espaciado-sm);
  border-bottom: 1px solid var(--color-borde);
}
.cierre__resumen header span {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}
.cierre__resumen dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espaciado-md);
  margin: 0;
}
.cierre__resumen dt {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.cierre__resumen dd {
  margin: 0;
  font-weight: var(--peso-medio);
}
.cierre__cobertura {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: center;
  margin: 0;
  padding-top: var(--espaciado-sm);
  border-top: 1px solid var(--color-borde);
  color: var(--color-exito);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
}
.cierre__aviso {
  display: flex;
  gap: var(--espaciado-sm);
  margin: 0;
  padding: var(--espaciado-md) var(--espaciado-lg);
  border: 1px solid var(--color-advertencia-35);
  border-left: 4px solid var(--color-advertencia);
  border-radius: var(--radio-sm);
  background: var(--color-advertencia-10);
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-secundario);
}
.cierre__aviso svg {
  flex: none;
  margin-top: 2px;
}
.cierre__borradores-tag {
  color: var(--color-advertencia-texto);
  font-weight: var(--peso-enfasis);
}
.cierre__borradores-conteo {
  color: var(--color-advertencia-texto);
  font-weight: var(--peso-enfasis);
}
.cierre__aviso--borradores {
  border-color: var(--color-advertencia-35);
  background: var(--color-advertencia-10);
  color: var(--color-advertencia-texto);
}
.cierre__aviso--borradores strong {
  color: var(--color-advertencia-texto);
}
</style>
