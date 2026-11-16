<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { ArrowLeft, CircleCheck, Info } from '@lucide/vue';
import { useRouter } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';

import SeleccionCursos from '../components/SeleccionCursos.vue';
import { useRolesStore } from '../stores/rolesStore';
import type { PayloadRegistrarPersona, PersonaRegistrada, RolGestionable } from '../types/usuarios';
import { textosDeAdvertencias } from '../utils/advertenciasRoles';

const ROLES: readonly RolGestionable[] = ['Director', 'Administrador', 'Docente', 'Apoderado'];

const DESCRIPCION_DE_ROL: Record<RolGestionable, string> = {
  Director: 'Dirige la institución. Solo puede haber uno activo.',
  Administrador: 'Gestiona usuarios, estructura escolar y configuración.',
  Docente: 'Dicta cursos, califica y registra asistencia. Se crea su perfil de docente.',
  Apoderado: 'Ve a sus hijos matriculados y consulta pensiones. Se crea su perfil de apoderado.',
};

const OPCIONES_GENERO: OpcionSelect[] = [
  { valor: 'Femenino', etiqueta: 'Femenino' },
  { valor: 'Masculino', etiqueta: 'Masculino' },
  { valor: 'Otro', etiqueta: 'Otro' },
];

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const router = useRouter();
const store = useRolesStore();
const { guardando, cursos } = storeToRefs(store);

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
const rolesMarcados = ref<RolGestionable[]>([]);
const cursosElegidos = ref<string[]>([]);
const cargandoCursos = ref(false);
/** Los errores de campo se muestran desde el primer intento de envío. */
const intentoEnvio = ref(false);
/** Mensaje del servidor (por ejemplo un 409) tras un intento fallido. */
const mensaje = ref<string | null>(null);
const resultado = ref<PersonaRegistrada | null>(null);
/** Si el alta incluyó el rol de Director, para mostrar sus avisos solo en ese caso. */
const conDirector = ref(false);

const esDocente = computed(() => rolesMarcados.value.includes('Docente'));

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
    errores.fechaNacimiento = 'La fecha de nacimiento debe tener el formato AAAA-MM-DD.';
  }
  if (!correo) {
    errores.correo = 'Debe ingresar el correo electrónico.';
  } else if (!FORMATO_CORREO.test(correo)) {
    errores.correo = 'El correo electrónico no es válido.';
  }
  if (rolesMarcados.value.length === 0) {
    errores.roles = 'Debe elegir al menos un rol.';
  }
  return errores;
}

const errores = computed(() => (intentoEnvio.value ? validar() : {}));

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
    roles: ROLES.filter((rol) => rolesMarcados.value.includes(rol)),
    cursosIds: esDocente.value ? [...cursosElegidos.value] : undefined,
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

async function registrar(): Promise<void> {
  intentoEnvio.value = true;
  mensaje.value = null;
  if (Object.keys(validar()).length > 0) {
    return;
  }
  const payload = armarPayload();
  const alta = await store.registrarPersona(payload);
  if (alta) {
    conDirector.value = payload.roles.includes('Director');
    resultado.value = alta;
  } else {
    mensaje.value = store.error;
  }
}

function volverALista(): void {
  void router.push({ name: 'admin-personal-administrativo' });
}

/** Pestaña de la lista donde aparece la persona recién registrada. */
const pestanaDeLaPersona = computed(() => {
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
    <RouterLink :to="{ name: 'admin-personal-administrativo' }" class="volver">
      <ArrowLeft aria-hidden="true" /> Volver a Personal administrativo
    </RouterLink>

    <header class="encabezado">
      <h1>Registrar persona</h1>
      <p>Se crea su cuenta con los roles que elija y, si un rol lo requiere, su perfil.</p>
    </header>

    <div v-if="resultado" class="confirmacion">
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
            <BaseInput
              id="registro-fecha-nacimiento"
              v-model="formulario.fechaNacimiento"
              etiqueta="Fecha de nacimiento"
              obligatorio
              placeholder="AAAA-MM-DD"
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

        <fieldset class="seccion">
          <legend>2. Acceso al sistema</legend>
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

        <fieldset
          class="seccion"
          :aria-describedby="errores.roles ? 'registro-roles-error' : undefined"
        >
          <legend>3. Roles</legend>
          <p class="seccion__ayuda">
            Elija al menos uno. Cada rol de Docente o Apoderado crea su perfil.
          </p>
          <ul class="roles">
            <li v-for="rol in ROLES" :key="rol">
              <label
                class="rol-opcion"
                :class="{ 'rol-opcion--marcado': rolesMarcados.includes(rol) }"
                :data-rol="rol"
              >
                <input v-model="rolesMarcados" type="checkbox" :value="rol" :disabled="guardando" />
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
          <p class="nota-estudiantes">
            <Info aria-hidden="true" />
            Los estudiantes no se registran aquí: se crean al inscribirlos en Matrícula.
            <RouterLink :to="{ name: 'admin-matricula' }">Ir a Matrícula</RouterLink>
          </p>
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

        <div class="acciones">
          <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="volverALista">
            Cancelar
          </BaseBoton>
          <BaseBoton tipo="submit" :cargando="guardando">Registrar persona</BaseBoton>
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
  max-width: 1000px;
  margin: 0 auto;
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

.nota-estudiantes {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  align-items: center;
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.nota-estudiantes svg {
  width: 14px;
  height: 14px;
}

.nota-estudiantes a {
  font-weight: 600;
  color: var(--color-primario);
  text-decoration: none;
}

.acciones {
  display: flex;
  gap: var(--espacio-md);
  justify-content: flex-end;
}
</style>
