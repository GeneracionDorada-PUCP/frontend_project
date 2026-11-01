<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ArrowLeft, BookOpen, Eye, Users } from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import { libretaNotasService } from '../services/libretaNotasService';
import type { AnioLibreta, CursoOpcionLibreta, EstudianteLibreta } from '../types/LibretaNotas';
import LibretaNotasView from './LibretaNotasView.vue';

const anios = ref<AnioLibreta[]>([]);
const cursos = ref<CursoOpcionLibreta[]>([]);
const estudiantes = ref<EstudianteLibreta[]>([]);
const anioId = ref<ValorSelect>(null);
const cursoSeleccionado = ref<CursoOpcionLibreta | null>(null);
const estudianteSeleccionado = ref<EstudianteLibreta | null>(null);
const bimestre = ref(4);
const paginaActual = ref(1);
const tamanioPagina = 5;
const cargando = ref(false);
const error = ref('');
const busqueda = ref('');
const { manejarError, mensaje } = useErrorApi();
const vista = computed(() => estudianteSeleccionado.value ? 'notas' : cursoSeleccionado.value ? 'alumnos' : 'cursos');
const opcionesAnios = computed<OpcionSelect[]>(() => anios.value.map((anio) => ({ valor: anio.id, etiqueta: String(anio.anio) })));
const estudiantesVisibles = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase();
  return estudiantes.value.filter((alumno) => !termino || alumno.nombre.toLocaleLowerCase().includes(termino) || alumno.codigo.toLocaleLowerCase().includes(termino));
});
const totalPaginas = computed(() => Math.max(1, Math.ceil(estudiantesVisibles.value.length / tamanioPagina)));
const alumnosPagina = computed(() => estudiantesVisibles.value.slice((paginaActual.value - 1) * tamanioPagina, paginaActual.value * tamanioPagina));
const cursosSeccion = computed(() => cursoSeleccionado.value ? cursos.value.filter((curso) => curso.seccionId === cursoSeleccionado.value?.seccionId).map((curso) => curso.nombre) : []);
watch(busqueda, () => { paginaActual.value = 1; });

onMounted(async () => {
  cargando.value = true;
  try {
    anios.value = await libretaNotasService.listarAnios();
    if (anios.value[0]) anioId.value = anios.value[0].id;
  } catch (e) { manejarError(e); error.value = mensaje.value || 'No fue posible cargar los años escolares.'; }
  finally { cargando.value = false; }
});

watch(anioId, async (id) => {
  cursos.value = []; estudiantes.value = []; cursoSeleccionado.value = null; estudianteSeleccionado.value = null;
  if (typeof id !== 'string') return;
  cargando.value = true; error.value = '';
  try { cursos.value = await libretaNotasService.listarCursos(id); }
  catch (e) { manejarError(e); error.value = mensaje.value || 'No fue posible cargar tus cursos.'; }
  finally { cargando.value = false; }
});

async function abrirCurso(curso: CursoOpcionLibreta): Promise<void> {
  cursoSeleccionado.value = curso; estudianteSeleccionado.value = null; estudiantes.value = [];
  busqueda.value = ''; paginaActual.value = 1;
  cargando.value = true; error.value = '';
  try { estudiantes.value = await libretaNotasService.listarAlumnosCurso(curso.anioEscolarId, curso.asignacionCursoId); }
  catch (e) { manejarError(e); error.value = mensaje.value || 'No fue posible cargar la nómina del curso.'; }
  finally { cargando.value = false; }
}

function volverCursos(): void { cursoSeleccionado.value = null; estudianteSeleccionado.value = null; estudiantes.value = []; }
function volverAlumnos(): void { estudianteSeleccionado.value = null; }
</script>

<template>
  <main class="mis-cursos">
    <template v-if="vista === 'notas' && cursoSeleccionado && estudianteSeleccionado">
      <LibretaNotasView
        :anio-escolar-id="cursoSeleccionado.anioEscolarId"
        :matricula-id="estudianteSeleccionado.matriculaId"
        :contexto-curso="cursoSeleccionado"
        :periodo-inicial="bimestre"
        @volver="volverAlumnos"
      />
    </template>
    <template v-else-if="vista === 'alumnos' && cursoSeleccionado">
      <PageHeader :titulo="`${cursoSeleccionado.nombre} — ${cursoSeleccionado.grado} ${cursoSeleccionado.seccion}`" :subtitulo="`Docente a cargo: ${cursoSeleccionado.docente}`">
        <template #acciones>
          <div class="mis-cursos__bimestres" role="group" aria-label="Bimestre de consulta">
            <button v-for="n in 4" :key="n" type="button" :aria-pressed="bimestre === n" :class="{ 'mis-cursos__bimestre--activo': bimestre === n }" @click="bimestre = n">Bimestre {{ n }}</button>
          </div>
        </template>
      </PageHeader>
      <button class="mis-cursos__volver" type="button" @click="volverCursos"><ArrowLeft aria-hidden="true" /> Volver a mis cursos</button>
      <BaseAlerta v-if="error" tipo="error" class="mis-cursos__alerta">{{ error }}</BaseAlerta>
      <section class="mis-cursos__curso">
        <BookOpen aria-hidden="true" />
        <div><h2>{{ cursoSeleccionado.nombre }} — {{ cursoSeleccionado.grado }} {{ cursoSeleccionado.seccion }}</h2><p>{{ cursoSeleccionado.docente }} · {{ cursoSeleccionado.anio }}</p></div>
      </section>
      <nav class="mis-cursos__pestanas" aria-label="Sección del curso"><span>Entregables</span><span>Competencias</span><strong>Libreta</strong></nav>
      <section class="mis-cursos__nomina">
        <header><h2><Users aria-hidden="true" /> Filtro de selección estudiantil</h2><span>{{ cursoSeleccionado.alumnos }} alumnos registrados en el aula</span></header>
        <label for="filtro-alumnos">Estudiante</label>
        <input id="filtro-alumnos" v-model="busqueda" type="search" placeholder="Buscar por nombre o código" />
      </section>
      <section class="mis-cursos__tabla-wrap">
        <header class="mis-cursos__tabla-titulo"><strong>Nómina del salón: {{ cursoSeleccionado.grado }} · Sección {{ cursoSeleccionado.seccion }}</strong><span>{{ estudiantes.length }} estudiantes</span></header>
        <table class="mis-cursos__tabla"><thead><tr><th>Estudiante</th><th>Código / DNI</th><th>Curso</th><th>Acción</th></tr></thead>
          <tbody><tr v-for="alumno in alumnosPagina" :key="alumno.matriculaId"><td><strong>{{ alumno.nombre }}</strong><small>{{ alumno.correo || '—' }}</small></td><td>{{ alumno.codigo }}<small>DNI: {{ alumno.dni }}</small></td><td>{{ cursosSeccion.join(' · ') }}</td><td><BaseBoton variante="secundario" :icono="Eye" @click="estudianteSeleccionado = alumno">Ver notas</BaseBoton></td></tr></tbody>
        </table>
        <footer v-if="estudiantesVisibles.length" class="mis-cursos__paginacion"><span>Mostrando {{ alumnosPagina.length }} de {{ estudiantesVisibles.length }} estudiantes registrados</span><div><span>Página {{ paginaActual }} de {{ totalPaginas }}</span><button type="button" aria-label="Página anterior" :disabled="paginaActual <= 1" @click="paginaActual--">‹</button><button type="button" aria-label="Página siguiente" :disabled="paginaActual >= totalPaginas" @click="paginaActual++">›</button></div></footer>
        <p v-if="!cargando && estudiantes.length === 0" class="mis-cursos__vacio">No hay alumnos matriculados en este curso.</p>
      </section>
    </template>
    <template v-else>
      <PageHeader titulo="Mis cursos" subtitulo="Selecciona una asignatura para consultar la libreta de sus estudiantes." />
      <BaseAlerta v-if="error" tipo="error" class="mis-cursos__alerta">{{ error }}</BaseAlerta>
      <section class="mis-cursos__filtros"><BaseSelect v-model="anioId" :opciones="opcionesAnios" etiqueta="Año escolar" placeholder="Seleccionar año" :cargando="cargando" /></section>
      <div v-if="cursos.length" class="mis-cursos__grilla">
        <article v-for="curso in cursos" :key="curso.asignacionCursoId" class="mis-cursos__tarjeta">
          <span class="mis-cursos__icono"><BookOpen aria-hidden="true" /></span>
          <div class="mis-cursos__datos"><p>{{ curso.grado }} · Sección {{ curso.seccion }}</p><h2>{{ curso.nombre }}</h2><span>{{ curso.docente }}</span></div>
          <div class="mis-cursos__pie"><span><Users aria-hidden="true" /> {{ curso.alumnos }} alumnos</span><BaseBoton @click="abrirCurso(curso)">Ver libreta</BaseBoton></div>
        </article>
      </div>
      <p v-else-if="!cargando && anioId" class="mis-cursos__vacio">No hay cursos disponibles para el año seleccionado.</p>
    </template>
  </main>
</template>

<style scoped>
.mis-cursos { min-width: 0; }
.mis-cursos__filtros { max-width: 340px; margin-bottom: var(--espacio-xl); }
.mis-cursos__grilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--espacio-lg); }
.mis-cursos__tarjeta, .mis-cursos__curso, .mis-cursos__nomina, .mis-cursos__tabla-wrap { background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.mis-cursos__tarjeta { display: flex; flex-direction: column; gap: var(--espacio-lg); padding: var(--espacio-lg); box-shadow: var(--sombra-tarjeta); }
.mis-cursos__icono { display: grid; width: 42px; height: 42px; place-items: center; color: var(--color-primario); background: var(--color-primario-suave); border-radius: var(--radio); }
.mis-cursos__datos p, .mis-cursos__datos span { color: var(--color-texto-secundario); font-size: var(--texto-secundario); }
.mis-cursos__datos h2 { margin: var(--espacio-xs) 0; font-size: var(--texto-subtitulo); }
.mis-cursos__pie { display: flex; align-items: center; justify-content: space-between; gap: var(--espacio-md); padding-top: var(--espacio-md); border-top: 1px solid var(--color-borde); }
.mis-cursos__pie > span { display: flex; align-items: center; gap: var(--espacio-xs); color: var(--color-texto-secundario); font-size: var(--texto-secundario); }
.mis-cursos__pie svg { width: 16px; height: 16px; }
.mis-cursos__volver { display: inline-flex; align-items: center; gap: var(--espacio-xs); margin: 0 0 var(--espacio-lg); color: var(--color-primario); background: transparent; border: 0; cursor: pointer; font: inherit; }
.mis-cursos__volver svg { width: 18px; height: 18px; }
.mis-cursos__bimestres { display: flex; gap: 2px; padding: 3px; background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.mis-cursos__bimestres button { padding: var(--espacio-sm) var(--espacio-md); color: var(--color-texto-secundario); background: transparent; border: 0; border-radius: var(--radio); cursor: pointer; }
.mis-cursos__bimestres button.mis-cursos__bimestre--activo { color: white; background: var(--color-primario); }
.mis-cursos__curso { display: flex; align-items: center; gap: var(--espacio-lg); padding: var(--espacio-lg); margin-bottom: var(--espacio-lg); }
.mis-cursos__curso > svg { width: 28px; height: 28px; color: var(--color-primario); }
.mis-cursos__curso h2 { margin-bottom: var(--espacio-xs); font-size: var(--texto-titulo); }
.mis-cursos__curso p { color: var(--color-texto-secundario); }
.mis-cursos__pestanas { display: flex; gap: var(--espacio-xl); padding: var(--espacio-md) 0; margin-bottom: var(--espacio-xl); border-bottom: 1px solid var(--color-borde); color: var(--color-texto-secundario); }
.mis-cursos__pestanas strong { padding-bottom: var(--espacio-md); margin-bottom: calc(-1 * var(--espacio-md) - 1px); color: var(--color-primario); border-bottom: 2px solid var(--color-primario); }
.mis-cursos__nomina { padding: var(--espacio-lg); margin-bottom: var(--espacio-lg); }
.mis-cursos__nomina header, .mis-cursos__tabla-titulo { display: flex; justify-content: space-between; gap: var(--espacio-md); margin-bottom: var(--espacio-md); color: var(--color-texto-secundario); }
.mis-cursos__nomina h2 { display: flex; align-items: center; gap: var(--espacio-sm); color: var(--color-texto); font-size: var(--texto-normal); text-transform: uppercase; }
.mis-cursos__nomina h2 svg { width: 18px; height: 18px; color: var(--color-primario); }
.mis-cursos__nomina label { display: block; margin-bottom: var(--espacio-xs); font-size: var(--texto-secundario); }
.mis-cursos__nomina input { width: 100%; height: var(--alto-control); padding: 0 var(--espacio-md); background: var(--color-superficie-secundaria); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.mis-cursos__tabla-wrap { overflow-x: auto; }
.mis-cursos__tabla-titulo { padding: var(--espacio-md) var(--espacio-lg); margin: 0; background: var(--color-superficie-secundaria); }
.mis-cursos__tabla { width: 100%; border-collapse: collapse; text-align: left; }
.mis-cursos__tabla th, .mis-cursos__tabla td { padding: var(--espacio-md) var(--espacio-lg); border-bottom: 1px solid var(--color-borde); }
.mis-cursos__tabla thead { color: var(--color-texto-secundario); font-size: var(--texto-secundario); text-transform: uppercase; }
.mis-cursos__tabla td small { display: block; margin-top: var(--espacio-xs); color: var(--color-texto-secundario); }
.mis-cursos__paginacion { display: flex; align-items: center; justify-content: space-between; gap: var(--espacio-md); padding: var(--espacio-md) var(--espacio-lg); color: var(--color-texto-secundario); background: var(--color-superficie-secundaria); font-size: var(--texto-secundario); }
.mis-cursos__paginacion div { display: flex; align-items: center; gap: var(--espacio-sm); }
.mis-cursos__paginacion button { width: 30px; height: 30px; color: var(--color-texto); background: var(--color-superficie); border: 0; border-radius: var(--radio); cursor: pointer; font-size: var(--texto-subtitulo); }
.mis-cursos__paginacion button:disabled { opacity: .45; cursor: default; }
.mis-cursos__alerta { margin-bottom: var(--espacio-lg); }
.mis-cursos__vacio { padding: var(--espacio-xl); color: var(--color-texto-secundario); text-align: center; }
@media (max-width: 850px) { .mis-cursos__tabla { min-width: 700px; } }
</style>
