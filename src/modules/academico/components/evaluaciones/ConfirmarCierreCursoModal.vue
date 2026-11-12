<script setup lang="ts">
import { computed } from 'vue';
import { AlertTriangle, BookOpen, CircleCheck, Info, Lock, ShieldCheck } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { ValidacionFinalizacion } from '../../types/FinalizacionCurso';
import type { ResumenCursoNotas } from '../../types/EvaluacionesNotas';

interface Props {
  curso: ResumenCursoNotas;
  validacion: ValidacionFinalizacion | null;
  periodoNombre: string;
  finalizando?: boolean;
}

const props = withDefaults(defineProps<Props>(), { finalizando: false });
const abierto = defineModel<boolean>({ default: false });
const emit = defineEmits<{ confirmar: [] }>();

const competencias = computed(() => {
  const resumen = props.validacion?.resumen;
  return resumen ? `${resumen.competencias} competencias evaluadas` : null;
});
const pendientes = computed(() => props.curso.registrosExigidos - props.curso.registrosCalificados);
</script>

<template>
  <BaseModal v-model="abierto" titulo="Confirmar cierre de notas" tamano="amplio">
    <div class="cierre">
      <div class="cierre__intro">
        <span class="cierre__icono"><ShieldCheck :size="24" aria-hidden="true" /></span>
        <p>
          Al cerrar las notas del <strong>{{ periodoNombre }} ({{ curso.anio }})</strong>, las
          calificaciones quedarán consolidadas como resultado oficial y el registro del curso pasará
          a modo solo lectura.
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
        <p v-if="competencias" class="cierre__cobertura">
          <CircleCheck :size="16" aria-hidden="true" /> {{ competencias }}
        </p>
      </section>

      <div v-if="validacion && !validacion.puedeFinalizar" class="cierre__aviso cierre__aviso--borradores">
        <AlertTriangle :size="18" aria-hidden="true" />
        <span>
          <strong>No se puede finalizar el curso:</strong>
          {{ validacion.motivos[0]?.mensaje ?? 'Existen empates bimodal o competencias pendientes de resolución colegiada.' }}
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
          <strong>Importante:</strong> esta acción guarda los promedios oficiales por competencia.
          No podrás modificar las notas ni los entregables de este bimestre después de confirmar.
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
        Confirmar y cerrar curso
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.cierre {
  display: grid;
  gap: var(--espacio-lg);
}
.cierre__intro {
  display: flex;
  gap: var(--espacio-md);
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
  width: 44px;
  height: 44px;
  border-radius: var(--radio);
  background: var(--color-primario-suave);
  color: var(--color-primario);
}
.cierre__resumen {
  display: grid;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #f8fafc;
}
.cierre__resumen header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--espacio-sm);
  padding-bottom: var(--espacio-sm);
  border-bottom: 1px solid var(--color-borde);
}
.cierre__resumen header span {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  text-transform: uppercase;
}
.cierre__resumen dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espacio-md);
  margin: 0;
}
.cierre__resumen dt {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.cierre__resumen dd {
  margin: 0;
  font-weight: 500;
}
.cierre__cobertura {
  display: flex;
  gap: var(--espacio-xs);
  align-items: center;
  margin: 0;
  padding-top: var(--espacio-sm);
  border-top: 1px solid var(--color-borde);
  color: var(--color-exito-texto);
  font-size: var(--texto-secundario);
  font-weight: 500;
}
.cierre__aviso {
  display: flex;
  gap: var(--espacio-sm);
  margin: 0;
  padding: var(--espacio-md) var(--espacio-lg);
  border: 1px solid #fde68a;
  border-radius: var(--radio);
  background: #fffbeb;
  color: var(--color-advertencia-texto);
  font-size: var(--texto-secundario);
}
.cierre__aviso svg {
  flex: none;
  margin-top: 2px;
}
.cierre__borradores-tag {
  color: #b45309;
  font-weight: 600;
}
.cierre__borradores-conteo {
  color: #b45309;
  font-weight: 600;
}
.cierre__aviso--borradores {
  border-color: #fcd34d;
  background: #fffbeb;
  color: #92400e;
}
.cierre__aviso--borradores strong {
  color: #78350f;
}
</style>
