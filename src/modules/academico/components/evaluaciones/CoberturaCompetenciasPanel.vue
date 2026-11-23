<script setup lang="ts">
import { computed, ref } from 'vue';
import { BadgeCheck, ChevronDown, CircleAlert, CircleCheck } from '@lucide/vue';

import type { CoberturaCurso } from '../../types/EvaluacionesNotas';

interface Props {
  cobertura: CoberturaCurso;
}

const props = defineProps<Props>();
const abierto = ref(false);

const porcentaje = computed(() =>
  props.cobertura.totalExigibles
    ? Math.round((props.cobertura.totalCubiertas * 100) / props.cobertura.totalExigibles)
    : 0,
);

const estado = computed(() => {
  const { estadoConfiguracion } = props.cobertura;
  if (estadoConfiguracion === 'NO_EVALUABLE') {
    return { texto: 'NO EVALUABLE POR COMPETENCIAS', clase: 'neutro' };
  }
  if (estadoConfiguracion === 'INCOMPLETA') {
    return { texto: 'CONFIGURACIÓN INCOMPLETA', clase: 'advertencia' };
  }
  return props.cobertura.todasLasCompetenciasCubiertas
    ? { texto: `CONFIGURADA · ${porcentaje.value}% de competencias cubiertas`, clase: 'exito' }
    : {
        texto: `CONFIGURADA · ${porcentaje.value}% de competencias cubiertas`,
        clase: 'advertencia',
      };
});

const tarjetas = computed(() =>
  props.cobertura.competenciasExigibles.map((competencia, indice) => {
    const hojas = props.cobertura.hojas.filter(
      (hoja) =>
        hoja.competenciaId === competencia.id && (!hoja.estado || hoja.estado !== 'BORRADOR'),
    );
    return { ...competencia, numero: indice + 1, hojas };
  }),
);

function formatearHojas(hojas: { titulo: string }[]): string {
  const titulos = hojas.map((h) => h.titulo);
  if (titulos.length === 0) {
    return '';
  }
  if (titulos.length === 1) {
    return titulos[0] ?? '';
  }
  if (titulos.length === 2) {
    return `${titulos[0]} y ${titulos[1]}`;
  }
  return `${titulos.slice(0, -1).join(', ')} y ${titulos[titulos.length - 1]}`;
}
</script>

<template>
  <section class="cobertura academico-panel" aria-labelledby="titulo-cobertura">
    <button
      class="cobertura__disparador"
      type="button"
      :aria-expanded="abierto"
      aria-controls="contenido-cobertura"
      @click="abierto = !abierto"
    >
      <span class="cobertura__cabecera">
      <span class="cobertura__icono"><BadgeCheck :size="22" aria-hidden="true" /></span>
      <span class="cobertura__titulos">
        <span id="titulo-cobertura" class="cobertura__titulo">Panel de Cobertura Curricular de Competencias</span>
        <span class="cobertura__subtitulo">Validación de instrumentos frente al Currículo Nacional (CNEB)</span>
      </span>
      <span class="cobertura__estado" :class="`cobertura__estado--${estado.clase}`">
        <span class="cobertura__estado-punto" aria-hidden="true" />
        {{ estado.texto }}
      </span>
        <ChevronDown
          class="cobertura__flecha"
          :class="{ 'cobertura__flecha--abierta': abierto }"
          :size="20"
          aria-hidden="true"
        />
      </span>
    </button>

    <div v-show="abierto" id="contenido-cobertura" class="cobertura__contenido">

    <ul v-if="cobertura.observaciones.length" class="cobertura__observaciones">
      <li v-for="observacion in cobertura.observaciones" :key="observacion">{{ observacion }}</li>
    </ul>

    <div v-if="tarjetas.length" class="cobertura__rejilla">
      <article v-for="tarjeta in tarjetas" :key="tarjeta.id" class="cobertura__tarjeta">
        <header>
          <span>COMPETENCIA {{ tarjeta.numero }}</span>
          <span
            class="cobertura__hojas"
            :class="{ 'cobertura__hojas--sin': !tarjeta.hojas.length }"
          >
            {{ tarjeta.hojas.length }}
            {{ tarjeta.hojas.length === 1 ? 'hoja terminal' : 'hojas terminales' }}
          </span>
        </header>
        <p class="cobertura__nombre">{{ tarjeta.nombre }}</p>
        <p v-if="tarjeta.hojas.length" class="cobertura__detalle cobertura__detalle--ok">
          <CircleCheck :size="16" aria-hidden="true" />
          <span>Cubierta en {{ formatearHojas(tarjeta.hojas) }}</span>
        </p>
        <p v-else class="cobertura__detalle cobertura__detalle--falta">
          <CircleAlert :size="16" aria-hidden="true" />
          <span>Sin entregables hoja en este periodo</span>
        </p>
      </article>
    </div>
    </div>
  </section>
</template>

<style scoped>
.cobertura {
  display: grid;
  gap: var(--espaciado-lg);
}

.cobertura__disparador {
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.cobertura__disparador:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 4px;
  border-radius: var(--radio-sm);
}

.cobertura__contenido {
  display: grid;
  gap: var(--espaciado-lg);
}

.cobertura__cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espaciado-md);
}

.cobertura__flecha {
  flex-shrink: 0;
  color: var(--color-texto-secundario);
  transition: transform var(--transicion-hover) ease;
}

.cobertura__flecha--abierta {
  transform: rotate(180deg);
}

.cobertura__icono {
  display: grid;
  place-items: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  border-radius: var(--radio-sm);
  background: var(--color-primario-10);
  color: var(--color-primario);
  flex-shrink: 0;
}

.cobertura__titulos {
  flex: 1 1 260px;
  min-width: 0;
}

.cobertura__titulos h3 {
  margin: 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.cobertura__titulo,
.cobertura__subtitulo {
  display: block;
}

.cobertura__titulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.cobertura__subtitulo {
  margin-top: 2px;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}

.cobertura__titulos p {
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}

.cobertura__estado {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}

.cobertura__estado-punto {
  display: none;
}

.cobertura__estado--exito {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}

.cobertura__estado--advertencia {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.cobertura__estado--neutro {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}

.cobertura__observaciones {
  margin: 0;
  padding-left: var(--espaciado-xl);
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-secundario);
}

.cobertura__rejilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: var(--espaciado-md);
}

.cobertura__tarjeta {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-fondo);
}

.cobertura__tarjeta header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--espaciado-sm);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}

.cobertura__hojas {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}

.cobertura__hojas--sin {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.cobertura__nombre {
  margin: var(--espaciado-xs) 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  line-height: 1.35;
}

.cobertura__detalle {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
  margin: 0;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}

.cobertura__detalle svg {
  flex-shrink: 0;
}

.cobertura__detalle--ok {
  color: var(--color-texto);
}

.cobertura__detalle--ok svg {
  color: var(--color-exito);
}

.cobertura__detalle--falta {
  color: var(--color-advertencia-texto);
}

.cobertura__detalle--falta svg {
  color: var(--color-advertencia);
}
</style>
