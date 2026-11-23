<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowRight, Search, Users } from '@lucide/vue';

import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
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

    <BaseLoader v-if="cargando" texto="Cargando estudiantes…" tamano="seccion" />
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
    <footer v-if="filtrados.length > TAMANO_PAGINA" class="nomina__pie-paginacion">
      <BasePaginacion
        v-model:pagina="pagina"
        :total="filtrados.length"
        :tamano-pagina="TAMANO_PAGINA"
        etiqueta="Paginación de estudiantes"
      />
    </footer>
  </section>
</template>

<style scoped>
.nomina {
  display: grid;
  gap: var(--espaciado-md);
  padding: var(--espaciado-xl);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  box-shadow: var(--sombra-sm);
}
.nomina__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: space-between;
}
.nomina__cabecera h3 {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  margin: 0;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
}
.nomina__cabecera span {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.nomina__buscador {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  padding: 0 var(--espaciado-md);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  color: var(--color-texto-secundario);
}
.nomina__buscador input {
  flex: 1;
  min-width: 0;
  height: var(--alto-control);
  border: 0;
  outline: none;
  background: transparent;
}
.nomina__tabla {
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
}
.nomina__pie-paginacion {
  padding: var(--espaciado-md) var(--espaciado-lg) 0;
  border-top: 1px solid var(--color-borde-suave);
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  text-align: left;
}
td {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-top: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
}
small {
  display: block;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.nomina__persona {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
}
.nomina__avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-circulo);
  background: var(--color-primario-10);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  text-transform: uppercase;
}
.nomina__accion {
  text-align: right;
}
.nomina__vacio {
  padding: var(--espaciado-xl);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
