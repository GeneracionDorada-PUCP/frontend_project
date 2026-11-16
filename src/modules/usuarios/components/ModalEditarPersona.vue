<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Check, LoaderCircle, Save } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import type { ApoderadoItem, DocenteItem, EstudianteItem, TipoPersona } from '../types/usuarios';

const props = defineProps<{
  abierto: boolean;
  tipo: TipoPersona;
  persona: DocenteItem | EstudianteItem | ApoderadoItem | null;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  guardado: [tipo: TipoPersona];
}>();

const modelAbierto = computed({
  get: () => props.abierto,
  set: (val) => emit('update:abierto', val),
});

const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const guardando = ref(false);

// Credenciales generadas para mostrar en caso A (primer correo)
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
  emit('guardado', props.tipo);
  modelAbierto.value = false;
}

// Datos de Persona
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
const fechaIngreso = ref('');
const activo = ref(true);
const componentesCurricularesIds = ref<string[]>([]);

// Datos Estudiante
const codigoEstudiante = ref('');

// Catálogo de Cursos (para docentes): lo pide una sola vez el store de catálogos y lo comparte con las demás ventanas
const catalogos = useCatalogosUsuariosStore();
const { cursos } = storeToRefs(catalogos);
const cargandoCursos = ref(false);

let teniaCorreoInicial = false;

async function cargarCursos(): Promise<void> {
  cargandoCursos.value = true;
  try {
    await catalogos.cargarCursos();
  } catch {
    // Error silencioso
  } finally {
    cargandoCursos.value = false;
  }
}

function inicializarFormulario(): void {
  limpiarError();
  credencialesGeneradas.value = null;
  copiado.value = false;

  if (!props.persona) {
    return;
  }

  const p = props.persona.persona;
  nombres.value = p.nombres || '';
  apellidoPaterno.value = p.apellidoPaterno || '';
  apellidoMaterno.value = p.apellidoMaterno || '';
  dni.value = p.dni || '';
  fechaNacimiento.value = p.fechaNacimiento
    ? new Date(p.fechaNacimiento).toISOString().slice(0, 10)
    : '1990-01-01';
  genero.value = p.genero || 'Masculino';
  correo.value = p.correo || '';
  telefono.value = p.telefono || '';
  direccion.value = p.direccion || '';

  teniaCorreoInicial = Boolean(p.correo && p.correo.trim().length > 0);

  if (props.tipo === 'docente') {
    const doc = props.persona as DocenteItem;
    codigoDocente.value = doc.codigoDocente || '';
    fechaIngreso.value = doc.fechaIngreso
      ? new Date(doc.fechaIngreso).toISOString().slice(0, 10)
      : '';
    activo.value = doc.activo ?? true;

    if (doc.componentesCurriculares && doc.componentesCurriculares.length > 0) {
      componentesCurricularesIds.value = doc.componentesCurriculares.map((c) => c.id);
    } else if (doc.docente_componente && doc.docente_componente.length > 0) {
      componentesCurricularesIds.value = doc.docente_componente.map(
        (dc) => dc.componente_curricular_id,
      );
    } else {
      componentesCurricularesIds.value = [];
    }
    void cargarCursos();
  } else if (props.tipo === 'estudiante') {
    const est = props.persona as EstudianteItem;
    codigoEstudiante.value = est.codigoEstudiante || '';
  }
}

watch(
  () => props.abierto,
  (abierto) => {
    if (abierto) {
      inicializarFormulario();
    }
  },
);

function alternarCurso(cursoId: string): void {
  const index = componentesCurricularesIds.value.indexOf(cursoId);
  if (index >= 0) {
    componentesCurricularesIds.value.splice(index, 1);
  } else {
    componentesCurricularesIds.value.push(cursoId);
  }
}

async function handleGuardar(): Promise<void> {
  if (!props.persona) {
    return;
  }
  limpiarError();

  if (!nombres.value.trim() || !apellidoPaterno.value.trim()) {
    manejarError(new Error('Nombres y apellido paterno son obligatorios.'));
    return;
  }
  if (!dni.value.trim() || dni.value.trim().length !== 8) {
    manejarError(new Error('El DNI debe tener exactamente 8 dígitos.'));
    return;
  }

  guardando.value = true;
  try {
    const correoTrim = correo.value.trim();

    if (props.tipo === 'docente') {
      await usuariosService.actualizarDocente(props.persona.id, {
        nombres: nombres.value.trim(),
        apellidoPaterno: apellidoPaterno.value.trim(),
        apellidoMaterno: apellidoMaterno.value.trim() || undefined,
        dni: dni.value.trim(),
        fechaNacimiento: new Date(fechaNacimiento.value).toISOString(),
        genero: genero.value,
        direccion: direccion.value.trim() || undefined,
        telefono: telefono.value.trim() || undefined,
        correo: correoTrim || undefined,
        codigoDocente: codigoDocente.value.trim() || undefined,
        fechaIngreso: fechaIngreso.value ? new Date(fechaIngreso.value).toISOString() : undefined,
        activo: activo.value,
        componentesCurricularesIds: componentesCurricularesIds.value,
      });

      // CASO A: No tenía correo antes y ahora se le agrega por primera vez
      if (!teniaCorreoInicial && correoTrim) {
        try {
          const cred = await usuariosService.generarCredencialesPersona({
            personaId: props.persona.persona.id,
            correoAcceso: correoTrim,
            rol: 'Docente',
            nombrePersona: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
          });
          credencialesGeneradas.value = {
            nombre: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
            correo: correoTrim,
            contrasenaTemporal: cred.contrasenaTemporal,
          };
        } catch {
          // El docente ya quedó actualizado
        }
      }
    } else if (props.tipo === 'estudiante') {
      await usuariosService.actualizarEstudiante(props.persona.id, {
        nombres: nombres.value.trim(),
        apellidoPaterno: apellidoPaterno.value.trim(),
        apellidoMaterno: apellidoMaterno.value.trim() || undefined,
        dni: dni.value.trim(),
        fechaNacimiento: new Date(fechaNacimiento.value).toISOString(),
        genero: genero.value,
        direccion: direccion.value.trim() || undefined,
        telefono: telefono.value.trim() || undefined,
        correo: correoTrim || undefined,
        codigoEstudiante: codigoEstudiante.value.trim() || undefined,
      });
    } else if (props.tipo === 'apoderado') {
      await usuariosService.actualizarApoderado(props.persona.id, {
        nombres: nombres.value.trim(),
        apellidoPaterno: apellidoPaterno.value.trim(),
        apellidoMaterno: apellidoMaterno.value.trim() || undefined,
        dni: dni.value.trim(),
        fechaNacimiento: fechaNacimiento.value
          ? new Date(fechaNacimiento.value).toISOString()
          : undefined,
        genero: genero.value,
        direccion: direccion.value.trim() || undefined,
        telefono: telefono.value.trim() || undefined,
        correo: correoTrim || undefined,
      });

      // CASO A: No tenía correo antes y ahora se le agrega por primera vez
      if (!teniaCorreoInicial && correoTrim) {
        try {
          const cred = await usuariosService.generarCredencialesPersona({
            personaId: props.persona.persona.id,
            correoAcceso: correoTrim,
            rol: 'Apoderado',
            nombrePersona: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
          });
          credencialesGeneradas.value = {
            nombre: `${nombres.value.trim()} ${apellidoPaterno.value.trim()}`,
            correo: correoTrim,
            contrasenaTemporal: cred.contrasenaTemporal,
          };
        } catch {
          // El apoderado ya quedó actualizado
        }
      }
    }

    if (credencialesGeneradas.value) {
      // Caso A: Mostramos el modal de credenciales en pantalla
      return;
    }

    // Caso B: Correo ya existía o no se asignó correo -> guardar normalmente
    try {
      const toast = useToast();
      toast.exito('Datos actualizados exitosamente.');
    } catch {
      // Si no hay Pinia disponible en pruebas
    }

    emit('guardado', props.tipo);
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
        : `Editar ${tipo === 'docente' ? 'Docente' : tipo === 'estudiante' ? 'Estudiante' : 'Apoderado'}`
    "
  >
    <!-- VISTA DE CONFIRMACIÓN CON CREDENCIALES TEMPORALES (CASO A) -->
    <div v-if="credencialesGeneradas" class="credenciales-modal-contenido">
      <div class="modal-icon-success">✓</div>
      <h2>¡Credenciales de Acceso Generadas!</h2>
      <p class="modal-subtext">
        Se asoció su cuenta por primera vez y se generaron sus credenciales de acceso institucional.
      </p>

      <div class="modal-credentials-box">
        <h3>Credenciales {{ tipo === 'docente' ? 'del Docente' : 'del Apoderado' }}</h3>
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

    <!-- FORMULARIO DE EDICIÓN -->
    <div v-else class="formulario-persona">
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
        {{ mensaje }}
      </BaseAlerta>

      <!-- SECCIÓN 1: DATOS PERSONALES -->
      <fieldset class="seccion-campos">
        <legend class="seccion-campos__titulo">Datos Personales</legend>
        <div class="rejilla-campos">
          <BaseInput
            id="edit-persona-nombres"
            v-model="nombres"
            etiqueta="Nombres *"
            placeholder="Ej. Juan Carlos"
            requerido
          />
          <BaseInput
            id="edit-persona-apellido-paterno"
            v-model="apellidoPaterno"
            etiqueta="Apellido Paterno *"
            placeholder="Ej. Mendoza"
            requerido
          />
          <BaseInput
            id="edit-persona-apellido-materno"
            v-model="apellidoMaterno"
            etiqueta="Apellido Materno"
            placeholder="Ej. Rodríguez"
          />
          <BaseInput
            id="edit-persona-dni"
            v-model="dni"
            etiqueta="DNI (8 dígitos) *"
            placeholder="12345678"
            maxlength="8"
            requerido
          />
          <BaseInput
            id="edit-persona-fecha-nac"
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
            id="edit-persona-correo"
            v-model="correo"
            tipo="email"
            etiqueta="Correo electrónico"
            placeholder="usuario@colegio.edu.pe"
          />
          <BaseInput
            id="edit-persona-telefono"
            v-model="telefono"
            etiqueta="Teléfono / Celular"
            placeholder="987654321"
          />
          <BaseInput
            id="edit-persona-direccion"
            v-model="direccion"
            etiqueta="Dirección"
            placeholder="Av. Los Pinos 123"
          />
        </div>
      </fieldset>

      <!-- DOCENTE -->
      <fieldset v-if="tipo === 'docente'" class="seccion-campos">
        <legend class="seccion-campos__titulo">Información Laboral</legend>
        <div class="rejilla-campos">
          <BaseInput
            id="edit-docente-codigo"
            v-model="codigoDocente"
            etiqueta="Código de Docente *"
            placeholder="DOC-2027-001"
            requerido
          />
          <BaseInput
            id="edit-docente-fecha-ingreso"
            v-model="fechaIngreso"
            etiqueta="Fecha de Ingreso *"
            placeholder="AAAA-MM-DD"
            requerido
          />
          <label class="campo-checkbox">
            <input type="checkbox" v-model="activo" class="campo-checkbox__input" />
            <span class="campo-checkbox__texto">Docente en estado Activo</span>
          </label>
        </div>

        <div class="seccion-cursos">
          <label class="seccion-cursos__etiqueta">
            Especialidades / Cursos que puede impartir
          </label>
          <div v-if="cargandoCursos" class="mensaje-cargando">
            <LoaderCircle :size="18" class="icono-giratorio" /> Cargando catálogo de cursos...
          </div>
          <div v-else class="chips-cursos-selector">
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
      <fieldset v-if="tipo === 'estudiante'" class="seccion-campos">
        <legend class="seccion-campos__titulo">Información del Estudiante</legend>
        <div class="rejilla-campos">
          <BaseInput
            id="edit-estudiante-codigo"
            v-model="codigoEstudiante"
            etiqueta="Código de Estudiante *"
            placeholder="EST-2027-001"
            requerido
          />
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
          <span v-else>Guardar Cambios</span>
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

.seccion-campos {
  border: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.seccion-campos__titulo {
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-texto);
  padding: 0;
  margin-bottom: var(--espacio-xs);
  border-bottom: 1px solid var(--color-borde);
  width: 100%;
  padding-bottom: 4px;
}

.rejilla-campos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espacio-md);
  align-items: flex-end;
}

.campo-genero {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.campo-genero__etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto);
}

.campo-genero__select {
  height: 42px;
  padding: 0 var(--espacio-sm);
  border-radius: var(--radio);
  border: 1px solid var(--color-borde);
  background-color: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--texto-normal);
  outline: none;
  transition: border-color 0.2s ease;
}

.campo-genero__select:focus {
  border-color: var(--color-primario);
}

.campo-checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  height: 42px;
}

.campo-checkbox__input {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primario);
  cursor: pointer;
}

.campo-checkbox__texto {
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto);
}

.seccion-cursos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  margin-top: var(--espacio-xs);
}

.seccion-cursos__etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 600;
  color: var(--color-texto);
}

.mensaje-cargando {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  padding: var(--espacio-sm) 0;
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

.chips-cursos-selector {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-height: 140px;
  overflow-y: auto;
  padding: 6px;
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio);
  background-color: var(--color-fondo);
}

.chip-curso {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--radio-pildora);
  border: 1px solid var(--color-borde);
  background-color: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--texto-xs);
  cursor: pointer;
  transition: all 0.2s ease;
}

.chip-curso:hover {
  border-color: var(--color-primario);
}

.chip-curso--seleccionado {
  background-color: var(--color-primario);
  color: #ffffff;
  border-color: var(--color-primario);
}

.chip-curso__nombre {
  font-weight: 600;
}

.chip-curso__codigo {
  opacity: 0.8;
  font-size: 0.75rem;
}
</style>
