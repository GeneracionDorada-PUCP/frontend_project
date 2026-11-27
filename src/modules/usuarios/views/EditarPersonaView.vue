<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { CircleCheck } from '@lucide/vue';
import { useRoute, useRouter } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';

import SeleccionCursos from '../components/SeleccionCursos.vue';
import VinculosPersona from '../components/VinculosPersona.vue';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useToast } from '@/shared/composables/useToast';

import { useConfirmarSalida } from '../composables/useConfirmarSalida';
import {
  useEdicionPersonaStore,
  type DatosEdicion,
  type ResultadoEdicion,
  type TipoEdicion,
} from '../stores/edicionPersonaStore';
import { useRolesStore } from '../stores/rolesStore';
import {
  validarVinculos,
  vinculosCambiaron,
  type ErrorVinculo,
  type TipoVinculo,
  type Vinculo,
} from '../utils/vinculos';

const TIPOS: readonly TipoEdicion[] = ['docente', 'estudiante', 'apoderado', 'administrativo'];

const TITULO_POR_TIPO: Record<TipoEdicion, string> = {
  docente: 'Editar docente',
  estudiante: 'Editar estudiante',
  apoderado: 'Editar apoderado',
  administrativo: 'Editar persona',
};

const OPCIONES_GENERO: OpcionSelect[] = [
  { valor: 'Femenino', etiqueta: 'Femenino' },
  { valor: 'Masculino', etiqueta: 'Masculino' },
  { valor: 'Otro', etiqueta: 'Otro' },
];

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const route = useRoute();
const router = useRouter();
const store = useEdicionPersonaStore();
const roles = useRolesStore();
const confirmar = useConfirmar();
const toast = useToast();
const { cargando, guardando, mensaje } = storeToRefs(store);
const { cursos } = storeToRefs(roles);

const tipoParam = String(route.params.tipo ?? '');
const idParam = String(route.params.id ?? '');
const tipo = (TIPOS as readonly string[]).includes(tipoParam) ? (tipoParam as TipoEdicion) : null;

const formulario = reactive<DatosEdicion>({
  tipo: tipo ?? 'docente',
  id: idParam,
  personaId: '',
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  dni: '',
  fechaNacimiento: '',
  genero: 'Masculino',
  correo: '',
  telefono: '',
  direccion: '',
  codigoDocente: '',
  fechaIngreso: '',
  activo: true,
  cursosIds: [],
  codigoEstudiante: '',
});
const cursosElegidos = ref<string[]>([]);
/** Vínculos en edición: los apoderados de un estudiante o los estudiantes de un apoderado. */
const vinculos = ref<Vinculo[]>([]);
/** Si el apoderado ya tenía estudiantes guardados: entonces no puede quedarse sin el último. */
const teniaEstudiantes = ref(false);
const cargandoCursos = ref(false);
const intentoEnvio = ref(false);
const resultado = ref<ResultadoEdicion | null>(null);

const esDocente = computed(() => tipo === 'docente');
const esAdministrativo = computed(() => tipo === 'administrativo');
const tieneSeccionLaboral = computed(() => tipo === 'docente' || tipo === 'estudiante');
const tipoVinculo: TipoVinculo | null =
  tipo === 'estudiante' ? 'apoderados' : tipo === 'apoderado' ? 'estudiantes' : null;
const numeroSeccionVinculos = tipo === 'estudiante' ? '4' : '3';

function esFechaValida(fecha: string): boolean {
  const instante = new Date(`${fecha}T00:00:00Z`);
  return (
    FORMATO_FECHA.test(fecha) &&
    !Number.isNaN(instante.getTime()) &&
    instante.toISOString().startsWith(fecha)
  );
}

/** Problemas del formulario por campo; vacío si se puede guardar. */
function validar(): Record<string, string> {
  const errores: Record<string, string> = {};
  const correo = formulario.correo.trim();
  if (!formulario.nombres.trim()) {
    errores.nombres = 'Debe ingresar los nombres.';
  }
  if (!formulario.apellidoPaterno.trim()) {
    errores.apellidoPaterno = 'Debe ingresar el apellido paterno.';
  }
  if (!/^\d{8}$/.test(formulario.dni.trim())) {
    errores.dni = 'El DNI debe contener exactamente 8 dígitos.';
  }
  if (!esFechaValida(formulario.fechaNacimiento.trim())) {
    errores.fechaNacimiento = 'Ingrese una fecha de nacimiento válida (DD/MM/AAAA).';
  }
  if (esAdministrativo.value && !correo) {
    errores.correo = 'Debe ingresar el correo de acceso.';
  } else if (correo && !FORMATO_CORREO.test(correo)) {
    errores.correo = 'El correo electrónico no es válido.';
  }
  return errores;
}

const errores = computed(() => (intentoEnvio.value ? validar() : {}));

/** Problemas de la lista de vínculos; vacío si el tipo no tiene vínculos. */
function problemasDeVinculos(): ErrorVinculo[] {
  return tipoVinculo ? validarVinculos(tipoVinculo, vinculos.value) : [];
}

/** Se activa al guardar con éxito, justo antes de volver a la lista, para no preguntar al salir. */
const salidaPermitida = ref(false);

/** Hay algo cambiado respecto de lo cargado (datos, cursos o vínculos) que se perdería al salir. */
const hayCambiosSinGuardar = computed(() => {
  const original = store.datos;
  if (!original || salidaPermitida.value || resultado.value) {
    return false;
  }
  const campos = (Object.keys(original) as (keyof DatosEdicion)[]).filter(
    (campo) => campo !== 'cursosIds',
  );
  const cursos =
    [...cursosElegidos.value].sort().join(',') !== [...original.cursosIds].sort().join(',');
  return (
    campos.some((campo) => formulario[campo] !== original[campo]) ||
    cursos ||
    vinculosCambiaron(store.vinculos, vinculos.value)
  );
});

useConfirmarSalida(hayCambiosSinGuardar);

const erroresVinculos = computed(() => (intentoEnvio.value ? problemasDeVinculos() : []));

function volverALista(): void {
  void router.push({
    name: 'admin-personal-administrativo',
    query: { pestana: tipo ?? 'docente' },
  });
}

async function iniciar(): Promise<void> {
  if (!tipo) {
    return;
  }
  const cargado = await store.cargar(tipo, idParam);
  if (!cargado || !store.datos) {
    return;
  }
  Object.assign(formulario, store.datos);
  cursosElegidos.value = [...store.datos.cursosIds];
  vinculos.value = [...store.vinculos];
  teniaEstudiantes.value = tipo === 'apoderado' && store.vinculos.length > 0;
  if (esDocente.value) {
    cargandoCursos.value = true;
    await roles.cargarCursos();
    cargandoCursos.value = false;
  }
}

watch(
  () => tipo,
  () => void iniciar(),
  { immediate: true },
);

/**
 * Cambiar un correo que ya existía cambia también el usuario con el que la persona inicia sesión (si tiene
 * cuenta) y el correo que recibe la recuperación de contraseña: se pide confirmar. Poner el primer correo
 * (que crea la cuenta) o editar a un estudiante (sin cuenta) no lo requiere.
 */
async function confirmarCambioDeCorreo(): Promise<boolean> {
  const original = store.datos;
  const correo = formulario.correo.trim();
  const cambia =
    !!original &&
    tipo !== 'estudiante' &&
    original.correo.trim() !== '' &&
    correo.toLowerCase() !== original.correo.toLowerCase();
  if (!cambia) {
    return true;
  }
  return confirmar({
    titulo: '¿Cambiar el correo de acceso?',
    mensaje: `El correo pasará a ser ${correo}. Si la persona tiene cuenta, será el usuario con el que inicia sesión y el que recibe la recuperación de contraseña.`,
    textoConfirmar: 'Cambiar correo',
    textoCancelar: 'Cancelar',
  });
}

async function guardar(): Promise<void> {
  intentoEnvio.value = true;
  if (Object.keys(validar()).length > 0 || problemasDeVinculos().length > 0) {
    return;
  }
  if (!(await confirmarCambioDeCorreo())) {
    return;
  }
  const respuesta = await store.guardar({ ...formulario, cursosIds: [...cursosElegidos.value] }, [
    ...vinculos.value,
  ]);
  if (!respuesta) {
    return;
  }
  toast.exito(`Se guardaron los datos de ${formulario.nombres} ${formulario.apellidoPaterno}.`);
  if (respuesta.cuentaGenerada || respuesta.cuentasPendientes.length > 0) {
    resultado.value = respuesta;
    return;
  }
  salidaPermitida.value = true;
  volverALista();
}
</script>

<template>
  <section class="editar-persona">
    <BotonVolver
      :destino="{ name: 'admin-personal-administrativo' }"
      texto="Volver a Personal administrativo"
    />

    <PageHeader
      :titulo="tipo ? TITULO_POR_TIPO[tipo] : 'Editar persona'"
      :subtitulo="
        formulario.nombres
          ? `${formulario.nombres} ${formulario.apellidoPaterno}${esDocente && formulario.codigoDocente ? ` · ${formulario.codigoDocente}` : ''}`
          : undefined
      "
    />

    <BaseAlerta v-if="!tipo" tipo="error"
      >No se reconoce el tipo de persona que desea editar.</BaseAlerta
    >
    <BaseLoader v-else-if="cargando" texto="Cargando los datos…" />

    <div v-else-if="resultado" class="confirmacion">
      <BaseAlerta tipo="exito" titulo="Datos actualizados">
        <template v-if="resultado.cuentaGenerada">
          <p class="confirmacion__correo">
            <CircleCheck class="confirmacion__icono" aria-hidden="true" />
            Se creó su cuenta de acceso: <strong>{{ resultado.correoAcceso }}</strong>
          </p>
          La contraseña temporal se enviará a ese correo. Deberá cambiarla en su primer acceso.
        </template>
        <template v-else>Los cambios quedaron guardados.</template>
      </BaseAlerta>
      <BaseAlerta v-if="resultado.cuentasPendientes.length > 0" tipo="advertencia">
        No se pudo generar la cuenta de: {{ resultado.cuentasPendientes.join(', ') }}. El apoderado
        quedó registrado; genere su acceso más tarde.
      </BaseAlerta>
      <div class="acciones">
        <BaseBoton @click="volverALista"> Volver a Personal administrativo </BaseBoton>
      </div>
    </div>

    <template v-else-if="store.datos">
      <BaseAlerta v-if="mensaje" tipo="error">{{ mensaje }}</BaseAlerta>

      <form class="formulario" novalidate @submit.prevent="guardar">
        <fieldset class="seccion">
          <legend>1. Datos personales</legend>
          <div class="grilla">
            <BaseInput
              id="edicion-nombres"
              v-model="formulario.nombres"
              etiqueta="Nombres"
              obligatorio
              :error="errores.nombres"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="edicion-apellido-paterno"
              v-model="formulario.apellidoPaterno"
              etiqueta="Apellido paterno"
              obligatorio
              :error="errores.apellidoPaterno"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="edicion-apellido-materno"
              v-model="formulario.apellidoMaterno"
              etiqueta="Apellido materno"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="edicion-dni"
              v-model="formulario.dni"
              etiqueta="DNI (8 dígitos)"
              obligatorio
              inputmode="numeric"
              maxlength="8"
              :error="errores.dni"
              :deshabilitado="guardando"
            />
            <CampoFecha
              id="edicion-fecha-nacimiento"
              v-model="formulario.fechaNacimiento"
              etiqueta="Fecha de nacimiento"
              obligatorio
              :error="errores.fechaNacimiento"
              :deshabilitado="guardando"
            />
            <BaseSelect
              id="edicion-genero"
              v-model="formulario.genero"
              etiqueta="Género"
              obligatorio
              :opciones="OPCIONES_GENERO"
              :deshabilitado="guardando"
            />
          </div>
        </fieldset>

        <fieldset class="seccion">
          <legend>2. Contacto</legend>
          <div class="grilla">
            <BaseInput
              id="edicion-correo"
              v-model="formulario.correo"
              tipo="email"
              :etiqueta="
                esAdministrativo ? 'Correo de acceso (también es su usuario)' : 'Correo electrónico'
              "
              :obligatorio="esAdministrativo"
              :error="errores.correo"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="edicion-telefono"
              v-model="formulario.telefono"
              tipo="tel"
              etiqueta="Teléfono / Celular"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="edicion-direccion"
              v-model="formulario.direccion"
              etiqueta="Dirección"
              :deshabilitado="guardando"
            />
          </div>
          <p v-if="tipo === 'docente' || tipo === 'apoderado'" class="seccion__ayuda">
            Si la persona tiene cuenta, al cambiar este correo también cambia su usuario.
          </p>
        </fieldset>

        <fieldset v-if="tieneSeccionLaboral" class="seccion">
          <legend>3. {{ esDocente ? 'Información laboral' : 'Información del estudiante' }}</legend>
          <div v-if="esDocente" class="grilla">
            <BaseInput
              id="edicion-codigo-docente"
              v-model="formulario.codigoDocente"
              etiqueta="Código de docente"
              :deshabilitado="guardando"
            />
            <CampoFecha
              id="edicion-fecha-ingreso"
              v-model="formulario.fechaIngreso"
              etiqueta="Fecha de ingreso"
              :deshabilitado="guardando"
            />
            <label class="estado">
              <input v-model="formulario.activo" type="checkbox" :disabled="guardando" />
              <span class="estado__cuerpo">
                <strong>Activo</strong>
                <span class="seccion__ayuda">Inactivo: no dicta clases ni es tutor.</span>
              </span>
            </label>
          </div>
          <div v-else class="grilla">
            <BaseInput
              id="edicion-codigo-estudiante"
              v-model="formulario.codigoEstudiante"
              etiqueta="Código de estudiante"
              :deshabilitado="guardando"
            />
          </div>
        </fieldset>

        <fieldset v-if="esDocente" class="seccion">
          <legend>4. Cursos que puede enseñar</legend>
          <SeleccionCursos
            v-model:seleccion="cursosElegidos"
            :cursos="cursos"
            :cargando="cargandoCursos"
            sin-titulo
          />
        </fieldset>

        <fieldset v-if="tipoVinculo" class="seccion">
          <legend>
            {{ numeroSeccionVinculos }}.
            {{ tipoVinculo === 'apoderados' ? 'Apoderados' : 'Estudiantes a cargo' }}
          </legend>
          <p class="seccion__ayuda">
            <template v-if="tipoVinculo === 'apoderados'">
              Un estudiante debe tener siempre al menos un apoderado y exactamente un principal.
            </template>
            <template v-else>
              Un apoderado que tiene estudiantes debe conservar al menos uno.
            </template>
            Los cambios se guardan con «Guardar cambios».
          </p>
          <VinculosPersona
            v-model:vinculos="vinculos"
            :tipo="tipoVinculo"
            :errores="erroresVinculos"
            :mostrar-errores="intentoEnvio"
            :tenia-estudiantes="teniaEstudiantes"
            :deshabilitado="guardando"
          />
        </fieldset>

        <div class="acciones">
          <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="volverALista">
            Cancelar
          </BaseBoton>
          <BaseBoton tipo="submit" :cargando="guardando">Guardar cambios</BaseBoton>
        </div>
      </form>
    </template>

    <BaseAlerta v-else-if="mensaje" tipo="error">{{ mensaje }}</BaseAlerta>
  </section>
</template>

<style scoped>
.editar-persona {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  width: 100%;
}

.volver {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  color: var(--color-primario);
  text-decoration: none;
}

.volver svg {
  width: 16px;
  height: 16px;
}

.encabezado h1 {
  font-size: var(--texto-titulo);
  font-weight: 700;
}

.encabezado p {
  margin: 0;
  color: var(--color-texto-secundario);
}

.formulario,
.confirmacion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.confirmacion__correo {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  margin: 0 0 var(--espacio-xs);
  overflow-wrap: anywhere;
}

.confirmacion__icono {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
}

.seccion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  min-width: 0;
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}

.seccion legend {
  padding: 0;
  font-weight: 700;
  color: var(--color-texto);
}

.seccion__ayuda {
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.grilla {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--espacio-lg);
}

@media (max-width: 720px) {
  .grilla {
    grid-template-columns: minmax(0, 1fr);
  }
}

.estado {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md) var(--espacio-lg);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.estado input[type='checkbox'] {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primario);
}

.estado__cuerpo {
  display: flex;
  flex-direction: column;
}

.acciones {
  display: flex;
  gap: var(--espacio-md);
  justify-content: flex-end;
}
</style>
