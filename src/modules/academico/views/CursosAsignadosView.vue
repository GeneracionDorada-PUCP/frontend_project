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
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { CursoAsignado, PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import { etiquetaPeriodo } from '../utils/periodosEtiquetas';

const router = useRouter();
const busqueda = ref('');
const periodoFiltro = ref<string>('');
const gradoFiltro = ref<string>('');

const cursos = ref<CursoAsignado[]>([]);
const periodos = ref<PeriodoAcademicoApiDto[]>([]);
const cargando = ref(true);
const { mensaje, manejarError, limpiarError } = useErrorApi();

async function cargarCursos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    cursos.value = await entregablesService.listarCursos();

    // Cargar los periodos académicos del año escolar activo
    const anioId = cursos.value[0]?.anioEscolarId;
    if (anioId) {
      try {
        periodos.value = await periodoAcademicoService.listarPeriodos(anioId);
      } catch {
        periodos.value = [];
      }
    }
  } catch (error) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

onMounted(cargarCursos);

const opcionesPeriodos = computed<OpcionSelect[]>(() => {
  if (!periodos.value.length) {
    return [
      { valor: '', etiqueta: 'Todos los periodos' },
      { valor: '1', etiqueta: 'Bimestre 1' },
      { valor: '2', etiqueta: 'Bimestre 2' },
      { valor: '3', etiqueta: 'Bimestre 3' },
      { valor: '4', etiqueta: 'Bimestre 4' },
    ];
  }

  return [
    { valor: '', etiqueta: 'Todos los periodos' },
    ...periodos.value.map((periodo) => ({
      valor: periodo.id,
      etiqueta: `${etiquetaPeriodo(periodo.orden, periodos.value.length)}${
        periodo.estado === 'ABIERTO' ? ' · En curso' : ''
      }`,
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
  const periodoSel = periodos.value.find((p) => p.id === periodoFiltro.value);

  return cursos.value.filter((curso) => {
    // Filtro por texto de búsqueda libre
    if (texto) {
      const descripcion = [curso.nombre, curso.grado, curso.seccion].join(' ').toLowerCase();
      if (!descripcion.includes(texto)) {
        return false;
      }
    }

    // Filtro por grado
    if (!coincideGrado(curso.grado, gradoFiltro.value)) {
      return false;
    }

    // Filtro por periodo lectivo (año escolar coherente)
    if (periodoSel && curso.anioEscolarId && curso.anioEscolarId !== periodoSel.anioEscolarId) {
      return false;
    }

    return true;
  });
});

function limpiarFiltros(): void {
  busqueda.value = '';
  periodoFiltro.value = '';
  gradoFiltro.value = '';
}

async function handleIngresarCurso(asignacionCursoId: string): Promise<void> {
  await router.push({
    name: 'docente-registro-entregables',
    params: { asignacionCursoId },
    query: periodoFiltro.value ? { periodoId: periodoFiltro.value } : {},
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
      <!-- Barra de filtros con periodo lectivo y grado similar a Evaluaciones y notas -->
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

        <div class="cursos-filtros__selector cursos-filtros__selector--periodo">
          <BaseSelect
            id="filtro-periodo"
            v-model="periodoFiltro"
            etiqueta="Periodo lectivo"
            :opciones="opcionesPeriodos"
            placeholder="Todos los periodos"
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
            ? 'Prueba con otro curso, grado o periodo.'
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

.cursos-filtros__selector--periodo {
  flex: 0 1 240px;
  min-width: 190px;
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
