<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ClipboardCheck, FileCheck2, LoaderCircle, Pencil, Plus } from '@lucide/vue';

import PestanasAsistencia from '@/modules/asistencia/components/PestanasAsistencia.vue';
import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import type { IncidenciaJustificable, MotivoJustificacion } from '@/modules/asistencia/types/Asistencia';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

const motivos: { valor: MotivoJustificacion; etiqueta: string }[] = [
  { valor: 'ENFERMEDAD', etiqueta: 'Enfermedad' },
  { valor: 'CITA_MEDICA', etiqueta: 'Cita médica' },
  { valor: 'EMERGENCIA_FAMILIAR', etiqueta: 'Emergencia familiar' },
  { valor: 'FALLECIMIENTO_DE_FAMILIAR', etiqueta: 'Fallecimiento de un familiar' },
  { valor: 'PROBLEMA_DE_TRANSPORTE', etiqueta: 'Problema de transporte' },
  { valor: 'VIAJE_FAMILIAR', etiqueta: 'Viaje familiar' },
  { valor: 'OTRO', etiqueta: 'Otro' },
];
const opciones = motivos as OpcionSelect[];
const incidencias = ref<IncidenciaJustificable[]>([]);
const cargando = ref(false);
const guardando = ref(false);
const modalAbierto = ref(false);
const seleccionada = ref<IncidenciaJustificable | null>(null);
const motivo = ref<MotivoJustificacion | null>(null);
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const pendientes = computed(() => incidencias.value.filter((i) => !i.justificacion).length);

function nombre(item: IncidenciaJustificable): string {
  return [item.apellidoPaterno, item.apellidoMaterno].filter(Boolean).join(' ') + `, ${item.nombres}`;
}
function fecha(fechaIso: string): string {
  return fechaIso.split('-').reverse().join('/');
}
function etiquetaMotivo(value: MotivoJustificacion): string {
  return motivos.find((item) => item.valor === value)?.etiqueta ?? value;
}

async function cargar(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    incidencias.value = await asistenciaService.listarIncidencias();
  } catch (error) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

function abrir(item: IncidenciaJustificable): void {
  seleccionada.value = item;
  motivo.value = item.justificacion?.motivo ?? null;
  modalAbierto.value = true;
}

async function guardar(): Promise<void> {
  if (!seleccionada.value || !motivo.value) {
    return;
  }
  guardando.value = true;
  limpiarError();
  try {
    if (seleccionada.value.justificacion) {
      await asistenciaService.editarJustificacion(seleccionada.value.justificacion.id, motivo.value);
      toast.exito('Justificación actualizada correctamente');
    } else {
      await asistenciaService.justificar(seleccionada.value.registroAsistenciaId, motivo.value);
      toast.exito('Inasistencia justificada correctamente');
    }
    modalAbierto.value = false;
    await cargar();
  } catch (error) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

onMounted(cargar);
</script>

<template>
  <div class="justificaciones">
    <PageHeader
      titulo="Justificaciones de asistencia"
      subtitulo="Registra o modifica el motivo de las inasistencias y tardanzas de tu sección."
      :migas="[{ etiqueta: 'Inicio', destino: { name: 'inicio' } }, { etiqueta: 'Asistencia' }]"
    />
    <PestanasAsistencia />
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="justificaciones__alerta">{{ mensaje }}</BaseAlerta>

    <div class="justificaciones__resumen">
      <div><ClipboardCheck aria-hidden="true" /><span>{{ incidencias.length }} incidencias registradas</span></div>
      <span>{{ pendientes }} sin justificar</span>
    </div>

    <div v-if="cargando" class="justificaciones__cargando" role="status">
      <LoaderCircle class="justificaciones__giro" aria-hidden="true" /> Cargando incidencias…
    </div>
    <div v-else-if="!incidencias.length" class="justificaciones__vacio">
      <FileCheck2 aria-hidden="true" />
      <strong>No hay inasistencias ni tardanzas registradas</strong>
      <span>Las incidencias de tu sección aparecerán aquí.</span>
    </div>
    <div v-else class="justificaciones__tabla-contenedor">
      <table class="justificaciones__tabla">
        <thead><tr><th>Fecha</th><th>Estudiante</th><th>Incidencia</th><th>Motivo</th><th>Acción</th></tr></thead>
        <tbody>
          <tr v-for="item in incidencias" :key="item.registroAsistenciaId">
            <td>{{ fecha(item.fecha) }}</td>
            <td><strong>{{ nombre(item) }}</strong><small>DNI: {{ item.dni }}</small></td>
            <td><span class="justificaciones__estado" :class="`justificaciones__estado--${item.estado.toLowerCase()}`">{{ item.estado === 'AUSENTE' ? 'Inasistencia' : 'Tardanza' }}</span></td>
            <td>
              <template v-if="item.justificacion">
                {{ etiquetaMotivo(item.justificacion.motivo) }}
                <small>Registrada {{ fecha(item.justificacion.fecha) }} por {{ item.justificacion.justificadaPor }}</small>
              </template>
              <span v-else>Sin justificar</span>
            </td>
            <td>
              <BaseBoton :variante="item.justificacion ? 'secundario' : 'primario'" @click="abrir(item)">
                <Pencil v-if="item.justificacion" aria-hidden="true" /><Plus v-else aria-hidden="true" />
                {{ item.justificacion ? 'Editar' : 'Justificar' }}
              </BaseBoton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-model="modalAbierto" :titulo="seleccionada?.justificacion ? 'Editar justificación' : 'Justificar inasistencia'">
      <div v-if="seleccionada" class="justificaciones__formulario">
        <p><strong>{{ nombre(seleccionada) }}</strong> · {{ fecha(seleccionada.fecha) }} · {{ seleccionada.estado === 'AUSENTE' ? 'Inasistencia' : 'Tardanza' }}</p>
        <BaseSelect v-model="motivo" etiqueta="Motivo" :opciones="opciones" obligatorio placeholder="Selecciona un motivo" />
        <small v-if="seleccionada.justificacion">
          Registrada {{ fecha(seleccionada.justificacion.fecha) }} por {{ seleccionada.justificacion.justificadaPor }}.
          Último cambio: {{ seleccionada.justificacion.fechaModificacion || '—' }}.
        </small>
      </div>
      <template #pie>
        <BaseBoton variante="secundario" :deshabilitado="guardando" @click="modalAbierto = false">Cancelar</BaseBoton>
        <BaseBoton :deshabilitado="guardando || !motivo" @click="guardar">{{ guardando ? 'Guardando…' : 'Guardar justificación' }}</BaseBoton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.justificaciones { display: grid; gap: var(--espacio-lg); }
.justificaciones__alerta { margin: 0; }
.justificaciones__resumen { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--espacio-md); padding: var(--espacio-lg); background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.justificaciones__resumen div { display: flex; align-items: center; gap: var(--espacio-sm); }
.justificaciones__resumen svg, .justificaciones__vacio svg { width: var(--tamano-icono); height: var(--tamano-icono); color: var(--color-primario); }
.justificaciones__cargando, .justificaciones__vacio { display: flex; min-height: 180px; align-items: center; justify-content: center; gap: var(--espacio-sm); color: var(--color-texto-secundario); }
.justificaciones__vacio { flex-direction: column; padding: var(--espacio-xl); background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.justificaciones__giro { animation: giro 1s linear infinite; }
.justificaciones__tabla-contenedor { overflow-x: auto; background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.justificaciones__tabla { width: 100%; border-collapse: collapse; font-size: var(--texto-normal); }
.justificaciones__tabla th, .justificaciones__tabla td { padding: var(--espacio-md) var(--espacio-lg); text-align: left; border-bottom: 1px solid var(--color-borde); white-space: nowrap; }
.justificaciones__tabla th { color: var(--color-texto-secundario); background: var(--color-fondo); font-size: var(--texto-secundario); text-transform: uppercase; }
.justificaciones__tabla tbody tr:last-child td { border: 0; }
.justificaciones__tabla small { display: block; margin-top: 3px; color: var(--color-texto-secundario); }
.justificaciones__estado { padding: 4px 9px; border-radius: 999px; background: color-mix(in srgb, var(--color-error) 10%, transparent); }
.justificaciones__estado--tardanza { background: color-mix(in srgb, var(--color-advertencia) 15%, transparent); }
.justificaciones__formulario { display: grid; gap: var(--espacio-lg); }
.justificaciones__formulario p { margin: 0; }
@keyframes giro { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .justificaciones__giro { animation-duration: 3s; } }
</style>
