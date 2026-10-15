<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Check, RefreshCw } from '@lucide/vue';

import type {
  ComponenteCurricular,
  CreateComponenteCurricularDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';
import type { AreaCurricular, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';

interface Props {
  grados: Grado[];
  areas: AreaCurricular[];
  /** Componente que se edita; si es `null`, el formulario registra uno nuevo. */
  componente?: ComponenteCurricular | null;
  guardando?: boolean;
}

const props = withDefaults(defineProps<Props>(), { componente: null, guardando: false });

const emit = defineEmits<{
  guardar: [dto: CreateComponenteCurricularDto];
  cancelarEdicion: [];
}>();

// Mismas reglas que el DTO del backend (CreateComponenteCurricularDto).
const MAXIMO_NOMBRE = 100;
const MAXIMO_CODIGO = 30;
const PATRON_CODIGO = /^[A-Za-z0-9_-]+$/;

const idArea = useId();
const idGrados = useId();
const idDescripcion = useId();

const nombre = ref('');
const codigo = ref('');
const descripcion = ref('');
const areaCurricularId = ref('');
const gradoIds = ref<string[]>([]);
const intentoGuardar = ref(false);

const esEdicion = computed(() => props.componente !== null);

function limpiar(): void {
  nombre.value = '';
  codigo.value = '';
  descripcion.value = '';
  areaCurricularId.value = '';
  gradoIds.value = [];
  intentoGuardar.value = false;
}

// Al elegir un componente para editar, el formulario toma sus datos.
watch(
  () => props.componente,
  (componente) => {
    if (componente === null) {
      limpiar();
      return;
    }
    nombre.value = componente.nombre;
    codigo.value = componente.codigo;
    descripcion.value = componente.descripcion ?? '';
    areaCurricularId.value = componente.areaCurricularId ?? '';
    gradoIds.value = componente.grados.map((grado) => grado.id);
    intentoGuardar.value = false;
  },
  { immediate: true },
);

const errorNombre = computed(() => {
  const texto = nombre.value.trim();
  if (texto === '') {
    return 'El nombre es obligatorio';
  }
  return texto.length > MAXIMO_NOMBRE ? `El nombre no puede exceder los ${MAXIMO_NOMBRE} caracteres` : '';
});

const errorCodigo = computed(() => {
  const texto = codigo.value.trim();
  if (texto === '') {
    return 'El código interno es obligatorio';
  }
  if (texto.length > MAXIMO_CODIGO) {
    return `El código no puede exceder los ${MAXIMO_CODIGO} caracteres`;
  }
  return PATRON_CODIGO.test(texto)
    ? ''
    : 'Use solo letras, números, guion (-) y guion bajo (_)';
});

const errorGrados = computed(() =>
  gradoIds.value.length === 0 ? 'Seleccione al menos un grado' : '',
);

const todosSeleccionados = computed(
  () => props.grados.length > 0 && gradoIds.value.length === props.grados.length,
);

function handleAlternarTodos(): void {
  gradoIds.value = todosSeleccionados.value ? [] : props.grados.map((grado) => grado.id);
}

function handleGuardar(): void {
  intentoGuardar.value = true;
  if (errorNombre.value !== '' || errorCodigo.value !== '' || errorGrados.value !== '') {
    return;
  }
  emit('guardar', {
    nombre: nombre.value.trim(),
    codigo: codigo.value.trim(),
    descripcion: descripcion.value.trim() || null,
    gradoIds: [...gradoIds.value],
    // Sin área: se envía null para que, al editar, también se quite el área anterior.
    areaCurricularId: areaCurricularId.value === '' ? null : areaCurricularId.value,
  });
  limpiar();
}

function handleLimpiar(): void {
  if (esEdicion.value) {
    emit('cancelarEdicion');
  } else {
    limpiar();
  }
}

defineExpose({ limpiar });
</script>

<template>
  <form class="formulario" novalidate @submit.prevent="handleGuardar">
    <header>
      <h3 class="formulario__titulo">
        {{ esEdicion ? 'Editar componente curricular' : 'Registro de componente curricular' }}
      </h3>
      <p class="formulario__subtitulo">
        Registra un curso propio de la institución. El área curricular del MINEDU es opcional.
      </p>
    </header>

    <div class="formulario__fila">
      <BaseInput
        v-model="nombre"
        etiqueta="Nombre del curso"
        obligatorio
        placeholder="Ej.: Robótica y Automatización"
        :error="intentoGuardar ? errorNombre : undefined"
        maxlength="100"
        autocomplete="off"
      />
      <BaseInput
        v-model="codigo"
        etiqueta="Código interno"
        obligatorio
        placeholder="Ej.: ROB-01"
        :error="intentoGuardar ? errorCodigo : undefined"
        maxlength="30"
        autocomplete="off"
      />
    </div>

    <div class="formulario__fila formulario__fila--catalogos">
      <BaseCampo
        :id-control="idArea"
        etiqueta="Área curricular (MINEDU)"
        ayuda="Opcional. Déjelo sin área para cursos como Tutoría."
      >
        <select :id="idArea" v-model="areaCurricularId" class="formulario__select">
          <option value="">Sin área curricular</option>
          <option v-for="area in areas" :key="area.id" :value="area.id">{{ area.nombre }}</option>
        </select>
      </BaseCampo>

      <BaseCampo
        :id-control="idGrados"
        etiqueta="Grados en los que se aplica"
        obligatorio
        :error="intentoGuardar ? errorGrados : undefined"
      >
        <fieldset :id="idGrados" class="grados">
          <legend class="sr-only">Grados en los que se aplica</legend>
          <label class="grados__opcion grados__opcion--todos">
            <input type="checkbox" :checked="todosSeleccionados" @change="handleAlternarTodos" />
            Todos los grados
          </label>
          <label v-for="grado in grados" :key="grado.id" class="grados__opcion">
            <input v-model="gradoIds" type="checkbox" :value="grado.id" />
            {{ grado.nombre }}
          </label>
        </fieldset>
      </BaseCampo>
    </div>

    <BaseCampo :id-control="idDescripcion" etiqueta="Descripción" ayuda="Opcional.">
      <textarea
        :id="idDescripcion"
        v-model="descripcion"
        class="formulario__descripcion"
        rows="3"
        placeholder="Describe brevemente el curso o componente curricular"
      />
    </BaseCampo>

    <div class="formulario__acciones">
      <BaseBoton variante="secundario" :icono="RefreshCw" @click="handleLimpiar">
        {{ esEdicion ? 'Cancelar edición' : 'Limpiar campos' }}
      </BaseBoton>
      <BaseBoton tipo="submit" :icono="Check" :cargando="guardando">
        {{ esEdicion ? 'Guardar cambios' : 'Guardar componente' }}
      </BaseBoton>
    </div>
  </form>
</template>

<style scoped>
.formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.formulario__titulo {
  margin: 0;
  font-size: var(--texto-subtitulo);
}

.formulario__subtitulo {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.formulario__fila {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--espacio-lg);
}

.formulario__select {
  width: 100%;
  max-width: 420px;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  font-family: inherit;
  font-size: var(--texto-normal);
}

.formulario__descripcion {
  width: 100%;
  min-height: 88px;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  color: var(--color-texto);
  background: var(--color-superficie);
  font: inherit;
  resize: vertical;
}

.formulario__descripcion:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.grados {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm) var(--espacio-lg);
  margin: 0;
  padding: 0;
  border: 0;
}

.grados__opcion {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-sm);
  font-size: var(--texto-normal);
  cursor: pointer;
}

.grados__opcion--todos {
  font-weight: 600;
}

.formulario__acciones {
  display: flex;
  justify-content: space-between;
  gap: var(--espacio-md);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

@media (max-width: 720px) {
  .formulario__fila {
    grid-template-columns: 1fr;
  }
}
</style>
