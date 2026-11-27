<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { CircleCheck, ClipboardPlus } from '@lucide/vue';
import { useRoute, useRouter } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';

import SeleccionCursos from '../components/SeleccionCursos.vue';
import VinculosPersona from '../components/VinculosPersona.vue';
import { useConfirmarSalida } from '../composables/useConfirmarSalida';
import ModalIniciarMatricula from '@/modules/matricula/components/ModalIniciarMatricula.vue';
import type { MatriculaIniciada } from '@/modules/matricula/types/Matricula';
import { useRolesStore } from '../stores/rolesStore';
import { useVinculosStore } from '../stores/vinculosStore';
import { DESCRIPCION_DE_ROL as DESCRIPCION_BASE } from '../utils/descripcionRoles';
import type {
  EstudianteRegistrado,
  PayloadRegistrarPersona,
  PersonaRegistrada,
  RolGestionable,
} from '../types/usuarios';
import { textosDeAdvertencias } from '../utils/advertenciasRoles';
import {
  aPayloadApoderados,
  aPayloadEstudiantes,
  hayDatosEnVinculos,
  validarVinculos,
  type ErrorVinculo,
  type Vinculo,
} from '../utils/vinculos';

/** Estudiante solo existe en esta pantalla: no es un rol de cuenta, así que no está entre los gestionables. */
type RolDeRegistro = RolGestionable | 'Estudiante';

const ROLES: readonly RolDeRegistro[] = [
  'Director',
  'Administrador',
  'Docente',
  'Apoderado',
  'Estudiante',
];

/** La frase de cada rol es la de la ventana de roles; Docente y Apoderado añaden que se crea su perfil. */
const DESCRIPCION_DE_ROL: Record<RolDeRegistro, string> = {
  Director: DESCRIPCION_BASE.Director ?? '',
  Administrador: DESCRIPCION_BASE.Administrador ?? '',
  Docente: `${DESCRIPCION_BASE.Docente ?? ''} Se crea su perfil de docente.`,
  Apoderado: `${DESCRIPCION_BASE.Apoderado ?? ''} Se crea su perfil de apoderado.`,
  Estudiante:
    'Alumno del colegio. No tiene cuenta de acceso ni se combina con otros roles. Se crea sin matrícula.',
};

const OPCIONES_GENERO: OpcionSelect[] = [
  { valor: 'Femenino', etiqueta: 'Femenino' },
  { valor: 'Masculino', etiqueta: 'Masculino' },
  { valor: 'Otro', etiqueta: 'Otro' },
];

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const router = useRouter();
const ruta = useRoute();
/** Alta de estudiante: se llega por su propia ruta y no se eligen roles ni se crea cuenta. */
const modoEstudiante =
  ruta.name === 'admin-personal-administrativo-estudiante-nuevo' || ruta.query.rol === 'Estudiante';
/** «Registrar persona» ya no ofrece Estudiante: los alumnos se registran con su propio botón. */
const ROLES_PERSONA = ROLES.filter((rol) => rol !== 'Estudiante');
const store = useRolesStore();
const vinculosStore = useVinculosStore();
const { cursos } = storeToRefs(store);
const guardando = computed(() => store.guardando || vinculosStore.guardando);

const formulario = reactive({
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  dni: '',
  fechaNacimiento: '',
  genero: 'Femenino',
  telefono: '',
  direccion: '',
  correo: '',
});
const rolesMarcados = ref<RolDeRegistro[]>(modoEstudiante ? ['Estudiante'] : []);
const apoderadosDelEstudiante = ref<Vinculo[]>([]);
const estudiantesACargo = ref<Vinculo[]>([]);
const cursosElegidos = ref<string[]>([]);
const cargandoCursos = ref(false);
/** Los errores de campo se muestran desde el primer intento de envío. */
const intentoEnvio = ref(false);
/** Mensaje del servidor (por ejemplo un 409) tras un intento fallido. */
const mensaje = ref<string | null>(null);
const resultado = ref<PersonaRegistrada | null>(null);
const estudianteRegistrado = ref<EstudianteRegistrado | null>(null);
/** Si el alta incluyó el rol de Director, para mostrar sus avisos solo en ese caso. */
const conDirector = ref(false);

const esDocente = computed(() => rolesMarcados.value.includes('Docente'));
const esApoderado = computed(() => rolesMarcados.value.includes('Apoderado'));
const esEstudiante = computed(() => rolesMarcados.value.includes('Estudiante'));
/** Los números de las secciones finales dependen de cuáles aparecen. */
const numeroEstudiantesACargo = computed(() => (esDocente.value ? '5' : '4'));
/** En el alta de estudiante no hay sección de roles: Contacto y Apoderados suben un paso. */
const numeroContacto = modoEstudiante ? 2 : 3;
const numeroApoderados = modoEstudiante ? 3 : 4;
const mostrarIniciarMatricula = ref(false);
const matriculaIniciada = ref<MatriculaIniciada | null>(null);

function alIniciarMatricula(matricula: MatriculaIniciada): void {
  matriculaIniciada.value = matricula;
}

const textosDeAviso = computed(() =>
  conDirector.value ? textosDeAdvertencias(resultado.value?.advertencias ?? []) : [],
);

/** Una fecha AAAA-MM-DD que existe en el calendario (por ejemplo, rechaza 1985-13-45). */
function esFechaValida(fecha: string): boolean {
  const instante = new Date(`${fecha}T00:00:00Z`);
  return (
    FORMATO_FECHA.test(fecha) &&
    !Number.isNaN(instante.getTime()) &&
    instante.toISOString().startsWith(fecha)
  );
}

/** Problemas del formulario por campo; vacío si se puede enviar. */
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
  if (!correo && !esEstudiante.value) {
    errores.correo = 'Debe ingresar el correo electrónico.';
  } else if (correo && !FORMATO_CORREO.test(correo)) {
    errores.correo = 'El correo electrónico no es válido.';
  }
  if (rolesMarcados.value.length === 0) {
    errores.roles = 'Debe elegir al menos un rol.';
  }
  return errores;
}

const errores = computed(() => (intentoEnvio.value ? validar() : {}));

/** Problemas de la lista de vínculos que corresponda al rol marcado; vacío si no hay lista o no se intentó enviar. */
function problemasDeVinculos(): ErrorVinculo[] {
  if (esEstudiante.value) {
    return validarVinculos('apoderados', apoderadosDelEstudiante.value);
  }
  return esApoderado.value ? validarVinculos('estudiantes', estudiantesACargo.value) : [];
}

const erroresVinculos = computed(() => (intentoEnvio.value ? problemasDeVinculos() : []));

/** Estudiante no se combina con ningún otro rol: se deshabilita el que no corresponda según lo ya marcado. */
function rolDeshabilitado(rol: RolDeRegistro): boolean {
  if (guardando.value) {
    return true;
  }
  if (rol === 'Estudiante') {
    return rolesMarcados.value.some((marcado) => marcado !== 'Estudiante');
  }
  return esEstudiante.value;
}

/** Hay algo escrito, elegido o marcado que se perdería al salir; tras registrar ya no cuenta. */
const hayCambiosSinGuardar = computed(() => {
  if (resultado.value || estudianteRegistrado.value) {
    return false;
  }
  const datos = Object.entries(formulario).some(
    ([campo, valor]) => campo !== 'genero' && valor.trim() !== '',
  );
  return (
    datos ||
    rolesMarcados.value.length > 0 ||
    cursosElegidos.value.length > 0 ||
    hayDatosEnVinculos(apoderadosDelEstudiante.value) ||
    hayDatosEnVinculos(estudiantesACargo.value)
  );
});

useConfirmarSalida(hayCambiosSinGuardar);

function armarPayload(): PayloadRegistrarPersona {
  return {
    nombres: formulario.nombres.trim(),
    apellidoPaterno: formulario.apellidoPaterno.trim(),
    apellidoMaterno: formulario.apellidoMaterno.trim() || undefined,
    dni: formulario.dni.trim(),
    fechaNacimiento: formulario.fechaNacimiento.trim(),
    genero: formulario.genero,
    telefono: formulario.telefono.trim() || undefined,
    direccion: formulario.direccion.trim() || undefined,
    correoAcceso: formulario.correo.trim(),
    roles: ROLES.filter(
      (rol): rol is RolGestionable => rol !== 'Estudiante' && rolesMarcados.value.includes(rol),
    ),
    cursosIds: esDocente.value ? [...cursosElegidos.value] : undefined,
    estudiantesACargo:
      esApoderado.value && estudiantesACargo.value.length > 0
        ? aPayloadEstudiantes(estudiantesACargo.value)
        : undefined,
  };
}

/** Los cursos se piden la primera vez que se marca Docente. */
watch(esDocente, async (marcado) => {
  if (marcado && cursos.value.length === 0) {
    cargandoCursos.value = true;
    await store.cargarCursos();
    cargandoCursos.value = false;
    mensaje.value = store.error;
  }
});

/** Alta de un estudiante con sus apoderados: no lleva cuenta ni correo de acceso. */
async function registrarEstudiante(): Promise<void> {
  const creado = await vinculosStore.registrarEstudiante({
    estudiante: {
      nombres: formulario.nombres.trim(),
      apellidoPaterno: formulario.apellidoPaterno.trim(),
      apellidoMaterno: formulario.apellidoMaterno.trim() || undefined,
      dni: formulario.dni.trim(),
      fechaNacimiento: formulario.fechaNacimiento.trim(),
      genero: formulario.genero,
      telefono: formulario.telefono.trim() || undefined,
      correo: formulario.correo.trim() || undefined,
    },
    apoderados: aPayloadApoderados(apoderadosDelEstudiante.value),
  });
  if (creado) {
    estudianteRegistrado.value = creado;
  } else {
    mensaje.value = vinculosStore.mensaje;
  }
}

/** Alta de una persona con cuenta, sus roles, sus perfiles y, si es apoderado, sus estudiantes a cargo. */
async function registrarConCuenta(): Promise<void> {
  const payload = armarPayload();
  const alta = await store.registrarPersona(payload);
  if (alta) {
    conDirector.value = payload.roles.includes('Director');
    resultado.value = alta;
  } else {
    mensaje.value = store.error;
  }
}

/** Al desmarcar el rol que la pide, su lista de vínculos se oculta y lo cargado se descarta. */
watch(esEstudiante, (marcado) => {
  if (!marcado) {
    apoderadosDelEstudiante.value = [];
  }
});

watch(esApoderado, (marcado) => {
  if (!marcado) {
    estudiantesACargo.value = [];
  }
});

async function registrar(): Promise<void> {
  intentoEnvio.value = true;
  mensaje.value = null;
  if (Object.keys(validar()).length > 0 || problemasDeVinculos().length > 0) {
    return;
  }
  await (esEstudiante.value ? registrarEstudiante() : registrarConCuenta());
}

function volverALista(): void {
  void router.push({ name: 'admin-personal-administrativo' });
}

/** Pestaña de la lista donde aparece la persona recién registrada. */
const pestanaDeLaPersona = computed(() => {
  if (esEstudiante.value) {
    return 'estudiante';
  }
  if (esDocente.value) {
    return 'docente';
  }
  return rolesMarcados.value.includes('Apoderado') ? 'apoderado' : 'administrativo';
});

function volverALaListaConPersona(): void {
  void router.push({
    name: 'admin-personal-administrativo',
    query: { pestana: pestanaDeLaPersona.value },
  });
}
</script>

<template>
  <section class="registrar-persona">
    <BotonVolver
      v-if="!estudianteRegistrado && !resultado"
      :destino="{ name: 'admin-personal-administrativo' }"
      texto="Volver a Personal administrativo"
    />

    <PageHeader
      :titulo="modoEstudiante ? 'Registrar estudiante' : 'Registrar persona'"
      :subtitulo="
        esEstudiante
          ? 'Se registra al estudiante, sin cuenta de acceso, y se asocia a sus apoderados.'
          : 'Se crea su cuenta con los roles que elija y, si un rol lo requiere, su perfil.'
      "
    />

    <div v-if="estudianteRegistrado" class="confirmacion">
      <BaseAlerta tipo="exito" titulo="El estudiante quedó registrado">
        Se creó sin cuenta de acceso y sin matrícula. Puede iniciar su matrícula ahora o más tarde
        desde la pestaña Estudiantes.
        <template v-if="estudianteRegistrado.apoderadosNuevos.length > 0">
          <br />
          Se enviaron las credenciales a:
          <strong>{{
            estudianteRegistrado.apoderadosNuevos.map((a) => a.correoAcceso).join(', ')
          }}</strong>
        </template>
      </BaseAlerta>
      <BaseAlerta v-if="estudianteRegistrado.cuentasPendientes.length > 0" tipo="advertencia">
        No se pudo generar la cuenta de: {{ estudianteRegistrado.cuentasPendientes.join(', ') }}. El
        apoderado quedó registrado; genere su acceso más tarde.
      </BaseAlerta>
      <BaseAlerta v-if="matriculaIniciada" tipo="exito">
        Matrícula {{ matriculaIniciada.anio }} iniciada en {{ matriculaIniciada.grado }}. El
        apoderado ya puede completar la ficha desde su portal.
      </BaseAlerta>
      <div class="acciones">
        <BaseBoton variante="secundario" @click="volverALaListaConPersona">
          Volver a Personal administrativo
        </BaseBoton>
        <BaseBoton
          v-if="!matriculaIniciada"
          :icono="ClipboardPlus"
          @click="mostrarIniciarMatricula = true"
        >
          Iniciar matrícula
        </BaseBoton>
      </div>
      <ModalIniciarMatricula
        v-model="mostrarIniciarMatricula"
        :estudiante-id="estudianteRegistrado.estudianteId"
        :nombre-estudiante="`${formulario.nombres} ${formulario.apellidoPaterno}`"
        @iniciada="alIniciarMatricula"
      />
    </div>

    <div v-else-if="resultado" class="confirmacion">
      <BaseAlerta tipo="exito" titulo="La cuenta quedó creada">
        <p class="confirmacion__correo">
          <CircleCheck class="confirmacion__icono" aria-hidden="true" />
          Correo de acceso: <strong>{{ resultado.correoAcceso }}</strong>
        </p>
        La contraseña temporal se enviará a ese correo. Deberá cambiarla en su primer acceso.
      </BaseAlerta>
      <BaseAlerta v-if="textosDeAviso.length > 0" tipo="advertencia">
        <template v-for="texto in textosDeAviso" :key="texto">
          {{ texto }}
          <br />
        </template>
      </BaseAlerta>
      <div class="acciones">
        <BaseBoton @click="volverALaListaConPersona"> Volver a Personal administrativo </BaseBoton>
      </div>
    </div>

    <template v-else>
      <BaseAlerta v-if="mensaje" tipo="error">{{ mensaje }}</BaseAlerta>

      <!-- novalidate: la validación propia muestra todos los errores a la vez -->
      <form class="formulario" novalidate @submit.prevent="registrar">
        <fieldset class="seccion">
          <legend>1. Datos personales</legend>
          <div class="grilla">
            <BaseInput
              id="registro-nombres"
              v-model="formulario.nombres"
              etiqueta="Nombres"
              obligatorio
              placeholder="Ej. Juan Carlos"
              :error="errores.nombres"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="registro-apellido-paterno"
              v-model="formulario.apellidoPaterno"
              etiqueta="Apellido paterno"
              obligatorio
              placeholder="Ej. Pérez"
              :error="errores.apellidoPaterno"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="registro-apellido-materno"
              v-model="formulario.apellidoMaterno"
              etiqueta="Apellido materno"
              placeholder="Ej. Rodríguez"
              :deshabilitado="guardando"
            />
            <BaseInput
              id="registro-dni"
              v-model="formulario.dni"
              etiqueta="DNI (8 dígitos)"
              obligatorio
              placeholder="12345678"
              inputmode="numeric"
              maxlength="8"
              :error="errores.dni"
              :deshabilitado="guardando"
            />
            <CampoFecha
              id="registro-fecha-nacimiento"
              v-model="formulario.fechaNacimiento"
              etiqueta="Fecha de nacimiento"
              obligatorio
              :error="errores.fechaNacimiento"
              :deshabilitado="guardando"
            />
            <BaseSelect
              id="registro-genero"
              v-model="formulario.genero"
              etiqueta="Género"
              obligatorio
              :opciones="OPCIONES_GENERO"
              :deshabilitado="guardando"
            />
            <div class="grilla__mitad">
              <BaseInput
                id="registro-telefono"
                v-model="formulario.telefono"
                tipo="tel"
                etiqueta="Teléfono / Celular"
                placeholder="987654321"
                :deshabilitado="guardando"
              />
            </div>
            <div class="grilla__mitad">
              <BaseInput
                id="registro-direccion"
                v-model="formulario.direccion"
                etiqueta="Dirección"
                placeholder="Av. Los Pinos 123"
                :deshabilitado="guardando"
              />
            </div>
          </div>
        </fieldset>

        <fieldset
          v-if="!modoEstudiante"
          class="seccion"
          :aria-describedby="errores.roles ? 'registro-roles-error' : undefined"
        >
          <legend>2. Roles</legend>
          <p class="seccion__ayuda">
            Elija al menos uno. Cada rol de Docente o Apoderado crea su perfil. Los estudiantes se
            registran con el botón «Registrar estudiante».
          </p>
          <ul class="roles">
            <li v-for="rol in ROLES_PERSONA" :key="rol">
              <label
                class="rol-opcion"
                :class="{
                  'rol-opcion--marcado': rolesMarcados.includes(rol),
                  'rol-opcion--deshabilitado': rolDeshabilitado(rol) && !guardando,
                }"
                :data-rol="rol"
              >
                <input
                  v-model="rolesMarcados"
                  type="checkbox"
                  :value="rol"
                  :disabled="rolDeshabilitado(rol)"
                />
                <span class="rol-opcion__cuerpo">
                  <strong class="rol-opcion__nombre">{{ rol }}</strong>
                  <span class="rol-opcion__descripcion">{{ DESCRIPCION_DE_ROL[rol] }}</span>
                </span>
              </label>
            </li>
          </ul>
          <p v-if="errores.roles" id="registro-roles-error" class="seccion__error" role="alert">
            {{ errores.roles }}
          </p>
        </fieldset>

        <fieldset v-if="esEstudiante" class="seccion">
          <legend>{{ numeroContacto }}. Contacto</legend>
          <BaseInput
            id="registro-correo"
            v-model="formulario.correo"
            tipo="email"
            etiqueta="Correo de contacto (opcional)"
            placeholder="familia@correo.com"
            :error="errores.correo"
            :deshabilitado="guardando"
          />
          <BaseAlerta tipo="info">
            Un estudiante no tiene cuenta de acceso: no se le crea usuario ni se le envía ningún
            correo ni contraseña. Este correo es solo de contacto.
          </BaseAlerta>
        </fieldset>

        <fieldset v-else class="seccion">
          <legend>3. Acceso al sistema</legend>
          <BaseInput
            id="registro-correo"
            v-model="formulario.correo"
            tipo="email"
            etiqueta="Correo electrónico (será su usuario)"
            obligatorio
            placeholder="usuario@colegio.edu.pe"
            :error="errores.correo"
            :deshabilitado="guardando"
          />
          <BaseAlerta tipo="info">
            La contraseña temporal se enviará a este correo. Deberá cambiarla en su primer acceso.
          </BaseAlerta>
        </fieldset>

        <fieldset v-if="esDocente" class="seccion">
          <legend>4. Cursos que puede enseñar</legend>
          <p class="seccion__ayuda">
            Aparece al marcar el rol Docente. Puede ajustarlos después con el botón «Cursos».
          </p>
          <SeleccionCursos
            v-model:seleccion="cursosElegidos"
            :cursos="cursos"
            :cargando="cargandoCursos"
            sin-titulo
          />
        </fieldset>

        <fieldset v-if="esEstudiante" class="seccion">
          <legend>{{ numeroApoderados }}. Apoderados del estudiante</legend>
          <p class="seccion__ayuda">
            Obligatorio: al menos un apoderado. Elija quién es el apoderado principal; solo puede
            haber uno.
          </p>
          <VinculosPersona
            v-model:vinculos="apoderadosDelEstudiante"
            tipo="apoderados"
            :errores="erroresVinculos"
            :mostrar-errores="intentoEnvio"
            :deshabilitado="guardando"
          />
        </fieldset>

        <fieldset v-if="esApoderado" class="seccion">
          <legend>{{ numeroEstudiantesACargo }}. Estudiantes a cargo</legend>
          <p class="seccion__ayuda">
            Opcional. Asocie a uno o más estudiantes, existentes o nuevos. Puede hacerlo después
            desde Matrícula.
          </p>
          <VinculosPersona
            v-model:vinculos="estudiantesACargo"
            tipo="estudiantes"
            :errores="erroresVinculos"
            :mostrar-errores="intentoEnvio"
            :deshabilitado="guardando"
          />
        </fieldset>

        <div class="acciones">
          <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="volverALista">
            Cancelar
          </BaseBoton>
          <BaseBoton tipo="submit" :cargando="guardando">
            {{ esEstudiante ? 'Registrar estudiante' : 'Registrar persona' }}
          </BaseBoton>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.registrar-persona {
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

.seccion__error {
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-error);
}

.grilla {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: var(--espacio-lg);
}

.grilla > * {
  grid-column: span 2;
}

.grilla > .grilla__mitad {
  grid-column: span 3;
}

@media (max-width: 720px) {
  .grilla > *,
  .grilla > .grilla__mitad {
    grid-column: 1 / -1;
  }
}

.roles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-md);
  padding: 0;
  margin: 0;
  list-style: none;
}

@media (max-width: 720px) {
  .roles {
    grid-template-columns: minmax(0, 1fr);
  }
}

.rol-opcion {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-md);
  height: 100%;
  padding: var(--espacio-md) var(--espacio-lg);
  cursor: pointer;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.rol-opcion--marcado {
  border-color: var(--color-primario);
}

.rol-opcion input[type='checkbox'] {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  accent-color: var(--color-primario);
}

.rol-opcion__cuerpo {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rol-opcion__nombre {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.rol-opcion__descripcion {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.rol-opcion--deshabilitado {
  cursor: not-allowed;
  opacity: 0.5;
}

.acciones {
  display: flex;
  gap: var(--espacio-md);
  justify-content: flex-end;
}
</style>
