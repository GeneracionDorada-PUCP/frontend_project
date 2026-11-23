<script setup lang="ts">
import { Eye } from '@lucide/vue';

import BaseAvatar from '@/shared/components/data/BaseAvatar.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';

import type { DocenteItem } from '../../types/usuarios';
import { etiquetaAccionActivo } from '../../utils/activoDocente';
import { cursosDelDocente, formatearNombre } from '../../utils/presentarPersona';
import MenuAccionesPersona, { type AccionMenu } from '../MenuAccionesPersona.vue';
import PastillaEstadoPersona from '../PastillaEstadoPersona.vue';
import PastillasRol from '../PastillasRol.vue';

withDefaults(
  defineProps<{
    /** Los docentes de la página que se está viendo. */
    docentes: DocenteItem[];
    /** Cuántos docentes hay con los filtros aplicados, en todas las páginas; con 0 se muestra el estado vacío. */
    total: number;
    /** Hay algún filtro o búsqueda aplicado, para explicar el estado vacío. */
    hayFiltros?: boolean;
    /** Cursos vigentes en el año elegido en el filtro; `null` si no hay año elegido. */
    cursosVigentes?: ReadonlySet<string> | null;
  }>(),
  { hayFiltros: false, cursosVigentes: null },
);

const emit = defineEmits<{
  verFicha: [docente: DocenteItem];
  accion: [docente: DocenteItem, clave: string];
  bloqueoCambiado: [];
}>();

/** En esta tabla el rol Docente es el de la propia lista: solo se muestran los adicionales. */
const ROLES_OCULTOS = ['Docente'] as const;

const ACCIONES_BASE: AccionMenu[] = [
  { clave: 'editar', etiqueta: 'Editar datos' },
  { clave: 'cursos', etiqueta: 'Asignar cursos' },
  { clave: 'tutoria', etiqueta: 'Asignar tutoría' },
  { clave: 'roles', etiqueta: 'Gestionar roles' },
];

/** El menú suma, al final, inactivar al docente (por ejemplo, de licencia) o activarlo según esté hoy. */
function accionesDe(docente: DocenteItem): AccionMenu[] {
  return [
    ...ACCIONES_BASE,
    { clave: 'activo', etiqueta: etiquetaAccionActivo(docente.activo), alFinal: true },
  ];
}
</script>

<template>
  <div v-if="total === 0" class="panel-vacio">
    <BaseEstadoVacio
      mensaje="No se encontraron docentes"
      :descripcion="
        hayFiltros
          ? 'Prueba modificando tus términos de búsqueda o filtros.'
          : 'Aún no hay docentes registrados en la institución.'
      "
    />
  </div>

  <div v-else class="tabla-contenedor">
    <table class="tabla-moderna" aria-label="Docentes">
      <thead>
        <tr>
          <th scope="col">Docente</th>
          <th scope="col">DNI</th>
          <th scope="col">Código</th>
          <th scope="col">Cursos que puede enseñar</th>
          <th scope="col">Estado</th>
          <th scope="col" class="th-acciones">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="doc in docentes" :key="doc.id" class="fila-interactiva">
          <td>
            <div class="celda-persona">
              <BaseAvatar
                :nombre="formatearNombre(doc.persona)"
                :iniciales="`${doc.persona.nombres.charAt(0)}${doc.persona.apellidoPaterno.charAt(0)}`"
                tamano="md"
              />
              <div class="datos-persona">
                <span class="nombre-persona">{{ formatearNombre(doc.persona) }}</span>
                <PastillasRol :roles="doc.roles ?? []" :ocultar="ROLES_OCULTOS" />
                <span v-if="doc.persona.correo" class="correo-persona">{{
                  doc.persona.correo
                }}</span>
              </div>
            </div>
          </td>
          <td>
            <span class="badge-dni">{{ doc.persona.dni }}</span>
          </td>
          <td>
            <span class="codigo-tag">{{ doc.codigoDocente }}</span>
          </td>
          <td>
            <div class="chips-cursos">
              <template v-if="cursosDelDocente(doc, cursosVigentes).length > 0">
                <span
                  v-for="curso in cursosDelDocente(doc, cursosVigentes).slice(0, 3)"
                  :key="curso.id"
                  class="curso-chip"
                  :title="curso.nombre"
                >
                  {{ curso.nombre }}
                </span>
                <span
                  v-if="cursosDelDocente(doc, cursosVigentes).length > 3"
                  class="curso-chip-mas"
                >
                  +{{ cursosDelDocente(doc, cursosVigentes).length - 3 }}
                </span>
              </template>
              <span v-else class="sin-cursos">Sin habilitaciones curriculares</span>
            </div>
          </td>
          <td>
            <PastillaEstadoPersona :estado="doc.estado" perfil="docente" />
          </td>
          <td class="td-acciones">
            <div class="acciones-fila">
              <BaseBoton
                variante="secundario"
                title="Ver Ficha y Resumen"
                :icono="Eye"
                @click="emit('verFicha', doc)"
              >
                Ver Ficha
              </BaseBoton>
              <MenuAccionesPersona
                :persona-id="doc.persona.id"
                :nombre="formatearNombre(doc.persona)"
                :acciones="accionesDe(doc)"
                @accion="emit('accion', doc, $event)"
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
