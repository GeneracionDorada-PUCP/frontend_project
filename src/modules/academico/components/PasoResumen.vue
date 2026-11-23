<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowLeft, Check, Pencil } from '@lucide/vue';

import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import type { ConfiguracionEvaluacion } from '@/modules/academico/types/ConfiguracionEvaluacion';
import { ETIQUETA_CONDICION, ETIQUETA_NIVEL } from '@/modules/academico/utils/equivalencias';
import { useComponentesCurricularesStore } from '@/modules/estructura-escolar/stores/componentesCurricularesStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const emit = defineEmits<{ anterior: []; editarPaso: [numero: number]; finalizado: [] }>();
const props = defineProps<{ anioEscolarId: string }>();

const configStore = useConfiguracionAcademicaStore();
const componentesStore = useComponentesCurricularesStore();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const finalizada = ref(false);
const finalizando = ref(false);
const periodos = computed(() => {
  const borrador = configStore.borradoresPeriodosPorAnio[props.anioEscolarId];
  if (borrador) {
    return borrador.map((periodo) => ({ ...periodo, id: `borrador-${periodo.orden}` }));
  }
  return configStore.periodosPorAnio[props.anioEscolarId] ?? [];
});

const config = computed<ConfiguracionEvaluacion | null>(() => {
  const existente = configStore.configuracion;
  const borrador = configStore.borradoresRegimenPorAnio[props.anioEscolarId];
  if (!existente || !borrador) {
    return existente;
  }
  const equivalencias = (borrador.equivalencias ?? []).map((rango) => {
    const nivel = configStore.niveles.find((item) => item.id === rango.nivelLogroId);
    return {
      nivelLogroId: rango.nivelLogroId,
      nivel: nivel?.nombre ?? '',
      valorMinimo: rango.valorMinimo,
      valorMaximo: rango.valorMaximo,
      condicion: nivel?.condicion ?? 'DESAPROBADO',
    };
  });
  return {
    ...existente,
    configurada: true,
    tipoRegistro: borrador.tipoRegistro,
    equivalencias,
    notaMinimaAprobatoria:
      borrador.tipoRegistro === 'CUANTITATIVO'
        ? Math.min(
            ...equivalencias
              .filter((item) => item.condicion !== 'DESAPROBADO')
              .map((item) => item.valorMinimo),
          )
        : null,
  };
});
const anio = computed(() => configStore.anioSeleccionado?.anio);
const esCuantitativo = computed(() => config.value?.tipoRegistro === 'CUANTITATIVO');

const totalCompetencias = computed(() => {
  const ids = new Set<string>();
  for (const componente of componentesStore.componentes) {
    for (const competencia of componente.competencias) {
      ids.add(competencia.id);
    }
  }
  return ids.size;
});

const conArea = computed(
  () => componentesStore.componentes.filter((componente) => componente.areaCurricularId).length,
);

/** Lo que falta para poder finalizar; vacío significa que la configuración está completa. */
const pendientes = computed(() => {
  const lista: string[] = [];
  if (!config.value?.configurada) {
    lista.push('Guarde el régimen de calificación en el Paso 1.');
  }
  /* if (componentesStore.componentes.length === 0) {
    lista.push('Registre al menos un curso en el Paso 3.');
  } */
  if (periodos.value.length === 0) {
    lista.push('Configure los periodos académicos en el Paso 2.');
  }
  return lista;
});

async function handleFinalizar(): Promise<void> {
  if (finalizando.value) {
    return;
  }
  limpiarError();
  if (pendientes.value.length > 0 || !config.value?.tipoRegistro) {
    return;
  }
  finalizando.value = true;
  try {
    const regimenBorrador = configStore.borradoresRegimenPorAnio[props.anioEscolarId];
    const regimenFinal = regimenBorrador ?? {
      tipoRegistro: config.value.tipoRegistro,
      equivalencias: esCuantitativo.value
        ? config.value.equivalencias.map((e) => ({
            nivelLogroId: e.nivelLogroId,
            valorMinimo: e.valorMinimo,
            valorMaximo: e.valorMaximo,
          }))
        : undefined,
    };
    const periodosBorrador =
      configStore.borradoresPeriodosPorAnio[props.anioEscolarId] ??
      configStore.periodosPorAnio[props.anioEscolarId]?.map(({ orden, fechaInicio, fechaFin }) => ({
        orden,
        fechaInicio: fechaInicio.slice(0, 10),
        fechaFin: fechaFin.slice(0, 10),
      })) ??
      [];
    await configStore.guardarPeriodos(props.anioEscolarId, periodosBorrador);
    await configStore.guardarRegimen({
      tipoRegistro: regimenFinal.tipoRegistro,
      equivalencias:
        regimenFinal.tipoRegistro === 'CUANTITATIVO' ? regimenFinal.equivalencias : undefined,
      idStep: 4,
    });
    await componentesStore.recargarComponentes();
    finalizada.value = true;
    emit('finalizado');
  } catch (error) {
    manejarError(error);
  } finally {
    finalizando.value = false;
  }
}
</script>

<template>
  <section class="paso">
    <h2 class="paso__titulo">Paso 4: Resumen consolidado de la configuración académica</h2>
    <p class="paso__subtitulo">
      Revisa el régimen de calificación y los cursos cargados. Puedes modificar cualquier parámetro
      haciendo clic en "Editar".
    </p>

    <BaseAlerta
      v-if="pendientes.length > 0"
      tipo="advertencia"
      titulo="Aún falta completar la configuración"
    >
      <ul class="paso__detalles">
        <li v-for="pendiente in pendientes" :key="pendiente">{{ pendiente }}</li>
      </ul>
    </BaseAlerta>
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="paso__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>
    <BaseAlerta v-if="finalizada" tipo="exito" titulo="Configuración académica finalizada">
      La configuración quedó vinculada al año escolar {{ anio }} y todos los cursos fueron
      vinculados a los grados académicos.
    </BaseAlerta>

    <div class="tarjetas">
      <section class="tarjeta">
        <header class="tarjeta__cabecera">
          <h3 class="tarjeta__titulo">1. Régimen evaluativo y tabla de conversión</h3>
          <button type="button" class="tarjeta__editar" @click="emit('editarPaso', 1)">
            <Pencil class="tarjeta__icono" aria-hidden="true" /> Editar
          </button>
        </header>
        <dl class="datos">
          <div class="datos__fila">
            <dt>Régimen de calificación</dt>
            <dd v-if="config?.tipoRegistro">
              {{
                esCuantitativo
                  ? 'Cuantitativo vigesimal (0 a 20)'
                  : 'Cualitativo oficial (AD, A, B, C)'
              }}
            </dd>
            <dd v-else>Sin configurar</dd>
          </div>
          <div v-if="config?.tipoRegistro" class="datos__fila">
            <dt>Conversión oficial</dt>
            <dd>
              {{
                esCuantitativo
                  ? 'Unidireccional a cualitativo (AD, A, B, C)'
                  : 'Registro directo por niveles'
              }}
            </dd>
          </div>
          <div v-if="esCuantitativo && config?.notaMinimaAprobatoria !== null" class="datos__fila">
            <dt>Nota mínima aprobatoria</dt>
            <dd>{{ config?.notaMinimaAprobatoria?.toFixed(0) }}</dd>
          </div>
        </dl>
        <table v-if="esCuantitativo" class="mini">
          <thead>
            <tr>
              <th scope="col">Nivel</th>
              <th scope="col">Rango oficial</th>
              <th scope="col">Condición</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in config?.equivalencias" :key="fila.nivelLogroId">
              <td>{{ ETIQUETA_NIVEL[fila.nivel] ?? fila.nivel }}</td>
              <td>{{ Math.ceil(fila.valorMinimo) }} – {{ Math.floor(fila.valorMaximo) }}</td>
              <td>{{ ETIQUETA_CONDICION[fila.condicion] }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="tarjeta">
        <header class="tarjeta__cabecera">
          <h3 class="tarjeta__titulo">2. Estructura curricular cargada</h3>
          <button type="button" class="tarjeta__editar" @click="emit('editarPaso', 3)">
            <Pencil class="tarjeta__icono" aria-hidden="true" /> Editar
          </button>
        </header>
        <div class="totales">
          <p class="totales__item">
            <strong>{{ componentesStore.componentes.length }} cursos</strong>
            <span>{{ conArea }} con área curricular del MINEDU</span>
          </p>
          <p class="totales__item">
            <strong>{{ totalCompetencias }} competencias</strong>
            <span>Provenientes de las áreas asociadas</span>
          </p>
        </div>
        <table class="mini">
          <thead>
            <tr>
              <th scope="col">Curso</th>
              <th scope="col">Área curricular</th>
              <th scope="col">Horas semanales</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="componente in componentesStore.componentes" :key="componente.id">
              <td>{{ componente.nombre }} ({{ componente.codigo }})</td>
              <td>{{ componente.areaCurricular?.nombre ?? 'Sin área' }}</td>
              <td>{{ componente.horasSemanas ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>

    <section class="resumen-periodos">
      <h3>Periodos académicos</h3>
      <table>
        <thead>
          <tr>
            <th>Periodo académico</th>
            <th>Fecha inicio</th>
            <th>Fecha fin</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="periodo in periodos" :key="periodo.id">
            <td>
              {{
                (configStore.anioSeleccionado?.numPeriodos ?? 'BIMESTRE')
                  .toLowerCase()
                  .replace('bimestre', 'Bimestre')
                  .replace('trimestre', 'Trimestre')
                  .replace('semestre', 'Semestre')
              }}
              {{ periodo.orden }}
            </td>
            <td>
              {{
                new Date(`${periodo.fechaInicio.slice(0, 10)}T00:00:00`).toLocaleDateString('es-PE')
              }}
            </td>
            <td>
              {{
                new Date(`${periodo.fechaFin.slice(0, 10)}T00:00:00`).toLocaleDateString('es-PE')
              }}
            </td>
          </tr>
          <tr v-if="periodos.length === 0">
            <td colspan="3">No se configuraron periodos académicos.</td>
          </tr>
        </tbody>
      </table>
    </section>

    <div class="acciones">
      <BaseBoton variante="secundario" :icono="ArrowLeft" @click="emit('anterior')">
        Paso anterior: Configuración curricular
      </BaseBoton>
      <BaseBoton
        :icono="Check"
        :cargando="finalizando"
        :deshabilitado="pendientes.length > 0 || finalizando"
        @click="handleFinalizar"
      >
        Finalizar configuración académica
      </BaseBoton>
    </div>
  </section>
</template>

<style scoped>
.paso {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.paso__titulo {
  margin: 0;
  font-size: var(--fuente-titulo-2);
}

.paso__subtitulo {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}

.paso__detalles {
  margin: 0;
  padding-left: var(--espacio-lg);
}

.resumen-periodos {
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.resumen-periodos h3 {
  margin: 0 0 var(--espacio-md);
  font-size: var(--fuente-titulo-3);
}
.resumen-periodos table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--fuente-secundario);
}
.resumen-periodos th,
.resumen-periodos td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-borde);
}
.resumen-periodos thead {
  background: var(--color-fondo);
}

.tarjetas {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--espacio-lg);
}

.tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}

.tarjeta__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tarjeta__titulo {
  margin: 0;
  font-size: var(--fuente-titulo-3);
}

.tarjeta__editar {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: none;
  color: var(--color-primario);
  font-family: inherit;
  font-size: var(--fuente-secundario);
  cursor: pointer;
}

.tarjeta__icono {
  width: 14px;
  height: 14px;
}

.datos {
  margin: 0;
}

.datos__fila {
  display: flex;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-sm) 0;
  border-bottom: 1px solid var(--color-borde);
  font-size: var(--fuente-secundario);
  margin-top: 10px;
}

.datos__fila dt {
  color: var(--color-texto-secundario);
}

.datos__fila dd {
  margin: 0;
  font-weight: var(--peso-enfasis);
  text-align: right;
}

.totales {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--espacio-md);
}

.totales__item {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.totales__item strong {
  color: var(--color-primario);
  font-size: var(--fuente-titulo-3);
}

.mini {
  width: 100%;
  max-height: 260px;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
}

.mini th,
.mini td {
  padding: var(--espacio-sm);
  border-top: 1px solid var(--color-borde);
  text-align: left;
}

.acciones {
  display: flex;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding-top: var(--espacio-md);
}

@media (max-width: 900px) {
  .tarjetas {
    grid-template-columns: 1fr;
  }
}
</style>
