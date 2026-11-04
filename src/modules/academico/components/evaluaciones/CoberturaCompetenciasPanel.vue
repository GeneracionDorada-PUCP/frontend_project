<script setup lang="ts">
import { computed } from 'vue';
import { BadgeCheck, CircleAlert, CircleCheck } from '@lucide/vue';

import type { CoberturaCurso } from '../../types/EvaluacionesNotas';

interface Props {
  cobertura: CoberturaCurso;
}

const props = defineProps<Props>();

const porcentaje = computed(() =>
  props.cobertura.totalExigibles
    ? Math.round((props.cobertura.totalCubiertas * 100) / props.cobertura.totalExigibles)
    : 0,
);
const estado = computed(() => {
  const { estadoConfiguracion } = props.cobertura;
  if (estadoConfiguracion === 'NO_EVALUABLE') {
    return { texto: 'No evaluable por competencias', clase: 'neutro' };
  }
  if (estadoConfiguracion === 'INCOMPLETA') {
    return { texto: 'Configuración incompleta', clase: 'advertencia' };
  }
  return props.cobertura.todasLasCompetenciasCubiertas
    ? { texto: `Configurada · ${porcentaje.value}% de competencias cubiertas`, clase: 'exito' }
    : {
        texto: `Configurada · ${porcentaje.value}% de competencias cubiertas`,
        clase: 'advertencia',
      };
});
const tarjetas = computed(() =>
  props.cobertura.competenciasExigibles.map((competencia, indice) => {
    const hojas = props.cobertura.hojas.filter((hoja) => hoja.competenciaId === competencia.id);
    return { ...competencia, numero: indice + 1, hojas };
  }),
);
</script>

<template>
  <section class="cobertura academico-panel" aria-labelledby="titulo-cobertura">
    <header class="cobertura__cabecera">
      <span class="cobertura__icono"><BadgeCheck :size="20" aria-hidden="true" /></span>
      <div class="cobertura__titulos">
        <h3 id="titulo-cobertura">Cobertura de competencias</h3>
        <p>Competencias que exige el curso frente a las hojas evaluables de este periodo.</p>
      </div>
      <span class="cobertura__estado" :class="`cobertura__estado--${estado.clase}`">
        {{ estado.texto }}
      </span>
    </header>

    <ul v-if="cobertura.observaciones.length" class="cobertura__observaciones">
      <li v-for="observacion in cobertura.observaciones" :key="observacion">{{ observacion }}</li>
    </ul>

    <div v-if="tarjetas.length" class="cobertura__rejilla">
      <article v-for="tarjeta in tarjetas" :key="tarjeta.id" class="cobertura__tarjeta">
        <header>
          <span>Competencia {{ tarjeta.numero }}</span>
          <span
            class="cobertura__hojas"
            :class="{ 'cobertura__hojas--sin': !tarjeta.hojas.length }"
          >
            {{ tarjeta.hojas.length }} {{ tarjeta.hojas.length === 1 ? 'hoja' : 'hojas' }}
          </span>
        </header>
        <p class="cobertura__nombre">{{ tarjeta.nombre }}</p>
        <p v-if="tarjeta.hojas.length" class="cobertura__detalle cobertura__detalle--ok">
          <CircleCheck :size="15" aria-hidden="true" />
          Cubierta en {{ tarjeta.hojas.map((hoja) => hoja.titulo).join(', ') }}
        </p>
        <p v-else class="cobertura__detalle cobertura__detalle--falta">
          <CircleAlert :size="15" aria-hidden="true" />
          Sin entregables hoja en este periodo
        </p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.cobertura {
  display: grid;
  gap: var(--espacio-lg);
}
.cobertura__cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}
.cobertura__icono {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: var(--radio);
  background: var(--color-primario-suave);
  color: var(--color-primario);
}
.cobertura__titulos {
  flex: 1 1 240px;
  min-width: 0;
}
.cobertura__titulos h3 {
  margin: 0;
  font-size: 16px;
}
.cobertura__titulos p {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.cobertura__estado {
  padding: 4px 12px;
  border: 1px solid;
  border-radius: var(--radio-pildora);
  font-size: var(--texto-pequeno);
  font-weight: 600;
}
.cobertura__estado--exito {
  border-color: #bbf7d0;
  background: #f0fdf4;
  color: var(--color-exito-texto);
}
.cobertura__estado--advertencia {
  border-color: #fde68a;
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}
.cobertura__estado--neutro {
  border-color: var(--color-borde);
  background: #f1f5f9;
  color: var(--color-texto-secundario);
}
.cobertura__observaciones {
  margin: 0;
  padding-left: var(--espacio-xl);
  color: var(--color-advertencia-texto);
  font-size: var(--texto-secundario);
}
.cobertura__rejilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--espacio-md);
}
.cobertura__tarjeta {
  display: grid;
  align-content: start;
  gap: var(--espacio-sm);
  padding: var(--espacio-md) var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #f8fafc;
}
.cobertura__tarjeta header {
  display: flex;
  justify-content: space-between;
  gap: var(--espacio-sm);
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 700;
  text-transform: uppercase;
}
.cobertura__hojas {
  padding: 0 8px;
  border-radius: var(--radio-pildora);
  background: #f0fdf4;
  color: var(--color-exito-texto);
  text-transform: none;
}
.cobertura__hojas--sin {
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}
.cobertura__nombre {
  margin: 0;
  font-size: var(--texto-secundario);
  font-weight: 600;
}
.cobertura__detalle {
  display: flex;
  gap: var(--espacio-xs);
  margin: 0;
  font-size: var(--texto-pequeno);
}
.cobertura__detalle svg {
  flex: none;
  margin-top: 2px;
}
.cobertura__detalle--ok {
  color: var(--color-exito-texto);
}
.cobertura__detalle--falta {
  color: var(--color-advertencia-texto);
}
</style>
