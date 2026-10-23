<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight, BookOpen, LoaderCircle } from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import TarjetaCursoAcademico from '../components/TarjetaCursoAcademico.vue';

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
  <section class="cursos-asignados academico-pagina">
    <PageHeader
      titulo="Mis cursos asignados"
      subtitulo="Organiza las actividades evaluativas de tus cursos y secciones."
    >
      <template #acciones>
        <span v-if="!cargando && !mensaje" class="academico-contador"
          ><BookOpen :size="18" aria-hidden="true" /><strong>{{ cursos.length }}</strong> cursos
          asignados</span
        >
      </template>
    </PageHeader>
    <div class="academico-panel academico-filtros">
      <BaseInput
        id="buscar-curso"
        v-model="busqueda"
        tipo="search"
        etiqueta="Buscar curso"
        placeholder="Filtrar por curso o sección..."
      />
      <p v-if="!cargando && !mensaje" class="academico-ayuda" aria-live="polite">
        {{ cursosFiltrados.length }} de {{ cursos.length }} cursos
      </p>
    </div>
    <div v-if="cargando" class="academico-panel academico-cargando" role="status">
      <LoaderCircle :size="22" aria-hidden="true" /> Cargando cursos asignados...
    </div>
    <BaseAlerta v-else-if="mensaje" tipo="error">
      <p>{{ mensaje }}</p>
      <BaseBoton variante="secundario" @click="cargarCursos">Reintentar</BaseBoton>
    </BaseAlerta>
    <div v-else-if="cursosFiltrados.length" class="cuadricula academico-rejilla">
      <TarjetaCursoAcademico
        v-for="curso in cursosFiltrados"
        :key="curso.id"
        class="tarjeta"
        :nombre="curso.nombre"
        :grado="curso.grado"
        :seccion="curso.seccion"
        :anio="curso.anioEscolar"
        :area="curso.areaCurricular"
        :estudiantes="curso.estudiantesMatriculados"
      >
        <template #acciones>
          <BaseBoton
            :icono="ArrowRight"
            posicion-icono="derecha"
            @click="handleIngresarCurso(curso.id)"
            >Ingresar al curso</BaseBoton
          >
        </template>
      </TarjetaCursoAcademico>
    </div>
    <BaseEstadoVacio
      v-else
      class="academico-panel"
      :icono="BookOpen"
      :mensaje="
        cursos.length ? 'No se encontraron cursos con ese criterio.' : 'No tienes cursos asignados.'
      "
      :descripcion="
        cursos.length
          ? 'Prueba con el nombre del curso, el grado o la sección.'
          : 'Tus cursos aparecerán aquí cuando se registren tus asignaciones.'
      "
      :texto-accion="cursos.length ? 'Limpiar búsqueda' : undefined"
      @accion="busqueda = ''"
    />
  </section>
</template>

<style src="../styles/academico.css"></style>
