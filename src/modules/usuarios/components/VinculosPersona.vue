<script setup lang="ts">
import { Plus } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';

import {
  elegirPrincipal,
  motivoDeBloqueoAlQuitar,
  vinculoVacio,
  type ErrorVinculo,
  type TipoVinculo,
  type Vinculo,
} from '../utils/vinculos';
import VinculoRenglon from './VinculoRenglon.vue';

const props = defineProps<{
  tipo: TipoVinculo;
  /** Problemas de la lista; solo se muestran cuando `mostrarErrores` es verdadero. */
  errores: ErrorVinculo[];
  mostrarErrores: boolean;
  deshabilitado?: boolean;
  /** Si el apoderado ya tenía estudiantes guardados: entonces no puede quedarse sin el último. */
  teniaEstudiantes?: boolean;
}>();

const vinculos = defineModel<Vinculo[]>('vinculos', { required: true });

const esApoderado = props.tipo === 'apoderados';
const ETIQUETA_AGREGAR = esApoderado ? 'Agregar apoderado' : 'Agregar estudiante';

/** Mensaje de la lista entera, por ejemplo «Debe asociar al menos un apoderado». */
function mensajeGeneral(): string | undefined {
  return props.mostrarErrores ? props.errores.find((e) => e.indice === -1)?.mensaje : undefined;
}

function agregar(): void {
  const nuevo = vinculoVacio('EXISTENTE');
  // El primer apoderado queda como principal por defecto; el responsable puede cambiarlo
  nuevo.principal = esApoderado && vinculos.value.length === 0;
  vinculos.value = [...vinculos.value, nuevo];
}

/** Por qué «Quitar» no está disponible en el renglón, o null si lo está. */
function bloqueoDe(indice: number): string | null {
  return motivoDeBloqueoAlQuitar(
    props.tipo,
    vinculos.value,
    indice,
    props.teniaEstudiantes ?? false,
  );
}

function quitar(indice: number): void {
  if (bloqueoDe(indice)) {
    return;
  }
  const quedan = vinculos.value.filter((_, i) => i !== indice);
  const habiaPrincipal = vinculos.value[indice]?.principal ?? false;
  // Si se quita al principal, el primero que queda lo hereda para no dejar la lista sin principal
  vinculos.value =
    esApoderado && habiaPrincipal && quedan.length > 0 ? elegirPrincipal(quedan, 0) : quedan;
}

function actualizar(indice: number, valor: Vinculo): void {
  vinculos.value = vinculos.value.map((v, i) => (i === indice ? valor : v));
}

function marcarPrincipal(indice: number): void {
  vinculos.value = elegirPrincipal(vinculos.value, indice);
}

function erroresDe(indice: number): ErrorVinculo[] {
  return props.errores.filter((e) => e.indice === indice);
}
</script>

<template>
  <div class="vinculos">
    <VinculoRenglon
      v-for="(vinculo, indice) in vinculos"
      :key="vinculo.clave"
      :model-value="vinculo"
      :tipo="tipo"
      :indice="indice"
      :errores="erroresDe(indice)"
      :mostrar-errores="mostrarErrores"
      :deshabilitado="deshabilitado"
      :bloqueo-quitar="bloqueoDe(indice)"
      @update:model-value="actualizar(indice, $event)"
      @quitar="quitar(indice)"
      @principal="marcarPrincipal(indice)"
    />
    <p v-if="mensajeGeneral()" class="vinculos__error" role="alert">{{ mensajeGeneral() }}</p>
    <div class="vinculos__acciones">
      <BaseBoton
        variante="secundario"
        :icono="Plus"
        :deshabilitado="deshabilitado"
        @click="agregar"
      >
        {{ ETIQUETA_AGREGAR }}
      </BaseBoton>
    </div>
  </div>
</template>

<style scoped>
.vinculos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.vinculos__error {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-error);
}

.vinculos__acciones {
  display: flex;
}
</style>
