<script setup lang="ts">
import { computed } from 'vue';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Lock,
  ShieldCheck,
  SquarePen,
  Users,
} from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type {
  HojaCursoNotas,
  ResumenCursoNotas,
} from '../../types/EvaluacionesNotas';
import { etiquetaCompetencias } from '../../utils/competenciasEntregable';

interface Props {
  curso: ResumenCursoNotas;
  hojas: HojaCursoNotas[];
  periodoNombre: string;
  cursoEditable: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  irAHoja: [hojaId: string];
  confirmarCierre: [];
}>();

const abierto = defineModel<boolean>('abierto', { default: false });

const totalEstudiantes = computed(() => props.curso.estudiantes);
const totalHojas = computed(() => props.hojas.length);
const hojasCompletas = computed(
  () => props.hojas.filter((h) => h.pendientes === 0 && h.total > 0).length,
);
const totalPendientes = computed(() =>
  props.hojas.reduce((acc, h) => acc + h.pendientes, 0),
);
const totalExoneraciones = computed(() =>
  props.hojas.reduce((acc, h) => acc + h.exonerados, 0),
);

const hojasConPendientes = computed(() =>
  props.hojas.filter((h) => h.pendientes > 0),
);

const listoParaFinalizar = computed(
  () =>
    props.cursoEditable &&
    totalHojas.value > 0 &&
    totalPendientes.value === 0 &&
    props.curso.entregablesBorrador === 0,
);

function handleIrAHoja(hojaId: string): void {
  abierto.value = false;
  emit('irAHoja', hojaId);
}

function handleProcederFinalizacion(): void {
  emit('confirmarCierre');
}
</script>

<template>
  <BaseModal
    v-model="abierto"
    titulo="Revisión y Finalización de Contenidos del Bimestre"
    tamano="amplio"
  >
    <div class="revision-contenidos">
      <!-- Encabezado con datos del curso -->
      <header class="revision-contenidos__cabecera">
        <div class="revision-contenidos__info">
          <h3>{{ curso.curso }} — {{ curso.grado }} {{ curso.seccion }}</h3>
          <p>
            {{ periodoNombre }} · Año lectivo {{ curso.anio }} · Docente:
            <strong>{{ curso.docente }}</strong>
          </p>
        </div>
      </header>

      <!-- Tarjetas de métricas del periodo (PDF Pág. 10) -->
      <div class="revision-contenidos__metricas">
        <div class="revision-contenidos__card">
          <span class="revision-contenidos__card-icono"><Users :size="20" /></span>
          <div>
            <span class="revision-contenidos__card-etiqueta">Nómina total</span>
            <strong>{{ totalEstudiantes }} estudiantes</strong>
          </div>
        </div>

        <div class="revision-contenidos__card">
          <span class="revision-contenidos__card-icono"><FileText :size="20" /></span>
          <div>
            <span class="revision-contenidos__card-etiqueta">Hojas terminales</span>
            <strong>{{ totalHojas }} entregables</strong>
          </div>
        </div>

        <div class="revision-contenidos__card revision-contenidos__card--exito">
          <span class="revision-contenidos__card-icono"><FileCheck :size="20" /></span>
          <div>
            <span class="revision-contenidos__card-etiqueta">Hojas al 100%</span>
            <strong>{{ hojasCompletas }} de {{ totalHojas }}</strong>
          </div>
        </div>

        <div
          class="revision-contenidos__card"
          :class="{ 'revision-contenidos__card--alerta': totalPendientes > 0 }"
        >
          <span class="revision-contenidos__card-icono"><Clock :size="20" /></span>
          <div>
            <span class="revision-contenidos__card-etiqueta">Notas pendientes</span>
            <strong>{{ totalPendientes }} registros</strong>
          </div>
        </div>

        <div class="revision-contenidos__card">
          <span class="revision-contenidos__card-icono"><ShieldCheck :size="20" /></span>
          <div>
            <span class="revision-contenidos__card-etiqueta">Exoneraciones</span>
            <strong>{{ totalExoneraciones }} autorizadas</strong>
          </div>
        </div>

        <div class="revision-contenidos__card">
          <span class="revision-contenidos__card-icono"><Lock :size="20" /></span>
          <div>
            <span class="revision-contenidos__card-etiqueta">Estado contenidos</span>
            <strong>{{ curso.estadoFinalizacion === 'FINALIZADO' ? 'Finalizado' : 'Abierto' }}</strong>
          </div>
        </div>
      </div>

      <!-- Alertas de estado previo a finalizar -->
      <div v-if="curso.entregablesBorrador > 0" class="revision-contenidos__aviso-borrador">
        <AlertTriangle :size="18" aria-hidden="true" />
        <div>
          <strong>Entregables en borrador detectados:</strong>
          <p>
            Existen {{ curso.entregablesBorrador }} entregables en estado borrador. Debes publicarlos
            o eliminarlos antes de consolidar la fase de contenidos.
          </p>
        </div>
      </div>

      <div v-if="totalPendientes > 0" class="revision-contenidos__aviso-bloqueo">
        <AlertTriangle :size="18" aria-hidden="true" />
        <div>
          <strong>Calificaciones pendientes de registrar:</strong>
          <p>
            No se puede finalizar la fase de contenidos mientras existan hojas con calificaciones
            pendientes. Revisa la lista inferior y haz clic en "Completar notas" para registrar las
            calificaciones faltantes.
          </p>
        </div>
      </div>

      <div v-else-if="listoParaFinalizar" class="revision-contenidos__aviso-listo">
        <CheckCircle2 :size="20" aria-hidden="true" />
        <div>
          <strong>¡Todo listo para finalizar contenidos!</strong>
          <p>
            Todas las hojas terminales obligatorias tienen notas completas o exoneraciones
            autorizadas. Al finalizar, se sellará la fase de contenidos y los promedios ponderados
            alimentarán a las competencias (AC-H11).
          </p>
        </div>
      </div>

      <!-- Tabla de hojas con pendientes o revisión -->
      <section class="revision-contenidos__seccion-tabla">
        <header class="revision-contenidos__tabla-cabecera">
          <h4>
            {{
              hojasConPendientes.length > 0
                ? 'Hojas que requieren atención directa'
                : 'Detalle de hojas evaluables del periodo'
            }}
          </h4>
          <span class="revision-contenidos__conteo-hojas">
            {{ hojasConPendientes.length }} pendientes de cierre
          </span>
        </header>

        <div class="revision-contenidos__tabla-wrap">
          <table class="revision-contenidos__tabla">
            <thead>
              <tr>
                <th scope="col">Entregable Hoja</th>
                <th scope="col">Unidad / Padre</th>
                <th scope="col">Competencia Asociada</th>
                <th scope="col" class="texto-centro">Avance</th>
                <th scope="col" class="texto-centro">Pendientes</th>
                <th scope="col" class="texto-centro">Acción Directa</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="hoja in hojas"
                :key="hoja.id"
                :class="{ 'revision-contenidos__fila--pendiente': hoja.pendientes > 0 }"
              >
                <td>
                  <strong>{{ hoja.titulo }}</strong>
                  <small>Peso: {{ hoja.pesoComponente }} pts</small>
                </td>
                <td>
                  <span v-if="hoja.unidad">{{ hoja.unidad.titulo }}</span>
                  <span v-else class="texto-apagado">Sin unidad</span>
                </td>
                <td>
                  <span v-if="hoja.competencia" class="revision-contenidos__tag-comp">
                    <Award :size="13" /> {{ etiquetaCompetencias(hoja)?.nombre }}
                  </span>
                  <span v-else class="texto-apagado">Sin competencia directa</span>
                </td>
                <td class="texto-centro">
                  <strong>{{ hoja.calificados }}</strong> / {{ hoja.total }}
                </td>
                <td class="texto-centro">
                  <span
                    class="revision-contenidos__badge-pend"
                    :class="{ 'revision-contenidos__badge-pend--alerta': hoja.pendientes > 0 }"
                  >
                    {{ hoja.pendientes }}
                  </span>
                </td>
                <td class="texto-centro">
                  <BaseBoton
                    tamano="sm"
                    :variante="hoja.pendientes > 0 ? 'primario' : 'secundario'"
                    :icono="SquarePen"
                    @click="handleIrAHoja(hoja.id)"
                  >
                    {{ hoja.pendientes > 0 ? 'Completar notas' : 'Ver notas' }}
                  </BaseBoton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Pie de acciones -->
      <footer class="revision-contenidos__pie">
        <BaseBoton variante="texto" :icono="ArrowLeft" @click="abierto = false">
          Volver a contenidos
        </BaseBoton>

        <BaseBoton
          v-if="cursoEditable"
          variante="primario"
          :icono="ShieldCheck"
          :deshabilitado="!listoParaFinalizar"
          @click="handleProcederFinalizacion"
        >
          Finalizar registro de contenidos
        </BaseBoton>
      </footer>
    </div>
  </BaseModal>
</template>

<style scoped>
.revision-contenidos {
  display: grid;
  gap: var(--espaciado-lg);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
}

.revision-contenidos__cabecera h3 {
  margin: 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.revision-contenidos__cabecera p {
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}

.revision-contenidos__metricas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--espaciado-md);
}

.revision-contenidos__card {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}

.revision-contenidos__card-icono {
  display: grid;
  place-items: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  border-radius: var(--radio-sm);
  background: var(--color-superficie-neutra);
  color: var(--color-icono-utilitario);
  flex-shrink: 0;
}

.revision-contenidos__card-etiqueta {
  display: block;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  color: var(--color-texto-secundario);
}

.revision-contenidos__card strong {
  display: block;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.revision-contenidos__card--exito .revision-contenidos__card-icono {
  background: var(--color-exito-15);
  color: var(--color-exito);
}

.revision-contenidos__card--alerta .revision-contenidos__card-icono {
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
}

.revision-contenidos__aviso-borrador,
.revision-contenidos__aviso-bloqueo {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  padding: var(--espaciado-md);
  border-radius: var(--radio-sm);
  background: var(--color-advertencia-10);
  border: 1px solid var(--color-advertencia-35);
  border-left: 4px solid var(--color-advertencia);
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-secundario);
}

.revision-contenidos__aviso-borrador p,
.revision-contenidos__aviso-bloqueo p {
  margin: 2px 0 0;
}

.revision-contenidos__aviso-listo {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  padding: var(--espaciado-md);
  border-radius: var(--radio-sm);
  background: var(--color-exito-10);
  border: 1px solid var(--color-exito-35);
  border-left: 4px solid var(--color-exito);
  color: var(--color-exito);
  font-size: var(--fuente-secundario);
}

.revision-contenidos__aviso-listo p {
  margin: 2px 0 0;
}

.revision-contenidos__seccion-tabla {
  display: grid;
  gap: var(--espaciado-sm);
}

.revision-contenidos__tabla-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.revision-contenidos__tabla-cabecera h4 {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.revision-contenidos__conteo-hojas {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
}

.revision-contenidos__tabla-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}

.revision-contenidos__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
  text-align: left;
}

.revision-contenidos__tabla th {
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-superficie-neutra);
  border-bottom: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

.revision-contenidos__tabla td {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.revision-contenidos__tabla td strong {
  display: block;
  font-size: var(--fuente-secundario);
}

.revision-contenidos__tabla td small {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}

.revision-contenidos__tag-comp {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  background: var(--color-primario-10);
  color: var(--color-primario);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}

.revision-contenidos__badge-pend {
  display: inline-block;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}

.revision-contenidos__badge-pend--alerta {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.revision-contenidos__fila--pendiente {
  background: var(--color-advertencia-8);
}

.texto-centro {
  text-align: center;
}

.texto-apagado {
  color: var(--color-deshabilitado-texto);
  font-style: italic;
}

.revision-contenidos__pie {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--espaciado-md);
  margin-top: var(--espaciado-sm);
  padding-top: var(--espaciado-md);
  border-top: 1px solid var(--color-borde);
}
</style>

