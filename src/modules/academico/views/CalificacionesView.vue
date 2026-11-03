<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ArrowLeft, Check, ClipboardCheck, Eye, FileText, Save, Trash2 } from '@lucide/vue';
import { calificacionesService } from '@/modules/academico/services/calificacionesService';
import type { AsignacionDocente, DetalleCalificaciones, EntregableAsignacion } from '@/modules/academico/types/Calificaciones';
import type { ResultadoCalificacionDto } from '@/modules/academico/services/calificacionesService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import TarjetaCursoAcademico from '../components/TarjetaCursoAcademico.vue';
import FinalizacionCursoPanel from '../components/FinalizacionCursoPanel.vue';
import ResultadosConsolidacionPanel from '../components/ResultadosConsolidacionPanel.vue';
import type { EstadoAsignacionPeriodo } from '../types/FinalizacionCurso';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { periodoAcademicoService, ErrorContextoPeriodo, type ContextoPeriodoAcademico } from '../services/periodoAcademicoService';

const authStore = useAuthStore();
const asignaciones = ref<AsignacionDocente[]>([]);
const entregablesPorAsignacion = ref<Record<string, EntregableAsignacion[]>>({});
const progresoPorEntregable = ref<Record<string, { total: number; registrados: number }>>({});
const progresoCargado = ref(false);
const asignacionId = ref('');
const entregableId = ref('');
const detalle = ref<DetalleCalificaciones | null>(null);
const valores = ref<Record<string, string | number>>({});
const eliminaciones = ref<string[]>([]);
const cargando = ref(false);
const cargandoEntregables = ref(false);
const guardando = ref(false);
const guardado = ref('');
const filtro = ref('');
const perfilNoEncontrado = ref(false);
const contextoPeriodo = ref<ContextoPeriodoAcademico | null>(null);
// Un curso FINALIZADO en el bimestre queda en solo lectura (el backend también lo rechaza).
const estadoCurso = ref<EstadoAsignacionPeriodo | null>(null);
const pestanaCurso = ref<'entregables' | 'resultados' | 'libretas'>('entregables');
let versionAsignacion = 0;
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const cursos = computed(() => {
  const termino = filtro.value.trim().toLocaleLowerCase();
  return asignaciones.value.filter((a) => !termino || `${a.componenteCurricular.nombre} ${a.grado.nombre} ${a.seccion.nombre}`.toLocaleLowerCase().includes(termino));
});
const asignacionSeleccionada = computed(() => asignaciones.value.find((a) => a.asignacionId === asignacionId.value) ?? null);
const entregablesSeleccionados = computed(() => (entregablesPorAsignacion.value[asignacionId.value] ?? []).filter((e) => e.asignacionCursoId === asignacionId.value && e.periodoAcademicoId === contextoPeriodo.value?.periodo.id && e.fechaEliminacion == null && !e.subEntregables?.length && e.estado !== 'BORRADOR'));
const puedeEditar = computed(() => contextoPeriodo.value?.puedeEditar === true && contextoPeriodo.value?.periodo.estado === 'ABIERTO' && estadoCurso.value !== 'FINALIZADO' && entregablesSeleccionados.value.find((item) => item.id === entregableId.value)?.estado === 'HABILITADO');
const entregablesActivos = computed(() => entregablesSeleccionados.value.filter((e) => e.estado !== 'CERRADO').length);
const tieneValor = (valor: string | number | undefined): boolean => String(valor ?? '').trim() !== '';
const registrados = computed(() => detalle.value?.estudiantes.filter((e) => tieneValor(valores.value[e.matriculaId]) && !eliminaciones.value.includes(e.matriculaId)).length ?? 0);
const pendientes = computed(() => detalle.value?.estudiantes.filter((e) => e.estado !== 'EXONERADO' && !tieneValor(valores.value[e.matriculaId])).length ?? 0);

onMounted(async () => {
  cargando.value = true;
  try {
    const correoUsuario = authStore.usuario?.correo.trim().toLocaleLowerCase();
    const nombreUsuario = authStore.nombreCompleto.trim().toLocaleLowerCase();
    const docentes = await calificacionesService.listarDocentes();
    const perfil = docentes.find((docente) => docente.activo && docente.persona.correo?.trim().toLocaleLowerCase() === correoUsuario)
      ?? docentes.find((docente) => `${docente.persona.nombres} ${docente.persona.apellidoPaterno} ${docente.persona.apellidoMaterno ?? ''}`.trim().replace(/\s+/g, ' ').toLocaleLowerCase() === nombreUsuario);
    if (!perfil) { perfilNoEncontrado.value = true; return; }
    asignaciones.value = await calificacionesService.listarAsignaciones(perfil.id);
  } catch (error) { manejarError(error); }
  finally { cargando.value = false; }
});

async function abrirAsignacion(id: string): Promise<void> {
  const version = ++versionAsignacion;
  const asignacion = asignaciones.value.find((item) => item.asignacionId === id);
  if (!asignacion) return;
  cargando.value = false;
  guardando.value = false;
  asignacionId.value = id;
  detalle.value = null;
  entregableId.value = '';
  contextoPeriodo.value = null;
  estadoCurso.value = null;
  pestanaCurso.value = 'entregables';
  guardado.value = '';
  limpiarError();
  cargandoEntregables.value = true;
  try {
    const contexto = await periodoAcademicoService.obtenerContexto(asignacion.anioEscolar.id, asignacion.anioEscolar.estado);
    if (version !== versionAsignacion) return;
    contextoPeriodo.value = contexto;
    const entregables = await calificacionesService.listarEntregables(id, contexto.periodo.id);
    if (version !== versionAsignacion) return;
    entregablesPorAsignacion.value[id] = entregables;
    if (!progresoCargado.value) {
      const avances = await calificacionesService.listarProgresoEntregables();
      if (version !== versionAsignacion) return;
      progresoPorEntregable.value = Object.fromEntries(
        avances.map((avance) => [avance.id, { total: avance.total, registrados: avance.registrados }]),
      );
      progresoCargado.value = true;
    }
  } catch (error) {
    if (version === versionAsignacion) {
      if (error instanceof ErrorContextoPeriodo) mensaje.value = error.message;
      else manejarError(error);
    }
  } finally {
    if (version === versionAsignacion) cargandoEntregables.value = false;
  }
}

function volverAAsignaciones(): void {
  versionAsignacion++;
  cargando.value = false;
  cargandoEntregables.value = false;
  guardando.value = false;
  contextoPeriodo.value = null;
  asignacionId.value = '';
  pestanaCurso.value = 'entregables';
  detalle.value = null;
  entregableId.value = '';
  guardado.value = '';
}

async function seleccionar(id: string): Promise<void> {
  if (!id) { detalle.value = null; return; }
  if (!entregablesSeleccionados.value.some((item) => item.id === id)) return;
  const version = versionAsignacion;
  entregableId.value = id;
  cargando.value = true; limpiarError(); guardado.value = '';
  try {
    const resultado = await calificacionesService.obtener(id);
    if (version !== versionAsignacion || entregableId.value !== id) return;
    detalle.value = resultado;
    eliminaciones.value = [];
    valores.value = Object.fromEntries(detalle.value.estudiantes.map((e) => [e.matriculaId, e.nota !== null ? String(e.nota) : e.nivel ?? '']));
    const evaluables = detalle.value.estudiantes.filter((e) => e.estado !== 'EXONERADO');
    progresoPorEntregable.value[id] = {
      total: evaluables.length,
      registrados: evaluables.filter((estudiante) => estudiante.estado === 'CALIFICADA').length,
    };
  } catch (error) { if (version === versionAsignacion) { detalle.value = null; manejarError(error); } }
  finally { if (version === versionAsignacion) cargando.value = false; }
}

async function guardar(): Promise<void> {
  if (!detalle.value || !entregableId.value || !puedeEditar.value || guardando.value) return;
  const version = versionAsignacion;
  const asignacion = asignacionId.value;
  const id = entregableId.value;
  const contexto = contextoPeriodo.value;
  if (!contexto) return;
  limpiarError(); guardado.value = ''; guardando.value = true;
  const config = detalle.value.configuracion;
  const resultados: ResultadoCalificacionDto[] = detalle.value.estudiantes.flatMap<ResultadoCalificacionDto>((e) => {
    // Vue applies the number modifier automatically to <input type="number">,
    // so quantitative values may already be numbers instead of strings.
    const valor = String(valores.value[e.matriculaId] ?? '').trim();
    if (!valor) return [];
    if (config?.tipoRegistro === 'CUANTITATIVO') {
      const nota = Number(valor);
      if (!Number.isFinite(nota)) return [];
      return [{ matriculaId: e.matriculaId, nota }];
    }
    return [{ matriculaId: e.matriculaId, nivel: valor }];
  });
  if (!resultados.length && !eliminaciones.value.length) { guardando.value = false; return; }
  try {
    const curso = asignacionSeleccionada.value!;
    const vigente = await periodoAcademicoService.obtenerContexto(curso.anioEscolar.id, curso.anioEscolar.estado);
    if (version !== versionAsignacion || vigente.periodo.id !== contexto.periodo.id) return;
    contextoPeriodo.value = vigente;
    if (!vigente.puedeEditar) return;
    const resultado = await calificacionesService.guardar(id, resultados, eliminaciones.value);
    if (version !== versionAsignacion) return;
    guardado.value = resultado.mensaje;
    await seleccionar(entregableId.value);
    guardado.value = resultado.mensaje;
    const entregables = await calificacionesService.listarEntregables(asignacion, contexto.periodo.id);
    if (version === versionAsignacion) entregablesPorAsignacion.value[asignacion] = entregables;
  } catch (error) { if (version === versionAsignacion) manejarError(error); }
  finally { if (version === versionAsignacion) guardando.value = false; }
}

function quitarResultado(matriculaId: string): void {
  if (!puedeEditar.value) return;
  const estudiante = detalle.value?.estudiantes.find((e) => e.matriculaId === matriculaId);
  if (estudiante?.estado === 'CALIFICADA' && !eliminaciones.value.includes(matriculaId)) eliminaciones.value.push(matriculaId);
  valores.value[matriculaId] = '';
}

function restaurarResultado(matriculaId: string): void {
  eliminaciones.value = eliminaciones.value.filter((id) => id !== matriculaId);
}

// La fecha límite llega como medianoche UTC: se lee el día del texto (AAAA-MM-DD) sin pasar por
// la zona horaria local, que en Lima la mostraría un día antes. Igual que en EntregableDetalle.
function fecha(fechaIso: string | null): string {
  if (!fechaIso) return 'Sin fecha límite';
  const [anio, mes, dia] = fechaIso.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

function progreso(item: EntregableAsignacion): { total: number; registrados: number; pendientes: number; porcentaje: number } | null {
  const datos = progresoPorEntregable.value[item.id];
  if (!datos) return null;
  const pendientes = Math.max(0, datos.total - datos.registrados);
  return {
    ...datos,
    pendientes,
    porcentaje: datos.total > 0 ? Math.round((datos.registrados / datos.total) * 100) : 0,
  };
}

function etiquetaEstadoEntregable(item: EntregableAsignacion): string {
  if (item.estado === 'CERRADO') return 'Cerrado';
  const avance = progreso(item);
  if (!avance) return 'Disponible para calificar';
  return avance.pendientes > 0
    ? `${avance.pendientes} pendientes`
    : 'Completo (0 pendientes)';
}

function claseEstadoEntregable(item: EntregableAsignacion): string {
  if (item.estado === 'CERRADO') return 'entregable-card__estado--cerrado';
  const avance = progreso(item);
  if (!avance) return 'entregable-card__estado--activo';
  return avance.pendientes > 0
    ? 'entregable-card__estado--pendiente'
    : 'entregable-card__estado--completo';
}
</script>

<template>
  <section class="calificaciones academico-pagina">
    <PageHeader titulo="Evaluaciones y notas" subtitulo="Selecciona un curso y sección para registrar sus calificaciones.">
      <template #acciones>
        <div class="academico-contador"><span>Total asignados</span><strong>{{ asignaciones.length }} cursos</strong></div>
      </template>
    </PageHeader>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <p v-if="contextoPeriodo" role="status">Periodo académico: <strong>Periodo {{ contextoPeriodo.periodo.orden }}</strong> · {{ contextoPeriodo.periodo.estado === 'ABIERTO' ? 'Abierto' : contextoPeriodo.periodo.estado === 'POR_ABRIR' ? 'Por abrir' : 'Cerrado' }}</p>
    <BaseAlerta v-if="contextoPeriodo?.aviso" tipo="advertencia">{{ contextoPeriodo.aviso }}</BaseAlerta>
    <BaseAlerta v-if="contextoPeriodo?.periodo.estado === 'POR_ABRIR'" tipo="info">
      Este periodo académico está por abrir. Las notas solo se podrán registrar cuando el periodo esté abierto.
    </BaseAlerta>
    <div v-if="guardado" class="confirmacion" role="status">
      <Check :size="18" /> {{ guardado }}
    </div>

    <BaseAlerta v-if="perfilNoEncontrado" tipo="advertencia">
      No se encontró un perfil docente activo vinculado a la cuenta {{ authStore.usuario?.correo }}.
    </BaseAlerta>

    <div v-if="cargando && !asignacionId && !detalle" class="vacio">Cargando cursos asignados…</div>
    <section v-else-if="!asignacionId && !perfilNoEncontrado" class="cursos academico-rejilla">
      <div class="academico-panel filtro-cursos">
        <BaseInput v-model="filtro" tipo="search" etiqueta="Buscar curso" placeholder="Filtrar por nombre o sección…" />
      </div>
      <TarjetaCursoAcademico v-for="item in cursos" :key="item.asignacionId" class="tarjeta-curso"
        :nombre="item.componenteCurricular.nombre" :grado="item.grado.nombre" :seccion="item.seccion.nombre"
        :anio="item.anioEscolar.anio" :aforo="item.seccion.aforo">
        Consulta los entregables disponibles para calificar.
        <template #acciones>
          <BaseBoton :icono="Eye" @click="abrirAsignacion(item.asignacionId)">Ver entregables</BaseBoton>
        </template>
      </TarjetaCursoAcademico>
      <BaseEstadoVacio v-if="!cursos.length && !mensaje && !cargando" class="academico-panel filtro-cursos"
        mensaje="No hay cursos o secciones asignados a este docente." />
    </section>

    <template v-else-if="asignacionId && !detalle">
      <button class="volver" type="button" @click="volverAAsignaciones">
        <ArrowLeft :size="17" /> Volver a cursos
      </button>
      <section class="entregables" aria-label="Entregables del curso seleccionado">
        <header class="entregables__encabezado">
          <span class="entregables__contexto">
            {{ asignacionSeleccionada?.componenteCurricular.nombre }} · {{ asignacionSeleccionada?.grado.nombre }}
            {{ asignacionSeleccionada?.seccion.nombre }}
          </span>
          <h2>Entregables para calificar</h2>
          <p>Selecciona un entregable hoja para abrir el registro de estudiantes.</p>
          <span class="entregables__contador">
            <span class="entregables__punto" aria-hidden="true" />
            {{ entregablesActivos }} {{ entregablesActivos === 1 ? 'entregable activo' : 'entregables activos' }}
          </span>
        </header>

        <FinalizacionCursoPanel
          v-if="contextoPeriodo"
          :asignacion-curso-id="asignacionId"
          :periodo-academico-id="contextoPeriodo.periodo.id"
          :periodo-nombre="`Periodo ${contextoPeriodo.periodo.orden}`"
          @estado="estadoCurso = $event"
        />

        <nav class="curso-pestanas" role="tablist" aria-label="Información del curso">
          <button type="button" role="tab" :aria-selected="pestanaCurso === 'entregables'"
            :class="{ 'curso-pestanas__tab--activa': pestanaCurso === 'entregables' }"
            @click="pestanaCurso = 'entregables'">Entregables y notas</button>
          <button type="button" role="tab" :aria-selected="pestanaCurso === 'resultados'"
            :class="{ 'curso-pestanas__tab--activa': pestanaCurso === 'resultados' }"
            @click="pestanaCurso = 'resultados'">Resultados consolidados</button>
          <button type="button" role="tab" disabled aria-disabled="true"
            title="La libreta estará disponible próximamente">
            Libretas <span class="curso-pestanas__proximamente">Próximamente</span>
          </button>
        </nav>

        <template v-if="pestanaCurso === 'entregables'">
        <div v-if="cargandoEntregables" class="entregables__estado vacio" role="status">
          Cargando entregables…
        </div>
        <div v-else-if="!mensaje && !entregablesSeleccionados.length" class="entregables__estado vacio">
          Este curso aún no tiene entregables hoja habilitados.
        </div>
        <div v-else class="entregables__rejilla">
          <article
            v-for="(item, indice) in entregablesSeleccionados"
            :key="item.id"
            class="entregable-card"
            :class="{
              'entregable-card--alterno': indice % 2 === 1,
              'entregable-card--cerrado': item.estado === 'CERRADO',
            }"
          >
            <div class="entregable-card__contenido">
              <div class="entregable-card__superior">
                <div class="entregable-card__tipo">
                  <span class="entregable-card__icono"><FileText :size="18" aria-hidden="true" /></span>
                  <span>ENTREGABLE · HOJA</span>
                </div>
                <span class="entregable-card__peso">Peso relativo: {{ item.pesoComponente }}</span>
              </div>
              <h3>{{ item.titulo }}</h3>
              <p class="entregable-card__descripcion">{{ item.descripcion || 'Sin descripción' }}</p>
              <div class="entregable-card__detalle">
                <span
                  class="entregable-card__estado"
                  :class="claseEstadoEntregable(item)"
                >
                  <span class="entregable-card__estado-punto" aria-hidden="true" />
                  {{ etiquetaEstadoEntregable(item) }}
                </span>
                <span v-if="progreso(item)" class="entregable-card__fecha">
                  {{ progreso(item)?.registrados }} de {{ progreso(item)?.total }} calificados
                </span>
                <span v-else class="entregable-card__fecha">Fecha límite: {{ fecha(item.fechaLimite) }}</span>
              </div>
              <div v-if="progreso(item)" class="entregable-card__avance">
                <div class="entregable-card__avance-etiqueta">
                  <span>Progreso de registro</span>
                  <strong>{{ progreso(item)?.porcentaje }}%</strong>
                </div>
                <div
                  class="entregable-card__barra"
                  role="progressbar"
                  :aria-valuenow="progreso(item)?.porcentaje"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-label="`Progreso de calificación de ${item.titulo}`"
                >
                  <span :style="{ width: `${progreso(item)?.porcentaje ?? 0}%` }" />
                </div>
              </div>
            </div>
            <footer class="entregable-card__pie">
              <BaseBoton
                :icono="ClipboardCheck"
                @click="entregableId = item.id; seleccionar(item.id)"
              >
                {{ contextoPeriodo?.puedeEditar && contextoPeriodo?.periodo.estado === 'ABIERTO' && estadoCurso !== 'FINALIZADO' && item.estado === 'HABILITADO' ? 'Registrar notas' : 'Consultar notas' }}
              </BaseBoton>
            </footer>
          </article>
        </div>
        </template>
        <ResultadosConsolidacionPanel
          v-else-if="pestanaCurso === 'resultados' && contextoPeriodo"
          :asignacion-curso-id="asignacionId"
          :periodo-academico-id="contextoPeriodo.periodo.id"
          :periodo-estado="contextoPeriodo.periodo.estado"
        />
      </section>
    </template>

    <template v-else-if="detalle">
      <button class="volver" type="button" @click="detalle = null; entregableId = ''; guardado = ''">
        <ArrowLeft :size="17" /> Volver a entregables
      </button>
      <section class="resumen">
        <div><span class="etiqueta">{{ detalle.curso }} · {{ detalle.seccion }} · {{ detalle.anio }}</span>
          <h2>{{ detalle.entregable.titulo }}</h2>
          <p>Fecha límite: {{ fecha(detalle.entregable.fechaLimite) }} · Peso relativo: {{ detalle.entregable.peso }}</p>
        </div>
        <span v-if="detalle.configuracion" class="regimen">{{ detalle.configuracion.tipoRegistro === 'CUANTITATIVO' ?
          `Escala ${detalle.configuracion.minimo}–${detalle.configuracion.maximo}` : 'Niveles de logro' }}</span>
      </section>

      <section v-if="!detalle.configuracion" class="aviso">Este año escolar no tiene un sistema de calificación
        configurado. Solicita al director que complete la configuración académica.</section>
      <section v-else class="panel">
        <div class="panel__cabecera">
          <div>
            <h3>Listado de calificaciones</h3>
            <p>El guardado actualiza cada estudiante de manera individual.</p>
          </div>
          <div class="conteos"><span class="conteos__listos">{{ registrados }} calificados</span><span
              class="conteos__pendientes">{{ pendientes }} pendientes</span></div>
        </div>
        <div v-if="cargando" class="vacio">Cargando estudiantes…</div>
        <div v-else class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Estudiante</th>
                <th>{{ detalle.configuracion.tipoRegistro === 'CUANTITATIVO' ? `Nota
                  (${detalle.configuracion.minimo}–${detalle.configuracion.maximo})` : 'Nivel de logro' }}</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="estudiante in detalle.estudiantes" :key="estudiante.matriculaId"
                :class="{ 'fila-pendiente': !tieneValor(valores[estudiante.matriculaId]) && estudiante.estado !== 'EXONERADO' }">
                <td class="codigo">{{ estudiante.codigo }}</td>
                <td>{{ estudiante.nombre }}</td>
                <td>
                  <span v-if="estudiante.estado === 'EXONERADO'" class="estado estado--exonerado">EXO</span>
                  <input v-else-if="detalle.configuracion.tipoRegistro === 'CUANTITATIVO'" :disabled="!puedeEditar || guardando"
                    v-model="valores[estudiante.matriculaId]" type="number" :min="detalle.configuracion.minimo ?? 0"
                    :max="detalle.configuracion.maximo ?? 20" step="0.01" :aria-label="`Nota de ${estudiante.nombre}`"
                    placeholder="—" @input="restaurarResultado(estudiante.matriculaId)" />
                  <select v-else v-model="valores[estudiante.matriculaId]" :disabled="!puedeEditar || guardando" :aria-label="`Nivel de ${estudiante.nombre}`"
                    @change="restaurarResultado(estudiante.matriculaId)">
                    <option value="">— Pendiente —</option>
                    <option v-for="nivel in detalle.configuracion.niveles" :key="nivel" :value="nivel">{{ nivel }}
                    </option>
                  </select>
                </td>
                <td>
                  <div class="estado-celda"><span
                      :class="estudiante.estado === 'EXONERADO' ? 'estado estado--exonerado' : tieneValor(valores[estudiante.matriculaId]) && !eliminaciones.includes(estudiante.matriculaId) ? 'estado estado--ok' : 'estado estado--pendiente'">{{
                        estudiante.estado === 'EXONERADO' ? 'Exonerado' : tieneValor(valores[estudiante.matriculaId]) &&
                          !eliminaciones.includes(estudiante.matriculaId) ? 'Calificado' : 'Pendiente' }}</span><button
                      v-if="puedeEditar && estudiante.estado === 'CALIFICADA' && !eliminaciones.includes(estudiante.matriculaId)"
                      class="quitar" type="button" :aria-label="`Eliminar resultado de ${estudiante.nombre}`"
                      title="Eliminar resultado" @click="quitarResultado(estudiante.matriculaId)">
                      <Trash2 :size="16" />
                    </button></div>
                </td>
              </tr>
              <tr v-if="detalle.estudiantes.length === 0">
                <td colspan="4" class="vacio">No hay estudiantes matriculados en esta sección.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="panel__pie"><span>Los estudiantes con el campo vacío conservarán su estado pendiente.</span>
          <BaseBoton :icono="Save" :cargando="guardando"
            :deshabilitado="!puedeEditar || guardando || cargando || detalle.estudiantes.length === 0" @click="guardar">Guardar notas
          </BaseBoton>
        </footer>
      </section>
    </template>
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
.calificaciones {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0;
  color: var(--color-texto)
}

.curso-pestanas {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 22px 0;
  padding: 5px;
  border: 1px solid var(--color-borde);
  border-radius: 10px;
  background: #f5f8fc;
}

.curso-pestanas button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 40px;
  padding: 8px 14px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--color-texto-secundario);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
}

.curso-pestanas button:hover:not(:disabled) { background: #e9f0ff; color: var(--color-primario); }
.curso-pestanas button:disabled { cursor: not-allowed; opacity: .62; }
.curso-pestanas__tab--activa { background: var(--color-superficie) !important; color: var(--color-primario) !important; box-shadow: 0 1px 3px #182d4a18; }
.curso-pestanas__proximamente { padding: 2px 6px; border-radius: 999px; background: #e8edf5; color: #62728a; font-size: 10px; font-weight: 700; }

.calificaciones__encabezado {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 24px;
  margin-bottom: 22px
}

.calificaciones h1 {
  margin: 0;
  font-size: 28px
}

.calificaciones__encabezado p,
.resumen p,
.panel__cabecera p {
  color: var(--color-texto-secundario);
  margin: 7px 0 0
}

.resumen-total {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 12px 16px;
  border: 1px solid var(--color-borde);
  border-radius: 8px;
  background: var(--color-superficie);
  font-size: 13px;
  color: var(--color-texto-secundario)
}

.resumen-total strong {
  color: var(--color-primario)
}

.barra-filtros {
  padding: 14px 16px;
  margin-bottom: 18px;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 10px
}

.filtro {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--color-texto-secundario)
}

.filtro input {
  width: 100%;
  padding: 10px 4px;
  border: 0;
  outline: 0;
  font: inherit;
  background: transparent
}

.cursos {
  display: grid;
  gap: var(--espacio-xl)
}

.filtro-cursos { grid-column: 1 / -1; }

.entregables {
  display: grid;
  gap: 22px
}

.entregables__encabezado {
  position: relative;
  overflow: hidden;
  padding: 28px;
  border: 1px solid var(--color-borde);
  border-radius: 16px;
  background: linear-gradient(110deg, #fff 0%, #fff 78%, #f3f7ff 100%);
}

.entregables__encabezado::after {
  position: absolute;
  top: -58px;
  right: -42px;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: #edf3ff;
  content: '';
  pointer-events: none;
}

.entregables__contexto {
  display: block;
  margin-bottom: 7px;
  color: var(--color-primario);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .055em;
  text-transform: uppercase;
}

.entregables__encabezado h2 {
  position: relative;
  z-index: 1;
  margin: 0;
  color: #10213c;
  font-size: 23px;
  letter-spacing: -.025em;
}

.entregables__encabezado p {
  position: relative;
  z-index: 1;
  margin: 7px 0 0;
  color: var(--color-texto-secundario);
  font-size: 14px;
}

.entregables__contador {
  position: absolute;
  z-index: 1;
  right: 26px;
  bottom: 26px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 10px 14px;
  border: 1px solid #e1e9f5;
  border-radius: 12px;
  background: #ffffffd9;
  color: #354763;
  font-size: 13px;
  white-space: nowrap;
}

.entregables__punto,
.entregable-card__estado-punto {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2d67ed;
}

.entregables__rejilla {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
}

.entregables__estado {
  border: 1px solid var(--color-borde);
  border-radius: 14px;
  background: var(--color-superficie);
}

.entregable-card {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #e2e9f3;
  border-radius: 16px;
  background: var(--color-superficie);
  box-shadow: 0 2px 8px #182d4a0b;
  transition: box-shadow 160ms ease-out, transform 160ms ease-out;
}

.entregable-card::before {
  height: 7px;
  background: linear-gradient(90deg, #2555d9, #5b4ce6);
  content: '';
}

.entregable-card--alterno::before {
  background: linear-gradient(90deg, #0b9b91, #2864ee);
}

.entregable-card--cerrado::before {
  background: #94a3b8;
}

.entregable-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px #182d4a12;
}

.entregable-card__contenido {
  flex: 1;
  padding: 23px 23px 19px;
}

.entregable-card__superior,
.entregable-card__tipo,
.entregable-card__detalle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.entregable-card__tipo {
  justify-content: flex-start;
  color: #8190a7;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .06em;
}

.entregable-card__icono {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  place-items: center;
  border-radius: 9px;
  background: #eff5ff;
  color: #285ce2;
}

.entregable-card--alterno .entregable-card__icono {
  background: #effbf9;
  color: #078c83;
}

.entregable-card__peso {
  padding: 5px 10px;
  border: 1px solid #ffe19b;
  border-radius: 7px;
  background: #fffaf0;
  color: #9a4a00;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.entregable-card h3 {
  margin: 19px 0 0;
  color: #13243d;
  font-size: 19px;
  letter-spacing: -.015em;
  text-wrap: balance;
}

.entregable-card__descripcion {
  min-height: 22px;
  margin: 8px 0 17px;
  color: #52647f;
  font-size: 14px;
  line-height: 1.5;
}

.entregable-card__detalle {
  min-height: 43px;
  justify-content: space-between;
  border-top: 1px solid #edf1f6;
  color: #66768e;
  font-size: 12px;
}

.entregable-card__estado {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px;
  border: 1px solid #9ce8c6;
  border-radius: 999px;
  background: #effcf6;
  color: #087d5b;
  font-weight: 600;
  white-space: nowrap;
}

.entregable-card__estado--cerrado {
  border-color: #d9e0e9;
  background: #f5f7fa;
  color: #52637a;
}

.entregable-card__estado--completo {
  border-color: #9ce8c6;
  background: #effcf6;
  color: #087d5b;
}

.entregable-card__estado--pendiente {
  border-color: #ffdf8b;
  background: #fffaf0;
  color: #985000;
}

.entregable-card__estado--pendiente .entregable-card__estado-punto {
  background: #f0a000;
}

.entregable-card__estado--cerrado .entregable-card__estado-punto {
  background: #94a3b8;
}

.entregable-card__estado-punto {
  width: 6px;
  height: 6px;
  background: #09a877;
}

.entregable-card__fecha {
  text-align: right;
  white-space: nowrap;
}

.entregable-card__avance {
  margin-top: 9px;
}

.entregable-card__avance-etiqueta {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 5px;
  color: #33445f;
  font-size: 12px;
}

.entregable-card__avance-etiqueta strong {
  color: #244fc2;
  font-variant-numeric: tabular-nums;
}

.entregable-card__barra {
  height: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: #edf2f8;
}

.entregable-card__barra span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #2c64eb;
  transition: width 180ms ease-out;
}

.entregable-card--alterno .entregable-card__barra span {
  background: #0aae82;
}

.entregable-card--cerrado .entregable-card__barra span {
  background: #94a3b8;
}

.entregable-card__pie {
  padding: 15px 19px;
  border-top: 1px solid #edf1f6;
  background: #f9fbfd;
}

.entregable-card__pie :deep(button) {
  width: 100%;
  justify-content: center;
  min-height: 44px;
}

.resumen,
.panel {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 12px;
  box-shadow: 0 2px 8px #182d4a0b
}

.progreso {
  display: flex;
  justify-content: space-between;
  max-width: 550px;
  font-size: 13px;
  color: var(--color-texto-secundario)
}

.volver {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 0;
  background: none;
  color: var(--color-primario);
  font-weight: 600;
  cursor: pointer;
  margin: 0 0 16px;
  padding: 4px
}

.resumen {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  margin-bottom: 18px
}

.resumen h2 {
  font-size: 24px;
  margin: 8px 0
}

.etiqueta {
  font-size: 13px;
  color: var(--color-texto-secundario)
}

.regimen {
  background: #edf3ff;
  color: var(--color-primario);
  padding: 9px 13px;
  border-radius: 30px;
  font-size: 13px;
  font-weight: 600
}

.panel {
  overflow: hidden
}

.panel__cabecera,
.panel__pie {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px
}

.panel__cabecera {
  border-bottom: 1px solid var(--color-borde)
}

.panel__cabecera h3 {
  margin: 0;
  font-size: 18px
}

.conteos {
  display: flex;
  gap: 8px;
  font-size: 13px
}

.conteos span {
  padding: 8px 11px;
  border-radius: 20px
}

.conteos__listos {
  color: #047857;
  background: #e8fbf3
}

.conteos__pendientes {
  color: #a45300;
  background: #fff5db
}

.tabla-contenedor {
  overflow: auto
}

table {
  width: 100%;
  border-collapse: collapse;
  text-align: left
}

th {
  font-size: 12px;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  background: #f8fafc
}

th,
td {
  padding: 14px 20px;
  border-bottom: 1px solid var(--color-borde)
}

td input,
td select {
  width: 110px;
  padding: 9px 10px;
  border: 1px solid var(--color-borde);
  border-radius: 7px;
  background: white;
  font: inherit;
  text-align: center
}

.codigo {
  font-size: 12px;
  color: var(--color-texto-secundario);
  font-family: monospace
}

.fila-pendiente {
  background: #fffdf6
}

.estado {
  display: inline-flex;
  padding: 5px 10px;
  border-radius: 18px;
  font-size: 12px;
  font-weight: 600
}

.estado--ok {
  color: #047857;
  background: #e8fbf3
}

.estado--pendiente {
  color: #a45300;
  background: #fff5db
}

.panel__pie {
  min-height: 72px;
  color: var(--color-texto-secundario);
  font-size: 13px
}

.confirmacion,
.aviso {
  padding: 13px 16px;
  border-radius: 8px;
  margin-bottom: 16px
}

.confirmacion {
  display: flex;
  gap: 8px;
  align-items: center;
  color: #047857;
  background: #e8fbf3
}

.aviso {
  color: #85500a;
  background: #fff5db
}

.vacio {
  text-align: center;
  padding: 30px;
  color: var(--color-texto-secundario)
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0
}

@media(max-width:760px) {
  .calificaciones {
    padding: 0
  }

  .calificaciones__encabezado,
  .resumen,
  .panel__cabecera,
  .panel__pie {
    align-items: stretch;
    flex-direction: column
  }

  .filtro input {
    width: 100%;
    box-sizing: border-box
  }

  .panel__pie {
    gap: 12px
  }

  .panel__pie :deep(button) {
    align-self: flex-end
  }

  .entregables__encabezado {
    padding: 23px 20px;
  }

  .entregables__encabezado h2 {
    font-size: 21px;
  }

  .entregables__contador {
    position: relative;
    right: auto;
    bottom: auto;
    margin-top: 16px;
  }

  .entregables__rejilla {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .entregable-card__detalle {
    align-items: flex-start;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
    padding: 11px 0;
  }

  .entregable-card__fecha {
    text-align: left;
  }
}

.estado--exonerado {
  color: #52637a;
  background: #edf1f6
}

.estado-celda {
  display: flex;
  align-items: center;
  gap: 9px
}

.quitar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  color: #a33;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer
}

.quitar:hover {
  background: #fff0f0
}

.quitar:focus-visible {
  outline: 2px solid var(--color-primario)
}
</style>
