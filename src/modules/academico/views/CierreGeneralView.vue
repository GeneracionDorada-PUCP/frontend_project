<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { BookOpen, Lock, ShieldCheck } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BasePestanas from '@/shared/components/layout/BasePestanas.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import type { Pestana } from '@/shared/components/layout/tipos';
import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';
import { obtenerCodigoError, obtenerDetalleError } from '@/shared/api/errores';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import LibretaConsulta from '../components/libreta/LibretaConsulta.vue';
import SelectorPeriodos from '../components/evaluaciones/SelectorPeriodos.vue';
import SeguimientoCierrePanel from '../components/evaluaciones/SeguimientoCierrePanel.vue';
import { cierreGeneralService } from '../services/cierreGeneralService';
import { consolidacionAnualService } from '../services/consolidacionAnualService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { VerificacionCierreGeneral } from '../types/CierreGeneral';
import type { ConsolidacionAnualRespuesta } from '../types/ConsolidacionAnual';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type { AnioLibreta } from '../types/LibretaNotas';
import { etiquetaPeriodo, formatearFecha } from '../utils/periodosEtiquetas';
import {
  resumirPendientesAnuales,
  resumirSeccionesCasos,
} from '../utils/resumirConsolidacionAnual';

type TipoBloqueoAnual = 'SIN_NIVEL' | 'COBERTURA' | 'OTRO';
type GrupoBloqueoAnual = {
  clave: string;
  tipo: TipoBloqueoAnual;
  titulo: string;
  descripcion: string;
  area: string;
  competencia: string;
  resumenSecciones: string;
  casos: Array<{ estudiante: string; grado: string; seccion: string }>;
};

function tipoBloqueoAnual(motivo: string): TipoBloqueoAnual {
  if (motivo.startsWith('RESULTADO_CALIFICADO_SIN_NIVEL')) {return 'SIN_NIVEL';}
  if (motivo.startsWith('COBERTURA_ANUAL_INSUFICIENTE')) {return 'COBERTURA';}
  return 'OTRO';
}

function textoBloqueoAnual(tipo: TipoBloqueoAnual): Pick<GrupoBloqueoAnual, 'titulo' | 'descripcion'> {
  if (tipo === 'SIN_NIVEL') {
    return {
      titulo: 'Resultado sin nivel de logro',
      descripcion: 'El bimestre tiene un resultado, pero falta asignar AD, A, B o C.',
    };
  }
  if (tipo === 'COBERTURA') {
    return {
      titulo: 'Cobertura anual insuficiente',
      descripcion: 'La competencia necesita niveles válidos en al menos dos bimestres.',
    };
  }
  return { titulo: 'Validación anual por revisar', descripcion: 'Revisar el detalle del estudiante.' };
}

const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const mensajeBloqueado = ref('');
const PESTANAS: Pestana[] = [
  { valor: 'cierre', etiqueta: 'Cierre general', icono: ShieldCheck },
  { valor: 'libreta', etiqueta: 'Libreta', icono: BookOpen },
];
const pestana = ref('cierre');
const anios = ref<AnioLibreta[]>([]);
const anioId = ref('');
const periodos = ref<PeriodoAcademicoApiDto[]>([]);
const periodoId = ref('');
const verificacion = ref<VerificacionCierreGeneral | null>(null);
const consolidacionAnual = ref<ConsolidacionAnualRespuesta | null>(null);
const cargando = ref(false);
const cargandoAnual = ref(false);
const cerrando = ref(false);
const consolidandoAnual = ref(false);
const confirmacionAbierta = ref(false);
const confirmacionApertura = ref(false);
const abriendo = ref(false);
const siguientePeriodo = computed(() => {
  if (cargando.value || cerrando.value || !verificacion.value ||
      anios.value.find(a => a.id === anioId.value)?.estado !== 'ACTIVO' ||
      periodos.value.some(p => p.estado === 'ABIERTO')) {return null;}
  const pendiente = [...periodos.value].sort((a, b) => a.orden - b.orden)
    .find(p => p.estado === 'POR_ABRIR');
  return pendiente && periodos.value.every(p => p.orden >= pendiente.orden || p.estado === 'CERRADO')
    ? pendiente : null;
});
const nombreSiguiente = computed(() => siguientePeriodo.value
  ? etiquetaPeriodo(siguientePeriodo.value.orden, periodos.value.length) : '');

async function handleAbrir(): Promise<void> {
  const periodo = siguientePeriodo.value;
  if (!periodo || abriendo.value) {return;}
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
const gruposBloqueosAnuales = computed<GrupoBloqueoAnual[]>(() => {
  const grupos = new Map<string, GrupoBloqueoAnual>();
  for (const bloqueo of verificacion.value?.bloqueosAnuales ?? []) {
    for (const motivo of bloqueo.bloqueos) {
      const tipo = tipoBloqueoAnual(motivo);
      const textos = textoBloqueoAnual(tipo);
      const clave = `${tipo}:${bloqueo.area}:${bloqueo.competencia}`;
      const grupo = grupos.get(clave) ?? {
        clave,
        tipo,
        ...textos,
        area: bloqueo.area,
        competencia: bloqueo.competencia,
        resumenSecciones: '',
        casos: [],
      };
      grupo.casos.push({
        estudiante: bloqueo.estudiante,
        grado: bloqueo.grado,
        seccion: bloqueo.seccion,
      });
      grupos.set(clave, grupo);
    }
  }
  return [...grupos.values()]
    .map((grupo) => ({ ...grupo, resumenSecciones: resumirSeccionesCasos(grupo.casos) }))
    .sort((a, b) =>
      a.tipo.localeCompare(b.tipo) || a.area.localeCompare(b.area) || a.competencia.localeCompare(b.competencia),
    );
});
const totalMotivosAnuales = computed(() => gruposBloqueosAnuales.value.reduce((total, grupo) => total + grupo.casos.length, 0));
const conteosBloqueosAnuales = computed(() => gruposBloqueosAnuales.value.reduce<Record<TipoBloqueoAnual, number>>((conteos, grupo) => {
  conteos[grupo.tipo] += grupo.casos.length;
  return conteos;
}, { SIN_NIVEL: 0, COBERTURA: 0, OTRO: 0 }));
const porFinalizar = computed(() => (verificacion.value?.asignaciones ?? [])
  .filter(f => f.estadoFinalizacion !== 'FINALIZADO' && f.configuracion !== 'NO_EVALUABLE').length);
const progreso = computed(() => verificacion.value?.resumen.total
  ? Math.round(100 * verificacion.value.resumen.finalizadas / verificacion.value.resumen.total) : 0);
const gruposAnualesPendientes = computed(() =>
  resumirPendientesAnuales(consolidacionAnual.value?.resultados ?? []),
);
const mensajePreparacion = computed(() => {
  const dato = verificacion.value;
  if (!dato) {return '';}
  if (dato.estado === 'CERRADO') {return 'Periodo cerrado. Los resultados están disponibles para consulta.';}
  if (dato.estado === 'POR_ABRIR') {return 'Este bimestre aún no está abierto, así que todavía no se puede cerrar.';}
  if (dato.puedeCerrar) {return 'Todos los requisitos están completos. Ya puedes cerrar el bimestre.';}
  const configuracion = dato.asignaciones.filter(f => f.bloquea && f.configuracion === 'INCOMPLETA').length;
  const consolidacion = dato.asignaciones.filter(f => f.bloquea && f.estadoFinalizacion === 'FINALIZADO').length;
  return [
    porFinalizar.value ? `${porFinalizar.value} asignación(es) requieren finalización docente.` : '',
    configuracion ? `${configuracion} configuración(es) curriculares requieren atención.` : '',
    consolidacion ? `${consolidacion} asignación(es) finalizadas tienen consolidación oficial por revisar.` : '',
    dato.bloqueosAnuales.length ? `${dato.bloqueosAnuales.length} validación(es) anuales bloquean el cierre.` : '',
  ].filter(Boolean).join(' ') || 'Aún existen requisitos pendientes para cerrar el bimestre. Revisa el detalle de los cursos.';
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

async function cargarConsolidacionAnual(): Promise<void> {
  if (!anioId.value) {
    consolidacionAnual.value = null;
    return;
  }
  cargandoAnual.value = true;
  try {
    consolidacionAnual.value = await consolidacionAnualService.previsualizar(anioId.value);
  } catch (error) {
    consolidacionAnual.value = null;
    manejarError(error);
  } finally {
    cargandoAnual.value = false;
  }
}

async function handleConsolidarAnual(): Promise<void> {
  if (!anioId.value || consolidandoAnual.value || consolidacionAnual.value?.estado !== 'LISTA') {return;}
  consolidandoAnual.value = true;
  limpiarError();
  try {
    await consolidacionAnualService.consolidar(anioId.value);
    await cargarConsolidacionAnual();
    toast.exito('Consolidación anual guardada correctamente.');
  } catch (error) {
    manejarError(error);
    await cargarConsolidacionAnual();
  } finally {
    consolidandoAnual.value = false;
  }
}

async function handleCerrar(): Promise<void> {
  if (!periodoId.value || cerrando.value) {
    return;
  }
  cerrando.value = true;
  limpiarError();
  mensajeBloqueado.value = '';
  try {
    const ordenCierre = verificacion.value?.orden;
    verificacion.value = await cierreGeneralService.cerrar(periodoId.value);
    periodos.value = await periodoAcademicoService.listarPeriodos(anioId.value);
    await cargarConsolidacionAnual();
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
      const errorData = error as { response?: { data?: { message?: string } } };
      mensajeBloqueado.value = errorData.response?.data?.message ?? '';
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
watch(anioId, () => void cargarConsolidacionAnual());

onMounted(async () => {
  try {
    const aniosEscolares = await estructuraEscolarService.listarAniosEscolares();
    anios.value = aniosEscolares.map(({ id, anio, activo }) => ({
      id,
      anio,
      estado: activo,
    }));
    anioId.value =
      (anios.value.find((anio) => anio.estado === 'ACTIVO') ?? anios.value[0])?.id ?? '';
    await cargarConsolidacionAnual();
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

    <BasePestanas
      v-model="pestana"
      :pestanas="PESTANAS"
      etiqueta="Secciones"
      class="cierre-general__pestanas"
    />

    <LibretaConsulta v-if="pestana === 'libreta'" />

    <template v-else>
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
      <BaseAlerta v-if="mensajeBloqueado" tipo="advertencia">{{ mensajeBloqueado }}</BaseAlerta>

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

      <BaseLoader v-if="cargando" texto="Verificando los cursos del bimestre…" tamano="seccion" />

      <template v-else-if="verificacion">
        <section v-if="consolidacionAnual" class="cierre-general__anual academico-panel" aria-label="Consolidación anual">
          <div class="cierre-general__anual-cabecera">
            <div>
              <h2>Consolidación anual · {{ consolidacionAnual.anio }}</h2>
              <p v-if="consolidacionAnual.estado === 'PROYECCION'">
                Vista previa: se habilitará cuando el último bimestre esté cerrado institucionalmente.
              </p>
              <p v-else>El último nivel válido de cada competencia se usará como resultado anual.</p>
            </div>
            <BaseBoton
              v-if="consolidacionAnual.estado === 'LISTA'"
              :cargando="consolidandoAnual"
              :deshabilitado="consolidandoAnual || consolidacionAnual.resumen.bloqueadas > 0"
              @click="handleConsolidarAnual"
            >
              Consolidar anual
            </BaseBoton>
          </div>
          <BaseLoader v-if="cargandoAnual" texto="Calculando resultados anuales…" tamano="seccion" />
          <template v-else>
            <div class="cierre-general__anual-kpis">
              <span>Consolidables <strong>{{ consolidacionAnual.resumen.consolidables }}</strong></span>
              <span>Exoneradas <strong>{{ consolidacionAnual.resumen.exoneradas }}</strong></span>
              <span :class="{ 'conteo--alerta': consolidacionAnual.resumen.bloqueadas > 0 }">
                Bloqueadas <strong>{{ consolidacionAnual.resumen.bloqueadas }}</strong>
              </span>
            </div>
            <details v-if="consolidacionAnual.resumen.bloqueadas > 0" class="cierre-general__anual-pendientes">
              <summary>
                Ver competencias pendientes ({{ gruposAnualesPendientes.length }}
                {{ gruposAnualesPendientes.length === 1 ? 'competencia' : 'competencias' }} ·
                {{ consolidacionAnual.resumen.bloqueadas }}
                {{ consolidacionAnual.resumen.bloqueadas === 1 ? 'registro' : 'registros' }})
              </summary>
              <ul class="cierre-general__anual-lista">
                <li v-for="grupo in gruposAnualesPendientes" :key="grupo.clave" class="cierre-general__anual-item">
                  <div class="cierre-general__anual-fila">
                    <strong>{{ grupo.area }}</strong> · {{ grupo.competencia }}
                    <span class="cierre-general__anual-conteo">
                      {{ grupo.totalEstudiantes }}
                      {{ grupo.totalEstudiantes === 1 ? 'estudiante' : 'estudiantes' }}
                      <template v-if="grupo.resumenSecciones">({{ grupo.resumenSecciones }})</template>
                    </span>
                  </div>
                  <small class="cierre-general__anual-motivo">{{ grupo.motivo }}</small>
                  <details class="cierre-general__anual-estudiantes">
                    <summary>Ver estudiantes ({{ grupo.totalEstudiantes }})</summary>
                    <ul>
                      <li v-for="(est, idx) in grupo.estudiantes" :key="`${grupo.clave}:${idx}`">
                        {{ est.nombre }} <small>({{ est.seccion }})</small>
                      </li>
                    </ul>
                  </details>
                </li>
              </ul>
            </details>
            <p v-else class="cierre-general__anual-ok">No hay bloqueos anuales para consolidar.</p>
          </template>
        </section>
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
          <div class="cierre-general__bloqueos-resumen" aria-label="Resumen de bloqueos anuales">
            <article class="cierre-general__bloqueo-kpi">
              <strong>{{ verificacion.bloqueosAnuales.length }}</strong>
              <span>casos afectados</span>
            </article>
            <article class="cierre-general__bloqueo-kpi">
              <strong>{{ conteosBloqueosAnuales.SIN_NIVEL }}</strong>
              <span>resultados sin nivel</span>
            </article>
            <article class="cierre-general__bloqueo-kpi">
              <strong>{{ conteosBloqueosAnuales.COBERTURA }}</strong>
              <span>coberturas insuficientes</span>
            </article>
          </div>
          <p class="cierre-general__bloqueos-alcance">
            Se muestran {{ totalMotivosAnuales }} validaciones agrupadas. El listado es global para el año escolar;
            un caso puede corresponder a una sección distinta de la que estás revisando.
          </p>
          <div class="cierre-general__bloqueos-grupos">
            <details
              v-for="grupo in gruposBloqueosAnuales"
              :key="grupo.clave"
              class="cierre-general__bloqueo-grupo"
            >
              <summary>
                <span>
                  <strong>{{ grupo.titulo }}</strong>
                  <small>{{ grupo.area }}<template v-if="grupo.competencia"> · {{ grupo.competencia }}</template></small>
                  <small v-if="grupo.resumenSecciones" class="cierre-general__bloqueo-secciones">
                    {{ grupo.resumenSecciones }}
                  </small>
                </span>
                <strong class="cierre-general__bloqueo-badge">
                  {{ grupo.casos.length }}
                  {{ grupo.casos.length === 1 ? 'estudiante' : 'estudiantes' }}
                </strong>
              </summary>
              <p>{{ grupo.descripcion }}</p>
              <ul class="cierre-general__bloqueo-lista">
                <li v-for="(caso, indice) in grupo.casos" :key="`${grupo.clave}:${caso.estudiante}:${indice}`">
                  <strong v-if="caso.estudiante">{{ caso.estudiante }}</strong>
                  <span v-if="caso.grado"> · {{ caso.grado }} {{ caso.seccion }}</span>
                </li>
              </ul>
            </details>
          </div>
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
.cierre-general__anual { display: grid; gap: var(--espacio-md); margin-bottom: var(--espacio-md); }
.cierre-general__anual-cabecera { display: flex; justify-content: space-between; gap: var(--espacio-md); align-items: center; }
.cierre-general__anual-cabecera h2 { margin: 0; font-size: var(--fuente-titulo-2); }
.cierre-general__anual-cabecera p { margin: var(--espacio-xs) 0 0; }
.cierre-general__anual-kpis { display: flex; flex-wrap: wrap; gap: var(--espacio-lg); }
.cierre-general__anual-kpis span { display: grid; gap: var(--espacio-xs); }
.cierre-general__anual-kpis strong { font-size: var(--fuente-titulo-2); }
.cierre-general__anual details { border-top: 1px solid var(--color-borde); padding-top: var(--espacio-sm); }
.cierre-general__anual ul { margin: var(--espacio-sm) 0 0; padding-left: var(--espacio-lg); }
.cierre-general__anual li { margin-bottom: var(--espacio-xs); }
.cierre-general__anual li small { display: block; color: var(--color-texto-secundario); }
.cierre-general__anual-ok { color: var(--color-exito); margin: 0; }
@media (max-width: 720px) { .cierre-general__anual-cabecera { align-items: stretch; flex-direction: column; } }
.cierre-general__pestanas {
  margin-bottom: var(--espacio-xl);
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
.cierre-general__bloqueos-resumen {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: var(--espacio-sm);
  margin: var(--espacio-md) 0;
}
.cierre-general__bloqueo-kpi {
  display: grid;
  gap: var(--espacio-xs);
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.cierre-general__bloqueo-kpi strong {
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-titulo-2);
}
.cierre-general__bloqueo-kpi span,
.cierre-general__bloqueos-alcance {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.cierre-general__bloqueos-alcance {
  margin: 0 0 var(--espacio-md) !important;
}
.cierre-general__bloqueos-grupos {
  display: grid;
  gap: var(--espacio-sm);
}
.cierre-general__bloqueo-grupo {
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.cierre-general__bloqueo-grupo summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  cursor: pointer;
  list-style-position: inside;
}
.cierre-general__bloqueo-grupo summary span {
  display: grid;
  gap: var(--espacio-xs);
}
.cierre-general__bloqueo-grupo summary small {
  color: var(--color-texto-secundario);
}
.cierre-general__bloqueo-secciones {
  color: var(--color-advertencia-texto) !important;
  font-weight: var(--peso-medio);
}
.cierre-general__bloqueo-badge {
  white-space: nowrap;
  padding: 2px var(--espacio-sm);
  border-radius: var(--radio-completo, 999px);
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-pequeno);
}
.cierre-general__bloqueo-grupo p {
  margin: var(--espacio-sm) 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.cierre-general__bloqueo-lista {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 4px var(--espacio-md);
  margin: 0;
  padding-left: var(--espacio-lg);
  font-size: var(--fuente-pequeno);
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
  font-size: var(--fuente-pequeno);
  list-style: none;
}
.cierre-general__conteos li {
  padding: var(--espacio-xs) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-fondo);
}
.conteo--ok {
  color: var(--color-exito);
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
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-align: left;
}
td {
  padding: var(--espacio-md);
  border-top: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
}
.fila--bloquea {
  background: var(--color-advertencia-15);
}
.estado {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  font-weight: var(--peso-medio);
  white-space: nowrap;
}
.estado--ok {
  color: var(--color-exito);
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
.cierre-general__anual-pendientes > summary {
  cursor: pointer;
  font-weight: var(--peso-medio);
}
.cierre-general__anual-lista {
  display: grid;
  gap: var(--espacio-sm);
  margin: var(--espacio-sm) 0 0;
  padding: 0;
  list-style: none;
}
.cierre-general__anual-item {
  display: grid;
  gap: 4px;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.cierre-general__anual-conteo {
  margin-left: var(--espacio-xs);
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
}
.cierre-general__anual-motivo {
  color: var(--color-texto-secundario);
}
.cierre-general__anual-estudiantes > summary {
  cursor: pointer;
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
}
.cierre-general__anual-estudiantes ul {
  margin: var(--espacio-xs) 0 0;
  padding-left: var(--espacio-lg);
  font-size: var(--fuente-pequeno);
}
</style>
