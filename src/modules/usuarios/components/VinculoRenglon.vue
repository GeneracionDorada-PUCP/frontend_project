<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';

import { useVinculosStore } from '../stores/vinculosStore';
import type { ApoderadoEncontrado, EstudianteEncontrado, Parentesco } from '../types/usuarios';
import {
  alternarModo,
  OPCIONES_PARENTESCO,
  type DatosVinculo,
  type ErrorVinculo,
  type ModoVinculo,
  type TipoVinculo,
  type Vinculo,
} from '../utils/vinculos';

const props = defineProps<{
  tipo: TipoVinculo;
  indice: number;
  errores: ErrorVinculo[];
  mostrarErrores: boolean;
  deshabilitado?: boolean;
  /** Por qué «Quitar» no está disponible en este renglón; null o ausente si se puede quitar. */
  bloqueoQuitar?: string | null;
}>();

const vinculo = defineModel<Vinculo>({ required: true });
const emit = defineEmits<{ quitar: []; principal: [] }>();

const OPCIONES_GENERO: OpcionSelect[] = [
  { valor: 'Femenino', etiqueta: 'Femenino' },
  { valor: 'Masculino', etiqueta: 'Masculino' },
  { valor: 'Otro', etiqueta: 'Otro' },
];
const ESPERA_BUSQUEDA_MS = 300;

const store = useVinculosStore();
const esApoderado = props.tipo === 'apoderados';
const titulo = `${esApoderado ? 'Apoderado' : 'Estudiante'} ${props.indice + 1}`;
const prefijo = `vinculo-${vinculo.value.clave}`;
/** Un vínculo que ya estaba guardado no cambia de persona ni de modo: para eso se quita y se agrega otro. */
const esGuardado = vinculo.value.origen !== undefined;

const criterio = ref('');
const resultados = ref<(ApoderadoEncontrado | EstudianteEncontrado)[]>([]);
const sinResultados = ref(false);
let temporizador: ReturnType<typeof setTimeout> | undefined;

onBeforeUnmount(() => clearTimeout(temporizador));

function error(campo: string): string | undefined {
  return props.mostrarErrores ? props.errores.find((e) => e.campo === campo)?.mensaje : undefined;
}

function cambiarModo(modo: ModoVinculo): void {
  if (modo !== vinculo.value.modo) {
    vinculo.value = alternarModo(vinculo.value, modo);
    criterio.value = '';
    resultados.value = [];
    sinResultados.value = false;
  }
}

function actualizarDato(campo: keyof DatosVinculo, valor: string): void {
  vinculo.value = { ...vinculo.value, datos: { ...vinculo.value.datos, [campo]: valor } };
}

function detalleDe(encontrado: ApoderadoEncontrado | EstudianteEncontrado): string {
  if ('apoderadoId' in encontrado) {
    const n = encontrado.cantidadEstudiantes;
    return `DNI ${encontrado.dni} · ${n} estudiante${n === 1 ? '' : 's'} a cargo`;
  }
  const grado = encontrado.gradoActual ?? 'sin matrícula';
  const principal = encontrado.apoderadoPrincipal ?? 'sin apoderado principal';
  return `DNI ${encontrado.dni} · ${grado} · apoderado principal: ${principal}`;
}

async function buscar(texto: string): Promise<void> {
  resultados.value = esApoderado
    ? await store.buscarApoderados(texto)
    : await store.buscarEstudiantes(texto);
  sinResultados.value = resultados.value.length === 0;
}

function alEscribirBusqueda(texto: string): void {
  criterio.value = texto;
  clearTimeout(temporizador);
  if (texto.trim().length < 2) {
    resultados.value = [];
    sinResultados.value = false;
    return;
  }
  temporizador = setTimeout(() => void buscar(texto), ESPERA_BUSQUEDA_MS);
}

function elegir(encontrado: ApoderadoEncontrado | EstudianteEncontrado): void {
  vinculo.value = {
    ...vinculo.value,
    existenteId: 'apoderadoId' in encontrado ? encontrado.apoderadoId : encontrado.estudianteId,
    resumen: { nombre: encontrado.nombreCompleto, detalle: detalleDe(encontrado) },
  };
  criterio.value = '';
  resultados.value = [];
  sinResultados.value = false;
}

function cambiarElegido(): void {
  vinculo.value = { ...vinculo.value, existenteId: null, resumen: null };
}

function elegirParentesco(valor: string | number | null): void {
  vinculo.value = { ...vinculo.value, parentesco: (valor ?? '') as Parentesco | '' };
}

function alternarPrincipal(evento: Event): void {
  vinculo.value = { ...vinculo.value, principal: (evento.target as HTMLInputElement).checked };
}
</script>

<template>
  <div class="renglon">
    <div class="renglon__cabecera">
      <h3 class="renglon__titulo">{{ titulo }}</h3>
      <div v-if="!esGuardado" class="modo" role="group" :aria-label="`Tipo de ${titulo}`">
        <button
          type="button"
          class="modo__opcion"
          :class="{ 'modo__opcion--activa': vinculo.modo === 'EXISTENTE' }"
          :aria-pressed="vinculo.modo === 'EXISTENTE'"
          :disabled="deshabilitado"
          @click="cambiarModo('EXISTENTE')"
        >
          Existente
        </button>
        <button
          type="button"
          class="modo__opcion"
          :class="{ 'modo__opcion--activa': vinculo.modo === 'NUEVO' }"
          :aria-pressed="vinculo.modo === 'NUEVO'"
          :disabled="deshabilitado"
          @click="cambiarModo('NUEVO')"
        >
          Nuevo
        </button>
      </div>
      <span v-if="esGuardado" class="renglon__relleno" />
      <button
        type="button"
        class="quitar"
        :disabled="deshabilitado || !!bloqueoQuitar"
        :aria-describedby="bloqueoQuitar ? `${prefijo}-bloqueo` : undefined"
        @click="emit('quitar')"
      >
        Quitar
      </button>
    </div>

    <template v-if="vinculo.modo === 'EXISTENTE'">
      <div v-if="vinculo.resumen" class="elegido">
        <div class="elegido__texto">
          <strong>{{ vinculo.resumen.nombre }}</strong>
          <span>{{ vinculo.resumen.detalle }}</span>
        </div>
        <button
          v-if="!esGuardado"
          type="button"
          class="enlace"
          :disabled="deshabilitado"
          @click="cambiarElegido"
        >
          Cambiar
        </button>
      </div>
      <div v-else class="busqueda">
        <BaseInput
          :id="`${prefijo}-busqueda`"
          :model-value="criterio"
          :etiqueta="
            esApoderado ? 'Buscar apoderado (DNI o nombre)' : 'Buscar estudiante (DNI o nombre)'
          "
          :error="error('existente')"
          :deshabilitado="deshabilitado"
          autocomplete="off"
          @update:model-value="alEscribirBusqueda"
        />
        <ul v-if="resultados.length > 0" class="resultados">
          <li
            v-for="encontrado in resultados"
            :key="'apoderadoId' in encontrado ? encontrado.apoderadoId : encontrado.estudianteId"
          >
            <button type="button" class="resultado" @click="elegir(encontrado)">
              <strong>{{ encontrado.nombreCompleto }}</strong>
              <span>{{ detalleDe(encontrado) }}</span>
            </button>
          </li>
        </ul>
        <p v-else-if="sinResultados" class="busqueda__vacio">
          No se encontró a nadie con ese dato.
        </p>
      </div>
    </template>

    <div v-else class="grilla">
      <BaseInput
        :id="`${prefijo}-nombres`"
        :model-value="vinculo.datos.nombres"
        etiqueta="Nombres"
        obligatorio
        :error="error('nombres')"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('nombres', $event)"
      />
      <BaseInput
        :id="`${prefijo}-apellido-paterno`"
        :model-value="vinculo.datos.apellidoPaterno"
        etiqueta="Apellido paterno"
        obligatorio
        :error="error('apellidoPaterno')"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('apellidoPaterno', $event)"
      />
      <BaseInput
        :id="`${prefijo}-apellido-materno`"
        :model-value="vinculo.datos.apellidoMaterno"
        etiqueta="Apellido materno"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('apellidoMaterno', $event)"
      />
      <BaseInput
        :id="`${prefijo}-dni`"
        :model-value="vinculo.datos.dni"
        etiqueta="DNI (8 dígitos)"
        obligatorio
        inputmode="numeric"
        maxlength="8"
        :error="error('dni')"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('dni', $event)"
      />
      <CampoFecha
        :id="`${prefijo}-fecha-nacimiento`"
        :model-value="vinculo.datos.fechaNacimiento"
        etiqueta="Fecha de nacimiento"
        obligatorio
        :error="error('fechaNacimiento')"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('fechaNacimiento', $event)"
      />
      <BaseInput
        v-if="esApoderado"
        :id="`${prefijo}-telefono`"
        :model-value="vinculo.datos.telefono"
        tipo="tel"
        etiqueta="Teléfono / Celular"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('telefono', $event)"
      />
      <BaseSelect
        v-else
        :id="`${prefijo}-genero`"
        :model-value="vinculo.datos.genero || null"
        etiqueta="Género"
        obligatorio
        :opciones="OPCIONES_GENERO"
        :error="error('genero')"
        :deshabilitado="deshabilitado"
        @update:model-value="actualizarDato('genero', String($event ?? ''))"
      />
      <BaseInput
        v-if="esApoderado"
        :id="`${prefijo}-correo-acceso`"
        :model-value="vinculo.datos.correoAcceso"
        tipo="email"
        etiqueta="Correo de acceso (será su usuario)"
        obligatorio
        :error="error('correoAcceso')"
        :deshabilitado="deshabilitado"
        class="grilla__doble"
        @update:model-value="actualizarDato('correoAcceso', $event)"
      />
      <BaseInput
        v-else
        :id="`${prefijo}-correo`"
        :model-value="vinculo.datos.correo"
        tipo="email"
        etiqueta="Correo de contacto (opcional)"
        :error="error('correo')"
        :deshabilitado="deshabilitado"
        class="grilla__doble"
        @update:model-value="actualizarDato('correo', $event)"
      />
    </div>

    <div class="renglon__pie">
      <BaseSelect
        :id="`${prefijo}-parentesco`"
        :model-value="vinculo.parentesco || null"
        etiqueta="Parentesco"
        obligatorio
        :opciones="OPCIONES_PARENTESCO"
        :error="error('parentesco')"
        :deshabilitado="deshabilitado"
        class="renglon__parentesco"
        @update:model-value="elegirParentesco"
      />
      <label v-if="esApoderado" class="principal">
        <input
          type="radio"
          name="apoderado-principal"
          :checked="vinculo.principal"
          :disabled="deshabilitado"
          @change="emit('principal')"
        />
        <span>Apoderado principal</span>
      </label>
      <label v-else-if="vinculo.modo === 'EXISTENTE'" class="principal">
        <input
          type="checkbox"
          :checked="vinculo.principal"
          :disabled="deshabilitado || vinculo.origen?.eraPrincipal"
          @change="alternarPrincipal"
        />
        <span class="principal__texto">
          <template v-if="vinculo.origen?.eraPrincipal">
            <strong>Es el apoderado principal</strong>
          </template>
          <template v-else>
            <strong>Marcar como apoderado principal</strong>
            <small>Si lo marca, el principal actual pasa a no principal.</small>
          </template>
        </span>
      </label>
    </div>

    <p v-if="bloqueoQuitar" :id="`${prefijo}-bloqueo`" class="bloqueo">{{ bloqueoQuitar }}</p>

    <BaseAlerta v-if="vinculo.modo === 'NUEVO'" tipo="info">
      <template v-if="esApoderado">
        Se creará su cuenta de acceso; recibirá la contraseña temporal en ese correo y deberá
        cambiarla en su primer acceso.
      </template>
      <template v-else>
        Un estudiante no tiene cuenta de acceso. Como este apoderado es el único del estudiante
        nuevo, quedará como apoderado principal.
      </template>
    </BaseAlerta>
  </div>
</template>

<style scoped>
.renglon {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}

.renglon__cabecera {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
}

.renglon__titulo {
  margin: 0;
  font-size: var(--texto-normal);
  font-weight: 600;
}

.modo {
  display: flex;
  flex: 1;
  gap: var(--espacio-sm);
}

.modo__opcion {
  padding: var(--espacio-xs) var(--espacio-md);
  font-family: inherit;
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  cursor: pointer;
  background: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio-pildora);
}

.modo__opcion--activa {
  font-weight: 600;
  color: var(--color-primario);
  background: var(--color-primario-suave);
  border-color: var(--color-primario);
}

.quitar,
.enlace {
  padding: 0;
  font-family: inherit;
  font-size: var(--texto-secundario);
  font-weight: 500;
  cursor: pointer;
  background: none;
  border: none;
}

.quitar {
  color: var(--color-error);
}

.quitar:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.renglon__relleno {
  flex: 1;
}

.bloqueo {
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-advertencia);
}

.enlace {
  color: var(--color-primario);
}

.elegido,
.resultado {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-sm) var(--espacio-md);
  background: var(--color-superficie);
  border: 1px solid var(--color-primario);
  border-radius: var(--radio);
}

.elegido__texto,
.resultado {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--texto-secundario);
}

.elegido__texto span,
.resultado span {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.busqueda {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.resultados {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  padding: 0;
  margin: 0;
  list-style: none;
}

.resultado {
  align-items: flex-start;
  width: 100%;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  border-color: var(--color-borde);
}

.resultado:hover {
  border-color: var(--color-primario);
}

.busqueda__vacio {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.grilla {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--espacio-lg);
}

.grilla__doble {
  grid-column: span 2;
}

@media (max-width: 720px) {
  .grilla {
    grid-template-columns: minmax(0, 1fr);
  }

  .grilla__doble {
    grid-column: auto;
  }
}

.renglon__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
}

.renglon__parentesco {
  flex: 0 1 297px;
}

.principal {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding-bottom: var(--espacio-sm);
  font-size: var(--texto-secundario);
  font-weight: 500;
  cursor: pointer;
}

.principal input {
  accent-color: var(--color-primario);
}

.principal__texto {
  display: flex;
  flex-direction: column;
}

.principal__texto small {
  font-weight: 400;
  color: var(--color-texto-secundario);
}
</style>
