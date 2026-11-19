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
  gap: var(--espacio-lg);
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
  outline: 3px solid var(--color-primario-suave);
  outline-offset: 4px;
  border-radius: var(--radio);
}

.cobertura__contenido {
  display: grid;
  gap: var(--espacio-lg);
}

.cobertura__cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}

.cobertura__flecha {
  flex-shrink: 0;
  color: var(--color-texto-secundario);
  transition: transform 160ms ease;
}

.cobertura__flecha--abierta {
  transform: rotate(180deg);
}

.cobertura__icono {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radio);
  background: var(--color-primario-suave);
  color: var(--color-primario);
  flex-shrink: 0;
}

.cobertura__titulos {
  flex: 1 1 260px;
  min-width: 0;
}

.cobertura__titulos h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #1e293b;
}

.cobertura__titulo,
.cobertura__subtitulo {
  display: block;
}

.cobertura__titulo {
  font-size: 17px;
  font-weight: 700;
  color: #1e293b;
}

.cobertura__subtitulo {
  margin-top: 2px;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeño);
}

.cobertura__titulos p {
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.cobertura__estado {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border: 1px solid;
  border-radius: var(--radio-pildora);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.cobertura__estado-punto {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.cobertura__estado--exito {
  border-color: #86efac;
  background: #dcfce7;
  color: #15803d;
}

.cobertura__estado--exito .cobertura__estado-punto {
  background: #16a34a;
}

.cobertura__estado--advertencia {
  border-color: #fde68a;
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}

.cobertura__estado--advertencia .cobertura__estado-punto {
  background: #d97706;
}

.cobertura__estado--neutro {
  border-color: var(--color-borde);
  background: #f1f5f9;
  color: var(--color-texto-secundario);
}

.cobertura__estado--neutro .cobertura__estado-punto {
  background: #64748b;
}

.cobertura__observaciones {
  margin: 0;
  padding-left: var(--espacio-xl);
  color: var(--color-advertencia-texto);
  font-size: var(--texto-secundario);
}

.cobertura__rejilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: var(--espacio-md);
}

.cobertura__tarjeta {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--espacio-sm);
  padding: var(--espacio-md) var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #f8fafc;
}

.cobertura__tarjeta header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--espacio-sm);
  color: var(--color-primario);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.cobertura__hojas {
  padding: 2px 10px;
  border: 1px solid #86efac;
  border-radius: var(--radio-pildora);
  background: #f0fdf4;
  color: #16a34a;
  font-size: 11px;
  font-weight: 600;
  text-transform: none;
}

.cobertura__hojas--sin {
  border-color: #fde68a;
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}

.cobertura__nombre {
  margin: 4px 0;
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.35;
}

.cobertura__detalle {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
}

.cobertura__detalle svg {
  flex-shrink: 0;
}

.cobertura__detalle--ok {
  color: #1e293b;
}

.cobertura__detalle--ok svg {
  color: #16a34a;
}

.cobertura__detalle--falta {
  color: var(--color-advertencia-texto);
}

.cobertura__detalle--falta svg {
  color: #d97706;
}
</style>
