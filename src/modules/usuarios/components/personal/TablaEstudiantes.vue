<script setup lang="ts">
import { Eye } from '@lucide/vue';

import BaseAvatar from '@/shared/components/data/BaseAvatar.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';

import type { EstudianteItem } from '../../types/usuarios';
import { apoderadosDelEstudiante, formatearNombre } from '../../utils/presentarPersona';
import PastillaEstadoPersona from '../PastillaEstadoPersona.vue';

withDefaults(
  defineProps<{
    /** Los estudiantes de la página que se está viendo. */
    estudiantes: EstudianteItem[];
    /** Cuántos estudiantes hay con los filtros aplicados, en todas las páginas; con 0 se muestra el estado vacío. */
    total: number;
    /** Hay algún filtro o búsqueda aplicado, para explicar el estado vacío. */
    hayFiltros?: boolean;
  }>(),
  { hayFiltros: false },
);

const emit = defineEmits<{ verFicha: [estudiante: EstudianteItem] }>();
</script>

<template>
  <div v-if="total === 0" class="panel-vacio">
    <BaseEstadoVacio
      mensaje="No se encontraron estudiantes"
      :descripcion="
        hayFiltros
          ? 'Prueba modificando tus términos de búsqueda o filtros.'
          : 'Aún no hay estudiantes registrados.'
      "
    />
  </div>

  <div v-else class="tabla-contenedor">
    <table class="tabla-moderna" aria-label="Estudiantes">
      <thead>
        <tr>
          <th scope="col">Estudiante</th>
          <th scope="col">DNI</th>
          <th scope="col">Código Estudiante</th>
          <th scope="col">Apoderado(s) Vinculado(s)</th>
          <th scope="col">Estado</th>
          <th scope="col" class="th-acciones">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="est in estudiantes" :key="est.id" class="fila-interactiva">
          <td>
            <div class="celda-persona">
              <BaseAvatar
                :nombre="formatearNombre(est.persona)"
                :iniciales="`${est.persona.nombres.charAt(0)}${est.persona.apellidoPaterno.charAt(0)}`"
                tamano="md"
              />
              <div class="datos-persona">
                <span class="nombre-persona">{{ formatearNombre(est.persona) }}</span>
                <span v-if="est.persona.correo" class="correo-persona">{{
                  est.persona.correo
                }}</span>
              </div>
            </div>
          </td>
          <td>
            <span class="badge-dni">{{ est.persona.dni }}</span>
          </td>
          <td>
            <span class="codigo-tag">{{ est.codigoEstudiante }}</span>
          </td>
          <td>
            <div v-if="apoderadosDelEstudiante(est).length > 0" class="apoderados-lista">
              <div
                v-for="(ea, idx) in apoderadosDelEstudiante(est)"
                :key="idx"
                class="apoderado-chip"
              >
                <span class="chip-relacion">{{ ea.parentesco }}:</span>
                <span class="chip-nombre">{{ ea.nombreCompleto }}</span>
              </div>
            </div>
            <span v-else class="sin-cursos">Sin apoderado asignado</span>
          </td>
          <td>
            <!-- El estudiante no tiene cuenta: el servidor decide su estado según su matrícula vigente. -->
            <PastillaEstadoPersona :estado="est.estado" perfil="estudiante" />
          </td>
          <td class="td-acciones">
            <BaseBoton variante="secundario" :icono="Eye" @click="emit('verFicha', est)">
              Ver Ficha
            </BaseBoton>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./tablaPersonal.css"></style>
