<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AlertTriangle,
  BookOpen,
  Check,
  GraduationCap,
  LoaderCircle,
  Save,
  User,
  Users,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import { usuariosService } from '../services/usuariosService';
import type {
  ApoderadoItem,
  ComponenteCurricularItem,
  EstudianteItem,
  PersonaEncontradaDni,
  TipoPersona,
} from '../types/usuarios';

const props = defineProps<{
  abierto: boolean;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  creado: [tipo: TipoPersona];
}>();

const modelAbierto = computed({
  get: () => props.abierto,
  set: (val) => emit('update:abierto', val),
});

const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const guardando = ref(false);

// Credenciales generadas para mostrar en pantalla de forma inmediata
const credencialesGeneradas = ref<{
  nombre: string;
  correo: string;
  contrasenaTemporal: string;
} | null>(null);
const copiado = ref(false);

async function copiarCredenciales(): Promise<void> {
  if (credencialesGeneradas.value) {
    const texto = `Usuario: ${credencialesGeneradas.value.correo}\nContraseña: ${credencialesGeneradas.value.contrasenaTemporal}`;
    await navigator.clipboard.writeText(texto);
    copiado.value = true;
    setTimeout(() => {
      copiado.value = false;
    }, 2000);
  }
}

function cerrarModalExito(): void {
  credencialesGeneradas.value = null;
  emit('creado', tipoSeleccionado.value);
  modelAbierto.value = false;
}

const tipoSeleccionado = ref<TipoPersona>('docente');

// Datos comunes de persona
const nombres = ref('');
const apellidoPaterno = ref('');
const apellidoMaterno = ref('');
const dni = ref('');
const fechaNacimiento = ref('1990-01-01');
const genero = ref('Masculino');
const correo = ref('');
const telefono = ref('');
const direccion = ref('');

// Datos Docente
const codigoDocente = ref('');
const fechaIngreso = ref(new Date().toISOString().slice(0, 10));
const activo = ref(true);
const componentesCurricularesIds = ref<string[]>([]);

// Datos Estudiante
const codigoEstudiante = ref('');
const apoderadoId = ref('');
const parentescoEstudiante = ref('PADRE');

// Datos Apoderado
const estudianteId = ref('');
const parentescoApoderado = ref('PADRE');

// Detección inteligente por DNI
const personaExistente = ref<PersonaEncontradaDni | null>(null);
const buscandoDni = ref(false);

const yaTieneRolSeleccionado = computed(() => {
  if (!personaExistente.value) {
    return false;
  }
  return personaExistente.value.roles.includes(tipoSeleccionado.value);
});

const rolesActualesTexto = computed(() => {
  if (!personaExistente.value) {
    return '';
  }
  return personaExistente.value.roles
    .map((r) => (r === 'docente' ? 'Docente' : r === 'apoderado' ? 'Apoderado' : 'Estudiante'))
    .join(', ');
});

watch(dni, async (nuevoDni) => {
  const dniLimpio = nuevoDni.trim();
  if (dniLimpio.length === 8) {
    buscandoDni.value = true;
    try {
      const encontrada = await usuariosService.buscarPersonaPorDni(dniLimpio);
      if (encontrada) {
        personaExistente.value = encontrada;
        if (!nombres.value) {
          nombres.value = encontrada.nombres;
        }
        if (!apellidoPaterno.value) {
          apellidoPaterno.value = encontrada.apellido_paterno;
        }
        if (!apellidoMaterno.value && encontrada.apellido_materno) {
          apellidoMaterno.value = encontrada.apellido_materno;
        }
        if (!correo.value && encontrada.correo) {
          correo.value = encontrada.correo;
        }
        if (!telefono.value && encontrada.telefono) {
          telefono.value = encontrada.telefono;
        }
      } else {
        personaExistente.value = null;
      }
    } catch {
      personaExistente.value = null;
    } finally {
      buscandoDni.value = false;
    }
  } else {
    personaExistente.value = null;
  }
});

// Catálogos
const cursos = ref<ComponenteCurricularItem[]>([]);
const apoderadosDisponibles = ref<ApoderadoItem[]>([]);
const estudiantesDisponibles = ref<EstudianteItem[]>([]);
const cargandoCatalogos = ref(false);

async function cargarCatalogos(): Promise<void> {
  cargandoCatalogos.value = true;
  try {
    const [resCursos, resApoderados, resEstudiantes] = await Promise.all([
      usuariosService.listarCursos(),
      usuariosService.listarApoderados(),
      usuariosService.listarEstudiantes(),
    ]);
    cursos.value = resCursos;
    apoderadosDisponibles.value = resApoderados;
    estudiantesDisponibles.value = resEstudiantes;
  } catch {
    // Error silencioso en catálogos auxiliares
  } finally {
    cargandoCatalogos.value = false;
  }
}

watch(
  () => props.abierto,
  (abierto) => {
    if (abierto) {
      limpiarFormulario();
      void cargarCatalogos();
    }
  },
);

function limpiarFormulario(): void {
  limpiarError();
  personaExistente.value = null;
  credencialesGeneradas.value = null;
  copiado.value = false;
  nombres.value = '';
  apellidoPaterno.value = '';
  apellidoMaterno.value = '';
  dni.value = '';
  fechaNacimiento.value = '1990-01-01';
  genero.value = 'Masculino';
  correo.value = '';
  telefono.value = '';
  direccion.value = '';

  const sufijo = Math.floor(100 + Math.random() * 900);
  codigoDocente.value = `DOC-2027-${sufijo}`;
  fechaIngreso.value = new Date().toISOString().slice(0, 10);
  activo.value = true;
  componentesCurricularesIds.value = [];

  codigoEstudiante.value = `EST-2027-${sufijo}`;
  apoderadoId.value = '';
  parentescoEstudiante.value = 'PADRE';

  estudianteId.value = '';
  parentescoApoderado.value = 'PADRE';
}

function alternarCurso(id: string): void {
  const indice = componentesCurricularesIds.value.indexOf(id);
  if (indice === -1) {
    componentesCurricularesIds.value.push(id);
  } else {
    componentesCurricularesIds.value.splice(indice, 1);
  }
}

async function handleGuardar(): Promise<void> {
  limpiarError();

  // Validaciones básicas de persona
  if (!nombres.value.trim()) {
    manejarError(new Error('Debe ingresar los nombres.'));
    return;
  }
  if (!apellidoPaterno.value.trim()) {
    manejarError(new Error('Debe ingresar el apellido paterno.'));
    return;
  }
  if (!dni.value.trim() || dni.value.trim().length !== 8) {
    manejarError(new Error('El DNI debe contener exactamente 8 dígitos.'));
    return;
  }

  if (yaTieneRolSeleccionado.value) {
    manejarError(
      new Error(
        `Esta persona ya se encuentra registrada con el rol de ${
          tipoSeleccionado.value === 'docente'
            ? 'Docente'
            : tipoSeleccionado.value === 'apoderado'
              ? 'Apoderado'
              : 'Estudiante'
        }.`,
      ),
    );
    return;
  }

  guardando.value = true;
  try {
    if (tipoSeleccionado.value === 'docente') {
      if (!codigoDocente.value.trim()) {
        throw new Error('El código de docente es obligatorio.');
      }
      if (componentesCurricularesIds.value.length === 0) {
        throw new Error('Debe seleccionar al menos un curso que el docente puede enseñar.');
      }

      const doc = await usuariosService.crearDocente({
        nombres: nombres.value.trim(),
        apellidoPaterno: apellidoPaterno.value.trim(),
        apellidoMaterno: apellidoMaterno.value.trim() || undefined,
        dni: dni.value.trim(),
        fechaNacimiento: new Date(fechaNacimiento.value).toISOString(),
        genero: genero.value,
        correo: correo.value.trim() || undefined,
        telefono: telefono.value.trim() || undefined,
        direccion: direccion.value.trim() || undefined,
        codigoDocente: codigoDocente.value.trim(),
        fechaIngreso: new Date(fechaIngreso.value || Date.now()).toISOString(),
        activo: activo.value,
        componentesCurricularesIds: componentesCurricularesIds.value,
      });

      const personaIdDoc = doc.persona?.id || doc.personaId;
      if (correo.value.trim() && personaIdDoc && !personaExistente.value?.tiene_cuenta) {
        try {
          const cred = await usuariosService.generarCredencialesPersona({
            personaId: personaIdDoc,
            correoAcceso: correo.value.trim(),
            rol: 'Docente',
            nombrePersona: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
          });
          credencialesGeneradas.value = {
            nombre: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
            correo: correo.value.trim(),
            contrasenaTemporal: cred.contrasenaTemporal,
          };
        } catch {
          // Si hubo un fallo secundario de credenciales, el docente ya quedó registrado
        }
      }
    } else if (tipoSeleccionado.value === 'estudiante') {
      if (!codigoEstudiante.value.trim()) {
        throw new Error('El código de estudiante es obligatorio.');
      }

      await usuariosService.crearEstudiante({
        nombres: nombres.value.trim(),
        apellidoPaterno: apellidoPaterno.value.trim(),
        apellidoMaterno: apellidoMaterno.value.trim() || undefined,
        dni: dni.value.trim(),
        fechaNacimiento: new Date(fechaNacimiento.value).toISOString(),
        genero: genero.value,
        correo: correo.value.trim() || undefined,
        telefono: telefono.value.trim() || undefined,
        direccion: direccion.value.trim() || undefined,
        codigoEstudiante: codigoEstudiante.value.trim(),
        apoderadoId: apoderadoId.value || undefined,
        parentesco: apoderadoId.value ? parentescoEstudiante.value : undefined,
        esPrincipal: true,
      });
    } else if (tipoSeleccionado.value === 'apoderado') {
      const apod = await usuariosService.crearApoderado({
        nombres: nombres.value.trim(),
        apellidoPaterno: apellidoPaterno.value.trim(),
        apellidoMaterno: apellidoMaterno.value.trim() || undefined,
        dni: dni.value.trim(),
        fechaNacimiento: fechaNacimiento.value
          ? new Date(fechaNacimiento.value).toISOString()
          : undefined,
        genero: genero.value,
        correo: correo.value.trim() || undefined,
        telefono: telefono.value.trim() || undefined,
        direccion: direccion.value.trim() || undefined,
        estudianteId: estudianteId.value || undefined,
        parentesco: estudianteId.value ? parentescoApoderado.value : undefined,
        esPrincipal: true,
      });

      const personaIdApod =
        apod.persona?.id || (apod as unknown as { personaId?: string }).personaId;
      if (correo.value.trim() && personaIdApod && !personaExistente.value?.tiene_cuenta) {
        try {
          const cred = await usuariosService.generarCredencialesPersona({
            personaId: personaIdApod,
            correoAcceso: correo.value.trim(),
            rol: 'Apoderado',
            nombrePersona: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
          });
          credencialesGeneradas.value = {
            nombre: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
            correo: correo.value.trim(),
            contrasenaTemporal: cred.contrasenaTemporal,
          };
        } catch {
          // Si hubo un fallo secundario de credenciales, el apoderado ya quedó registrado
        }
      }
    }

    if (credencialesGeneradas.value) {
      // Si se generaron credenciales con clave temporal, mantenemos el modal abierto para mostrarlo
      return;
    }

    try {
      const toast = useToast();
      if (personaExistente.value) {
        toast.exito(
          `Se habilitó el rol de ${
            tipoSeleccionado.value === 'docente' ? 'Docente' : 'Apoderado'
          } exitosamente.`,
        );
      } else {
        toast.exito('Registro completado exitosamente.');
      }
    } catch {
      // Si el entorno de prueba no inicializó Pinia, continúa normalmente
    }

    emit('creado', tipoSeleccionado.value);
    modelAbierto.value = false;
  } catch (err) {
    manejarError(err);
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <BaseModal
    v-model="modelAbierto"
    :titulo="
      credencialesGeneradas
        ? 'Credenciales de Acceso Generadas'
        : `Registrar ${tipoSeleccionado === 'docente' ? 'Nuevo Docente' : tipoSeleccionado === 'estudiante' ? 'Nuevo Estudiante' : 'Nuevo Apoderado'}`
    "
  >
    <!-- VISTA DE CONFIRMACIÓN CON CREDENCIALES TEMPORALES (IDÉNTICO A MATRÍCULA) -->
    <div v-if="credencialesGeneradas" class="credenciales-modal-contenido">
      <div class="modal-icon-success">✓</div>
      <h2>
        ¡{{ tipoSeleccionado === 'docente' ? 'Docente' : 'Apoderado' }} registrado exitosamente!
      </h2>
      <p class="modal-subtext">
        Se asoció su cuenta correctamente y se generaron sus credenciales de acceso al sistema.
      </p>

      <div class="modal-credentials-box">
        <h3>Credenciales {{ tipoSeleccionado === 'docente' ? 'del Docente' : 'del Apoderado' }}</h3>
        <div class="credential-row">
          <span>Persona:</span>
          <strong>{{ credencialesGeneradas?.nombre }}</strong>
        </div>
        <div class="credential-row">
          <span>Correo / Usuario:</span>
          <strong>{{ credencialesGeneradas?.correo }}</strong>
        </div>
        <div class="credential-row">
          <span>Contraseña temporal:</span>
          <strong>{{ credencialesGeneradas?.contrasenaTemporal }}</strong>
        </div>
      </div>

      <div class="modal-warning">
        ⚠️ <strong>Importante:</strong> Copia o anota estas credenciales antes de cerrar esta
        ventana. No se volverán a mostrar por motivos de seguridad.
      </div>
    </div>

    <!-- FORMULARIO DE REGISTRO -->
    <div v-else class="formulario-persona">
      <!-- Selector de tipo de persona -->
      <div class="selector-tipo" role="tablist" aria-label="Tipo de registro">
        <button
          type="button"
          class="selector-tipo__boton"
          :class="{ 'selector-tipo__boton--activo': tipoSeleccionado === 'docente' }"
          @click="tipoSeleccionado = 'docente'"
        >
          <GraduationCap :size="18" />
          <span>Docente</span>
        </button>
        <button
          type="button"
          class="selector-tipo__boton"
          :class="{ 'selector-tipo__boton--activo': tipoSeleccionado === 'estudiante' }"
          @click="tipoSeleccionado = 'estudiante'"
        >
          <User :size="18" />
          <span>Estudiante</span>
        </button>
        <button
          type="button"
          class="selector-tipo__boton"
          :class="{ 'selector-tipo__boton--activo': tipoSeleccionado === 'apoderado' }"
          @click="tipoSeleccionado = 'apoderado'"
        >
          <Users :size="18" />
          <span>Apoderado</span>
        </button>
      </div>

      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
        {{ mensaje }}
      </BaseAlerta>

      <!-- SECCIÓN 1: DATOS PERSONALES -->
      <fieldset class="seccion-campos">
        <legend class="seccion-campos__titulo">Datos Personales</legend>

        <!-- BANNER DE DETECCIÓN INTELIGENTE POR DNI -->
        <div
          v-if="personaExistente"
          class="banner-persona"
          :class="yaTieneRolSeleccionado ? 'banner-persona--advertencia' : 'banner-persona--info'"
        >
          <AlertTriangle v-if="yaTieneRolSeleccionado" :size="20" class="banner-persona__icono" />
          <Check v-else :size="20" class="banner-persona__icono" />
          <div class="banner-persona__cuerpo">
            <template v-if="yaTieneRolSeleccionado">
              <strong>Persona ya registrada con este rol:</strong>
              <span>
                {{ personaExistente.nombres }} {{ personaExistente.apellido_paterno }} ya está
                registrada en el sistema con el rol de <strong>{{ rolesActualesTexto }}</strong
                >.
              </span>
            </template>
            <template v-else>
              <strong>Persona registrada detectada:</strong>
              <span>
                {{ personaExistente.nombres }} {{ personaExistente.apellido_paterno }} ya existe en
                el sistema como <strong>{{ rolesActualesTexto }}</strong
                >.
              </span>
              <p class="banner-persona__sub">
                Al guardar, se le habilitará el perfil de
                <strong>{{
                  tipoSeleccionado === 'docente'
                    ? 'Docente'
                    : tipoSeleccionado === 'apoderado'
                      ? 'Apoderado'
                      : 'Estudiante'
                }}</strong>
                vinculando sus datos y su cuenta de acceso existente.
              </p>
            </template>
          </div>
        </div>

        <div class="rejilla-campos">
          <BaseInput
            id="persona-nombres"
            v-model="nombres"
            etiqueta="Nombres *"
            placeholder="Ej. Juan Carlos"
            requerido
          />
          <BaseInput
            id="persona-apellido-paterno"
            v-model="apellidoPaterno"
            etiqueta="Apellido Paterno *"
            placeholder="Ej. Pérez"
            requerido
          />
          <BaseInput
            id="persona-apellido-materno"
            v-model="apellidoMaterno"
            etiqueta="Apellido Materno"
            placeholder="Ej. Rodríguez"
          />
          <BaseInput
            id="persona-dni"
            v-model="dni"
            etiqueta="DNI (8 dígitos) *"
            placeholder="12345678"
            maxlength="8"
            requerido
          />
          <BaseInput
            id="persona-fecha-nac"
            v-model="fechaNacimiento"
            etiqueta="Fecha de Nacimiento (AAAA-MM-DD) *"
            placeholder="1990-01-01"
            requerido
          />
          <label class="campo-genero">
            <span class="campo-genero__etiqueta">Género *</span>
            <select v-model="genero" class="campo-genero__select">
              <option value="Masculino">Masculino</option>
              <option value="Femenino">Femenino</option>
              <option value="Otro">Otro</option>
            </select>
          </label>
        </div>

        <div class="rejilla-campos">
          <BaseInput
            id="persona-correo"
            v-model="correo"
            tipo="email"
            etiqueta="Correo electrónico"
            placeholder="usuario@colegio.edu.pe"
          />
          <BaseInput
            id="persona-telefono"
            v-model="telefono"
            etiqueta="Teléfono / Celular"
            placeholder="987654321"
          />
          <BaseInput
            id="persona-direccion"
            v-model="direccion"
            etiqueta="Dirección"
            placeholder="Av. Los Pinos 123"
            class="rejilla-campos__span-2"
          />
        </div>
      </fieldset>

      <!-- SECCIÓN 2: CAMPOS ESPECÍFICOS SEGÚN TIPO -->

      <!-- DOCENTE -->
      <fieldset v-if="tipoSeleccionado === 'docente'" class="seccion-campos">
        <legend class="seccion-campos__titulo">Información Laboral y Académica</legend>
        <div class="rejilla-campos">
          <BaseInput
            id="docente-codigo"
            v-model="codigoDocente"
            etiqueta="Código Docente *"
            placeholder="DOC-2027-001"
            requerido
          />
          <BaseInput
            id="docente-fecha-ingreso"
            v-model="fechaIngreso"
            etiqueta="Fecha de Ingreso (AAAA-MM-DD) *"
            placeholder="2027-01-01"
            requerido
          />
          <label class="campo-switch">
            <input v-model="activo" type="checkbox" class="campo-switch__check" />
            <span class="campo-switch__texto">Docente Activo en la Institución</span>
          </label>
        </div>

        <!-- Cursos que puede enseñar -->
        <div class="cursos-seleccion">
          <p class="cursos-seleccion__etiqueta">
            <BookOpen :size="16" />
            <span>Cursos / Especialidades que puede enseñar * (selecciona al menos uno)</span>
          </p>
          <div v-if="cargandoCatalogos" class="cursos-seleccion__cargando">
            <LoaderCircle :size="18" class="icono-giratorio" /> Cargando catálogo de cursos...
          </div>
          <div v-else-if="cursos.length === 0" class="cursos-seleccion__vacio">
            No hay cursos curriculares registrados. Regístralos en Configuración Académica.
          </div>
          <div v-else class="cursos-seleccion__grilla">
            <button
              v-for="curso in cursos"
              :key="curso.id"
              type="button"
              class="chip-curso"
              :class="{ 'chip-curso--seleccionado': componentesCurricularesIds.includes(curso.id) }"
              @click="alternarCurso(curso.id)"
            >
              <Check v-if="componentesCurricularesIds.includes(curso.id)" :size="14" />
              <span class="chip-curso__nombre">{{ curso.nombre }}</span>
              <span class="chip-curso__codigo">({{ curso.codigo }})</span>
            </button>
          </div>
        </div>
      </fieldset>

      <!-- ESTUDIANTE -->
      <fieldset v-if="tipoSeleccionado === 'estudiante'" class="seccion-campos">
        <legend class="seccion-campos__titulo">Información del Estudiante</legend>
        <div class="rejilla-campos">
          <BaseInput
            id="estudiante-codigo"
            v-model="codigoEstudiante"
            etiqueta="Código de Estudiante *"
            placeholder="EST-2027-001"
            requerido
          />
          <label class="campo-genero">
            <span class="campo-genero__etiqueta">Apoderado Responsable (Opcional)</span>
            <select v-model="apoderadoId" class="campo-genero__select">
              <option value="">-- Sin vincular por ahora --</option>
              <option v-for="ap in apoderadosDisponibles" :key="ap.id" :value="ap.id">
                {{ ap.persona.nombres }} {{ ap.persona.apellidoPaterno }} (DNI:
                {{ ap.persona.dni }})
              </option>
            </select>
          </label>
          <label v-if="apoderadoId" class="campo-genero">
            <span class="campo-genero__etiqueta">Parentesco</span>
            <select v-model="parentescoEstudiante" class="campo-genero__select">
              <option value="MADRE">Madre</option>
              <option value="PADRE">Padre</option>
              <option value="TUTOR_LEGAL">Tutor Legal</option>
              <option value="ABUELO_A">Abuelo / Abuela</option>
              <option value="HERMANO_A">Hermano / Hermana</option>
              <option value="TIO_A">Tío / Tía</option>
              <option value="OTRO">Otro</option>
            </select>
          </label>
        </div>
      </fieldset>

      <!-- APODERADO -->
      <fieldset v-if="tipoSeleccionado === 'apoderado'" class="seccion-campos">
        <legend class="seccion-campos__titulo">Vinculación Familiar (Opcional)</legend>
        <div class="rejilla-campos">
          <label class="campo-genero">
            <span class="campo-genero__etiqueta">Estudiante a Cargo</span>
            <select v-model="estudianteId" class="campo-genero__select">
              <option value="">-- Sin vincular por ahora --</option>
              <option v-for="est in estudiantesDisponibles" :key="est.id" :value="est.id">
                {{ est.persona.nombres }} {{ est.persona.apellidoPaterno }} ({{
                  est.codigoEstudiante
                }})
              </option>
            </select>
          </label>
          <label v-if="estudianteId" class="campo-genero">
            <span class="campo-genero__etiqueta">Parentesco</span>
            <select v-model="parentescoApoderado" class="campo-genero__select">
              <option value="MADRE">Madre</option>
              <option value="PADRE">Padre</option>
              <option value="TUTOR_LEGAL">Tutor Legal</option>
              <option value="ABUELO_A">Abuelo / Abuela</option>
              <option value="OTRO">Otro</option>
            </select>
          </label>
        </div>
      </fieldset>
    </div>

    <template #pie>
      <template v-if="credencialesGeneradas">
        <button type="button" class="btn-copy" @click="copiarCredenciales">
          {{ copiado ? '¡Copiado!' : '📋 Copiar Credenciales' }}
        </button>
        <button type="button" class="btn-primary" @click="cerrarModalExito">
          Entendido y Volver
        </button>
      </template>
      <template v-else>
        <BaseBoton variante="secundario" :deshabilitado="guardando" @click="modelAbierto = false">
          Cancelar
        </BaseBoton>
        <BaseBoton
          variante="primario"
          :icono="Save"
          :deshabilitado="guardando"
          @click="handleGuardar"
        >
          <span v-if="guardando">Guardando...</span>
          <span v-else>Guardar Registro</span>
        </BaseBoton>
      </template>
    </template>
  </BaseModal>
</template>

<style scoped>
.credenciales-modal-contenido {
  text-align: center;
  padding: 0.5rem 0;
}

.modal-icon-success {
  width: 3.5rem;
  height: 3.5rem;
  background-color: #dcfce7;
  color: #16a34a;
  font-size: 1.8rem;
  font-weight: bold;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1rem auto;
}

.credenciales-modal-contenido h2 {
  font-size: 1.35rem;
  color: #1e293b;
  margin-bottom: 0.5rem;
  font-weight: 700;
}

.modal-subtext {
  font-size: 0.9rem;
  color: #64748b;
  margin-bottom: 1.25rem;
}

.modal-credentials-box {
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1rem;
  text-align: left;
  margin-bottom: 1rem;
}

.modal-credentials-box h3 {
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #475569;
  margin-bottom: 0.75rem;
  font-weight: 700;
}

.credential-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
  font-size: 0.95rem;
}

.credential-row:last-child {
  margin-bottom: 0;
}

.credential-row span {
  color: #475569;
}

.credential-row strong {
  color: #1e3a8a;
  font-family: monospace;
  font-size: 1rem;
}

.modal-warning {
  background-color: #fef3c7;
  border: 1px solid #fde68a;
  color: #92400e;
  padding: 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.85rem;
  text-align: left;
  margin-bottom: 0.5rem;
  line-height: 1.4;
}

.btn-copy {
  background-color: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  padding: 0.6rem 1rem;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 0.9rem;
}

.btn-copy:hover {
  background-color: #e2e8f0;
}

.btn-primary {
  background-color: #1d4ed8;
  color: #ffffff;
  border: none;
  padding: 0.6rem 1.25rem;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease;
  font-size: 0.9rem;
}

.btn-primary:hover {
  background-color: #1e40af;
}
.formulario-persona {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  max-height: 72vh;
  overflow-y: auto;
  padding-right: var(--espacio-xs);
}

.selector-tipo {
  display: flex;
  background-color: var(--color-fondo);
  padding: 4px;
  border-radius: var(--radio);
  gap: 6px;
  border: 1px solid var(--color-borde);
}

.selector-tipo__boton {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-sm);
  padding: 8px 12px;
  border: none;
  background: transparent;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  font-weight: 500;
  border-radius: calc(var(--radio) - 2px);
  cursor: pointer;
  transition: all 0.2s ease;
}

.selector-tipo__boton:hover {
  color: var(--color-texto);
}

.selector-tipo__boton--activo {
  background-color: var(--color-superficie);
  color: var(--color-primario);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  font-weight: 600;
}

.seccion-campos {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  padding: var(--espacio-md);
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  background-color: var(--color-superficie);
}

.seccion-campos__titulo {
  font-size: var(--texto-secundario);
  font-weight: 600;
  color: var(--color-primario);
  padding: 0 var(--espacio-xs);
}

.rejilla-campos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espacio-md);
}

.rejilla-campos__span-2 {
  grid-column: span 2;
}

@media (max-width: 600px) {
  .rejilla-campos__span-2 {
    grid-column: span 1;
  }
}

.campo-genero {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.campo-genero__etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto);
}

.campo-genero__select {
  height: var(--alto-control);
  padding: 0 var(--espacio-sm);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background-color: var(--color-superficie);
  font-size: var(--texto-normal);
  color: var(--color-texto);
  outline: none;
}

.campo-genero__select:focus {
  border-color: var(--color-primario);
  box-shadow: 0 0 0 2px var(--color-primario-suave);
}

.campo-switch {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  margin-top: 24px;
  cursor: pointer;
}

.campo-switch__check {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primario);
  cursor: pointer;
}

.campo-switch__texto {
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto);
}

.cursos-seleccion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  margin-top: var(--espacio-sm);
}

.cursos-seleccion__etiqueta {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  font-size: var(--texto-secundario);
  font-weight: 600;
  color: var(--color-texto);
}

.cursos-seleccion__cargando,
.cursos-seleccion__vacio {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  padding: var(--espacio-sm);
  background-color: var(--color-fondo);
  border-radius: var(--radio);
}

.cursos-seleccion__grilla {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
}

.chip-curso {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--radio-pildora);
  border: 1px solid var(--color-campo-borde);
  background-color: var(--color-fondo);
  color: var(--color-texto);
  font-size: var(--texto-secundario);
  cursor: pointer;
  transition: all 0.2s ease;
}

.chip-curso:hover {
  border-color: var(--color-primario);
  background-color: var(--color-primario-suave);
}

.chip-curso--seleccionado {
  background-color: var(--color-primario);
  border-color: var(--color-primario);
  color: var(--color-texto-inverso);
  font-weight: 500;
}

.chip-curso__codigo {
  font-size: var(--texto-pequeno);
  opacity: 0.8;
}

.icono-giratorio {
  animation: girar 1s linear infinite;
}

@keyframes girar {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.banner-persona {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: var(--radio-md, 8px);
  margin-bottom: 1.25rem;
  font-size: var(--texto-secundario, 0.875rem);
  line-height: 1.4;
}

.banner-persona--info {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
}

.banner-persona--advertencia {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.banner-persona__icono {
  flex-shrink: 0;
  margin-top: 0.15rem;
}

.banner-persona__cuerpo {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.banner-persona__sub {
  margin: 0;
  font-size: var(--texto-pequeno, 0.8125rem);
  opacity: 0.9;
}
</style>
