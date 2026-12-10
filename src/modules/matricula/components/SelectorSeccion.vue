<script setup lang="ts">
/**
 * @author Equipo Administración
 * @date 2026-11-27
 * @description Elección de la sección de un estudiante con la ocupación de cada aula (matriculados,
 * aforo y vacantes). La sección la elige el encargado: no hay asignación automática.
 */
import { useId } from 'vue';

import type { SeccionVacantes } from '@/modules/matricula/types/Matricula';

interface Props {
  secciones: SeccionVacantes[];
  deshabilitado?: boolean;
  error?: string;
}

const props = withDefaults(defineProps<Props>(), { deshabilitado: false, error: undefined });
const seccionId = defineModel<string>({ default: '' });

const nombreGrupo = useId();

/** Porcentaje de ocupación del aula, para la barra. */
function ocupacion(seccion: SeccionVacantes): number {
  return seccion.aforo > 0
    ? Math.min(100, Math.round((seccion.matriculados * 100) / seccion.aforo))
    : 100;
}

function nivelOcupacion(seccion: SeccionVacantes): 'baja' | 'media' | 'alta' {
  const porcentaje = ocupacion(seccion);
  if (porcentaje >= 90) {
    return 'alta';
  }
  return porcentaje >= 70 ? 'media' : 'baja';
}
</script>

<template>
  <div class="selector-seccion">
    <p v-if="props.secciones.length === 0" class="selector-seccion__vacio">
      El grado no tiene secciones abiertas en este año escolar.
    </p>
    <div
      v-else
      role="radiogroup"
      aria-label="Sección del estudiante"
      class="selector-seccion__lista"
      :aria-invalid="error ? 'true' : undefined"
    >
      <label
        v-for="seccion in secciones"
        :key="seccion.id"
        class="selector-seccion__opcion"
        :class="{
          'selector-seccion__opcion--elegida': seccionId === seccion.id,
          'selector-seccion__opcion--llena': seccion.vacantes === 0,
        }"
      >
        <input
          v-model="seccionId"
          type="radio"
          :name="nombreGrupo"
          :value="seccion.id"
          :disabled="deshabilitado || seccion.vacantes === 0"
          class="selector-seccion__radio"
        />
        <span class="selector-seccion__cabecera">
          <strong>Sección {{ seccion.nombre }}</strong>
          <span class="selector-seccion__vacantes">
            {{
              seccion.vacantes === 0
                ? 'Sin vacantes'
                : `${seccion.vacantes} vacante${seccion.vacantes === 1 ? '' : 's'}`
            }}
          </span>
        </span>
        <span
          class="selector-seccion__barra"
          role="presentation"
          :data-nivel="nivelOcupacion(seccion)"
        >
          <span class="selector-seccion__relleno" :style="{ width: `${ocupacion(seccion)}%` }" />
        </span>
        <span class="selector-seccion__detalle">
          {{ seccion.matriculados }} de {{ seccion.aforo }} ocupados ({{ ocupacion(seccion) }} %)
        </span>
      </label>
    </div>
    <p v-if="error" class="selector-seccion__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.selector-seccion__lista {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
  gap: var(--espaciado-sm);
}

.selector-seccion__opcion {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-sm) var(--espaciado-md);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition: border-color var(--transicion-foco) ease-out;
}

.selector-seccion__opcion:hover {
  border-color: var(--color-primario);
}

.selector-seccion__opcion--elegida {
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.selector-seccion__opcion--llena {
  cursor: not-allowed;
  opacity: 0.6;
}

.selector-seccion__opcion:focus-within {
  box-shadow: var(--anillo-foco);
}

.selector-seccion__radio {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.selector-seccion__cabecera {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: baseline;
  justify-content: space-between;
}

.selector-seccion__vacantes,
.selector-seccion__detalle {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.selector-seccion__barra {
  display: block;
  height: 6px;
  overflow: hidden;
  background-color: var(--color-superficie-neutra);
  border-radius: 999px;
}

.selector-seccion__relleno {
  display: block;
  height: 100%;
  background-color: var(--color-exito);
}

.selector-seccion__barra[data-nivel='media'] .selector-seccion__relleno {
  background-color: var(--color-advertencia);
}

.selector-seccion__barra[data-nivel='alta'] .selector-seccion__relleno {
  background-color: var(--color-error);
}

.selector-seccion__vacio {
  color: var(--color-texto-secundario);
}

.selector-seccion__error {
  margin-top: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
}
</style>
