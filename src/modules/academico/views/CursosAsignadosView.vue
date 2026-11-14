<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight, BookOpen, LoaderCircle } from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import TarjetaCursoAcademico from '../components/TarjetaCursoAcademico.vue';

import { useErrorApi } from '@/shared/composables/useErrorApi';
import { entregablesService } from '../services/entregablesService';
import { evaluacionesNotasService } from '../services/evaluacionesNotasService';
import type { CursoAsignado } from '../types/EntregablesApi';

const router = useRouter();
const busqueda = ref('');
const anioFiltro = ref<string>('');
const gradoFiltro = ref<string>('');

const cursos = ref<CursoAsignado[]>([]);
const anios = ref<Array<{ id: string; anio: number }>>([]);
const cargando = ref(true);
const { mensaje, manejarError, limpiarError } = useErrorApi();

async function cargarAnios(): Promise<void> {
  try {
    const aniosBd = await evaluacionesNotasService.listarAnios();
    if (aniosBd.length) {
      anios.value = aniosBd
        .map((a) => ({ id: a.id, anio: a.anio }))
        .sort((a, b) => b.anio - a.anio);
      return;
    }
  } catch {
    // Si falla el endpoint global de años, no interrumpe la carga de cursos
  }
}

async function cargarCursos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    const [listaCursos] = await Promise.all([
      entregablesService.listarCursos(),
      cargarAnios(),
    ]);
    cursos.value = listaCursos;

    // Si la BD no devolvió años globales o falló, respaldar con los años presentes en los cursos
    if (!anios.value.length) {
      const mapa = new Map<string, { id: string; anio: number }>();
      for (const c of listaCursos) {
        if (c.anioEscolarId && c.anioEscolar) {
          mapa.set(c.anioEscolarId, { id: c.anioEscolarId, anio: c.anioEscolar });
        }
      }
      anios.value = [...mapa.values()].sort((a, b) => b.anio - a.anio);
    }
  } catch (error) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

onMounted(cargarCursos);

const opcionesAnios = computed<OpcionSelect[]>(() => {
  if (!anios.value.length) {
    const anioActual = new Date().getFullYear();
    return [
      { valor: '', etiqueta: 'Todos los años' },
      { valor: String(anioActual), etiqueta: String(anioActual) },
    ];
  }

  return [
    { valor: '', etiqueta: 'Todos los años' },
    ...anios.value.map((a) => ({
      valor: a.id,
      etiqueta: String(a.anio),
    })),
  ];
});

const opcionesGrados = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todos los grados' },
  { valor: '1', etiqueta: '1ro de Secundaria' },
  { valor: '2', etiqueta: '2do de Secundaria' },
  { valor: '3', etiqueta: '3ro de Secundaria' },
  { valor: '4', etiqueta: '4to de Secundaria' },
  { valor: '5', etiqueta: '5to de Secundaria' },
]);

function coincideGrado(gradoCurso: string, valorFiltro: string): boolean {
  if (!valorFiltro) {
    return true;
  }
  const gradoNorm = (gradoCurso || '').trim().toLowerCase();
  const filtroNorm = valorFiltro.trim().toLowerCase();

  const digitoFiltro = filtroNorm.match(/\d+/)?.[0];
  const digitoCurso = gradoNorm.match(/\d+/)?.[0];
  if (digitoFiltro && digitoCurso) {
    return digitoFiltro === digitoCurso;
  }

  return gradoNorm.includes(filtroNorm);
}

const cursosFiltrados = computed(() => {
  const texto = busqueda.value.trim().toLowerCase();

  return cursos.value.filter((curso) => {
    // Filtro por texto de búsqueda libre
    if (texto) {
      const descripcion = [curso.nombre, curso.grado, curso.seccion].join(' ').toLowerCase();
      if (!descripcion.includes(texto)) {
        return false;
      }
    }

    // Filtro por año lectivo
    if (anioFiltro.value && curso.anioEscolarId !== anioFiltro.value) {
      return false;
    }

    // Filtro por grado
    if (!coincideGrado(curso.grado, gradoFiltro.value)) {
      return false;
    }

    return true;
  });
});

function limpiarFiltros(): void {
  busqueda.value = '';
  anioFiltro.value = '';
  gradoFiltro.value = '';
}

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

    <div v-if="cargando" class="academico-panel academico-cargando" role="status">
      <LoaderCircle :size="22" aria-hidden="true" /> Cargando cursos asignados...
    </div>

    <BaseAlerta v-else-if="mensaje" tipo="error">
      <p>{{ mensaje }}</p>
      <BaseBoton variante="secundario" @click="cargarCursos">Reintentar</BaseBoton>
    </BaseAlerta>

    <template v-else>
      <!-- Barra de filtros con año lectivo y grado similar a Evaluaciones y notas -->
      <div class="cursos-filtros academico-panel">
        <div class="cursos-filtros__busqueda">
          <BaseInput
            id="buscar-curso"
            v-model="busqueda"
            tipo="search"
            etiqueta="Buscar curso"
            placeholder="Filtrar por curso o sección..."
          />
        </div>

        <div class="cursos-filtros__selector cursos-filtros__selector--anio">
          <BaseSelect
            id="filtro-anio"
            v-model="anioFiltro"
            etiqueta="Año lectivo"
            :opciones="opcionesAnios"
            placeholder="Todos los años"
          />
        </div>

        <div class="cursos-filtros__selector cursos-filtros__selector--grado">
          <BaseSelect
            id="filtro-grado"
            v-model="gradoFiltro"
            etiqueta="Grado"
            :opciones="opcionesGrados"
            placeholder="Todos los grados"
          />
        </div>

        <div class="cursos-filtros__contador">
          <p class="academico-ayuda" aria-live="polite">
            {{ cursosFiltrados.length }} de {{ cursos.length }} cursos
          </p>
        </div>
      </div>

      <div v-if="cursosFiltrados.length" class="cuadricula academico-rejilla">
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
          cursos.length
            ? 'No se encontraron cursos con ese criterio.'
            : 'No tienes cursos asignados.'
        "
        :descripcion="
          cursos.length
            ? 'Prueba con otro curso, grado o año lectivo.'
            : 'Tus cursos aparecerán aquí cuando se registren tus asignaciones.'
        "
        :texto-accion="cursos.length ? 'Limpiar filtros' : undefined"
        @accion="limpiarFiltros"
      />
    </template>
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
.cursos-filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg, 20px);
  align-items: flex-end;
  padding: var(--espacio-lg, 20px) var(--espacio-xl, 24px);
}

.cursos-filtros__busqueda {
  flex: 1 1 260px;
  min-width: 200px;
}

.cursos-filtros__selector {
  flex: 0 1 180px;
  min-width: 140px;
}

.cursos-filtros__selector--anio {
  flex: 0 1 180px;
  min-width: 140px;
}

.cursos-filtros__selector--grado {
  flex: 0 1 180px;
  min-width: 140px;
}

.cursos-filtros__contador {
  margin-left: auto;
  align-self: flex-end;
  margin-bottom: 6px;
  white-space: nowrap;
}

@media (max-width: 860px) {
  .cursos-filtros {
    gap: var(--espacio-md, 14px);
  }
  .cursos-filtros__busqueda {
    flex: 1 1 100%;
  }
  .cursos-filtros__contador {
    margin-left: 0;
    width: 100%;
  }
}
</style>
