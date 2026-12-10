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
  TipoEntregable,
} from '../../types/Entregable';
import { idsCompetencias } from '../../utils/competenciasEntregable';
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
  /** Tipos de entregable del periodo (Prácticas, Exámenes...); solo se eligen al crear. */
  tipos?: TipoEntregable[];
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
  tipos: () => [],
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
const competenciasIniciales = props.valoresIniciales ? idsCompetencias(props.valoresIniciales) : [];
const competenciasElegidas = ref<string[]>([...competenciasIniciales]);
const errorFormulario = ref<string | null>(null);
const peso = ref<number | string>(props.valoresIniciales?.peso ?? 1);

// --- Tipo de entregable: agrupa a los de su clase (Prácticas: Práctica 1, Práctica 2...) ---
const SIN_TIPO = '';
const TIPO_NUEVO = 'nuevo';
const SUGERENCIAS_TIPO = ['Prácticas', 'Exámenes', 'Trabajos', 'Proyectos', 'Exposiciones'];
const puedeElegirTipo = computed(() => props.modo === 'crear' && !props.padre);
const tipoElegido = ref<string>(
  props.valoresIniciales?.tipoNuevo ? TIPO_NUEVO : (props.valoresIniciales?.tipoId ?? SIN_TIPO),
);
const nombreTipo = ref(props.valoresIniciales?.tipoNuevo?.nombre ?? '');
const pesoTipo = ref<number | string>(props.valoresIniciales?.tipoNuevo?.peso ?? 1);

/** Entregable que contiene al actual: su padre o el tipo elegido en el formulario. */
const contenedor = computed(
  () =>
    props.padre ??
    (puedeElegirTipo.value
      ? (props.tipos.find((tipo) => tipo.id === tipoElegido.value) ?? null)
      : null),
);
const estaAgrupado = computed(() => Boolean(props.padre) || tipoElegido.value !== SIN_TIPO);

/** Competencias elegidas en el orden del currículo; la primera es la principal. */
const competenciasOrdenadas = computed(() => {
  const orden = props.competencias.map(({ id }) => id);
  return [
    ...orden.filter((id) => competenciasElegidas.value.includes(id)),
    ...competenciasElegidas.value.filter((id) => !orden.includes(id)),
  ];
});
const cambiaronCompetencias = computed(
  () =>
    competenciasOrdenadas.value.length !== competenciasIniciales.length ||
    competenciasOrdenadas.value.some((id) => !competenciasIniciales.includes(id)),
);

const padreTieneCompetencia = computed(() => Boolean(contenedor.value?.competenciaId));
const padreCompetenciaNombre = computed(() => {
  if (!contenedor.value?.competenciaId) {
    return '';
  }
  if (contenedor.value.competenciaNombre) {
    return contenedor.value.competenciaNombre;
  }
  const comp = props.competencias.find((c) => c.id === contenedor.value?.competenciaId);
  return comp?.nombre ?? 'Competencia asociada al padre';
});

onMounted(() => {
  dialogo.value?.showModal();
  campoNombre.value?.focus();
});

onBeforeUnmount(() => {
  dialogo.value?.close();
});

/** Campos de competencia del contrato: la lista completa y su principal. */
function asociacion(ids: string[]): { competenciaId: string | null; competenciasIds: string[] } {
  return { competenciaId: ids[0] ?? null, competenciasIds: ids };
}

/** Mensaje si falta algún dato del tipo nuevo. */
function errorDelTipo(): string | null {
  if (!puedeElegirTipo.value || tipoElegido.value !== TIPO_NUEVO) {
    return null;
  }
  const texto = nombreTipo.value.trim();
  if (!texto) {
    return 'Ingresa el nombre del tipo de entregable.';
  }
  const repetido = props.tipos.some(
    (tipo) => tipo.nombre.trim().toLocaleLowerCase() === texto.toLocaleLowerCase(),
  );
  if (repetido) {
    return `Ya existe el tipo «${texto}» en este periodo. Elígelo de la lista.`;
  }
  return typeof pesoTipo.value === 'number' && esPesoValido(pesoTipo.value)
    ? null
    : 'El peso del tipo debe ser un número entre 0 y 100.';
}

function handleCancelar(): void {
  if (props.guardando) {
    return;
  }
  if (props.modo === 'editar') {
    emit('cancelar', {
      nombre: nombre.value,
      descripcion: descripcion.value,
      fechaLimite: fechaLimite.value || null,
      peso: Number(peso.value) || (props.valoresIniciales?.peso ?? 1),
      ...asociacion(
        padreTieneCompetencia.value || props.hijosTienenCompetencia
          ? []
          : competenciasOrdenadas.value,
      ),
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

  if (typeof peso.value !== 'number' || !esPesoValido(peso.value)) {
    errorFormulario.value = 'El peso debe ser un número entre 0 y 100.';
    return;
  }

  errorFormulario.value = errorDelTipo();
  if (errorFormulario.value) {
    return;
  }

  const datosBase = {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    fechaLimite: fechaLimite.value || null,
  };

  if (props.modo === 'editar') {
    const datosEdicion: EditarEntregablePayload = {
      ...datosBase,
      ...(Number(peso.value) !== (props.valoresIniciales?.peso ?? 1)
        ? { peso: Number(peso.value) }
        : {}),
    };
    if (padreTieneCompetencia.value || props.hijosTienenCompetencia) {
      Object.assign(datosEdicion, asociacion([]));
    } else if (cambiaronCompetencias.value) {
      Object.assign(datosEdicion, asociacion(competenciasOrdenadas.value));
    }
    emit('guardar', datosEdicion);
  } else {
    const competenciasFinales =
      !padreTieneCompetencia.value && props.esHoja ? competenciasOrdenadas.value : [];
    emit('continuar', {
      ...datosBase,
      peso: Number(peso.value),
      ...(competenciasFinales.length ? asociacion(competenciasFinales) : {}),
      ...(puedeElegirTipo.value && tipoElegido.value === TIPO_NUEVO
        ? { tipoNuevo: { nombre: nombreTipo.value.trim(), peso: Number(pesoTipo.value) } }
        : {}),
      ...(puedeElegirTipo.value && contenedor.value ? { tipoId: tipoElegido.value } : {}),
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

        <fieldset v-if="puedeElegirTipo" class="grupo-tipo">
          <div class="campo">
            <label for="entregable-tipo">Tipo de entregable</label>
            <select
              id="entregable-tipo"
              v-model="tipoElegido"
              class="campo-select"
              aria-describedby="entregable-tipo-pista"
              :disabled="guardando"
            >
              <option :value="SIN_TIPO">Sin tipo (entregable independiente)</option>
              <option
                v-for="tipo in tipos"
                :key="tipo.id"
                :value="tipo.id"
                :disabled="!tipo.disponible"
              >
                {{ tipo.nombre }}{{ tipo.disponible ? '' : ' (publicado, no admite más entregables)' }}
              </option>
              <option :value="TIPO_NUEVO">+ Nuevo tipo de entregable...</option>
            </select>
            <span id="entregable-tipo-pista" class="pista-campo">
              Agrupa los entregables de la misma clase. Ejemplo: Prácticas → Práctica 1, Práctica 2.
            </span>
          </div>
          <div v-if="tipoElegido === TIPO_NUEVO" class="campos-dobles">
            <div class="campo">
              <label for="entregable-tipo-nombre">
                Nombre del tipo <span class="obligatorio">*</span>
              </label>
              <input
                id="entregable-tipo-nombre"
                v-model="nombreTipo"
                type="text"
                list="entregable-tipo-sugerencias"
                placeholder="Ej. Prácticas"
                maxlength="150"
                :disabled="guardando"
              />
              <datalist id="entregable-tipo-sugerencias">
                <option v-for="sugerencia in SUGERENCIAS_TIPO" :key="sugerencia" :value="sugerencia" />
              </datalist>
            </div>
            <div class="campo">
              <label for="entregable-tipo-peso">Peso del tipo en el curso</label>
              <input
                id="entregable-tipo-peso"
                v-model.number="pesoTipo"
                type="number"
                min="0"
                max="100"
                step="1"
                :disabled="guardando"
              />
            </div>
          </div>
        </fieldset>

        <div class="campo">
          <label for="entregable-nombre">
            Nombre del entregable <span class="obligatorio">*</span>
          </label>

          <input
            id="entregable-nombre"
            ref="campoNombre"
            v-model="nombre"
            type="text"
            :placeholder="estaAgrupado ? 'Ej. Práctica 1' : 'Ej. Unidad 1 — Genética'"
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
            <template v-if="modo === 'crear'">
              <label for="entregable-peso">Peso relativo</label>
              <input
                id="entregable-peso"
                v-model.number="peso"
                type="number"
                min="0"
                max="100"
                step="1"
                required
                :disabled="guardando"
              />
            </template>
            <template v-else>
              <span>Peso relativo actual</span>
              <strong>{{ valoresIniciales?.peso ?? 1 }}</strong>
            </template>
          </div>
        </div>

        <BaseAlerta tipo="info" class="informacion-peso">
          <strong>¿Qué significa el peso?</strong>
          <p v-if="padre">
            Indica la importancia del subentregable dentro del grupo de hijos de su padre. El valor
            inicial es 1. Los pesos de los hermanos no necesitan sumar 100.
          </p>
          <p v-else-if="estaAgrupado">
            Indica la importancia del entregable dentro de su tipo. El peso del tipo determina cuánto
            aporta todo el grupo al promedio del curso. Los pesos no necesitan sumar 100.
          </p>
          <p v-else>
            Determina la importancia relativa del entregable en el promedio del curso. El
            valor inicial es 1. No necesita sumar 100 con los demás entregables.
          </p>
        </BaseAlerta>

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
          <fieldset id="entregable-competencias" class="grupo-competencias">
            <legend>Competencias curriculares (opcional, puedes elegir más de una)</legend>
            <label v-for="comp in competencias" :key="comp.id" class="opcion-competencia">
              <input
                v-model="competenciasElegidas"
                type="checkbox"
                name="entregable-competencias"
                :value="comp.id"
                :disabled="guardando"
              />
              <span>{{ comp.nombre }}</span>
            </label>
            <p class="pista-campo">
              {{
                competenciasElegidas.length === 0
                  ? 'Sin competencia asociada.'
                  : competenciasElegidas.length === 1
                    ? '1 competencia elegida.'
                    : `${competenciasElegidas.length} competencias elegidas: la nota del entregable aporta a cada una.`
              }}
            </p>
          </fieldset>
        </div>

        <BaseAlerta v-if="errorFormulario" tipo="error">
          {{ errorFormulario }}
        </BaseAlerta>
        <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
      </div>

      <footer class="modal-acciones">
        <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="handleCancelar"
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
  gap: var(--espaciado-sm);
}
.campo label,
.campo > span {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
}
.campo input,
.campo select,
.campo textarea {
  width: 100%;
  min-width: 0;
  padding: var(--espaciado-sm) var(--espaciado-md);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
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
  box-shadow: var(--anillo-foco);
}
.grupo-tipo,
.grupo-competencias {
  display: grid;
  gap: var(--espaciado-sm);
  min-width: 0;
  padding: 0;
  margin: 0;
  border: 0;
}

.grupo-competencias legend {
  padding: 0;
  margin-bottom: var(--espaciado-xs);
  font-weight: 600;
}

.campo .opcion-competencia {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: flex-start;
  padding: var(--espaciado-sm);
  font-weight: 400;
  cursor: pointer;
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.campo .opcion-competencia:has(input:checked) {
  background-color: var(--color-primario-suave);
  border-color: var(--color-primario);
}

.campo .opcion-competencia input {
  flex-shrink: 0;
  width: auto;
  height: auto;
  margin-top: 0.2rem;
}

.pista-campo {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}
.aviso-no-hoja {
  font-style: italic;
}
.campos-dobles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espaciado-lg);
}
.obligatorio {
  color: var(--color-error);
}
.campo-aviso-competencia label {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  margin-bottom: var(--espaciado-xs);
  display: block;
}
.bloque-aviso-bloqueado {
  display: flex;
  align-items: flex-start;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-sm) var(--espaciado-md);
  background-color: var(--color-exito-10);
  border: 1px solid var(--color-exito-35);
  border-radius: var(--radio-sm);
}
.bloque-aviso-bloqueado .icono-aviso {
  font-size: var(--fuente-cuerpo);
  line-height: 1.25;
  flex-shrink: 0;
}
.bloque-aviso-bloqueado .titulo-aviso {
  margin: 0;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-exito);
}
.bloque-aviso-bloqueado .descripcion-aviso {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-exito);
  line-height: var(--interlineado-base);
}
@media (max-width: 600px) {
  .campos-dobles {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
