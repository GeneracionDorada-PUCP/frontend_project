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
    (acc, c) => acc + (c.trabajadaEnBimestre ? (c.estudiantesValidados + c.exonerados) : 0),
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
                Resultados: {{ c.estudiantesValidados + c.exonerados }}/{{ c.totalEstudiantes }} estudiantes
              </small>
              <div class="tarjeta-comp__barra-wrap" aria-hidden="true">
                <div
                  class="tarjeta-comp__barra-progreso"
                  :style="{
                    width: `${c.totalEstudiantes ? Math.round(((c.estudiantesValidados + c.exonerados) * 100) / c.totalEstudiantes) : 0}%`,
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
  gap: var(--espaciado-lg);
}

.competencias-area__metricas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-md);
}

.competencias-area__tarjeta-metrica {
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg) var(--espaciado-xl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.competencias-area__metrica-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  border-radius: var(--radio-md);
  flex-shrink: 0;
}
.competencias-area__metrica-icono--primario {
  background: var(--color-primario-10);
  color: var(--color-primario);
}
.competencias-area__metrica-icono--info {
  background: var(--color-exito-10);
  color: var(--color-exito);
}
.competencias-area__metrica-icono--exito {
  background: var(--color-info-10);
  color: var(--color-info);
}
.competencias-area__metrica-icono--alerta {
  background: var(--color-advertencia-10);
  color: var(--color-advertencia-texto);
}
.competencias-area__metrica-icono--neutro {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
}

.competencias-area__metrica-cuerpo {
  display: flex;
  flex-direction: column;
}

.competencias-area__metrica-etiqueta {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-medio);
}

.competencias-area__metrica-valor {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  line-height: 1.3;
}

.competencias-area__porcentaje-avance {
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  font-weight: var(--peso-enfasis);
  margin-left: var(--espaciado-xs);
}

.competencias-area__metrica-sub {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.competencias-area__listado {
  display: grid;
  gap: var(--espaciado-md);
}

.competencias-area__cabecera-listado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
}

.competencias-area__titulo-seccion {
  margin: 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.competencias-area__bajada-seccion {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.competencias-area__tarjetas {
  display: grid;
  gap: var(--espaciado-md);
}

.tarjeta-comp {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: var(--espaciado-xl);
  box-shadow: var(--sombra-sm);
  transition: box-shadow var(--transicion-hover) ease, border-color var(--transicion-hover) ease;
}

.tarjeta-comp:hover {
  border-color: var(--color-borde-campo);
  box-shadow: var(--sombra-md);
}

.tarjeta-comp--inactiva {
  background: var(--color-fondo);
  opacity: 0.85;
}

.tarjeta-comp__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--espaciado-md);
  margin-bottom: var(--espaciado-lg);
}

.tarjeta-comp__titulo-box {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
}

.tarjeta-comp__codigo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-md);
  background: var(--color-primario-10);
  color: var(--color-primario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  flex-shrink: 0;
}

.tarjeta-comp__nombre {
  margin: 0;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  line-height: 1.35;
}

.tarjeta-comp__descripcion {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.tarjeta-comp__badge {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}
.tarjeta-comp__badge--exito {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}
.tarjeta-comp__badge--info {
  background: var(--color-info-15);
  color: var(--color-info);
}
.tarjeta-comp__badge--alerta {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}
.tarjeta-comp__badge--inactiva {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}

.tarjeta-comp__grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1.5fr 1fr auto;
  align-items: center;
  gap: var(--espaciado-md);
  padding-top: var(--espaciado-lg);
  border-top: 1px solid var(--color-borde);
}

.tarjeta-comp__col {
  display: flex;
  flex-direction: column;
}

.tarjeta-comp__col-etiqueta {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  margin-bottom: var(--espaciado-xs);
}

.tarjeta-comp__col-dato {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.tarjeta-comp__barra-wrap {
  height: 6px;
  background: var(--color-borde);
  border-radius: var(--radio-pill);
  overflow: hidden;
  margin-top: var(--espaciado-xs);
}

.tarjeta-comp__barra-progreso {
  height: 100%;
  background: var(--color-primario);
  border-radius: var(--radio-pill);
  transition: width var(--transicion-entrada) ease;
}

.tarjeta-comp__aviso-empate {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-advertencia-texto);
}

.tarjeta-comp__aviso-ok {
  font-size: var(--fuente-pequeno);
  color: var(--color-exito);
  font-weight: var(--peso-medio);
}

.tarjeta-comp__vacia {
  padding: var(--espaciado-md) 0;
  border-top: 1px solid var(--color-borde);
}

.tarjeta-comp__vacia-texto {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-style: italic;
}

/* Criterio institucional */
.competencias-area__criterio-institucional {
  display: flex;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg) var(--espaciado-xl);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}

.competencias-area__criterio-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-md);
  background: var(--color-primario-10);
  color: var(--color-primario);
  flex-shrink: 0;
}

.competencias-area__criterio-cuerpo h4 {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.competencias-area__criterio-cuerpo p {
  margin: var(--espaciado-xs) 0 var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.competencias-area__criterio-leyenda {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.competencias-area__criterio-leyenda li {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
}

.punto {
  width: var(--espaciado-sm);
  height: var(--espaciado-sm);
  border-radius: var(--radio-circulo);
  display: inline-block;
}
.punto--azul { background: var(--color-primario); }
.punto--ambar { background: var(--color-advertencia); }
.punto--gris { background: var(--color-deshabilitado-texto); }
</style>

