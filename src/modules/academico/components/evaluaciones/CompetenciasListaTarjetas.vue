<script setup lang="ts">
import { computed } from 'vue';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Layers,
  Users,
} from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { CompetenciaBimestreResumen } from '../../types/ConsolidacionCompetencias';

interface Props {
  areaNombre: string;
  periodoNombre: string;
  competencias: CompetenciaBimestreResumen[];
  finalizada?: boolean;
  contenidoAreaCompleto?: boolean;
  cursosPendientes?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  finalizada: false,
  contenidoAreaCompleto: false,
  cursosPendientes: () => [],
});

const emit = defineEmits<{
  seleccionarCompetencia: [competenciaId: string];
  abrirFinalizacionFase: [];
}>();

const metricas = computed(() => {
  const lista = props.competencias;
  const total = lista.length;
  const trabajadas = lista.filter((c) => c.trabajadaEnBimestre).length;

  const totalEstudiantesEval = lista.reduce(
    (acc, c) => acc + (c.trabajadaEnBimestre ? c.totalEstudiantes : 0),
    0,
  );
  const validadosEval = lista.reduce(
    (acc, c) => acc + (c.trabajadaEnBimestre ? c.estudiantesValidados : 0),
    0,
  );
  const porcentajeAvance = totalEstudiantesEval
    ? Math.round((validadosEval * 100) / totalEstudiantesEval)
    : 0;

  const totalEmpates = lista.reduce((acc, c) => acc + c.empatesCriticos, 0);
  const totalExonerados = lista.reduce((acc, c) => acc + c.exonerados, 0);

  const puedeFinalizar =
    !props.finalizada &&
    props.contenidoAreaCompleto &&
    trabajadas > 0 &&
    totalEmpates === 0 &&
    validadosEval === totalEstudiantesEval;

  return {
    total,
    trabajadas,
    totalEstudiantesEval,
    validadosEval,
    porcentajeAvance,
    totalEmpates,
    totalExonerados,
    puedeFinalizar,
  };
});
</script>

<template>
  <div class="competencias-area">
    <!-- Métricas del Área Curricular -->
    <section class="competencias-area__metricas" aria-label="Métricas de competencias del área">
      <div class="competencias-area__tarjeta-metrica">
        <div class="competencias-area__metrica-icono competencias-area__metrica-icono--primario">
          <Layers :size="20" aria-hidden="true" />
        </div>
        <div class="competencias-area__metrica-cuerpo">
          <small class="competencias-area__metrica-etiqueta">Total Competencias del Área</small>
          <strong class="competencias-area__metrica-valor">{{ metricas.total }}</strong>
          <span class="competencias-area__metrica-sub">Competencias curriculares</span>
        </div>
      </div>

      <div class="competencias-area__tarjeta-metrica">
        <div class="competencias-area__metrica-icono competencias-area__metrica-icono--info">
          <BookOpen :size="20" aria-hidden="true" />
        </div>
        <div class="competencias-area__metrica-cuerpo">
          <small class="competencias-area__metrica-etiqueta">Trabajadas en {{ periodoNombre }}</small>
          <strong class="competencias-area__metrica-valor">{{ metricas.trabajadas }} de {{ metricas.total }}</strong>
          <span class="competencias-area__metrica-sub">Planificadas para el periodo</span>
        </div>
      </div>

      <div class="competencias-area__tarjeta-metrica">
        <div class="competencias-area__metrica-icono competencias-area__metrica-icono--exito">
          <Users :size="20" aria-hidden="true" />
        </div>
        <div class="competencias-area__metrica-cuerpo">
          <small class="competencias-area__metrica-etiqueta">Avance de resultados</small>
          <strong class="competencias-area__metrica-valor">
            {{ metricas.validadosEval }}/{{ metricas.totalEstudiantesEval }}
            <span class="competencias-area__porcentaje-avance">{{ metricas.porcentajeAvance }}%</span>
          </strong>
          <span class="competencias-area__metrica-sub">Estudiantes con resultado definido</span>
        </div>
      </div>

      <div class="competencias-area__tarjeta-metrica">
        <div
          class="competencias-area__metrica-icono"
          :class="metricas.totalEmpates > 0 ? 'competencias-area__metrica-icono--alerta' : 'competencias-area__metrica-icono--neutro'"
        >
          <AlertTriangle :size="20" aria-hidden="true" />
        </div>
        <div class="competencias-area__metrica-cuerpo">
          <small class="competencias-area__metrica-etiqueta">Requieren Atención</small>
          <strong class="competencias-area__metrica-valor">
            {{ metricas.totalEmpates + metricas.totalExonerados }}
          </strong>
          <span class="competencias-area__metrica-sub">
            {{ metricas.totalEmpates }} empates bimodales · {{ metricas.totalExonerados }} exonerados
          </span>
        </div>
      </div>
    </section>

    <!-- Lista de Tarjetas de Competencias -->
    <section class="competencias-area__listado" aria-labelledby="titulo-competencias-bimestre">
      <header class="competencias-area__cabecera-listado">
        <div>
          <h3 id="titulo-competencias-bimestre" class="competencias-area__titulo-seccion">
            Consolidación de Competencias del {{ periodoNombre }}
          </h3>
          <p class="competencias-area__bajada-seccion">
            Mostrando las {{ competencias.length }} competencias oficiales del área de {{ areaNombre }}.
          </p>
        </div>

        <BaseBoton
          v-if="metricas.trabajadas > 0"
          :variante="finalizada ? 'secundario' : 'primario'"
          :deshabilitado="!metricas.puedeFinalizar"
          :icono="CheckCircle2"
          @click="!finalizada && emit('abrirFinalizacionFase')"
        >
          {{ finalizada ? 'Competencias en solo lectura' : 'Guardar consolidación' }}
        </BaseBoton>
        <p v-if="!finalizada && !contenidoAreaCompleto" class="competencias-area__bajada-seccion">
          La consolidación se habilitará cuando
          {{ cursosPendientes.length ? cursosPendientes.join(', ') : 'los cursos aportantes' }}
          cierren sus contenidos del periodo.
        </p>
      </header>

      <div class="competencias-area__tarjetas">
        <article
          v-for="c in competencias"
          :key="c.competenciaId"
          class="tarjeta-comp"
          :class="{
            'tarjeta-comp--inactiva': !c.trabajadaEnBimestre,
            'tarjeta-comp--validada': c.estado === 'VALIDADA',
            'tarjeta-comp--pendiente': c.estado === 'PENDIENTE_VALIDAR',
          }"
        >
          <div class="tarjeta-comp__header">
            <div class="tarjeta-comp__titulo-box">
              <span class="tarjeta-comp__codigo-badge">{{ c.codigo }}</span>
              <div>
                <h4 class="tarjeta-comp__nombre">{{ c.nombre }}</h4>
                <p class="tarjeta-comp__descripcion">{{ c.descripcion }}</p>
              </div>
            </div>

            <div class="tarjeta-comp__estado-box">
              <span
                v-if="!c.trabajadaEnBimestre"
                class="tarjeta-comp__badge tarjeta-comp__badge--inactiva"
              >
                No trabajada en este bimestre
              </span>
              <span
                v-else-if="c.estado === 'VALIDADA'"
                class="tarjeta-comp__badge tarjeta-comp__badge--exito"
              >
                <CheckCircle2 :size="13" aria-hidden="true" />
                Validada (100%)
              </span>
              <span
                v-else-if="c.estado === 'CALCULADA'"
                class="tarjeta-comp__badge tarjeta-comp__badge--info"
                title="Todos los resultados están calculados, pero aún no fueron confirmados manualmente"
              >
                <CheckCircle2 :size="13" aria-hidden="true" />
                Calculada automáticamente (100%)
              </span>
              <span
                v-else
                class="tarjeta-comp__badge tarjeta-comp__badge--alerta"
              >
                <Clock :size="13" aria-hidden="true" />
                Pendiente de validar
              </span>
            </div>
          </div>

          <!-- Contenido de métricas de la competencia -->
          <div v-if="c.trabajadaEnBimestre" class="tarjeta-comp__grid">
            <div class="tarjeta-comp__col">
              <small class="tarjeta-comp__col-etiqueta">Cursos con evidencias</small>
              <strong class="tarjeta-comp__col-dato">
                {{ c.cursosAportantes.join(', ') || '1 curso' }}
              </strong>
            </div>

            <div class="tarjeta-comp__col">
              <small class="tarjeta-comp__col-etiqueta">Entregables evaluados</small>
              <strong class="tarjeta-comp__col-dato">
                {{ c.entregablesCompletados }} de {{ c.totalEntregables }}
              </strong>
            </div>

            <div class="tarjeta-comp__col tarjeta-comp__col--avance">
              <small class="tarjeta-comp__col-etiqueta">
                Resultados: {{ c.estudiantesValidados }}/{{ c.totalEstudiantes }} estudiantes
              </small>
              <div class="tarjeta-comp__barra-wrap" aria-hidden="true">
                <div
                  class="tarjeta-comp__barra-progreso"
                  :style="{
                    width: `${c.totalEstudiantes ? Math.round((c.estudiantesValidados * 100) / c.totalEstudiantes) : 0}%`,
                  }"
                />
              </div>
            </div>

            <div class="tarjeta-comp__col tarjeta-comp__col--atencion">
              <small class="tarjeta-comp__col-etiqueta">Observaciones</small>
              <span
                v-if="c.empatesCriticos > 0"
                class="tarjeta-comp__aviso-empate"
              >
                <AlertTriangle :size="13" aria-hidden="true" />
                {{ c.empatesCriticos }} empate(s) bimodal(es)
              </span>
              <span v-else class="tarjeta-comp__aviso-ok">
                Sin conflictos
              </span>
            </div>

            <div class="tarjeta-comp__accion">
              <BaseBoton
                :variante="c.estado === 'VALIDADA' ? 'secundario' : 'primario'"
                :icono="c.estado === 'VALIDADA' ? Eye : ArrowRight"
                posicion-icono="derecha"
                @click="emit('seleccionarCompetencia', c.competenciaId)"
              >
                {{ c.estado === 'VALIDADA' ? 'Ver consolidación' : 'Ingresar a consolidación' }}
              </BaseBoton>
            </div>
          </div>

          <!-- Mensaje cuando la competencia no está planificada en el periodo -->
          <div v-else class="tarjeta-comp__vacia">
            <span class="tarjeta-comp__vacia-texto">
              Esta competencia curricular no cuenta con entregables programados en este periodo.
            </span>
          </div>
        </article>
      </div>
    </section>

    <!-- Caja de Criterio Metodológico Institucional -->
    <aside class="competencias-area__criterio-institucional" aria-label="Normativa institucional de cálculo">
      <div class="competencias-area__criterio-icono">
        <Award :size="18" aria-hidden="true" />
      </div>
      <div class="competencias-area__criterio-cuerpo">
        <h4>Criterio Metodológico Institucional: Cálculo de Competencias del Área (Normativa CNEB)</h4>
        <p>
          A diferencia de los cursos individuales que registran notas por contenidos, las competencias del área curricular
          se consolidan mediante la <strong>MODA INSTITUCIONAL (AD, A, B, C)</strong> a partir de los aportes de las evidencias y entregables padre evaluados.
        </p>
        <ul class="competencias-area__criterio-leyenda">
          <li>
            <span class="punto punto--azul" aria-hidden="true" />
            <strong>MODA:</strong> Calificación con mayor frecuencia relativa entre los aportes.
          </li>
          <li>
            <span class="punto punto--ambar" aria-hidden="true" />
            <strong>Empate bimodal:</strong> Requiere resolución docente colegiada con justificación pedagógica.
          </li>
          <li>
            <span class="punto punto--gris" aria-hidden="true" />
            <strong>Exoneración:</strong> Excluida del conteo; registrada mediante resolución administrativa.
          </li>
        </ul>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.competencias-area {
  display: grid;
  gap: var(--espacio-lg);
}

.competencias-area__metricas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espacio-md);
}

.competencias-area__tarjeta-metrica {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: 1.125rem 1.25rem;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 12px;
}

.competencias-area__metrica-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  flex-shrink: 0;
}
.competencias-area__metrica-icono--primario {
  background: #eff6ff;
  color: #2563eb;
}
.competencias-area__metrica-icono--info {
  background: #f0fdf4;
  color: #16a34a;
}
.competencias-area__metrica-icono--exito {
  background: #f5f3ff;
  color: #7c3aed;
}
.competencias-area__metrica-icono--alerta {
  background: #fff7ed;
  color: #ea580c;
}
.competencias-area__metrica-icono--neutro {
  background: #f8fafc;
  color: #64748b;
}

.competencias-area__metrica-cuerpo {
  display: flex;
  flex-direction: column;
}

.competencias-area__metrica-etiqueta {
  font-size: 0.75rem;
  color: var(--color-texto-secundario);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.competencias-area__metrica-valor {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-texto);
  line-height: 1.3;
}

.competencias-area__porcentaje-avance {
  font-size: 0.875rem;
  color: #7c3aed;
  font-weight: 600;
  margin-left: 0.25rem;
}

.competencias-area__metrica-sub {
  font-size: 0.8125rem;
  color: var(--color-texto-secundario);
}

.competencias-area__listado {
  display: grid;
  gap: var(--espacio-md);
}

.competencias-area__cabecera-listado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-md);
}

.competencias-area__titulo-seccion {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-texto);
}

.competencias-area__bajada-seccion {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--color-texto-secundario);
}

.competencias-area__tarjetas {
  display: grid;
  gap: var(--espacio-md);
}

.tarjeta-comp {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 12px;
  padding: 1.25rem;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;
}

.tarjeta-comp:hover {
  border-color: #cbd5e1;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
}

.tarjeta-comp--inactiva {
  background: #f8fafc;
  opacity: 0.85;
}

.tarjeta-comp__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--espacio-md);
  margin-bottom: 1rem;
}

.tarjeta-comp__titulo-box {
  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
}

.tarjeta-comp__codigo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 0.875rem;
  font-weight: 700;
  flex-shrink: 0;
}

.tarjeta-comp__nombre {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-texto);
  line-height: 1.35;
}

.tarjeta-comp__descripcion {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
  color: var(--color-texto-secundario);
}

.tarjeta-comp__badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.625rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
}
.tarjeta-comp__badge--exito {
  background: #dcfce7;
  color: #15803d;
}
.tarjeta-comp__badge--info {
  background: #e0f2fe;
  color: #0369a1;
}
.tarjeta-comp__badge--alerta {
  background: #fef3c7;
  color: #b45309;
}
.tarjeta-comp__badge--inactiva {
  background: #f1f5f9;
  color: #64748b;
}

.tarjeta-comp__grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1.5fr 1fr auto;
  align-items: center;
  gap: var(--espacio-md);
  padding-top: 1rem;
  border-top: 1px solid #f1f5f9;
}

.tarjeta-comp__col {
  display: flex;
  flex-direction: column;
}

.tarjeta-comp__col-etiqueta {
  font-size: 0.75rem;
  color: var(--color-texto-secundario);
  margin-bottom: 0.25rem;
}

.tarjeta-comp__col-dato {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-texto);
}

.tarjeta-comp__barra-wrap {
  height: 6px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
  margin-top: 0.25rem;
}

.tarjeta-comp__barra-progreso {
  height: 100%;
  background: #2563eb;
  border-radius: 999px;
  transition: width 0.3s ease;
}

.tarjeta-comp__aviso-empate {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #c2410c;
}

.tarjeta-comp__aviso-ok {
  font-size: 0.8125rem;
  color: #15803d;
  font-weight: 500;
}

.tarjeta-comp__vacia {
  padding: 0.75rem 0;
  border-top: 1px solid #f1f5f9;
}

.tarjeta-comp__vacia-texto {
  font-size: 0.8125rem;
  color: var(--color-texto-secundario);
  font-style: italic;
}

/* Criterio institucional */
.competencias-area__criterio-institucional {
  display: flex;
  gap: var(--espacio-md);
  padding: 1.125rem 1.25rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.competencias-area__criterio-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #eff6ff;
  color: #2563eb;
  flex-shrink: 0;
}

.competencias-area__criterio-cuerpo h4 {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: #1e293b;
}

.competencias-area__criterio-cuerpo p {
  margin: 0.375rem 0 0.625rem;
  font-size: 0.8125rem;
  color: #475569;
  line-height: 1.4;
}

.competencias-area__criterio-leyenda {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.75rem;
  color: #475569;
}

.competencias-area__criterio-leyenda li {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.punto {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.punto--azul { background: #2563eb; }
.punto--ambar { background: #d97706; }
.punto--gris { background: #94a3b8; }
</style>

