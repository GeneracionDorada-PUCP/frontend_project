<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Check, Plus } from '@lucide/vue';

import type {
  AreaCurricular,
  Competencia,
  CreateCompetenciaDto,
  UpdateCompetenciaDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';
import type { Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';

interface Props {
  area: AreaCurricular | null;
  competencia?: Competencia | null;
  guardando?: boolean;
  grados?: Grado[];
}

const props = withDefaults(defineProps<Props>(), {
  competencia: null,
  guardando: false,
  grados: () => [],
});

const abierto = defineModel<boolean>('abierto', { default: false });

const emit = defineEmits<{
  guardar: [datos: { areaCurricularId: string; dto: CreateCompetenciaDto | UpdateCompetenciaDto; id?: string }];
  cerrar: [];
}>();

const LIMITE_NOMBRE = 255;
const LIMITE_CICLO = 30;

const idCiclo = useId();
const idDescripcion = useId();

const nombre = ref('');
const ciclo = ref('Todos los grados');
const descripcion = ref('');
const intentoGuardar = ref(false);

const esEdicion = computed(() => props.competencia !== null);

const opcionesGrados = computed(() => {
  if (props.grados && props.grados.length > 0) {
    return props.grados.filter((g) => g.vigente !== false);
  }
  return [
    { id: '1', nombre: '1ro de Secundaria' },
    { id: '2', nombre: '2do de Secundaria' },
    { id: '3', nombre: '3ro de Secundaria' },
    { id: '4', nombre: '4to de Secundaria' },
    { id: '5', nombre: '5to de Secundaria' },
  ];
});

function limpiar(): void {
  nombre.value = '';
  ciclo.value = 'Todos los grados';
  descripcion.value = '';
  intentoGuardar.value = false;
}

watch(
  () => props.competencia,
  (comp) => {
    if (comp) {
      nombre.value = comp.nombre;
      ciclo.value = comp.ciclo || 'Todos los grados';
      descripcion.value = comp.descripcion ?? '';
    } else {
      limpiar();
    }
  },
  { immediate: true },
);

watch(
  abierto,
  (estaAbierto) => {
    if (!estaAbierto) {
      intentoGuardar.value = false;
    }
  },
);

const errorNombre = computed(() => {
  const texto = nombre.value.trim();
  if (texto === '') {
    return 'El nombre de la competencia es obligatorio.';
  }
  if (texto.length > LIMITE_NOMBRE) {
    return `El nombre no puede superar los ${LIMITE_NOMBRE} caracteres.`;
  }
  return '';
});

const errorCiclo = computed(() => {
  const texto = ciclo.value.trim();
  if (texto === '') {
    return 'El ciclo es obligatorio.';
  }
  if (texto.length > LIMITE_CICLO) {
    return `El ciclo no puede superar los ${LIMITE_CICLO} caracteres.`;
  }
  return '';
});

const formularioValido = computed(() => !errorNombre.value && !errorCiclo.value);

function handleCerrar(): void {
  abierto.value = false;
  emit('cerrar');
}

function handleGuardar(): void {
  intentoGuardar.value = true;
  if (!formularioValido.value || !props.area) {
    return;
  }

  const dto: CreateCompetenciaDto = {
    areaCurricularId: props.area.id,
    nombre: nombre.value.trim(),
    ciclo: ciclo.value.trim(),
    descripcion: descripcion.value.trim() || undefined,
  };

  emit('guardar', {
    areaCurricularId: props.area.id,
    dto,
    id: props.competencia?.id,
  });

  abierto.value = false;
}
</script>

<template>
  <BaseModal
    v-model="abierto"
    :titulo="esEdicion ? 'Editar competencia' : 'Nueva competencia'"
    @cerrar="handleCerrar"
  >
    <div class="modal-competencia">
      <p v-if="area" class="modal-competencia__area">
        Área curricular: <strong>{{ area.nombre }}</strong>
      </p>

      <form class="modal-competencia__form" novalidate @submit.prevent="handleGuardar">
        <BaseInput
          v-model="nombre"
          etiqueta="Nombre de la competencia"
          obligatorio
          placeholder="Ej.: Resuelve problemas de cantidad"
          :error="intentoGuardar ? errorNombre : undefined"
          :maxlength="LIMITE_NOMBRE"
          :deshabilitado="guardando"
          autocomplete="off"
        />

        <BaseCampo
          :id-control="idCiclo"
          etiqueta="Grado o ciclo formativo"
          obligatorio
          ayuda="Grado específico o ciclo educativo al que aplica la competencia (por ejemplo, 5to de Secundaria o Todos los grados)."
          :error="intentoGuardar ? errorCiclo : undefined"
        >
          <select
            :id="idCiclo"
            v-model="ciclo"
            class="modal-competencia__select"
            :disabled="guardando"
          >
            <optgroup label="Grados específicos">
              <option value="Todos los grados">Todos los grados (1.° a 5.° de Secundaria)</option>
              <option
                v-for="g in opcionesGrados"
                :key="g.id"
                :value="g.nombre"
              >
                {{ g.nombre }}
              </option>
            </optgroup>
            <optgroup label="Ciclos educativos">
              <option value="VI">Ciclo VI (1.° y 2.° de Secundaria)</option>
              <option value="VII">Ciclo VII (3.°, 4.° y 5.° de Secundaria)</option>
              <option value="V">Ciclo V</option>
            </optgroup>
          </select>
        </BaseCampo>

        <BaseCampo
          :id-control="idDescripcion"
          etiqueta="Descripción"
          ayuda="Descripción de las capacidades y estándares de aprendizaje (opcional)."
        >
          <textarea
            :id="idDescripcion"
            v-model="descripcion"
            class="modal-competencia__textarea"
            rows="3"
            placeholder="Describe las capacidades y desempeños esperados..."
            :disabled="guardando"
          ></textarea>
        </BaseCampo>
      </form>
    </div>

    <template #pie>
      <div class="modal-competencia__pie">
        <BaseBoton
          tipo="button"
          variante="secundario"
          :deshabilitado="guardando"
          @click="handleCerrar"
        >
          Cancelar
        </BaseBoton>
        <BaseBoton
          tipo="button"
          variante="primario"
          :icono="esEdicion ? Check : Plus"
          :deshabilitado="guardando"
          @click="handleGuardar"
        >
          {{ esEdicion ? 'Actualizar competencia' : 'Registrar competencia' }}
        </BaseBoton>
      </div>
    </template>
  </BaseModal>
</template>

<style scoped>
.modal-competencia {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.modal-competencia__area {
  margin: 0;
  padding: var(--espacio-sm) var(--espacio-md);
  border-radius: var(--radio);
  background-color: var(--color-primario-suave);
  color: var(--color-primario);
  font-size: var(--texto-secundario);
}

.modal-competencia__form {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.modal-competencia__select {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
  font: inherit;
  font-size: var(--texto-normal);
}

.modal-competencia__select:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.modal-competencia__textarea {
  width: 100%;
  min-height: 75px;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  color: var(--color-texto);
  background: var(--color-superficie);
  font: inherit;
  font-size: var(--texto-normal);
  resize: vertical;
}

.modal-competencia__textarea:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.modal-competencia__pie {
  display: flex;
  justify-content: flex-end;
  gap: var(--espacio-md);
  width: 100%;
}
</style>
