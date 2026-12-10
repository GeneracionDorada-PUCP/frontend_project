<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowLeft, Calendar, Check, Save, Trash2 } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { calificacionesService } from '../../services/calificacionesService';
import type { ResultadoCalificacionDto } from '../../services/calificacionesService';
import type { DetalleCalificaciones, EstudianteCalificacion } from '../../types/Calificaciones';
import type { HojaCursoNotas } from '../../types/EvaluacionesNotas';
import { formatearFecha, porcentajePeso } from '../../utils/periodosEtiquetas';
import { etiquetaCompetencias } from '../../utils/competenciasEntregable';

type FiltroEstudiantes = 'TODOS' | 'CALIFICADOS' | 'PENDIENTES' | 'EXONERADOS';
type EstadoFila = 'CALIFICADO' | 'PENDIENTE' | 'EXONERADO' | 'POR_VERIFICAR';

interface Props {
  hojas: HojaCursoNotas[];
  /** El curso admite notas: periodo abierto, año activo y curso sin finalizar. */
  cursoEditable: boolean;
}

const props = defineProps<Props>();
const hojaId = defineModel<string>('hojaId', { required: true });
const emit = defineEmits<{ volver: []; guardado: [] }>();

const FILTROS: { id: FiltroEstudiantes; etiqueta: string }[] = [
  { id: 'TODOS', etiqueta: 'Todos' },
  { id: 'PENDIENTES', etiqueta: 'Faltan calificar' },
  { id: 'CALIFICADOS', etiqueta: 'Calificados' },
  { id: 'EXONERADOS', etiqueta: 'Exonerados' },
];

const confirmar = useConfirmar();
const { mensaje, tipoAlerta, detalles, manejarError, limpiarError } = useErrorApi();
const detalle = ref<DetalleCalificaciones | null>(null);
const valores = ref<Record<string, string | number>>({});
const iniciales = ref<Record<string, string>>({});
const eliminaciones = ref<string[]>([]);
const filtro = ref<FiltroEstudiantes>('TODOS');
const cargando = ref(false);
const guardando = ref(false);
const guardado = ref('');
let version = 0;

const hojaActual = computed(() => props.hojas.find((hoja) => hoja.id === hojaId.value) ?? null);
const puedeEditar = computed(
  () => props.cursoEditable && hojaActual.value?.estado === 'HABILITADO',
);
const opcionesHojas = computed(() =>
  props.hojas.map((hoja) => ({
    valor: hoja.id,
    etiqueta: hoja.unidad ? `${hoja.titulo} — ${hoja.unidad.titulo}` : hoja.titulo,
  })),
);
const configuracion = computed(() => detalle.value?.configuracion ?? null);
const porcentajeHoja = computed(() => {
  const actual = hojaActual.value;
  if (!actual) {
    return 0;
  }
  const hermanas = props.hojas.filter((hoja) => hoja.unidad?.id === actual.unidad?.id);
  return porcentajePeso(
    actual.pesoComponente,
    hermanas.map((hoja) => hoja.pesoComponente),
  );
});

function tieneValor(valor: string | number | undefined): boolean {
  return String(valor ?? '').trim() !== '';
}

function estadoFila(estudiante: EstudianteCalificacion): EstadoFila {
  if (estudiante.estado === 'EXONERADO') {
    return 'EXONERADO';
  }
  if (estudiante.coberturaExoneracion === 'NO_VERIFICABLE') {
    return 'POR_VERIFICAR';
  }
  return tieneValor(valores.value[estudiante.matriculaId]) &&
    !eliminaciones.value.includes(estudiante.matriculaId)
    ? 'CALIFICADO'
    : 'PENDIENTE';
}

const conteos = computed(() => {
  const filas = (detalle.value?.estudiantes ?? []).map(estadoFila);
  return {
    calificados: filas.filter((estado) => estado === 'CALIFICADO').length,
    pendientes: filas.filter((estado) => estado === 'PENDIENTE' || estado === 'POR_VERIFICAR')
      .length,
    exonerados: filas.filter((estado) => estado === 'EXONERADO').length,
  };
});
const estudiantesFiltrados = computed(() =>
  (detalle.value?.estudiantes ?? []).filter((estudiante) => {
    const estado = estadoFila(estudiante);
    if (filtro.value === 'CALIFICADOS') {
      return estado === 'CALIFICADO';
    }
    if (filtro.value === 'PENDIENTES') {
      return estado === 'PENDIENTE' || estado === 'POR_VERIFICAR';
    }
    return filtro.value === 'EXONERADOS' ? estado === 'EXONERADO' : true;
  }),
);
const hayCambios = computed(
  () =>
    eliminaciones.value.length > 0 ||
    Object.keys(valores.value).some(
      (id) => String(valores.value[id] ?? '').trim() !== (iniciales.value[id] ?? ''),
    ),
);

function etiquetaEstado(estado: EstadoFila): string {
  return {
    CALIFICADO: 'Calificado',
    PENDIENTE: 'Pendiente',
    EXONERADO: 'Exonerado',
    POR_VERIFICAR: 'Exoneración por verificar',
  }[estado];
}

function totalFiltro(id: FiltroEstudiantes): number {
  if (id === 'CALIFICADOS') {
    return conteos.value.calificados;
  }
  if (id === 'PENDIENTES') {
    return conteos.value.pendientes;
  }
  return id === 'EXONERADOS' ? conteos.value.exonerados : (detalle.value?.estudiantes.length ?? 0);
}

async function cargar(id: string): Promise<void> {
  const actual = ++version;
  cargando.value = true;
  limpiarError();
  try {
    const respuesta = await calificacionesService.obtener(id);
    if (actual !== version) {
      return;
    }
    detalle.value = respuesta;
    eliminaciones.value = [];
    const entradas = respuesta.estudiantes.map(
      (estudiante) =>
        [
          estudiante.matriculaId,
          estudiante.nota !== null ? String(estudiante.nota) : (estudiante.nivel ?? ''),
        ] as const,
    );
    valores.value = Object.fromEntries(entradas);
    iniciales.value = Object.fromEntries(entradas);
  } catch (error) {
    if (actual === version) {
      detalle.value = null;
      manejarError(error);
    }
  } finally {
    if (actual === version) {
      cargando.value = false;
    }
  }
}

/** Pide confirmar antes de descartar notas escritas y aún no guardadas. */
async function puedeDescartar(): Promise<boolean> {
  if (!hayCambios.value) {
    return true;
  }
  return confirmar({
    titulo: 'Notas sin guardar',
    mensaje: 'Tienes notas sin guardar en este entregable. Si continúas, se perderán.',
    textoConfirmar: 'Descartar cambios',
    peligro: true,
  });
}

async function handleCambiarHoja(id: string | number | null): Promise<void> {
  if (typeof id !== 'string' || id === hojaId.value) {
    return;
  }
  if (await puedeDescartar()) {
    guardado.value = '';
    filtro.value = 'TODOS';
    hojaId.value = id;
  }
}

async function handleVolver(): Promise<void> {
  if (await puedeDescartar()) {
    emit('volver');
  }
}

const minimoNota = computed(() => configuracion.value?.minimo ?? 0);
const maximoNota = computed(() => configuracion.value?.maximo ?? 20);

function esNotaInvalida(matriculaId: string): boolean {
  if (configuracion.value?.tipoRegistro !== 'CUANTITATIVO') {
    return false;
  }
  const valor = String(valores.value[matriculaId] ?? '').trim();
  if (!valor) {
    return false;
  }
  const num = Number(valor);
  if (!Number.isFinite(num)) {
    return true;
  }
  return num < minimoNota.value || num > maximoNota.value;
}

const hayNotasInvalidas = computed(() => {
  if (configuracion.value?.tipoRegistro !== 'CUANTITATIVO') {
    return false;
  }
  return (detalle.value?.estudiantes ?? []).some(
    (est) => est.estado !== 'EXONERADO' && esNotaInvalida(est.matriculaId),
  );
});

function construirResultados(): ResultadoCalificacionDto[] {
  const tipo = configuracion.value?.tipoRegistro;
  return (detalle.value?.estudiantes ?? []).flatMap<ResultadoCalificacionDto>((estudiante) => {
    const valor = String(valores.value[estudiante.matriculaId] ?? '').trim();
    if (!valor || estudiante.estado === 'EXONERADO') {
      return [];
    }
    if (tipo === 'CUANTITATIVO') {
      const nota = Number(valor);
      if (!Number.isFinite(nota) || nota < minimoNota.value || nota > maximoNota.value) {
        return [];
      }
      return [{ matriculaId: estudiante.matriculaId, nota }];
    }
    return [{ matriculaId: estudiante.matriculaId, nivel: valor }];
  });
}

async function handleGuardar(): Promise<void> {
  if (!puedeEditar.value || guardando.value || hayNotasInvalidas.value) {
    return;
  }
  const resultados = construirResultados();
  if (!resultados.length && !eliminaciones.value.length) {
    return;
  }
  limpiarError();
  guardado.value = '';
  guardando.value = true;
  try {
    const respuesta = await calificacionesService.guardar(
      hojaId.value,
      resultados,
      eliminaciones.value,
    );
    await cargar(hojaId.value);
    guardado.value = respuesta.mensaje;
    emit('guardado');
  } catch (error) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

function handleQuitar(estudiante: EstudianteCalificacion): void {
  if (!puedeEditar.value) {
    return;
  }
  if (estudiante.estado === 'CALIFICADA' && !eliminaciones.value.includes(estudiante.matriculaId)) {
    eliminaciones.value.push(estudiante.matriculaId);
  }
  valores.value[estudiante.matriculaId] = '';
}

function handleEditar(matriculaId: string): void {
  eliminaciones.value = eliminaciones.value.filter((id) => id !== matriculaId);
}

watch(hojaId, (id) => void cargar(id), { immediate: true });
</script>

<template>
  <div class="registro">
    <BaseBoton
      variante="texto"
      class="registro__volver"
      :icono="ArrowLeft"
      @click="handleVolver"
    >
      Volver a entregables
    </BaseBoton>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length">
        <li v-for="item in detalles" :key="item">{{ item }}</li>
      </ul>
    </BaseAlerta>
    <div v-if="guardado" class="registro__confirmacion" role="status">
      <Check :size="18" aria-hidden="true" /> {{ guardado }}
    </div>

    <section class="selector academico-panel" aria-label="Entregable a calificar">
      <div class="selector__superior">
        <div class="selector__campo">
          <BaseSelect
            :model-value="hojaId"
            etiqueta="Entregable a calificar"
            :opciones="opcionesHojas"
            @update:model-value="handleCambiarHoja"
          />
        </div>
        <div class="selector__conteos" role="status">
          <span class="conteo conteo--calificados">
            <i aria-hidden="true" /> Calificados: <strong>{{ conteos.calificados }}</strong>
          </span>
          <span class="conteo conteo--pendientes">
            <i aria-hidden="true" /> Pendientes: <strong>{{ conteos.pendientes }}</strong>
          </span>
          <span class="conteo conteo--exonerados">
            <i aria-hidden="true" /> Exonerados: <strong>{{ conteos.exonerados }}</strong>
          </span>
        </div>
      </div>

      <dl v-if="hojaActual" class="selector__info">
        <div>
          <dt>Unidad contenedora</dt>
          <dd>{{ hojaActual.unidad?.titulo ?? 'Sin unidad' }}</dd>
        </div>
        <div>
          <dt>Fecha límite de entrega</dt>
          <dd>
            <Calendar :size="14" aria-hidden="true" />
            {{ formatearFecha(hojaActual.fechaLimite) }}
          </dd>
        </div>
        <div>
          <dt>Ponderación</dt>
          <dd class="selector__ponderacion">
            {{ porcentajeHoja }}%
            {{ hojaActual.unidad ? 'del peso de la unidad' : 'del periodo' }}
          </dd>
        </div>
        <div>
          <dt>Competencia asociada</dt>
          <dd class="selector__competencia">
            {{ etiquetaCompetencias(hojaActual)?.nombre ?? 'Sin competencia asociada' }}
          </dd>
        </div>
      </dl>
    </section>

    <section v-if="detalle && !configuracion" class="registro__aviso">
      Este año escolar no tiene un sistema de calificación configurado. Solicita al director que
      complete la configuración académica.
    </section>

    <section v-else-if="detalle" class="listado academico-panel">
      <header class="listado__cabecera">
        <div>
          <h3>Listado de calificaciones</h3>
          <p>
            El guardado actualiza cada estudiante de manera individual. Los campos vacíos conservan
            su estado pendiente (no se interpretan como cero).
          </p>
        </div>
        <span v-if="configuracion" class="listado__regimen">
          {{
            configuracion.tipoRegistro === 'CUANTITATIVO'
              ? `Escala ${configuracion.minimo}–${configuracion.maximo}`
              : 'Niveles de logro'
          }}
        </span>
      </header>

      <div class="listado__filtros" role="tablist" aria-label="Filtrar estudiantes">
        <button
          v-for="opcion in FILTROS"
          :key="opcion.id"
          type="button"
          role="tab"
          :aria-selected="filtro === opcion.id"
          :class="['listado__filtro', { 'listado__filtro--activo': filtro === opcion.id }]"
          @click="filtro = opcion.id"
        >
          {{ opcion.etiqueta }} ({{ totalFiltro(opcion.id) }})
        </button>
      </div>

      <BaseLoader v-if="cargando" texto="Cargando estudiantes…" tamano="seccion" />
      <div v-else class="listado__tabla">
        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Estudiante</th>
              <th>
                {{
                  configuracion?.tipoRegistro === 'CUANTITATIVO'
                    ? `Nota (${configuracion.minimo}–${configuracion.maximo})`
                    : 'Nivel de logro'
                }}
              </th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="estudiante in estudiantesFiltrados"
              :key="estudiante.matriculaId"
              :class="{ 'fila--pendiente': estadoFila(estudiante) === 'PENDIENTE' }"
            >
              <td class="listado__codigo">{{ estudiante.codigo }}</td>
              <td>{{ estudiante.nombre }}</td>
              <td>
                <span v-if="estudiante.estado === 'EXONERADO'" class="listado__exo">EXO</span>
                <div
                  v-else-if="configuracion?.tipoRegistro === 'CUANTITATIVO'"
                  class="campo-nota-wrapper"
                >
                  <input
                    v-model="valores[estudiante.matriculaId]"
                    type="number"
                    :disabled="!puedeEditar || guardando"
                    :min="minimoNota"
                    :max="maximoNota"
                    step="0.01"
                    :aria-label="`Nota de ${estudiante.nombre}`"
                    placeholder="—"
                    :class="{ 'input--invalido': esNotaInvalida(estudiante.matriculaId) }"
                    @input="handleEditar(estudiante.matriculaId)"
                  />
                  <span
                    v-if="esNotaInvalida(estudiante.matriculaId)"
                    class="aviso-nota-error"
                    role="alert"
                  >
                    {{ minimoNota }}–{{ maximoNota }}
                  </span>
                </div>
                <select
                  v-else
                  v-model="valores[estudiante.matriculaId]"
                  :disabled="!puedeEditar || guardando"
                  :aria-label="`Nivel de ${estudiante.nombre}`"
                  @change="handleEditar(estudiante.matriculaId)"
                >
                  <option value="">— Pendiente —</option>
                  <option v-for="nivel in configuracion?.niveles" :key="nivel" :value="nivel">
                    {{ nivel }}
                  </option>
                </select>
              </td>
              <td>
                <span
                  class="estado"
                  :class="`estado--${estadoFila(estudiante).toLowerCase()}`"
                  :title="estudiante.motivoExoneracion ?? undefined"
                >
                  {{ etiquetaEstado(estadoFila(estudiante)) }}
                </span>
              </td>
              <td class="listado__acciones">
                <button
                  v-if="
                    puedeEditar &&
                    estudiante.estado === 'CALIFICADA' &&
                    !eliminaciones.includes(estudiante.matriculaId)
                  "
                  class="listado__quitar"
                  type="button"
                  :aria-label="`Eliminar resultado de ${estudiante.nombre}`"
                  title="Eliminar resultado"
                  @click="handleQuitar(estudiante)"
                >
                  <Trash2 :size="16" aria-hidden="true" />
                </button>
              </td>
            </tr>
            <tr v-if="!estudiantesFiltrados.length">
              <td colspan="5" class="listado__vacio">
                {{
                  detalle.estudiantes.length
                    ? 'No hay estudiantes en este filtro.'
                    : 'No hay estudiantes matriculados en esta sección.'
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <BaseAlerta v-if="hayNotasInvalidas" tipo="error">
        Existen calificaciones fuera del rango permitido ({{ minimoNota }} a {{ maximoNota }}). Corrige los valores destacados antes de guardar.
      </BaseAlerta>

      <footer class="listado__pie">
        <span>Los estudiantes con el campo vacío conservarán su estado pendiente.</span>
        <BaseBoton
          :icono="Save"
          :cargando="guardando"
          :deshabilitado="!puedeEditar || guardando || cargando || !hayCambios || hayNotasInvalidas"
          @click="handleGuardar"
        >
          Guardar notas
        </BaseBoton>
      </footer>
    </section>
    <BaseLoader v-else-if="cargando" texto="Cargando entregable…" tamano="seccion" />
  </div>
</template>

<style scoped>
.registro {
  display: grid;
  gap: var(--espaciado-lg);
  min-width: 0;
}
.registro__volver {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  justify-self: start;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primario);
  font-weight: var(--peso-medio);
  cursor: pointer;
}
.registro__confirmacion {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  padding: var(--espaciado-sm) var(--espaciado-md);
  border-radius: var(--radio-sm);
  background: var(--color-exito-10);
  border: 1px solid var(--color-exito-35);
  border-left: 4px solid var(--color-exito);
  color: var(--color-exito);
}
.registro__aviso {
  padding: var(--espaciado-lg);
  border: 1px solid var(--color-advertencia-35);
  border-left: 4px solid var(--color-advertencia);
  border-radius: var(--radio-sm);
  background: var(--color-advertencia-10);
  color: var(--color-advertencia-texto);
}
.selector {
  display: grid;
  gap: var(--espaciado-lg);
}
.selector__superior {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: flex-end;
  justify-content: space-between;
  padding-bottom: var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
}
.selector__campo {
  flex: 1 1 320px;
  max-width: 480px;
  min-width: 0;
}
.selector__conteos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
}
.conteo {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: var(--espaciado-sm) var(--espaciado-md);
  border: 1px solid;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
}
.conteo i {
  width: var(--espaciado-sm);
  height: var(--espaciado-sm);
  border-radius: var(--radio-circulo);
  background: currentColor;
}
.conteo--calificados {
  border-color: var(--color-exito-35);
  background: var(--color-exito-10);
  color: var(--color-exito);
}
.conteo--pendientes {
  border-color: var(--color-advertencia-35);
  background: var(--color-advertencia-10);
  color: var(--color-advertencia-texto);
}
.conteo--exonerados {
  border-color: var(--color-borde);
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}
.selector__info {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--espaciado-lg);
  margin: 0;
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-radius: var(--radio-sm);
  background: var(--color-fondo);
}
.selector__info dt {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.selector__info dd {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: center;
  margin: 2px 0 0;
  font-weight: var(--peso-enfasis);
}
.selector__ponderacion {
  color: var(--color-primario);
}
.selector__info .selector__competencia {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
}
.listado {
  display: grid;
  gap: var(--espaciado-md);
  padding: var(--espaciado-xl);
}
.listado__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  justify-content: space-between;
}
.listado__cabecera h3 {
  margin: 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
}
.listado__cabecera p {
  max-width: 640px;
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.listado__regimen {
  align-self: flex-start;
  padding: var(--espaciado-xs) var(--espaciado-md);
  border-radius: var(--radio-pill);
  background: var(--color-primario-10);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}
.listado__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
  border-bottom: 1px solid var(--color-borde);
}
.listado__filtro {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-md);
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  cursor: pointer;
}
.listado__filtro--activo {
  border-bottom-color: var(--color-primario);
  color: var(--color-primario);
  font-weight: var(--peso-enfasis);
}
.listado__tabla {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  text-align: left;
}
td {
  padding: var(--espaciado-sm) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
}
.listado__codigo {
  color: var(--color-texto-secundario);
  font-family: monospace;
}
input,
select {
  width: 110px;
  height: var(--alto-control);
  padding: 0 var(--espaciado-sm);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  font-size: var(--fuente-cuerpo);
  text-align: center;
}
input:focus,
select:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}
input.input--invalido {
  border: 1.5px solid var(--color-error);
  background: var(--color-error-10);
  color: var(--color-error);
}
.campo-nota-wrapper {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.aviso-nota-error {
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
  font-weight: var(--peso-enfasis);
}
input:disabled,
select:disabled {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}
.listado__exo {
  display: inline-block;
  width: 110px;
  padding: var(--espaciado-xs) 0;
  border-radius: var(--radio-sm);
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
  font-weight: var(--peso-enfasis);
  text-align: center;
}
.estado {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
  white-space: nowrap;
}
.estado--calificado {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}
.estado--pendiente,
.estado--por_verificar {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}
.estado--exonerado {
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
}
.listado__acciones {
  text-align: right;
}
.listado__quitar {
  padding: var(--espaciado-xs);
  border: 0;
  background: none;
  color: var(--color-icono-utilitario);
  cursor: pointer;
}
.listado__quitar:hover {
  color: var(--color-error);
}
.listado__vacio {
  padding: var(--espaciado-xl);
  color: var(--color-texto-secundario);
  text-align: center;
}
.listado__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
</style>
