<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { BookOpen, Lock, ShieldCheck } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';
import { obtenerCodigoError, obtenerDetalleError } from '@/shared/api/errores';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import LibretaConsulta from '../components/libreta/LibretaConsulta.vue';
import SelectorPeriodos from '../components/evaluaciones/SelectorPeriodos.vue';
import SeguimientoCierrePanel from '../components/evaluaciones/SeguimientoCierrePanel.vue';
import { cierreGeneralService } from '../services/cierreGeneralService';
import { libretaNotasService } from '../services/libretaNotasService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { VerificacionCierreGeneral } from '../types/CierreGeneral';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type { AnioLibreta } from '../types/LibretaNotas';
import { etiquetaPeriodo, formatearFecha } from '../utils/periodosEtiquetas';
import { textoLegible } from '../utils/seguimientoCierre';

const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const pestana = ref<'cierre' | 'libreta'>('cierre');
const anios = ref<AnioLibreta[]>([]);
const anioId = ref('');
const periodos = ref<PeriodoAcademicoApiDto[]>([]);
const periodoId = ref('');
const verificacion = ref<VerificacionCierreGeneral | null>(null);
const cargando = ref(false);
const cerrando = ref(false);
const confirmacionAbierta = ref(false);
const confirmacionApertura = ref(false);
const abriendo = ref(false);
const siguientePeriodo = computed(() => {
  if (cargando.value || cerrando.value || !verificacion.value ||
      anios.value.find(a => a.id === anioId.value)?.estado !== 'ACTIVO' ||
      periodos.value.some(p => p.estado === 'ABIERTO')) return null;
  const pendiente = [...periodos.value].sort((a, b) => a.orden - b.orden)
    .find(p => p.estado === 'POR_ABRIR');
  return pendiente && periodos.value.every(p => p.orden >= pendiente.orden || p.estado === 'CERRADO')
    ? pendiente : null;
});
const nombreSiguiente = computed(() => siguientePeriodo.value
  ? etiquetaPeriodo(siguientePeriodo.value.orden, periodos.value.length) : '');

async function handleAbrir(): Promise<void> {
  const periodo = siguientePeriodo.value;
  if (!periodo || abriendo.value) return;
  abriendo.value = true;
  limpiarError();
  try {
    await cierreGeneralService.abrir(periodo.id);
    periodos.value = await periodoAcademicoService.listarPeriodos(anioId.value);
    periodoId.value = periodo.id;
    confirmacionApertura.value = false;
    toast.exito(`${etiquetaPeriodo(periodo.orden, periodos.value.length)} abierto correctamente.`);
  } catch (error) {
    manejarError(error);
  } finally {
    abriendo.value = false;
  }
}
let version = 0;

const opcionesAnios = computed(() =>
  anios.value.map((anio) => ({ valor: anio.id, etiqueta: String(anio.anio) })),
);
const nombrePeriodo = computed(() =>
  etiquetaPeriodo(verificacion.value?.orden ?? 1, periodos.value.length),
);
const ultimoPeriodo = computed(() => verificacion.value?.orden === Math.max(...periodos.value.map(p => p.orden)));
const porFinalizar = computed(() => (verificacion.value?.asignaciones ?? [])
  .filter(f => f.estadoFinalizacion !== 'FINALIZADO' && f.configuracion !== 'NO_EVALUABLE').length);
const progreso = computed(() => verificacion.value?.resumen.total
  ? Math.round(100 * verificacion.value.resumen.finalizadas / verificacion.value.resumen.total) : 0);
const mensajePreparacion = computed(() => {
  const dato = verificacion.value;
  if (!dato) return '';
  if (dato.estado === 'CERRADO') return 'Periodo cerrado. Los resultados están disponibles para consulta.';
  if (dato.estado === 'POR_ABRIR') return 'Este bimestre aún no está abierto, así que todavía no se puede cerrar.';
  if (dato.puedeCerrar) return 'El backend confirma que el Director puede cerrar el bimestre.';
  const configuracion = dato.asignaciones.filter(f => f.bloquea && f.configuracion === 'INCOMPLETA').length;
  const consolidacion = dato.asignaciones.filter(f => f.bloquea && f.estadoFinalizacion === 'FINALIZADO').length;
  return [
    porFinalizar.value ? `${porFinalizar.value} asignación(es) requieren finalización docente.` : '',
    configuracion ? `${configuracion} configuración(es) curriculares requieren atención.` : '',
    consolidacion ? `${consolidacion} asignación(es) finalizadas tienen consolidación oficial por revisar.` : '',
    dato.bloqueosAnuales.length ? `${dato.bloqueosAnuales.length} validación(es) anuales bloquean el cierre.` : '',
  ].filter(Boolean).join(' ') || 'El backend aún no autoriza el cierre. Consulta los detalles de las asignaciones.';
});
const puedeCerrar = computed(
  () => verificacion.value?.estado === 'ABIERTO' && verificacion.value.puedeCerrar,
);
const textoEstado = computed(
  () =>
    ({ ABIERTO: 'Abierto', CERRADO: 'Cerrado', POR_ABRIR: 'Por abrir' })[
      verificacion.value?.estado ?? 'POR_ABRIR'
    ],
);

async function verificar(): Promise<void> {
  const actual = ++version;
  if (!periodoId.value) {
    verificacion.value = null;
    return;
  }
  cargando.value = true;
  limpiarError();
  try {
    const respuesta = await cierreGeneralService.verificar(
      periodoId.value,
    );
    if (actual === version) {
      verificacion.value = respuesta;
    }
  } catch (error) {
    if (actual === version) {
      verificacion.value = null;
      manejarError(error);
    }
  } finally {
    if (actual === version) {
      cargando.value = false;
    }
  }
}

async function handleCerrar(): Promise<void> {
  if (!periodoId.value || cerrando.value) {
    return;
  }
  cerrando.value = true;
  limpiarError();
  try {
    const ordenCierre = verificacion.value?.orden;
    verificacion.value = await cierreGeneralService.cerrar(periodoId.value);
    periodos.value = await periodoAcademicoService.listarPeriodos(anioId.value);
    const consolidoAnual = ordenCierre === periodos.value.length;
    toast.exito(
      consolidoAnual
        ? `${nombrePeriodo.value} cerrado y notas anuales consolidadas correctamente.`
        : `${nombrePeriodo.value} cerrado correctamente.`,
    );
  } catch (error) {
    manejarError(error);
    // Si algo cambió desde la verificación, se muestran los faltantes actualizados.
    if (obtenerCodigoError(error) === 'CIERRE_GENERAL_BLOQUEADO') {
      verificacion.value = obtenerDetalleError(error) as VerificacionCierreGeneral;
    }
  } finally {
    cerrando.value = false;
  }
}

function handleCambiarAnio(valor: string | number | null): void {
  if (typeof valor === 'string') {
    anioId.value = valor;
  }
}

watch(anioId, async (id) => {
  if (!id) {
    return;
  }
  try {
    verificacion.value = null;
    const periodosAnio = await periodoAcademicoService.listarPeriodos(id);
    periodos.value = periodosAnio;
    const inicial =
      periodos.value.find((periodo) => periodo.estado === 'ABIERTO') ??
      [...periodos.value].reverse().find((periodo) => periodo.estado === 'CERRADO') ??
      periodos.value[0];
    periodoId.value = inicial?.id ?? '';
  } catch (error) {
    manejarError(error);
  }
});
watch(periodoId, () => void verificar());

onMounted(async () => {
  try {
    anios.value = await libretaNotasService.listarAnios();
    anioId.value =
      (anios.value.find((anio) => anio.estado === 'ACTIVO') ?? anios.value[0])?.id ?? '';
  } catch (error) {
    manejarError(error);
  }
});
</script>

<template>
  <section class="cierre-general academico-pagina">
    <PageHeader
      titulo="Evaluaciones y notas"
      subtitulo="Supervisa la finalización de los cursos, cierra el bimestre y consulta las libretas."
    />

    <nav class="cierre-general__pestanas" role="tablist" aria-label="Secciones">
      <button
        type="button"
        role="tab"
        :aria-selected="pestana === 'cierre'"
        :class="[
          'cierre-general__pestana',
          { 'cierre-general__pestana--activa': pestana === 'cierre' },
        ]"
        @click="pestana = 'cierre'"
      >
        <ShieldCheck :size="18" aria-hidden="true" /> Cierre general
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="pestana === 'libreta'"
        :class="[
          'cierre-general__pestana',
          { 'cierre-general__pestana--activa': pestana === 'libreta' },
        ]"
        @click="pestana = 'libreta'"
      >
        <BookOpen :size="18" aria-hidden="true" /> Libreta
      </button>
    </nav>

    <LibretaConsulta v-if="pestana === 'libreta'" />

    <template v-else>
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

      <div class="cierre-general__filtros academico-panel">
        <div class="cierre-general__anio">
          <BaseSelect
            :model-value="anioId"
            etiqueta="Año escolar"
            :opciones="opcionesAnios"
            placeholder="Selecciona un año"
            @update:model-value="handleCambiarAnio"
          />
        </div>
        <SelectorPeriodos v-if="periodos.length" v-model="periodoId" :periodos="periodos" />
      </div>

      <div v-if="cargando" class="cierre-general__vacio" role="status">
        Verificando los cursos del bimestre…
      </div>

      <template v-else-if="verificacion">
        <section class="cierre-general__estado academico-panel">
          <div>
            <h2>{{ nombrePeriodo }} · {{ verificacion.anio }}</h2>
            <p>
              Estado: <strong>{{ textoEstado }}</strong>
              <template v-if="verificacion.estado === 'CERRADO' && verificacion.fechaCierre">
                · Cerrado el {{ formatearFecha(verificacion.fechaCierre) }}
              </template>
            </p>
          </div>
          <ul class="cierre-general__conteos">
            <li>
              Asignaciones <strong>{{ verificacion.resumen.total }}</strong>
            </li>
            <li class="conteo--ok">
              Finalizados <strong>{{ verificacion.resumen.finalizadas }}</strong>
            </li>
            <li class="conteo--alerta">
              Por finalizar <strong>{{ porFinalizar }}</strong>
            </li>
            <li class="conteo--alerta">
              Configuración curricular incompleta <strong>{{ verificacion.resumen.incompletas }}</strong>
            </li>
            <li>
              No evaluables <strong>{{ verificacion.resumen.noEvaluables }}</strong>
            </li>
          </ul>
          <BaseBoton
            v-if="verificacion.estado === 'ABIERTO'"
            :icono="Lock"
            :cargando="cerrando"
            :deshabilitado="!puedeCerrar || cerrando"
            @click="confirmacionAbierta = true"
          >
            Cerrar bimestre
          </BaseBoton>
          <BaseBoton
            v-if="siguientePeriodo"
            :cargando="abriendo"
            :deshabilitado="abriendo"
            @click="confirmacionApertura = true"
          >
            Abrir {{ nombreSiguiente }}
          </BaseBoton>
        </section>

        <div class="cierre-general__progreso academico-panel">
          <label for="progreso-cierre">Asignaciones finalizadas: {{ progreso }}%</label>
          <progress id="progreso-cierre" :value="verificacion.resumen.finalizadas" :max="verificacion.resumen.total || 1" />
          <p>El avance de finalización docente no sustituye la validación del cierre institucional.</p>
        </div>
        <BaseAlerta :tipo="verificacion.estado === 'ABIERTO' && !verificacion.puedeCerrar ? 'advertencia' : 'info'">
          {{ mensajePreparacion }}
        </BaseAlerta>

        <section
          v-if="verificacion.bloqueosAnuales.length"
          class="cierre-general__bloqueos-anuales academico-panel"
          aria-label="Validaciones de consolidación anual"
        >
          <h3>Validaciones para la consolidación anual</h3>
          <p>
            El último periodo no se cerrará hasta que cada competencia tenga un resultado anual
            válido y cumpla la cobertura requerida.
          </p>
          <ul>
            <li v-for="(bloqueo, indice) in verificacion.bloqueosAnuales" :key="indice">
              <strong v-if="bloqueo.estudiante">{{ bloqueo.estudiante }}</strong>
              <span v-if="bloqueo.grado"> · {{ bloqueo.grado }} {{ bloqueo.seccion }}</span>
              <span v-if="bloqueo.area || bloqueo.competencia">
                · {{ bloqueo.area
                }}<template v-if="bloqueo.competencia"> / {{ bloqueo.competencia }}</template></span
              >
              <ul>
                <li v-for="motivo in bloqueo.bloqueos" :key="motivo">{{ textoLegible(motivo) }}</li>
              </ul>
            </li>
          </ul>
        </section>

        <SeguimientoCierrePanel
          :filas="verificacion.asignaciones"
          :ultimo-periodo="ultimoPeriodo"
          :contexto="`${anioId}:${periodoId}`"
        />
      </template>

      <BaseModalConfirmacion
        v-model="confirmacionApertura"
        titulo="Abrir siguiente periodo"
        :mensaje="`Vas a abrir ${nombreSiguiente}. Se habilitará el registro académico para todos sus cursos. Los periodos cerrados y las fechas configuradas no cambiarán. ¿Deseas continuar?`"
        texto-confirmar="Sí, abrir periodo"
        @confirmar="handleAbrir"
      />
      <BaseModalConfirmacion
        v-model="confirmacionAbierta"
        titulo="Cerrar bimestre"
        :mensaje="`Vas a cerrar el ${nombrePeriodo} de ${verificacion?.anio ?? ''}. Los demás bimestres no cambian y este ya no admitirá notas ni entregables. ¿Deseas continuar?`"
        texto-confirmar="Sí, cerrar bimestre"
        @confirmar="handleCerrar"
      />
    </template>
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
.cierre-general__progreso { display: grid; gap: var(--espacio-sm); padding: var(--espacio-md); }
.cierre-general__progreso progress { width: 100%; accent-color: var(--color-primario); }
.cierre-general__pestanas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xl);
  border-bottom: 1px solid var(--color-borde);
}
.cierre-general__pestana {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-md) var(--espacio-xs);
  border: 0;
  border-bottom: 3px solid transparent;
  background: none;
  color: var(--color-texto-secundario);
  font-weight: 500;
  cursor: pointer;
}
.cierre-general__pestana--activa {
  border-bottom-color: var(--color-primario);
  color: var(--color-primario);
  font-weight: 600;
}
.cierre-general__bloqueos {
  display: grid;
  gap: var(--espacio-xs);
  margin: var(--espacio-sm) 0 0;
  padding-left: var(--espacio-lg);
}
.cierre-general__bloqueos-anuales {
  padding: var(--espacio-md);
  border-left: 4px solid var(--color-advertencia);
}
.cierre-general__bloqueos-anuales h3 {
  margin: 0 0 var(--espacio-xs);
}
.cierre-general__bloqueos-anuales p {
  margin: 0 0 var(--espacio-sm);
}
.cierre-general__bloqueos-anuales ul {
  margin: 0;
  padding-left: var(--espacio-lg);
}
.cierre-general__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
  justify-content: space-between;
}
.cierre-general__anio {
  width: 220px;
}
.cierre-general__estado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: center;
  justify-content: space-between;
}
.cierre-general__estado h2 {
  margin: 0;
}
.cierre-general__estado p {
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
}
.cierre-general__conteos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  margin: 0;
  padding: 0;
  font-size: var(--texto-pequeno);
  list-style: none;
}
.cierre-general__conteos li {
  padding: var(--espacio-xs) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #f8fafc;
}
.conteo--ok {
  color: var(--color-exito-texto);
}
.conteo--alerta {
  color: var(--color-advertencia-texto);
}
.cierre-general__tabla {
  overflow-x: auto;
  padding: 0;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  padding: var(--espacio-md);
  background: #f8fafc;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  text-align: left;
  text-transform: uppercase;
}
td {
  padding: var(--espacio-md);
  border-top: 1px solid var(--color-borde);
  font-size: var(--texto-secundario);
}
.fila--bloquea {
  background: #fffbeb;
}
.estado {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  font-weight: 500;
  white-space: nowrap;
}
.estado--ok {
  color: var(--color-exito-texto);
}
.estado--bloquea {
  color: var(--color-advertencia-texto);
}
.cierre-general__motivo {
  color: var(--color-texto-secundario);
}
.cierre-general__vacio {
  padding: var(--espacio-xxl);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
