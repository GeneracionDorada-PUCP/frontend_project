
<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { CURSOS_ASIGNADOS_DEMO } from '../utils/cursosAsignadosDemo';

const router = useRouter();
const busqueda = ref('');

const cursosFiltrados = computed(() => {
  const texto = busqueda.value.trim().toLowerCase();

  return CURSOS_ASIGNADOS_DEMO.filter((curso) => {
    const descripcion = [
      curso.nombre,
      curso.grado,
      curso.seccion,
    ]
      .join(' ')
      .toLowerCase();

    return descripcion.includes(texto);
  });
});

async function handleIngresarCurso(
  asignacionCursoId: string,
): Promise<void> {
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
        <small>Vista de demostración: cursos simulados.</small>
      </div>
      <p>{{ CURSOS_ASIGNADOS_DEMO.length }} cursos asignados</p>
    </header>

    <label for="buscar-curso">Buscar curso</label>
    <input
      id="buscar-curso"
      v-model="busqueda"
      type="search"
      placeholder="Filtrar por curso o sección..."
    />

    <div class="cuadricula">
      <article
        v-for="curso in cursosFiltrados"
        :key="curso.id"
        class="tarjeta"
      >
        <p class="area">{{ curso.areaCurricular }}</p>
        <h2>{{ curso.nombre }}</h2>
        <p>{{ curso.grado }} — Sección {{ curso.seccion }}</p>

        <p class="matriculados">
          {{ curso.estudiantesMatriculados }} estudiantes
        </p>

        <button
          type="button"
          @click="handleIngresarCurso(curso.id)"
        >
          Ingresar al curso
        </button>
      </article>
    </div>

    <p v-if="cursosFiltrados.length === 0">
      No se encontraron cursos con ese criterio.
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
