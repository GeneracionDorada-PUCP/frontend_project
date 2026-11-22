<script setup lang="ts">
import { Eye } from '@lucide/vue';

import BaseAvatar from '@/shared/components/data/BaseAvatar.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';

import type { ApoderadoItem } from '../../types/usuarios';
import { estudiantesDelApoderado, formatearNombre } from '../../utils/presentarPersona';
import MenuAccionesPersona, { type AccionMenu } from '../MenuAccionesPersona.vue';
import PastillaEstadoPersona from '../PastillaEstadoPersona.vue';

withDefaults(
  defineProps<{
    /** Los apoderados de la página que se está viendo. */
    apoderados: ApoderadoItem[];
    /** Cuántos apoderados hay con los filtros aplicados, en todas las páginas; con 0 se muestra el estado vacío. */
    total: number;
    /** Hay algún filtro o búsqueda aplicado, para explicar el estado vacío. */
    hayFiltros?: boolean;
  }>(),
  { hayFiltros: false },
);

const emit = defineEmits<{
  verFicha: [apoderado: ApoderadoItem];
  accion: [apoderado: ApoderadoItem, clave: string];
  bloqueoCambiado: [];
}>();

const ACCIONES: AccionMenu[] = [
  { clave: 'editar', etiqueta: 'Editar datos' },
  { clave: 'roles', etiqueta: 'Gestionar roles' },
];
</script>

<template>
  <div v-if="total === 0" class="panel-vacio">
    <BaseEstadoVacio
      mensaje="No se encontraron apoderados"
      :descripcion="
        hayFiltros
          ? 'Prueba modificando tus términos de búsqueda o filtros.'
          : 'Aún no hay apoderados registrados.'
      "
    />
  </div>

  <div v-else class="tabla-contenedor">
    <table class="tabla-moderna" aria-label="Apoderados">
      <thead>
        <tr>
          <th scope="col">Apoderado</th>
          <th scope="col">DNI</th>
          <th scope="col">Contacto</th>
          <th scope="col">Estudiantes a Cargo</th>
          <th scope="col">Estado</th>
          <th scope="col" class="th-acciones">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="apod in apoderados" :key="apod.id" class="fila-interactiva">
          <td>
            <div class="celda-persona">
              <BaseAvatar
                :nombre="formatearNombre(apod.persona)"
                :iniciales="`${apod.persona.nombres.charAt(0)}${apod.persona.apellidoPaterno.charAt(0)}`"
                tamano="md"
              />
              <div class="datos-persona">
                <span class="nombre-persona">{{ formatearNombre(apod.persona) }}</span>
                <span v-if="apod.persona.direccion" class="direccion-persona">{{
                  apod.persona.direccion
                }}</span>
              </div>
            </div>
          </td>
          <td>
            <span class="badge-dni">{{ apod.persona.dni }}</span>
          </td>
          <td>
            <div class="contacto-col">
              <span v-if="apod.persona.telefono" class="contacto-tel">
                📞 {{ apod.persona.telefono }}
              </span>
              <span v-if="apod.persona.correo" class="contacto-mail">
                ✉️ {{ apod.persona.correo }}
              </span>
            </div>
          </td>
          <td>
            <div v-if="estudiantesDelApoderado(apod).length > 0" class="estudiantes-lista">
              <div
                v-for="(ea, idx) in estudiantesDelApoderado(apod)"
                :key="idx"
                class="estudiante-chip"
              >
                <span class="chip-relacion">{{ ea.parentesco }}:</span>
                <span class="chip-nombre">{{ ea.nombreCompleto }}</span>
              </div>
            </div>
            <span v-else class="sin-cursos">Sin estudiantes asociados</span>
          </td>
          <td>
            <PastillaEstadoPersona :estado="apod.estado" perfil="apoderado" />
          </td>
          <td class="td-acciones">
            <div class="acciones-fila acciones-fila--ajustada">
              <BaseBoton variante="secundario" :icono="Eye" @click="emit('verFicha', apod)">
                Ver Ficha
              </BaseBoton>
              <MenuAccionesPersona
                :persona-id="apod.persona.id"
                :nombre="formatearNombre(apod.persona)"
                :acciones="ACCIONES"
                @accion="emit('accion', apod, $event)"
                @bloqueo-cambiado="emit('bloqueoCambiado')"
              />
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./tablaPersonal.css"></style>
