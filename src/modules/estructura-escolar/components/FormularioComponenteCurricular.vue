<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Check, RefreshCw } from '@lucide/vue';

import type {
  ComponenteCurricular,
  ComponenteCurricularFormularioDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';
import type { AreaCurricular, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';

interface Props {
  areas: AreaCurricular[];
  componentes: ComponenteCurricular[];
  grados?: Grado[];
  codigosReservados?: string[];
  /** Componente que se edita; si es `null`, el formulario registra uno nuevo. */
  componente?: ComponenteCurricular | null;
  guardando?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  grados: () => [],
  componente: null,
  guardando: false,
});

const emit = defineEmits<{
  guardar: [dto: ComponenteCurricularFormularioDto];
  cancelarEdicion: [];
}>();

// Mismas reglas que el DTO del backend (CreateComponenteCurricularDto).
const MAXIMO_NOMBRE = 100;
const MAXIMO_CODIGO = 30;
const PATRON_CODIGO = /^[A-Za-z0-9_-]+$/;

const idArea = useId();
const idHoras = useId();
const idDescripcion = useId();
const idGrados = useId();

const nombre = ref('');
const codigo = ref('');
const descripcion = ref('');
const areaCurricularId = ref('');
const horasSemanas = ref('');
const gradoIds = ref<string[]>([]);
const busquedaGrado = ref('');
const listaGradosAbierta = ref(false);
const intentoGuardar = ref(false);

const esEdicion = computed(() => props.componente !== null);

function limpiar(): void {
  nombre.value = '';
  codigo.value = '';
  descripcion.value = '';
  areaCurricularId.value = '';
  horasSemanas.value = '';
  gradoIds.value = [];
  busquedaGrado.value = '';
  listaGradosAbierta.value = false;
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
    horasSemanas.value = componente.horasSemanas?.toString() ?? '';
    gradoIds.value = componente.grados.map((grado) => grado.id);
    busquedaGrado.value = '';
    intentoGuardar.value = false;
  },
  { immediate: true },
);

const errorNombre = computed(() => {
  const texto = nombre.value.trim();
  if (texto === '') {
    return 'El nombre es obligatorio';
  }
  return texto.length > MAXIMO_NOMBRE
    ? `El nombre no puede exceder los ${MAXIMO_NOMBRE} caracteres`
    : '';
});

const errorCodigo = computed(() => {
  const texto = codigo.value.trim();
  if (texto === '') {
    return 'El código interno es obligatorio';
  }
  if (texto.length > MAXIMO_CODIGO) {
    return `El código no puede exceder los ${MAXIMO_CODIGO} caracteres`;
  }
  if (!PATRON_CODIGO.test(texto)) {
    return 'Use solo letras, números, guion (-) y guion bajo (_)';
  }
  const codigoNormalizado = texto.toUpperCase();
  const codigoActual = props.componente?.codigo.trim().toUpperCase();
  const codigosConocidos = [
    ...(props.codigosReservados ?? []),
    ...props.componentes.map((item) => item.codigo),
  ];
  const duplicado =
    codigosConocidos.some((item) => item.trim().toUpperCase() === codigoNormalizado) &&
    codigoActual !== codigoNormalizado;
  return duplicado ? 'Este código interno ya está registrado en el catálogo de cursos.' : '';
});

const mensajeErrorCodigo = computed(() =>
  intentoGuardar.value || codigo.value.trim() !== '' ? errorCodigo.value || undefined : undefined,
);

const mensajeErrorHoras = computed(() =>
  intentoGuardar.value || horasSemanas.value.trim() !== ''
    ? errorHoras.value || undefined
    : undefined,
);

const errorHoras = computed(() => {
  if (horasSemanas.value.trim() === '') {
    return 'Las horas semanales son obligatorias';
  }
  const horas = Number(horasSemanas.value);
  if (!Number.isInteger(horas)) {
    return 'Las horas semanales deben ser un número entero';
  }
  return horas < 1 ? 'Las horas semanales deben ser mayores a 0' : '';
});

const errorGrados = computed(() =>
  gradoIds.value.length === 0 ? 'Seleccione al menos un grado' : '',
);

const areasVigentes = computed(() =>
  props.areas.filter(
    (area) =>
      area.vigencia === true ||
      (esEdicion.value && area.id === props.componente?.areaCurricularId),
  ),
);

const gradosFiltrados = computed(() => {
  const consulta = busquedaGrado.value.trim().toLocaleLowerCase('es');
  return props.grados.filter(
    (grado) =>
      !gradoIds.value.includes(grado.id) &&
      (consulta === '' || grado.nombre.toLocaleLowerCase('es').includes(consulta)),
  );
});

function agregarGrado(gradoId: string): void {
  if (!gradoIds.value.includes(gradoId)) {
    gradoIds.value.push(gradoId);
  }
  busquedaGrado.value = '';
  listaGradosAbierta.value = false;
}

function quitarGrado(gradoId: string): void {
  gradoIds.value = gradoIds.value.filter((id) => id !== gradoId);
}

function manejarTeclaGrado(evento: KeyboardEvent): void {
  if (evento.key === 'Escape') {
    listaGradosAbierta.value = false;
  } else if (evento.key === 'Enter' && gradosFiltrados.value[0]) {
    evento.preventDefault();
    agregarGrado(gradosFiltrados.value[0].id);
  } else if (evento.key === 'Backspace' && busquedaGrado.value === '') {
    const ultimoId = gradoIds.value[gradoIds.value.length - 1];
    if (ultimoId) {
      quitarGrado(ultimoId);
    }
  }
}

function cerrarListaGrados(): void {
  window.setTimeout(() => {
    listaGradosAbierta.value = false;
  }, 120);
}

function handleGuardar(): void {
  intentoGuardar.value = true;
  if (
    errorNombre.value !== '' ||
    errorCodigo.value !== '' ||
    errorHoras.value !== '' ||
    errorGrados.value !== ''
  ) {
    return;
  }
  emit('guardar', {
    nombre: nombre.value.trim(),
    codigo: codigo.value.trim(),
    gradoIds: [...gradoIds.value],
    descripcion: descripcion.value.trim() || null,
    horasSemanas: Number(horasSemanas.value),
    // Sin área: se envía null para que, al editar, también se quite el área anterior.
    areaCurricularId: areaCurricularId.value === '' ? null : areaCurricularId.value,
  });
}

function handleHorasInput(evento: Event): void {
  horasSemanas.value = (evento.target as HTMLInputElement).value;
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
        :error="mensajeErrorCodigo"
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
          <option v-for="area in areasVigentes" :key="area.id" :value="area.id">{{ area.nombre }}</option>
        </select>
      </BaseCampo>

      <BaseCampo
        :id-control="idHoras"
        etiqueta="Horas semanales"
        obligatorio
        ayuda="Cantidad de horas pedagógicas por semana."
        :error="mensajeErrorHoras"
      >
        <input
          :id="idHoras"
          class="formulario__numero"
          type="number"
          min="1"
          step="1"
          inputmode="numeric"
          placeholder="Ej.: 4"
          :value="horasSemanas"
          :required="true"
          @input="handleHorasInput"
        />
      </BaseCampo>
    </div>

    <BaseCampo
      :id-control="idGrados"
      etiqueta="Grados en los que se ofrece el curso"
      obligatorio
      ayuda="Busca y selecciona uno o más grados. Cada selección aparecerá como una etiqueta."
      :error="intentoGuardar ? errorGrados : undefined"
    >
      <div class="grados-selector">
        <div class="grados-selector__control" @click="listaGradosAbierta = true">
          <span
            v-for="grado in grados.filter((item) => gradoIds.includes(item.id))"
            :key="grado.id"
            class="grados-selector__chip"
          >
            {{ grado.nombre }}
            <button
              type="button"
              class="grados-selector__quitar"
              :aria-label="`Quitar ${grado.nombre}`"
              @click.stop="quitarGrado(grado.id)"
            >
              ×
            </button>
          </span>
          <input
            :id="idGrados"
            v-model="busquedaGrado"
            class="grados-selector__busqueda"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            :aria-expanded="listaGradosAbierta"
            :aria-controls="`${idGrados}-opciones`"
            :aria-invalid="intentoGuardar && errorGrados !== ''"
            placeholder="Buscar grados..."
            autocomplete="off"
            @focus="listaGradosAbierta = true"
            @keydown="manejarTeclaGrado"
            @blur="cerrarListaGrados"
          />
        </div>
        <ul
          v-if="listaGradosAbierta && gradosFiltrados.length"
          :id="`${idGrados}-opciones`"
          class="grados-selector__opciones"
          role="listbox"
          aria-multiselectable="true"
        >
          <li v-for="grado in gradosFiltrados" :key="grado.id" role="presentation">
            <button
              type="button"
              role="option"
              aria-selected="false"
              class="grados-selector__opcion"
              @mousedown.prevent="agregarGrado(grado.id)"
            >
              {{ grado.nombre }}
            </button>
          </li>
        </ul>
        <p v-else-if="listaGradosAbierta" class="grados-selector__sin-resultados">
          {{
            busquedaGrado ? 'No se encontraron grados.' : 'Todos los grados ya están seleccionados.'
          }}
        </p>
      </div>
    </BaseCampo>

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

.formulario__numero {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  color: var(--color-texto);
  background: var(--color-superficie);
  font: inherit;
}

.formulario__numero:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.grados-selector {
  position: relative;
  max-width: 640px;
}

.grados-selector__control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-xs);
  min-height: var(--alto-control);
  padding: var(--espacio-xs) var(--espacio-sm);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.grados-selector__control:focus-within {
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.grados-selector__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-xs);
  padding: 3px var(--espacio-sm);
  border-radius: 999px;
  color: var(--color-primario);
  background: var(--color-primario-suave);
  font-size: var(--texto-pequeno);
}

.grados-selector__quitar {
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  cursor: pointer;
}

.grados-selector__busqueda {
  flex: 1 1 160px;
  min-width: 140px;
  height: 32px;
  padding: 0 var(--espacio-xs);
  border: 0;
  outline: 0;
  color: var(--color-texto);
  background: transparent;
  font: inherit;
}

.grados-selector__opciones {
  position: absolute;
  z-index: 5;
  top: calc(100% + 4px);
  right: 0;
  left: 0;
  max-height: 220px;
  margin: 0;
  padding: var(--espacio-xs);
  overflow-y: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  box-shadow: var(--sombra-md);
  list-style: none;
}

.grados-selector__opcion {
  width: 100%;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 0;
  border-radius: var(--radio-sm);
  color: var(--color-texto);
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.grados-selector__opcion:hover,
.grados-selector__opcion:focus-visible {
  background: var(--color-primario-suave);
}

.grados-selector__sin-resultados {
  margin: 0;
  padding: var(--espacio-sm);
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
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
