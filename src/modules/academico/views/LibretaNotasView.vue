<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ArrowLeft, Download, Eye, Printer } from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { libretaNotasService } from '../services/libretaNotasService';
import type { AnioLibreta, ConsultaLibreta, CursoLibreta, CursoOpcionLibreta, EntregableLibreta, EstudianteLibreta } from '../types/LibretaNotas';

const props = defineProps<{ anioEscolarId?: string; matriculaId?: string; contextoCurso?: CursoOpcionLibreta; periodoInicial?: number }>();
const emit = defineEmits<{ volver: [] }>();
const anios = ref<AnioLibreta[]>([]);
const estudiantes = ref<EstudianteLibreta[]>([]);
const anioId = ref<ValorSelect>(null);
const estudianteId = ref<ValorSelect>(null);
const libreta = ref<ConsultaLibreta | null>(null);
const cursoDetalle = ref<CursoLibreta | null>(null);
const periodoDetalle = ref(props.periodoInicial ?? 4);
const modalidad = ref<'numero' | 'letras'>('numero');
const modalAbierto = ref(false);
const cargando = ref(false);
const error = ref('');
const { manejarError, mensaje } = useErrorApi();

const opcionesAnios = computed<OpcionSelect[]>(() => anios.value.map((anio) => ({ valor: anio.id, etiqueta: String(anio.anio) })));
const opcionesEstudiantes = computed<OpcionSelect[]>(() => estudiantes.value.map((estudiante) => ({ valor: estudiante.matriculaId, etiqueta: `${estudiante.nombre} · ${estudiante.grado} ${estudiante.seccion}` })));
const estudiante = computed(() => libreta.value?.matricula ?? estudiantes.value.find((e) => e.matriculaId === estudianteId.value));
const listaBimestres = [1, 2, 3, 4] as const;
const detalleEntregables = computed(() => cursoDetalle.value?.entregables.filter((entregable) => entregable.periodoOrden === periodoDetalle.value && !entregable.esGrupo) ?? []);
const gruposDetalle = computed(() => {
  const grupos = new Map<string, EntregableLibreta[]>();
  for (const entregable of detalleEntregables.value) {
    const nombreGrupo = entregable.grupo[entregable.grupo.length - 1] ?? 'Entregables del curso';
    const filas = grupos.get(nombreGrupo) ?? [];
    filas.push(entregable);
    grupos.set(nombreGrupo, filas);
  }
  return [...grupos.entries()].map(([nombre, entregables]) => {
    const conNota = entregables.filter((entregable) => entregable.estadoResultado === 'CALIFICADO' && typeof entregable.resultado === 'number');
    const peso = conNota.reduce((total, entregable) => total + entregable.pesoEfectivo, 0);
    const promedio = peso ? conNota.reduce((total, entregable) => total + Number(entregable.resultado) * entregable.pesoEfectivo, 0) / peso : null;
    return { nombre, entregables, promedio };
  });
});

onMounted(async () => {
  cargando.value = true;
  try {
    anios.value = await libretaNotasService.listarAnios();
    const anioInicial = props.anioEscolarId ?? (anios.value.length === 1 ? anios.value[0]?.id : undefined);
    if (anioInicial) await cambiarAnio(anioInicial);
  } catch (e) { manejarError(e); error.value = mensaje.value || 'No fue posible cargar los años escolares.'; }
  finally { cargando.value = false; }
});

async function cambiarAnio(valor: ValorSelect): Promise<void> {
  anioId.value = valor;
  estudianteId.value = null;
  estudiantes.value = [];
  libreta.value = null;
  if (typeof valor !== 'string') return;
  cargando.value = true; error.value = '';
  try {
    estudiantes.value = await libretaNotasService.listarEstudiantes(valor);
    const alumnoInicial = props.anioEscolarId === valor ? props.matriculaId : undefined;
    if (alumnoInicial && estudiantes.value.some((alumno) => alumno.matriculaId === alumnoInicial)) {
      estudianteId.value = alumnoInicial;
      await consultar(valor, alumnoInicial);
      return;
    }
    if (!props.matriculaId && estudiantes.value.length === 1 && estudiantes.value[0]) {
      estudianteId.value = estudiantes.value[0].matriculaId;
      await consultar(valor, estudianteId.value);
    }
  } catch (e) { manejarError(e); error.value = mensaje.value || 'No fue posible cargar los estudiantes permitidos.'; }
  finally { cargando.value = false; }
}

async function cambiarEstudiante(valor: ValorSelect): Promise<void> {
  estudianteId.value = valor;
  libreta.value = null;
  if (typeof anioId.value === 'string' && typeof valor === 'string') await consultar(anioId.value, valor);
}

async function consultar(anio: string, matricula: string): Promise<void> {
  cargando.value = true; error.value = '';
  try {
    libreta.value = await libretaNotasService.consultar(anio, matricula);
    if (libreta.value.tipoRegistro === 'CUALITATIVO') modalidad.value = 'letras';
    else modalidad.value = 'numero';
  }
  catch (e) { manejarError(e); error.value = mensaje.value || 'No fue posible consultar la libreta.'; }
  finally { cargando.value = false; }
}

function mostrarNota(valor: number | string | null): string {
  if (valor === null) return '—';
  if (typeof valor === 'string') return modalidad.value === 'letras' ? valor : valor;
  if (modalidad.value === 'letras') return libreta.value?.equivalencias.find((equivalencia) => valor >= equivalencia.minimo && valor <= equivalencia.maximo)?.nivel ?? '—';
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(1);
}

function estadoNota(entregable: EntregableLibreta): string {
  if (entregable.resultado !== null) return mostrarNota(entregable.resultado);
  if (entregable.estadoResultado === 'PENDIENTE') return 'Pendiente';
  if (entregable.estadoResultado === 'EXONERADO') return 'Exonerado';
  return '—';
}

function abrirDetalle(curso: CursoLibreta): void {
  cursoDetalle.value = curso;
  modalAbierto.value = true;
}

function imprimir(): void { window.print(); }
function mostrarFiltros(): void { document.getElementById('filtros-libreta')?.scrollIntoView({ behavior: 'smooth' }); }

function descargar(): void {
  if (!libreta.value) return;
  const filas: string[][] = [['Curso', 'Docente', 'Tipo', 'Bimestre', 'Entregable', 'Resultado'], ...libreta.value.cursos.flatMap((curso) => [
    ...listaBimestres.map((orden) => [curso.nombre, curso.docente, 'Consolidado', `Bimestre ${orden}`, '', mostrarNota(curso.periodos.find((periodo) => periodo.orden === orden)?.resultado ?? null)]),
    [curso.nombre, curso.docente, 'Resultado final', '', '', mostrarNota(curso.resultadoFinal)],
    ...curso.entregables.filter((entregable) => !entregable.esGrupo).map((entregable) => [curso.nombre, curso.docente, 'Entregable', `Bimestre ${entregable.periodoOrden}`, [...entregable.grupo, entregable.titulo].join(' / '), estadoNota(entregable)]),
  ])];
  const csv = '\uFEFF' + filas.map((fila) => fila.map((celda) => `"${String(celda).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const enlace = document.createElement('a'); enlace.href = url;
  enlace.download = `libreta-${libreta.value.matricula.codigo}-${libreta.value.anioEscolar.anio}.csv`;
  enlace.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<template>
  <main class="libreta">
    <PageHeader titulo="Libreta de notas" subtitulo="Resultados académicos del estudiante por curso y bimestre.">
      <template #acciones>
        <BaseBoton variante="secundario" :icono="Download" :deshabilitado="!libreta" @click="descargar">Descargar libreta</BaseBoton>
      </template>
    </PageHeader>

    <div v-if="contextoCurso" class="libreta__regreso">
      <button type="button" @click="emit('volver')"><ArrowLeft aria-hidden="true" /> Volver a la visualización de notas</button>
      <div class="libreta__selector-bimestre" role="group" aria-label="Bimestre">
        <button v-for="n in listaBimestres" :key="n" type="button" :aria-pressed="periodoDetalle === n" @click="periodoDetalle = n">Bimestre {{ n }}</button>
      </div>
    </div>
    <section v-if="contextoCurso" class="libreta__curso-header">
      <h2>{{ contextoCurso.nombre }} — {{ contextoCurso.grado }} {{ contextoCurso.seccion }}</h2>
      <p>Docente a cargo: <strong>{{ contextoCurso.docente }}</strong></p>
    </section>

    <section v-if="!contextoCurso" id="filtros-libreta" class="libreta__filtros" aria-label="Filtros de consulta">
      <BaseSelect :model-value="anioId" :opciones="opcionesAnios" etiqueta="Año escolar" placeholder="Seleccionar año" :cargando="cargando" @update:model-value="cambiarAnio" />
      <BaseSelect :model-value="estudianteId" :opciones="opcionesEstudiantes" etiqueta="Estudiante" placeholder="Seleccionar estudiante" :deshabilitado="!anioId" :cargando="cargando" @update:model-value="cambiarEstudiante" />
    </section>
    <BaseAlerta v-if="error" tipo="error" class="libreta__alerta">{{ error }}</BaseAlerta>

    <section v-if="libreta && estudiante" class="libreta__alumno">
      <div class="libreta__avatar">{{ estudiante.nombre.split(' ').slice(0, 2).map((parte) => parte[0]).join('').toUpperCase() }}</div>
      <div class="libreta__identidad"><h2>{{ estudiante.nombre }}</h2><p>Código: {{ estudiante.codigo }} <span v-if="estudiante.dni">DNI: {{ estudiante.dni }}</span></p></div>
      <div class="libreta__acciones-alumno">
        <BaseBoton v-if="!contextoCurso" variante="secundario" @click="mostrarFiltros">Cambiar estudiante</BaseBoton>
        <BaseBoton v-else variante="secundario" @click="emit('volver')">Cambiar estudiante</BaseBoton>
        <BaseBoton :icono="Printer" @click="imprimir">Imprimir reporte de área</BaseBoton>
      </div>
    </section>

    <div v-if="libreta" class="libreta__selector-formato" role="tablist" aria-label="Formato de calificaciones">
      <button type="button" role="tab" :aria-selected="modalidad === 'numero'" :class="{ 'libreta__formato-activo': modalidad === 'numero' }" :disabled="libreta.tipoRegistro === 'CUALITATIVO'" @click="modalidad = 'numero'">Libreta numérica <small>Notas de 0 a 20</small></button>
      <button type="button" role="tab" :aria-selected="modalidad === 'letras'" :class="{ 'libreta__formato-activo': modalidad === 'letras' }" :disabled="libreta.tipoRegistro === 'CUANTITATIVO' && libreta.equivalencias.length === 0" @click="modalidad = 'letras'">Libreta en letras <small>{{ libreta.equivalencias.map((equivalencia) => equivalencia.nivel).join(' · ') || 'Escala cualitativa' }}</small></button>
    </div>

    <section v-if="libreta" class="libreta__acta">
      <header><h2><span aria-hidden="true">●</span> Acta de calificaciones por curso</h2><p>Resultados consolidados de los cuatro bimestres. La calificación final se muestra cuando todos tienen resultado.</p></header>
      <div class="libreta__tabla-wrap">
        <table class="libreta__tabla">
          <thead><tr><th>N.º</th><th>Curso / asignatura</th><th>Docente responsable</th><th v-for="n in listaBimestres" :key="n">Bimestre {{ ['I', 'II', 'III', 'IV'][n - 1] }}</th><th>Promedio final</th><th>Detalle</th></tr></thead>
          <tbody><tr v-for="(curso, indice) in libreta.cursos" :key="curso.asignacionCursoId" :class="{ 'libreta__curso-actual': curso.asignacionCursoId === contextoCurso?.asignacionCursoId }">
            <td>{{ String(indice + 1).padStart(2, '0') }}</td><th scope="row"><span class="libreta__punto"></span>{{ curso.nombre }}</th><td>{{ curso.docente }}</td>
            <td v-for="n in listaBimestres" :key="n" class="libreta__nota">{{ mostrarNota(curso.periodos.find((periodo) => periodo.orden === n)?.resultado ?? null) }}</td>
            <td class="libreta__nota libreta__nota-final">{{ mostrarNota(curso.resultadoFinal) }}</td>
            <td><BaseBoton variante="secundario" :icono="Eye" @click="abrirDetalle(curso)">Ver detalle de notas</BaseBoton></td>
          </tr></tbody>
        </table>
      </div>
    </section>
    <BaseAlerta v-else-if="!cargando && anioId && estudiantes.length === 0 && !error" tipo="info">No hay estudiantes disponibles para el año seleccionado.</BaseAlerta>

    <BaseModal v-model="modalAbierto" :titulo="`${cursoDetalle?.nombre ?? 'Curso'} — Desglose bimestral y contenidos`" class="libreta__modal">
      <p class="libreta__modal-subtitulo">Detalle de entregables que aportan a la calificación del curso.</p>
      <nav class="libreta__selector-bimestre libreta__selector-bimestre--modal" aria-label="Bimestre del detalle">
        <button v-for="n in listaBimestres" :key="n" type="button" :aria-pressed="periodoDetalle === n" @click="periodoDetalle = n">Bimestre {{ n }}</button>
      </nav>
      <div class="libreta__modal-formato" role="group" aria-label="Formato de las notas del detalle">
        <button type="button" :aria-pressed="modalidad === 'numero'" :disabled="libreta?.tipoRegistro === 'CUALITATIVO'" @click="modalidad = 'numero'">Ver en números</button>
        <button type="button" :aria-pressed="modalidad === 'letras'" :disabled="libreta?.tipoRegistro === 'CUANTITATIVO' && libreta.equivalencias.length === 0" @click="modalidad = 'letras'">Ver en letras</button>
      </div>
      <div class="libreta__nota-registrada"><strong>Nota bimestral registrada</strong><b>{{ mostrarNota(cursoDetalle?.periodos.find((periodo) => periodo.orden === periodoDetalle)?.resultado ?? null) }}</b></div>
      <section v-for="grupo in gruposDetalle" :key="grupo.nombre" class="libreta__grupo-detalle">
        <header><div><h3>{{ grupo.nombre }}</h3><p>Desglose de actividades y evaluaciones</p></div><strong>Nota de unidad: {{ mostrarNota(grupo.promedio) }}</strong></header>
        <article v-for="entregable in grupo.entregables" :key="entregable.id" class="libreta__entregable">
          <div class="libreta__entregable-titulo"><strong>{{ entregable.titulo }}</strong><small>{{ entregable.descripcion || 'Entregable del curso' }}</small></div>
          <span class="libreta__peso">Peso: {{ entregable.pesoComponente }}%</span><span class="libreta__resultado">{{ estadoNota(entregable) }}</span>
        </article>
      </section>
      <p v-if="gruposDetalle.length === 0" class="libreta__vacio">No hay entregables registrados para este bimestre.</p>
      <template #pie>
        <BaseBoton variante="cancelar" @click="modalAbierto = false">Cancelar</BaseBoton>
        <BaseBoton :icono="Printer" @click="imprimir">Imprimir ficha de curso</BaseBoton>
      </template>
    </BaseModal>
  </main>
</template>

<style scoped>
.libreta { min-width: 0; }
.libreta__regreso { display: flex; align-items: center; justify-content: space-between; gap: var(--espacio-lg); margin-bottom: var(--espacio-lg); }
.libreta__regreso > button { display: inline-flex; align-items: center; gap: var(--espacio-xs); color: var(--color-primario); background: transparent; border: 0; cursor: pointer; font: inherit; }
.libreta__regreso svg { width: 18px; height: 18px; }
.libreta__curso-header { padding: var(--espacio-lg); margin-bottom: var(--espacio-lg); background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.libreta__curso-header h2 { margin-bottom: var(--espacio-xs); font-size: var(--texto-titulo); }
.libreta__curso-header p { color: var(--color-texto-secundario); }
.libreta__filtros { display: grid; grid-template-columns: repeat(2, minmax(220px, 1fr)); gap: var(--espacio-lg); padding: var(--espacio-lg); margin-bottom: var(--espacio-lg); background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.libreta__alerta { margin-bottom: var(--espacio-lg); }
.libreta__alumno { display: flex; align-items: center; gap: var(--espacio-lg); padding: var(--espacio-lg); margin-bottom: var(--espacio-lg); background: var(--color-superficie); border-radius: var(--radio); }
.libreta__avatar { display: grid; flex: 0 0 58px; width: 58px; height: 58px; place-items: center; color: var(--color-primario); background: var(--color-primario-suave); border-radius: 50%; font-weight: 700; }
.libreta__identidad { flex: 1; min-width: 160px; }
.libreta__identidad h2 { margin-bottom: var(--espacio-xs); font-size: var(--texto-subtitulo); }
.libreta__identidad p { display: flex; flex-wrap: wrap; gap: var(--espacio-md); color: var(--color-texto-secundario); }
.libreta__acciones-alumno { display: flex; flex-wrap: wrap; gap: var(--espacio-sm); }
.libreta__selector-formato { display: flex; gap: 2px; padding: var(--espacio-xs); margin-bottom: var(--espacio-lg); background: var(--color-superficie-secundaria); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.libreta__selector-formato button { flex: 1; display: flex; align-items: center; justify-content: center; gap: var(--espacio-sm); min-height: 44px; color: var(--color-texto-secundario); background: transparent; border: 0; border-radius: var(--radio); cursor: pointer; }
.libreta__selector-formato button small { font-size: var(--texto-secundario); }
.libreta__selector-formato button.libreta__formato-activo { color: var(--color-primario); background: var(--color-superficie); box-shadow: var(--sombra-tarjeta); font-weight: 600; }
.libreta__selector-formato button:disabled { opacity: .5; cursor: not-allowed; }
.libreta__acta { overflow: hidden; background: var(--color-superficie); border-radius: var(--radio); }
.libreta__acta > header { padding: var(--espacio-lg); color: var(--color-texto); background: var(--color-superficie-secundaria); }
.libreta__acta h2 { margin-bottom: var(--espacio-xs); font-size: var(--texto-subtitulo); text-transform: uppercase; }
.libreta__acta h2 span { color: var(--color-primario); }
.libreta__acta > header p { margin-left: var(--espacio-lg); color: var(--color-texto-secundario); font-size: var(--texto-secundario); }
.libreta__tabla-wrap { overflow-x: auto; }
.libreta__tabla { width: 100%; border-collapse: collapse; text-align: left; }
.libreta__tabla th, .libreta__tabla td { padding: var(--espacio-md); border-bottom: 1px solid var(--color-borde); }
.libreta__tabla thead { color: var(--color-texto-secundario); background: var(--color-superficie-secundaria); font-size: var(--texto-secundario); text-align: center; text-transform: uppercase; }
.libreta__tabla tbody th { white-space: nowrap; }
.libreta__curso-actual { background: var(--color-primario-suave); }
.libreta__nota { min-width: 72px; text-align: center; font-variant-numeric: tabular-nums; font-weight: 700; }
.libreta__nota-final { color: var(--color-primario); background: var(--color-primario-suave); font-size: var(--texto-subtitulo); }
.libreta__punto { display: inline-block; width: 8px; height: 8px; margin-right: var(--espacio-sm); background: var(--color-primario); border-radius: 50%; }
.libreta__selector-bimestre { display: flex; gap: 2px; padding: 3px; background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.libreta__selector-bimestre button { padding: var(--espacio-sm) var(--espacio-md); color: var(--color-texto-secundario); background: transparent; border: 0; border-radius: var(--radio); cursor: pointer; }
.libreta__selector-bimestre button[aria-pressed="true"] { color: white; background: var(--color-primario); }
.libreta__modal-subtitulo { color: var(--color-texto-secundario); }
.libreta__selector-bimestre--modal { justify-content: space-between; margin: var(--espacio-md) 0; }
.libreta__modal-formato { display: flex; justify-content: flex-end; gap: var(--espacio-sm); margin-bottom: var(--espacio-md); }
.libreta__modal-formato button { padding: var(--espacio-xs) var(--espacio-md); color: var(--color-primario); background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); cursor: pointer; }
.libreta__modal-formato button[aria-pressed="true"] { color: white; background: var(--color-primario); }
.libreta__modal-formato button:disabled { opacity: .5; cursor: not-allowed; }
.libreta__nota-registrada { display: flex; align-items: center; justify-content: space-between; padding: var(--espacio-md); margin-bottom: var(--espacio-lg); background: var(--color-superficie-secundaria); border-radius: var(--radio); }
.libreta__nota-registrada b { padding: var(--espacio-xs) var(--espacio-md); color: white; background: var(--color-primario); border-radius: var(--radio); }
.libreta__grupo-detalle { margin-bottom: var(--espacio-lg); }
.libreta__grupo-detalle > header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--espacio-md); margin-bottom: var(--espacio-sm); color: var(--color-primario); }
.libreta__grupo-detalle h3 { font-size: var(--texto-secundario); text-transform: uppercase; }
.libreta__grupo-detalle p, .libreta__entregable small { display: block; margin-top: var(--espacio-xs); color: var(--color-texto-secundario); font-size: var(--texto-secundario); }
.libreta__entregable { display: flex; align-items: center; gap: var(--espacio-md); padding: var(--espacio-md); margin-top: var(--espacio-sm); background: var(--color-superficie-secundaria); border: 1px solid var(--color-borde); border-radius: var(--radio); }
.libreta__entregable-titulo { flex: 1; min-width: 120px; }
.libreta__peso { color: var(--color-texto-secundario); white-space: nowrap; }
.libreta__resultado { min-width: 60px; padding: var(--espacio-xs); background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: var(--radio); text-align: center; font-weight: 700; }
.libreta__vacio { padding: var(--espacio-lg); color: var(--color-texto-secundario); text-align: center; }
:deep(.base-modal) { width: 760px; }
:deep(.base-modal__cuerpo) { max-height: 65vh; overflow-y: auto; }
@media print { .libreta__regreso, .libreta__acciones-alumno, .libreta__selector-formato, .libreta__filtros, :deep(.base-modal__pie) { display: none !important; } }
@media (max-width: 800px) { .libreta__alumno { align-items: flex-start; flex-wrap: wrap; } .libreta__acciones-alumno { width: 100%; } .libreta__filtros { grid-template-columns: 1fr; } .libreta__regreso { align-items: flex-start; flex-direction: column; } .libreta__tabla { min-width: 900px; } }
</style>
