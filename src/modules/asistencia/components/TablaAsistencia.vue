<script setup lang="ts">
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import type {
  AlumnoDelDia,
  EntradaBorrador,
  EstadoAsistencia,
} from '@/modules/asistencia/types/Asistencia';

interface Props {
  alumnos: AlumnoDelDia[];
  borrador: Record<string, EntradaBorrador>;
  /** Solo en los modos que admiten marcar; en el resto cada alumno se muestra con su estado y su observación como texto. */
  editable: boolean;
  /** Bloquea los controles mientras se carga o se guarda. */
  ocupado: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  marcar: [matriculaId: string, estado: EstadoAsistencia];
  observar: [matriculaId: string, texto: string];
}>();

const OPCIONES: { estado: EstadoAsistencia; etiqueta: string }[] = [
  { estado: 'PRESENTE', etiqueta: 'Presente' },
  { estado: 'TARDANZA', etiqueta: 'Tardanza' },
  { estado: 'AUSENTE', etiqueta: 'Inasistencia' },
];

/** Pastilla de cada estado en las filas de solo lectura; la ausencia conserva el texto «Inasistencia» de la pantalla. */
const PASTILLAS: Record<EstadoAsistencia, { estado: EstadoBadge; etiqueta?: string }> = {
  PRESENTE: { estado: 'presente' },
  TARDANZA: { estado: 'tardanza' },
  AUSENTE: { estado: 'falta', etiqueta: 'Inasistencia' },
};

/** Solo las filas que no son de presencia llevan fondo de realce en la vista de solo lectura. */
function claseFila(alumno: AlumnoDelDia): string | undefined {
  const estado = props.borrador[alumno.matriculaId]?.estado;
  return !props.editable && estado && estado !== 'PRESENTE'
    ? `tabla-asistencia__fila--${estado.toLowerCase()}`
    : undefined;
}

/** `Apellido paterno Apellido materno, Nombres`; el materno puede faltar. */
function nombreCompleto(alumno: AlumnoDelDia): string {
  const apellidos = [alumno.apellidoPaterno, alumno.apellidoMaterno].filter(Boolean).join(' ');
  return `${apellidos}, ${alumno.nombres}`;
}

/**
 * Ajusta el alto del campo al texto para que una observación larga crezca hacia abajo en vez de
 * ensanchar la tabla. Se llama al escribir y en cada render, así también cubre los cambios que
 * llegan desde la tienda (marcar, cancelar, cargar).
 */
function ajustarAltura(destino: unknown): void {
  if (!(destino instanceof HTMLTextAreaElement)) {
    return;
  }
  destino.style.height = 'auto';
  // Con el campo oculto no hay medida; se deja el alto automático en lugar de colapsarlo a 0.
  if (destino.scrollHeight > 0) {
    // scrollHeight no incluye los bordes y el campo usa border-box.
    destino.style.height = `${destino.scrollHeight + destino.offsetHeight - destino.clientHeight}px`;
  }
}

function handleObservar(matriculaId: string, evento: Event): void {
  const campo = evento.target as HTMLTextAreaElement;
  emit('observar', matriculaId, campo.value);
  ajustarAltura(campo);
}

function handleMarcar(matriculaId: string, estado: EstadoAsistencia, evento: Event): void {
  emit('marcar', matriculaId, estado);
  // Un alumno siempre queda con un estado: volver a pulsar la casilla marcada no la desmarca.
  (evento.target as HTMLInputElement).checked = true;
}
</script>

<template>
  <div class="tabla-asistencia">
    <table class="tabla-asistencia__tabla" aria-label="Asistencia de la sección">
      <thead>
        <tr>
          <th scope="col" class="tabla-asistencia__numero">#</th>
          <th scope="col">Estudiante / Alumno</th>
          <th scope="col">Estado de asistencia</th>
          <th scope="col" class="tabla-asistencia__celda-observacion">Observación</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(alumno, indice) in alumnos"
          :key="alumno.matriculaId"
          :class="claseFila(alumno)"
        >
          <td class="tabla-asistencia__numero">{{ String(indice + 1).padStart(2, '0') }}</td>
          <td>
            <span class="tabla-asistencia__nombre">{{ nombreCompleto(alumno) }}</span>
            <span class="tabla-asistencia__dni">DNI: {{ alumno.dni }}</span>
          </td>
          <td>
            <template v-if="!editable">
              <BaseBadgeEstado
                v-if="borrador[alumno.matriculaId]?.estado"
                v-bind="PASTILLAS[borrador[alumno.matriculaId]!.estado!]"
              />
              <span v-else>—</span>
            </template>
            <div v-else class="tabla-asistencia__estados">
              <label
                v-for="opcion in OPCIONES"
                :key="opcion.estado"
                class="tabla-asistencia__opcion"
                :class="[
                  `tabla-asistencia__opcion--${opcion.estado.toLowerCase()}`,
                  {
                    'tabla-asistencia__opcion--marcada':
                      borrador[alumno.matriculaId]?.estado === opcion.estado,
                    'tabla-asistencia__opcion--bloqueada': ocupado,
                  },
                ]"
              >
                <input
                  type="checkbox"
                  :checked="borrador[alumno.matriculaId]?.estado === opcion.estado"
                  :disabled="ocupado"
                  :aria-label="`${opcion.etiqueta}: ${nombreCompleto(alumno)}`"
                  @change="handleMarcar(alumno.matriculaId, opcion.estado, $event)"
                />
                <span>{{ opcion.etiqueta }}</span>
              </label>
            </div>
          </td>
          <td v-if="!editable" class="tabla-asistencia__celda-observacion">
            <span
              class="tabla-asistencia__observacion"
              :title="borrador[alumno.matriculaId]?.observacion?.trim() || undefined"
            >
              {{ borrador[alumno.matriculaId]?.observacion?.trim() || '—' }}
            </span>
          </td>
          <td v-else class="tabla-asistencia__celda-observacion">
            <textarea
              :ref="ajustarAltura"
              class="tabla-asistencia__campo"
              rows="1"
              :value="borrador[alumno.matriculaId]?.observacion ?? ''"
              placeholder="Observación opcional..."
              maxlength="500"
              :aria-label="`Observación de ${nombreCompleto(alumno)}`"
              :disabled="ocupado"
              @input="handleObservar(alumno.matriculaId, $event)"
              @keydown.enter.prevent
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* Solo se desplaza en horizontal si la pantalla es angosta; en vertical la página entera es la que baja. */
.tabla-asistencia {
  overflow-x: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.tabla-asistencia__tabla {
  width: 100%;
  font-size: var(--texto-normal);
  color: var(--color-texto);
  border-collapse: collapse;
}

.tabla-asistencia__tabla th,
.tabla-asistencia__tabla td {
  height: var(--alto-fila-tabla);
  padding: var(--espacio-sm) var(--espacio-lg);
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--color-borde);
}

.tabla-asistencia__tabla th {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background-color: var(--color-fondo);
}

.tabla-asistencia__tabla tbody tr:last-child td {
  border-bottom: none;
}

.tabla-asistencia__tabla tbody tr.tabla-asistencia__fila--tardanza {
  background-color: color-mix(in srgb, var(--color-advertencia) 6%, transparent);
}

.tabla-asistencia__tabla tbody tr.tabla-asistencia__fila--ausente {
  background-color: color-mix(in srgb, var(--color-error) 6%, transparent);
}

.tabla-asistencia__numero {
  width: 56px;
  font-variant-numeric: tabular-nums;
  color: var(--color-texto-secundario);
}

.tabla-asistencia__nombre,
.tabla-asistencia__dni {
  display: block;
}

.tabla-asistencia__dni {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

/*
 * `max-width: 0` hace que el contenido de la columna no cuente para el ancho mínimo de la tabla:
 * la columna toma su parte del ancho y la observación larga se recorta o se ajusta dentro de ella.
 */
.tabla-asistencia__celda-observacion {
  width: 35%;
  max-width: 0;
}

.tabla-asistencia__observacion {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tabla-asistencia__campo {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-width: 0;
  min-height: var(--alto-control);
  padding: var(--espacio-sm) var(--espacio-md);
  overflow: hidden;
  overflow-wrap: anywhere;
  font-family: inherit;
  font-size: var(--texto-normal);
  line-height: 1.4;
  color: var(--color-texto);
  resize: none;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
}

.tabla-asistencia__campo::placeholder {
  color: var(--color-placeholder);
}

.tabla-asistencia__campo:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.tabla-asistencia__campo:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
  background-color: var(--color-campo-deshabilitado);
}

.tabla-asistencia__estados {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
}

.tabla-asistencia__opcion {
  --opcion-color: var(--color-primario);
  --opcion-texto: var(--color-texto);

  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  cursor: pointer;
}

.tabla-asistencia__opcion--presente {
  --opcion-color: var(--color-exito);
  --opcion-texto: var(--color-exito-texto);
}

.tabla-asistencia__opcion--tardanza {
  --opcion-color: var(--color-advertencia);
  --opcion-texto: var(--color-advertencia-texto);
}

.tabla-asistencia__opcion--ausente {
  --opcion-color: var(--color-error);
  --opcion-texto: var(--color-error);
}

.tabla-asistencia__opcion--marcada {
  font-weight: 500;
  color: var(--opcion-texto);
}

.tabla-asistencia__opcion--bloqueada {
  cursor: not-allowed;
}

.tabla-asistencia__opcion input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--opcion-color);
  cursor: inherit;
}

.tabla-asistencia__opcion input:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
</style>
