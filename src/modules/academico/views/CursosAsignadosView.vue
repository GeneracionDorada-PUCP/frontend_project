<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useErrorApi } from '@/shared/composables/useErrorApi';
import { entregablesService } from '../services/entregablesService';
import type { CursoAsignado } from '../types/EntregablesApi';

const router = useRouter();
const busqueda = ref('');
const cursos = ref<CursoAsignado[]>([]);
const cargando = ref(true);
const { mensaje, manejarError, limpiarError } = useErrorApi();

async function cargarCursos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    cursos.value = await entregablesService.listarCursos();
  } catch (error) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

onMounted(cargarCursos);

const cursosFiltrados = computed(() => {
  const texto = busqueda.value.trim().toLowerCase();

  return cursos.value.filter((curso) => {
    const descripcion = [curso.nombre, curso.grado, curso.seccion].join(' ').toLowerCase();

    return descripcion.includes(texto);
  });
});

async function handleIngresarCurso(asignacionCursoId: string): Promise<void> {
  await router.push({
    name: 'docente-registro-entregables',
    params: { asignacionCursoId },
  });
}
</script>

<template>
  <section class="cursos-asignados">
    <header class="encabezado">
      <div>
        <h1>Mis cursos asignados</h1>
        <p>Selecciona el curso donde registrarás entregables.</p>
      </div>
      <p>{{ cursos.length }} cursos asignados</p>
    </header>

    <label for="buscar-curso">Buscar curso</label>
    <input
      id="buscar-curso"
      v-model="busqueda"
      type="search"
      placeholder="Filtrar por curso o sección..."
    />

    <p v-if="cargando" role="status">Cargando cursos asignados...</p>
    <div v-else-if="mensaje" role="alert">
      <p>{{ mensaje }}</p>
      <button type="button" @click="cargarCursos">Reintentar</button>
    </div>
    <div v-else class="cuadricula">
      <article v-for="curso in cursosFiltrados" :key="curso.id" class="tarjeta">
        <p class="area">{{ curso.areaCurricular ?? 'Área no disponible' }}</p>
        <h2>{{ curso.nombre }}</h2>
        <p>{{ curso.grado }} — Sección {{ curso.seccion }}</p>

        <p class="matriculados">{{ curso.estudiantesMatriculados ?? '—' }} estudiantes</p>

        <button type="button" @click="handleIngresarCurso(curso.id)">Ingresar al curso</button>
      </article>
    </div>

    <p v-if="!cargando && !mensaje && cursosFiltrados.length === 0">
      {{
        cursos.length ? 'No se encontraron cursos con ese criterio.' : 'No tienes cursos asignados.'
      }}
    </p>
  </section>
</template>

<style scoped>
.cursos-asignados {
  display: grid;
  gap: 1.5rem;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.encabezado p,
.tarjeta p {
  margin: 0.5rem 0;
}

.cuadricula {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
}

.tarjeta {
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
  gap: 0.75rem;
  border: 1px solid var(--color-borde, currentColor);
  border-radius: 0.5rem;
  background: var(--color-superficie, Canvas);
}

.area {
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
}

.matriculados {
  margin-top: auto !important;
}

.tarjeta button {
  cursor: pointer;
  padding: 0.75rem;
  border: none;
  border-radius: 0.35rem;
  background: var(--color-primario, Highlight);
  color: var(--color-texto-invertido, HighlightText);
}
</style>
