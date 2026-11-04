<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowRight, Search, Users } from '@lucide/vue';

import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { EstudianteLibreta } from '../../types/LibretaNotas';

interface Props {
  estudiantes: EstudianteLibreta[];
  cargando: boolean;
}

const TAMANO_PAGINA = 8;
const props = defineProps<Props>();
const emit = defineEmits<{ seleccionar: [matriculaId: string] }>();

const busqueda = ref('');
const pagina = ref(1);

const filtrados = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase();
  return props.estudiantes.filter(
    (estudiante) =>
      !termino ||
      `${estudiante.nombre} ${estudiante.codigo} ${estudiante.dni ?? ''}`
        .toLocaleLowerCase()
        .includes(termino),
  );
});
const visibles = computed(() =>
  filtrados.value.slice((pagina.value - 1) * TAMANO_PAGINA, pagina.value * TAMANO_PAGINA),
);

function iniciales(nombre: string): string {
  const [apellidos = '', nombres = ''] = nombre.split(',');
  return `${nombres.trim().charAt(0)}${apellidos.trim().charAt(0)}`.toUpperCase();
}

watch(busqueda, () => {
  pagina.value = 1;
});
</script>

<template>
  <section class="nomina" aria-label="Selección de estudiante">
    <header class="nomina__cabecera">
      <h3><Users :size="18" aria-hidden="true" /> Selecciona un estudiante</h3>
      <span>{{ estudiantes.length }} estudiantes disponibles</span>
    </header>

    <label class="nomina__buscador">
      <Search :size="16" aria-hidden="true" />
      <input
        v-model="busqueda"
        type="search"
        aria-label="Buscar estudiante"
        placeholder="Buscar por nombre, código o DNI…"
      />
    </label>

    <div v-if="cargando" class="nomina__vacio" role="status">Cargando estudiantes…</div>
    <div v-else-if="!filtrados.length" class="nomina__vacio">
      {{
        estudiantes.length ? 'Ningún estudiante coincide.' : 'No tienes estudiantes para consultar.'
      }}
    </div>
    <div v-else class="nomina__tabla">
      <table>
        <thead>
          <tr>
            <th>Estudiante</th>
            <th>Código / DNI</th>
            <th>Grado y sección</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="estudiante in visibles" :key="estudiante.matriculaId">
            <td>
              <div class="nomina__persona">
                <span class="nomina__avatar" aria-hidden="true">
                  {{ iniciales(estudiante.nombre) }}
                </span>
                <div>
                  <strong>{{ estudiante.nombre }}</strong>
                  <small v-if="estudiante.correo">{{ estudiante.correo }}</small>
                </div>
              </div>
            </td>
            <td>
              {{ estudiante.codigo }}
              <small v-if="estudiante.dni">DNI: {{ estudiante.dni }}</small>
            </td>
            <td>{{ estudiante.grado }} · {{ estudiante.seccion }}</td>
            <td class="nomina__accion">
              <BaseBoton
                variante="secundario"
                :icono="ArrowRight"
                @click="emit('seleccionar', estudiante.matriculaId)"
              >
                Ver notas
              </BaseBoton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <BasePaginacion
      v-if="filtrados.length > TAMANO_PAGINA"
      v-model:pagina="pagina"
      :total="filtrados.length"
      :tamano-pagina="TAMANO_PAGINA"
      etiqueta="Paginación de estudiantes"
    />
  </section>
</template>

<style scoped>
.nomina {
  display: grid;
  gap: var(--espacio-md);
  padding: var(--espacio-xl);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
}
.nomina__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: center;
  justify-content: space-between;
}
.nomina__cabecera h3 {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  margin: 0;
  font-size: 16px;
}
.nomina__cabecera span {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.nomina__buscador {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  color: var(--color-texto-secundario);
}
.nomina__buscador input {
  flex: 1;
  min-width: 0;
  height: 40px;
  border: 0;
  outline: none;
  background: transparent;
}
.nomina__tabla {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  padding: var(--espacio-sm) var(--espacio-md);
  background: #f8fafc;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  text-align: left;
  text-transform: uppercase;
}
td {
  padding: var(--espacio-md);
  border-top: 1px solid var(--color-borde);
  font-size: var(--texto-secundario);
}
small {
  display: block;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.nomina__persona {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
}
.nomina__avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--color-primario-suave);
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 700;
}
.nomina__accion {
  text-align: right;
}
.nomina__vacio {
  padding: var(--espacio-xl);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
