<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ArrowLeft, Check, ClipboardCheck, Eye, Search, Save, Trash2 } from '@lucide/vue';
import { calificacionesService } from '@/modules/academico/services/calificacionesService';
import type { AsignacionDocente, DetalleCalificaciones, EntregableAsignacion } from '@/modules/academico/types/Calificaciones';
import type { ResultadoCalificacionDto } from '@/modules/academico/services/calificacionesService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const authStore = useAuthStore();
const asignaciones = ref<AsignacionDocente[]>([]);
const entregablesPorAsignacion = ref<Record<string, EntregableAsignacion[]>>({});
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
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const cursos = computed(() => {
  const termino = filtro.value.trim().toLocaleLowerCase();
  return asignaciones.value.filter((a) => !termino || `${a.componenteCurricular.nombre} ${a.grado.nombre} ${a.seccion.nombre}`.toLocaleLowerCase().includes(termino));
});
const asignacionSeleccionada = computed(() => asignaciones.value.find((a) => a.asignacionId === asignacionId.value) ?? null);
const entregablesSeleccionados = computed(() => (entregablesPorAsignacion.value[asignacionId.value] ?? []).filter((e) => !e.subEntregables?.length && e.estado !== 'BORRADOR'));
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
  asignacionId.value = id;
  detalle.value = null;
  entregableId.value = '';
  guardado.value = '';
  limpiarError();
  if (Object.prototype.hasOwnProperty.call(entregablesPorAsignacion.value, id)) return;

  cargandoEntregables.value = true;
  try {
    entregablesPorAsignacion.value[id] = await calificacionesService.listarEntregables(id);
  } catch (error) {
    manejarError(error);
  } finally {
    cargandoEntregables.value = false;
  }
}

function volverAAsignaciones(): void {
  asignacionId.value = '';
  detalle.value = null;
  entregableId.value = '';
  guardado.value = '';
}

async function seleccionar(id: string): Promise<void> {
  if (!id) { detalle.value = null; return; }
  cargando.value = true; limpiarError(); guardado.value = '';
  try {
    detalle.value = await calificacionesService.obtener(id);
    eliminaciones.value = [];
    valores.value = Object.fromEntries(detalle.value.estudiantes.map((e) => [e.matriculaId, e.nota !== null ? String(e.nota) : e.nivel ?? '']));
  } catch (error) { detalle.value = null; manejarError(error); }
  finally { cargando.value = false; }
}

async function guardar(): Promise<void> {
  if (!detalle.value || !entregableId.value) return;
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
    const resultado = await calificacionesService.guardar(entregableId.value, resultados, eliminaciones.value);
    guardado.value = resultado.mensaje;
    await seleccionar(entregableId.value);
    guardado.value = resultado.mensaje;
    entregablesPorAsignacion.value[asignacionId.value] = await calificacionesService.listarEntregables(asignacionId.value);
  } catch (error) { manejarError(error); }
  finally { guardando.value = false; }
}

function quitarResultado(matriculaId: string): void {
  const estudiante = detalle.value?.estudiantes.find((e) => e.matriculaId === matriculaId);
  if (estudiante?.estado === 'CALIFICADA' && !eliminaciones.value.includes(matriculaId)) eliminaciones.value.push(matriculaId);
  valores.value[matriculaId] = '';
}

function restaurarResultado(matriculaId: string): void {
  eliminaciones.value = eliminaciones.value.filter((id) => id !== matriculaId);
}

function fecha(fechaIso: string): string {
  return new Intl.DateTimeFormat('es-PE').format(new Date(fechaIso));
}
</script>

<template>
  <main class="calificaciones">
    <header class="calificaciones__encabezado">
      <div>
        <h1>Evaluaciones y notas</h1>
        <p>Selecciona un curso y sección para registrar sus calificaciones.</p>
      </div>
      <div class="resumen-total"><span>Total asignados</span><strong>{{ asignaciones.length }} cursos</strong></div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <div v-if="guardado" class="confirmacion" role="status">
      <Check :size="18" /> {{ guardado }}
    </div>

    <BaseAlerta v-if="perfilNoEncontrado" tipo="advertencia">
      No se encontró un perfil docente activo vinculado a la cuenta {{ authStore.usuario?.correo }}.
    </BaseAlerta>

    <div v-if="cargando && !asignacionId && !detalle" class="vacio">Cargando cursos asignados…</div>
    <section v-else-if="!asignacionId && !perfilNoEncontrado" class="cursos">
      <div class="barra-filtros"><label class="filtro">
          <Search :size="18" /><span class="sr-only">Filtrar cursos</span><input v-model="filtro"
            placeholder="Filtrar por nombre o sección…" />
        </label></div>
      <article v-for="item in cursos" :key="item.asignacionId" class="tarjeta-curso">
        <div class="tarjeta-curso__info">
          <h2>{{ item.componenteCurricular.nombre }} — {{ item.grado.nombre }} {{ item.seccion.nombre }}</h2>
          <p>Sección {{ item.seccion.nombre }} <span>· {{ item.grado.nivel ?? item.grado.nombre }}</span></p>
          <div class="progreso"><span>Consulta los entregables disponibles para calificar</span><span>Aforo: {{
            item.seccion.aforo }}</span></div>
        </div>
        <BaseBoton :icono="Eye" @click="abrirAsignacion(item.asignacionId)">Ver entregables</BaseBoton>
      </article>
      <div v-if="!cursos.length && !mensaje && !cargando" class="vacio">No hay cursos o secciones asignados a este
        docente.</div>
    </section>

    <template v-else-if="asignacionId && !detalle">
      <button class="volver" type="button" @click="volverAAsignaciones">
        <ArrowLeft :size="17" /> Volver a cursos
      </button>
      <section class="resumen">
        <div><span class="etiqueta">{{ asignacionSeleccionada?.componenteCurricular.nombre }} · {{
          asignacionSeleccionada?.grado.nombre }} {{ asignacionSeleccionada?.seccion.nombre }}</span>
          <h2>Entregables para calificar</h2>
          <p>Selecciona un entregable hoja para abrir el registro de estudiantes.</p>
        </div>
      </section>
      <section class="lista-cursos" aria-label="Entregables del curso seleccionado">
        <div v-if="cargandoEntregables" class="vacio">Cargando entregables…</div>
        <article v-for="item in entregablesSeleccionados" :key="item.id" class="tarjeta-curso">
          <div class="tarjeta-curso__info">
            <h2>{{ item.titulo }}</h2>
            <p>{{ item.descripcion || 'Sin descripción' }}</p>
            <div class="progreso"><span>{{ item.estado === 'CERRADO' ? 'Cerrado' : 'Disponible para calificar'
            }}</span><span>Ponderación: {{ item.pesoComponente }}%</span></div>
          </div>
          <BaseBoton :icono="ClipboardCheck" @click="entregableId = item.id; seleccionar(item.id)">Registrar notas
          </BaseBoton>
        </article>
        <div v-if="!cargandoEntregables && !mensaje && !entregablesSeleccionados.length" class="vacio">Este curso aún no
          tiene entregables hoja habilitados.</div>
      </section>
    </template>

    <template v-else-if="detalle">
      <button class="volver" type="button" @click="detalle = null; entregableId = ''; guardado = ''">
        <ArrowLeft :size="17" /> Volver a entregables
      </button>
      <section class="resumen">
        <div><span class="etiqueta">{{ detalle.curso }} · {{ detalle.seccion }} · {{ detalle.anio }}</span>
          <h2>{{ detalle.entregable.titulo }}</h2>
          <p>Fecha límite: {{ fecha(detalle.entregable.fechaLimite) }} · Ponderación: {{ detalle.entregable.peso }}%</p>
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
                  <input v-else-if="detalle.configuracion.tipoRegistro === 'CUANTITATIVO'"
                    v-model="valores[estudiante.matriculaId]" type="number" :min="detalle.configuracion.minimo ?? 0"
                    :max="detalle.configuracion.maximo ?? 20" step="0.01" :aria-label="`Nota de ${estudiante.nombre}`"
                    placeholder="—" @input="restaurarResultado(estudiante.matriculaId)" />
                  <select v-else v-model="valores[estudiante.matriculaId]" :aria-label="`Nivel de ${estudiante.nombre}`"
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
                      v-if="estudiante.estado === 'CALIFICADA' && !eliminaciones.includes(estudiante.matriculaId)"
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
            :deshabilitado="guardando || cargando || detalle.estudiantes.length === 0" @click="guardar">Guardar notas
          </BaseBoton>
        </footer>
      </section>
    </template>
  </main>
</template>

<style scoped>
.calificaciones {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--espacio-xl);
  color: var(--color-texto)
}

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

.cursos,
.lista-cursos {
  display: grid;
  gap: 16px
}

.tarjeta-curso,
.resumen,
.panel {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 12px;
  box-shadow: 0 2px 8px #182d4a0b
}

.tarjeta-curso {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 24px
}

.tarjeta-curso h2 {
  font-size: 20px;
  margin: 0
}

.tarjeta-curso p {
  margin: 8px 0;
  color: var(--color-texto-secundario)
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
    padding: 16px
  }

  .calificaciones__encabezado,
  .tarjeta-curso,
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

  .tarjeta-curso {
    padding: 18px
  }

  .panel__pie {
    gap: 12px
  }

  .panel__pie :deep(button) {
    align-self: flex-end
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
