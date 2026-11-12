<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowRight, Save, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';

import type {
  CompetenciaCurso,
  ContextoPadreEntregable,
  DatosFormularioEntregable,
  EditarEntregablePayload,
  Entregable,
} from '../../types/Entregable';
import { esPesoValido } from '../../utils/ponderacionesEntregables';
import EntregableRuta from './EntregableRuta.vue';

interface Props {
  valoresIniciales: DatosFormularioEntregable | null;
  cursoNombre: string;
  seccionNombre: string;
  periodoNombre: string;
  modo?: 'crear' | 'editar';
  guardando?: boolean;
  mensajeError?: string | null;
  padre?: ContextoPadreEntregable | null;
  ruta?: Entregable[];
  competencias?: CompetenciaCurso[];
  esHoja?: boolean;
  hijosTienenCompetencia?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modo: 'crear',
  guardando: false,
  mensajeError: null,
  padre: null,
  ruta: () => [],
  competencias: () => [],
  esHoja: true,
  hijosTienenCompetencia: false,
});

const emit = defineEmits<{
  continuar: [datos: DatosFormularioEntregable];
  guardar: [datos: EditarEntregablePayload];
  cancelar: [datos?: DatosFormularioEntregable];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);
const campoNombre = ref<HTMLInputElement | null>(null);

const nombre = ref(props.valoresIniciales?.nombre ?? '');
const descripcion = ref(props.valoresIniciales?.descripcion ?? '');
const fechaLimite = ref(props.valoresIniciales?.fechaLimite?.slice(0, 10) ?? '');
const competenciaId = ref<string | null>(props.valoresIniciales?.competenciaId ?? null);
const errorFormulario = ref<string | null>(null);
const peso = ref<number | string>(props.valoresIniciales?.peso ?? 1);

const padreTieneCompetencia = computed(() => Boolean(props.padre?.competenciaId));
const padreCompetenciaNombre = computed(() => {
  if (!props.padre?.competenciaId) {
    return '';
  }
  if (props.padre.competenciaNombre) {
    return props.padre.competenciaNombre;
  }
  const comp = props.competencias.find((c) => c.id === props.padre?.competenciaId);
  return comp?.nombre ?? 'Competencia asociada al padre';
});

onMounted(() => {
  dialogo.value?.showModal();
  campoNombre.value?.focus();
});

onBeforeUnmount(() => {
  dialogo.value?.close();
});

function handleCancelar(): void {
  if (props.guardando) {
    return;
  }
  if (props.modo === 'editar') {
    emit('cancelar', {
      nombre: nombre.value,
      descripcion: descripcion.value,
      fechaLimite: fechaLimite.value || null,
      peso: props.valoresIniciales?.peso ?? 1,
      competenciaId:
        padreTieneCompetencia.value || props.hijosTienenCompetencia
          ? null
          : competenciaId.value || null,
    });
  } else {
    emit('cancelar');
  }
}

function handleContinuar(): void {
  if (props.guardando) {
    return;
  }
  errorFormulario.value = null;

  if (!nombre.value.trim()) {
    errorFormulario.value = 'Ingresa el nombre del entregable.';
    return;
  }

  if (!descripcion.value.trim()) {
    errorFormulario.value = 'Ingresa la descripción del entregable.';
    return;
  }

  if (
    props.modo === 'crear' &&
    props.padre &&
    (typeof peso.value !== 'number' || !esPesoValido(peso.value))
  ) {
    errorFormulario.value = 'El peso debe ser un número entre 0 y 100.';
    return;
  }

  const datosBase = {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    fechaLimite: fechaLimite.value || null,
  };

  if (props.modo === 'editar') {
    const datosEdicion: EditarEntregablePayload = { ...datosBase };
    if (padreTieneCompetencia.value || props.hijosTienenCompetencia) {
      datosEdicion.competenciaId = null;
    } else if (competenciaId.value !== (props.valoresIniciales?.competenciaId ?? null)) {
      datosEdicion.competenciaId = competenciaId.value || null;
    }
    emit('guardar', datosEdicion);
  } else {
    const compFinal =
      !padreTieneCompetencia.value && props.esHoja && competenciaId.value
        ? competenciaId.value
        : undefined;
    emit('continuar', {
      ...datosBase,
      peso: props.padre ? Number(peso.value) : 1,
      ...(compFinal ? { competenciaId: compFinal } : {}),
    });
  }
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-entregable academico-modal"
    aria-labelledby="titulo-crear-entregable"
    @cancel.prevent="handleCancelar"
  >
    <form @submit.prevent="handleContinuar">
      <header class="modal-encabezado">
        <div>
          <h2 id="titulo-crear-entregable">
            {{
              modo === 'editar'
                ? 'Editar entregable'
                : padre
                  ? 'Crear subentregable'
                  : 'Crear entregable'
            }}
          </h2>
          <p>Configura los datos pedagógicos del entregable.</p>
        </div>

        <button
          type="button"
          class="boton-cerrar"
          aria-label="Cerrar formulario"
          :disabled="guardando"
          @click="handleCancelar"
        >
          <X :size="20" aria-hidden="true" />
        </button>
      </header>

      <div class="modal-contenido">
        <div class="contexto-curso">
          <strong>Curso:</strong> {{ cursoNombre }}
          <span>·</span>
          <strong>Sección:</strong> {{ seccionNombre }}
          <span>·</span>
          <strong>Periodo:</strong> {{ periodoNombre }}
        </div>

        <p v-if="padre" class="contexto-curso">
          <strong>Padre:</strong> {{ padre.nombre }} · <strong>Nivel del nuevo entregable:</strong>
          {{ padre.nivelHijo }}
        </p>
        <section v-if="modo === 'editar' && ruta.length" class="contexto-jerarquia">
          <EntregableRuta :ruta="ruta" :navegable="false" />
          <p>
            Nivel {{ ruta.length }} ·
            {{
              ruta.length > 1
                ? `Padre: ${ruta[ruta.length - 2]!.nombre}`
                : 'Entregable raíz, sin padre'
            }}
          </p>
        </section>

        <div class="campo">
          <label for="entregable-nombre">
            Nombre del entregable <span class="obligatorio">*</span>
          </label>

          <input
            id="entregable-nombre"
            ref="campoNombre"
            v-model="nombre"
            type="text"
            placeholder="Ej. Unidad 1 — Genética"
            required
            maxlength="150"
            :disabled="guardando"
          />
        </div>

        <div class="campo">
          <label for="entregable-descripcion">
            Descripción e indicaciones pedagógicas
            <span class="obligatorio">*</span>
          </label>

          <textarea
            id="entregable-descripcion"
            v-model="descripcion"
            rows="4"
            placeholder="Describe el contenido y las indicaciones..."
            required
            :disabled="guardando"
          />
        </div>

        <div class="campos-dobles">
          <div class="campo">
            <label for="entregable-fecha"> Fecha límite (opcional) </label>

            <input id="entregable-fecha" v-model="fechaLimite" type="date" :disabled="guardando" />
          </div>

          <div class="campo">
            <template v-if="modo === 'crear' && padre">
              <label for="entregable-peso">Peso relativo</label>
              <input
                id="entregable-peso"
                v-model.number="peso"
                type="number"
                min="0"
                max="100"
                step="0.01"
                required
                :disabled="guardando"
              />
            </template>
            <template v-else>
              <span>{{
                modo === 'editar' ? 'Peso relativo actual' : 'Peso relativo inicial'
              }}</span>
              <strong>{{ modo === 'editar' ? valoresIniciales?.peso : 1 }}</strong>
            </template>
          </div>
        </div>

        <!-- Caso A: El entregable padre ya tiene una competencia asociada -->
        <div v-if="padreTieneCompetencia" class="campo campo-aviso-competencia">
          <label>Competencia curricular</label>
          <div class="bloque-aviso-bloqueado" role="status">
            <span class="icono-aviso" aria-hidden="true">ℹ️</span>
            <div class="contenido-aviso">
              <p class="titulo-aviso">
                Asociada al entregable padre: <strong>{{ padreCompetenciaNombre }}</strong>
              </p>
              <p class="descripcion-aviso">
                Este subentregable contribuye al cálculo de la calificación del padre y alimenta su competencia asociada. No admite una competencia individual.
              </p>
            </div>
          </div>
        </div>

        <!-- Caso B: Nodo compuesto (no es hoja) -->
        <div v-else-if="!esHoja" class="campo">
          <span class="pista-campo aviso-no-hoja">
            Las competencias curriculares solo pueden asociarse a entregables hoja (sin
            subentregables).
          </span>
        </div>

        <!-- Caso C: Selector disponible para entregables hoja -->
        <div v-else-if="competencias.length > 0" class="campo">
          <label for="entregable-competencia">
            Competencia curricular (opcional para entregables hoja)
          </label>
          <select
            id="entregable-competencia"
            v-model="competenciaId"
            :disabled="guardando"
            class="campo-select"
          >
            <option :value="null">Sin competencia asociada</option>
            <option v-for="comp in competencias" :key="comp.id" :value="comp.id">
              {{ comp.nombre }}
            </option>
          </select>
        </div>

        <BaseAlerta tipo="info" class="informacion-peso">
          <strong>¿Qué significa el peso?</strong>
          <p v-if="modo === 'crear' && padre">
            Indica la importancia del subentregable dentro del grupo de hijos de su padre. El valor
            inicial es 1. Los pesos de los hermanos no necesitan sumar 100.
          </p>
          <p v-else-if="modo === 'crear'">
            Determina la importancia relativa del entregable en el promedio ponderado del curso. El
            valor inicial es 1. Podrás ajustarlo en Configurar ponderaciones tras crear el
            entregable.
          </p>
          <p v-else>
            El peso se ajusta desde Configurar ponderaciones. Aquí solo se guardan los datos
            pedagógicos del borrador.
          </p>
        </BaseAlerta>

        <BaseAlerta v-if="errorFormulario" tipo="error">
          {{ errorFormulario }}
        </BaseAlerta>
        <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
      </div>

      <footer class="modal-acciones">
        <BaseBoton variante="secundario" :deshabilitado="guardando" @click="handleCancelar"
          >Cancelar</BaseBoton
        >

        <BaseBoton
          tipo="submit"
          :icono="modo === 'editar' ? Save : ArrowRight"
          posicion-icono="derecha"
          :cargando="guardando"
        >
          {{ modo === 'editar' ? (guardando ? 'Guardando...' : 'Guardar cambios') : 'Continuar' }}
        </BaseBoton>
      </footer>
    </form>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
.campo {
  display: grid;
  gap: var(--espacio-sm);
}
.campo label,
.campo > span {
  font-size: var(--texto-secundario);
  font-weight: 500;
}
.campo input,
.campo select,
.campo textarea {
  width: 100%;
  min-width: 0;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
}
.campo input,
.campo select {
  height: var(--alto-control);
}
.campo textarea {
  resize: vertical;
  min-height: 120px;
}
.campo input:focus,
.campo select:focus,
.campo textarea:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}
.pista-campo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
.aviso-no-hoja {
  font-style: italic;
}
.campos-dobles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg);
}
.obligatorio {
  color: var(--color-error);
}
.campo-aviso-competencia label {
  font-size: var(--texto-pequeno);
  font-weight: 600;
  color: var(--color-texto-primario);
  margin-bottom: var(--espacio-xs);
  display: block;
}
.bloque-aviso-bloqueado {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  background-color: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: var(--radio-sm);
}
.bloque-aviso-bloqueado .icono-aviso {
  font-size: 1rem;
  line-height: 1.25;
  flex-shrink: 0;
}
.bloque-aviso-bloqueado .titulo-aviso {
  margin: 0;
  font-size: var(--texto-pequeno);
  font-weight: 600;
  color: #166534;
}
.bloque-aviso-bloqueado .descripcion-aviso {
  margin: 0.2rem 0 0;
  font-size: 0.8125rem;
  color: #15803d;
  line-height: 1.35;
}
@media (max-width: 600px) {
  .campos-dobles {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
