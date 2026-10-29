<script setup lang="ts">
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import type {
  AlumnoDelDia,
  EntradaBorrador,
  EstadoAsistencia,
} from '@/modules/asistencia/types/Asistencia';

interface Props {
  alumnos: AlumnoDelDia[];
  borrador: Record<string, EntradaBorrador>;
  /** Solo en los modos que admiten marcar; en el resto las casillas y observaciones se ven bloqueadas. */
  editable: boolean;
  /** Bloquea los controles mientras se carga o se guarda. */
  ocupado: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  marcar: [matriculaId: string, estado: EstadoAsistencia];
  observar: [matriculaId: string, texto: string];
}>();

const OPCIONES: { estado: EstadoAsistencia; etiqueta: string }[] = [
  { estado: 'PRESENTE', etiqueta: 'Presente' },
  { estado: 'TARDANZA', etiqueta: 'Tardanza' },
  { estado: 'AUSENTE', etiqueta: 'Inasistencia' },
];

/** `Apellido paterno Apellido materno, Nombres`; el materno puede faltar. */
function nombreCompleto(alumno: AlumnoDelDia): string {
  const apellidos = [alumno.apellidoPaterno, alumno.apellidoMaterno].filter(Boolean).join(' ');
  return `${apellidos}, ${alumno.nombres}`;
}

function handleMarcar(matriculaId: string, estado: EstadoAsistencia, evento: Event): void {
  emit('marcar', matriculaId, estado);
  // Un alumno siempre queda con un estado: volver a pulsar la casilla marcada no la desmarca.
  (evento.target as HTMLInputElement).checked = true;
}
</script>

<template>
  <div class="tabla-asistencia">
    <table class="tabla-asistencia__tabla">
      <thead>
        <tr>
          <th scope="col" class="tabla-asistencia__numero">#</th>
          <th scope="col">Estudiante / Alumno</th>
          <th scope="col">Estado de asistencia</th>
          <th scope="col">Observación</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(alumno, indice) in alumnos" :key="alumno.matriculaId">
          <td class="tabla-asistencia__numero">{{ String(indice + 1).padStart(2, '0') }}</td>
          <td>
            <span class="tabla-asistencia__nombre">{{ nombreCompleto(alumno) }}</span>
            <span class="tabla-asistencia__dni">DNI: {{ alumno.dni }}</span>
          </td>
          <td>
            <div class="tabla-asistencia__estados">
              <label
                v-for="opcion in OPCIONES"
                :key="opcion.estado"
                class="tabla-asistencia__opcion"
                :class="[
                  `tabla-asistencia__opcion--${opcion.estado.toLowerCase()}`,
                  {
                    'tabla-asistencia__opcion--marcada':
                      borrador[alumno.matriculaId]?.estado === opcion.estado,
                    'tabla-asistencia__opcion--bloqueada': !editable || ocupado,
                  },
                ]"
              >
                <input
                  type="checkbox"
                  :checked="borrador[alumno.matriculaId]?.estado === opcion.estado"
                  :disabled="!editable || ocupado"
                  :aria-label="`${opcion.etiqueta}: ${nombreCompleto(alumno)}`"
                  @change="handleMarcar(alumno.matriculaId, opcion.estado, $event)"
                />
                <span>{{ opcion.etiqueta }}</span>
              </label>
            </div>
          </td>
          <td>
            <BaseInput
              :model-value="borrador[alumno.matriculaId]?.observacion ?? ''"
              placeholder="Observación opcional..."
              maxlength="500"
              :aria-label="`Observación de ${nombreCompleto(alumno)}`"
              :deshabilitado="!editable || ocupado"
              @update:model-value="emit('observar', alumno.matriculaId, $event)"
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
