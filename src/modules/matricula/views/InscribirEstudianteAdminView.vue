<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeft, UserPlus, Search, CheckCircle, UserCheck } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import {
  matriculaService,
  type DatosRegistroEstudianteAdmin,
} from '@/modules/matricula/services/matriculaService';
import { useMatriculaStore } from '@/modules/matricula/stores/matriculaStore';
import { validarRegistroAdmin } from '@/modules/matricula/utils/validacionesMatricula';

const router = useRouter();
const store = useMatriculaStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const cargando = ref(false);
const grados = ref<OpcionSeleccion[]>([]);

// Modo de asignación de Apoderado
const modoApoderado = ref<'CREAR' | 'EXISTENTE'>('CREAR');

// Buscador de Apoderado Existente
const queryBusqueda = ref('');
const buscandoApoderados = ref(false);
const resultadosApoderados = ref<
  Array<{
    apoderadoId: string;
    dni: string;
    nombreCompleto: string;
    correo: string;
    telefono: string;
  }>
>([]);
const apoderadoSeleccionado = ref<{
  apoderadoId: string;
  dni: string;
  nombreCompleto: string;
  correo: string;
  telefono: string;
} | null>(null);

// Modal de Credenciales
const mostrarModal = ref(false);
const credencialesGeneradas = ref<{ correo: string; contrasenaTemporal: string } | null>(null);

const formulario = ref<
  DatosRegistroEstudianteAdmin & { modoApoderado?: string; apoderadoId?: string }
>({
  dniEstudiante: '',
  nombresEstudiante: '',
  apellidoPaternoEstudiante: '',
  apellidoMaternoEstudiante: '',
  fechaNacimientoEstudiante: '',
  generoEstudiante: '',
  gradoId: '',
  anioEscolarId: '',
  dniApoderado: '',
  nombresApoderado: '',
  apellidoPaternoApoderado: '',
  apellidoMaternoApoderado: '',
  fechaNacimientoApoderado: '',
  correoApoderado: '',
  telefonoApoderado: '',
  parentesco: 'PADRE',
  modoApoderado: 'CREAR',
  apoderadoId: '',
});

// Los errores se muestran después del primer intento de envío
const intentoEnvio = ref(false);
// Aviso de validación del formulario (los errores del servidor van por useErrorApi)
const avisoValidacion = ref('');
const errores = computed(() =>
  intentoEnvio.value ? validarRegistroAdmin(formulario.value, modoApoderado.value) : {},
);

const OPCIONES_GENERO: OpcionSeleccion[] = [
  { valor: 'Femenino', texto: 'Femenino' },
  { valor: 'Masculino', texto: 'Masculino' },
];

const OPCIONES_PARENTESCO: OpcionSeleccion[] = [
  { valor: 'PADRE', texto: 'Padre' },
  { valor: 'MADRE', texto: 'Madre' },
  { valor: 'TUTOR_LEGAL', texto: 'Tutor Legal' },
];

onMounted(async () => {
  try {
    await store.cargarAnios();
    const anioId = store.anioSeleccionadoId ?? '';
    formulario.value.anioEscolarId = anioId;

    if (anioId) {
      const secciones = await matriculaService.listarSeccionesConVacantes(anioId);
      const unicos = new Map(secciones.map((s) => [s.gradoId, s.gradoNombre]));
      grados.value = [...unicos].map(([valor, texto]) => ({ valor, texto }));
    }
  } catch (error) {
    manejarError(error);
  }
});

// Búsqueda en tiempo real con debouncing
let timeoutBusqueda: ReturnType<typeof setTimeout>;
watch(queryBusqueda, (val) => {
  clearTimeout(timeoutBusqueda);
  if (!val || val.trim().length < 2) {
    resultadosApoderados.value = [];
    return;
  }
  timeoutBusqueda = setTimeout(async () => {
    buscandoApoderados.value = true;
    try {
      resultadosApoderados.value = await matriculaService.buscarApoderados(val);
    } catch {
      // Ignorar error temporal de búsqueda
    } finally {
      buscandoApoderados.value = false;
    }
  }, 300);
});

function seleccionarApoderado(item: (typeof resultadosApoderados.value)[0]) {
  apoderadoSeleccionado.value = item;
  formulario.value.apoderadoId = item.apoderadoId;
}

async function handleSubmit(): Promise<void> {
  limpiarError();
  avisoValidacion.value = '';
  intentoEnvio.value = true;

  if (Object.keys(errores.value).length > 0) {
    avisoValidacion.value = 'Revise los campos marcados antes de registrar al estudiante.';
    return;
  }

  if (modoApoderado.value === 'EXISTENTE' && !apoderadoSeleccionado.value) {
    avisoValidacion.value = 'Debe buscar y seleccionar un apoderado existente.';
    return;
  }

  formulario.value.modoApoderado = modoApoderado.value;
  cargando.value = true;

  try {
    const res = await matriculaService.registrarEstudianteAdmin(formulario.value);

    if (res.credenciales) {
      credencialesGeneradas.value = res.credenciales;
      mostrarModal.value = true;
    } else {
      // Si era vinculado, vuelve directo a gestión
      router.push({ name: 'admin-matricula' });
    }
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

function cerrarYVolver(): void {
  mostrarModal.value = false;
  router.push({ name: 'admin-matricula' });
}
</script>

<template>
  <section class="inscribir-admin">
    <RouterLink :to="{ name: 'admin-matricula' }" class="volver">
      <ArrowLeft aria-hidden="true" /> Volver a Gestión
    </RouterLink>

    <header class="encabezado">
      <h1>Inscribir Nuevo Estudiante (Administrador)</h1>
      <p>
        Crea el registro del estudiante, la matrícula pendiente y gestiona la asignación del
        apoderado.
      </p>
    </header>

    <BaseAlerta v-if="avisoValidacion" tipo="advertencia">{{ avisoValidacion }}</BaseAlerta>
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <!-- novalidate: la validación propia (validarRegistroAdmin) muestra todos los errores a la vez -->
    <form class="formulario" novalidate @submit.prevent="handleSubmit">
      <!-- 1. DATOS DEL ESTUDIANTE -->
      <fieldset class="seccion">
        <legend>1. Datos del Estudiante</legend>
        <div class="grilla">
          <BaseInput
            v-model="formulario.dniEstudiante"
            etiqueta="DNI Estudiante"
            obligatorio
            maxlength="8"
            inputmode="numeric"
            :error="errores.dniEstudiante"
          />
          <BaseInput
            v-model="formulario.nombresEstudiante"
            etiqueta="Nombres"
            obligatorio
            maxlength="100"
            :error="errores.nombresEstudiante"
          />
          <BaseInput
            v-model="formulario.apellidoPaternoEstudiante"
            etiqueta="Apellido Paterno"
            obligatorio
            maxlength="100"
            :error="errores.apellidoPaternoEstudiante"
          />
          <BaseInput
            v-model="formulario.apellidoMaternoEstudiante"
            etiqueta="Apellido Materno"
            maxlength="100"
            :error="errores.apellidoMaternoEstudiante"
          />
          <CampoFecha
            v-model="formulario.fechaNacimientoEstudiante"
            etiqueta="Fecha Nacimiento"
            obligatorio
            :error="errores.fechaNacimientoEstudiante"
          />
          <CampoSeleccion
            v-model="formulario.generoEstudiante"
            etiqueta="Género"
            :opciones="OPCIONES_GENERO"
            placeholder="Sin especificar"
          />
          <CampoSeleccion
            v-model="formulario.gradoId"
            etiqueta="Grado Destino"
            :opciones="grados"
            obligatorio
            placeholder="Seleccione Grado"
            :error="errores.gradoId"
          />
        </div>
      </fieldset>

      <!-- 2. SELECCIÓN DE MODO DE APODERADO -->
      <fieldset class="seccion">
        <legend>2. Datos del Apoderado</legend>

        <!-- Radio Buttons Circulares -->
        <div class="modo-selector">
          <label
            class="tarjeta-radio"
            :class="{ 'tarjeta-radio--activa': modoApoderado === 'CREAR' }"
          >
            <input type="radio" v-model="modoApoderado" value="CREAR" name="modoApoderado" />
            <div class="radio-contenido">
              <strong>Crear nuevo apoderado</strong>
              <span>Genera un nuevo registro de persona y sus credenciales de acceso.</span>
            </div>
          </label>

          <label
            class="tarjeta-radio"
            :class="{ 'tarjeta-radio--activa': modoApoderado === 'EXISTENTE' }"
          >
            <input type="radio" v-model="modoApoderado" value="EXISTENTE" name="modoApoderado" />
            <div class="radio-contenido">
              <strong>Vincular apoderado existente (Hermano/Familiar)</strong>
              <span
                >Busca a un apoderado ya registrado en el colegio para vincularlo sin crear
                credenciales duplicadas.</span
              >
            </div>
          </label>
        </div>

        <!-- OPCIÓN A: CREAR NUEVO APODERADO -->
        <div v-if="modoApoderado === 'CREAR'" class="grilla margen-top">
          <BaseInput
            v-model="formulario.dniApoderado"
            etiqueta="DNI Apoderado"
            obligatorio
            maxlength="8"
            inputmode="numeric"
            :error="errores.dniApoderado"
          />
          <BaseInput
            v-model="formulario.nombresApoderado"
            etiqueta="Nombres"
            obligatorio
            maxlength="100"
            :error="errores.nombresApoderado"
          />
          <BaseInput
            v-model="formulario.apellidoPaternoApoderado"
            etiqueta="Apellido Paterno"
            obligatorio
            maxlength="100"
            :error="errores.apellidoPaternoApoderado"
          />
          <BaseInput
            v-model="formulario.apellidoMaternoApoderado"
            etiqueta="Apellido Materno"
            maxlength="100"
            :error="errores.apellidoMaternoApoderado"
          />
          <CampoFecha
            v-model="formulario.fechaNacimientoApoderado"
            etiqueta="Fecha Nacimiento"
            obligatorio
            :error="errores.fechaNacimientoApoderado"
          />
          <BaseInput
            v-model="formulario.correoApoderado"
            tipo="email"
            etiqueta="Correo de Acceso"
            obligatorio
            maxlength="150"
            :error="errores.correoApoderado"
          />
          <BaseInput
            v-model="formulario.telefonoApoderado"
            tipo="tel"
            etiqueta="Teléfono"
            maxlength="9"
            inputmode="numeric"
            pattern="^\d{9}$"
            ayuda="Exactamente 9 dígitos numéricos"
            :error="errores.telefonoApoderado"
          />
          <CampoSeleccion
            v-model="formulario.parentesco"
            etiqueta="Parentesco"
            :opciones="OPCIONES_PARENTESCO"
            obligatorio
            :error="errores.parentesco"
          />
        </div>

        <!-- OPCIÓN B: BUSCAR Y VINCULAR APODERADO EXISTENTE -->
        <div v-else class="buscador-seccion margen-top">
          <div class="buscador-caja">
            <Search class="icono-buscar" />
            <input
              type="text"
              v-model="queryBusqueda"
              placeholder="Buscar apoderado por DNI, Nombres o Apellidos..."
              class="input-busqueda"
            />
          </div>

          <p v-if="buscandoApoderados" class="subtexto">Buscando en la base de datos...</p>

          <!-- Resultados de la Búsqueda -->
          <div v-if="resultadosApoderados.length > 0" class="lista-resultados">
            <div
              v-for="item in resultadosApoderados"
              :key="item.apoderadoId"
              class="item-resultado"
              :class="{
                'item-resultado--seleccionado':
                  apoderadoSeleccionado?.apoderadoId === item.apoderadoId,
              }"
              @click="seleccionarApoderado(item)"
            >
              <div class="item-info">
                <strong>{{ item.nombreCompleto }}</strong>
                <span
                  >DNI: {{ item.dni }} | Correo: {{ item.correo }} | Teléfono:
                  {{ item.telefono }}</span
                >
              </div>
              <CheckCircle
                v-if="apoderadoSeleccionado?.apoderadoId === item.apoderadoId"
                class="icono-check"
              />
            </div>
          </div>

          <p v-else-if="queryBusqueda.length >= 2 && !buscandoApoderados" class="subtexto error">
            No se encontraron apoderados que coincidan con la búsqueda.
          </p>

          <!-- Tarjeta del Apoderado Seleccionado -->
          <div v-if="apoderadoSeleccionado" class="tarjeta-seleccionado">
            <UserCheck class="icono-user" />
            <div>
              <h3>Apoderado Seleccionado:</h3>
              <p><strong>Nombre:</strong> {{ apoderadoSeleccionado.nombreCompleto }}</p>
              <p>
                <strong>DNI:</strong> {{ apoderadoSeleccionado.dni }} | <strong>Correo:</strong>
                {{ apoderadoSeleccionado.correo }}
              </p>
            </div>
          </div>

          <div class="margen-top">
            <CampoSeleccion
              v-model="formulario.parentesco"
              etiqueta="Parentesco con el nuevo estudiante"
              :opciones="OPCIONES_PARENTESCO"
              obligatorio
              :error="errores.parentesco"
            />
          </div>
        </div>
      </fieldset>

      <div class="acciones">
        <BaseBoton tipo="submit" :icono="UserPlus" :cargando="cargando">
          Registrar e Iniciar Matrícula
        </BaseBoton>
      </div>
    </form>

    <!-- POP-UP MODAL DE CREDENCIALES (Solo en modo CREAR) -->
    <div v-if="mostrarModal" class="modal-overlay">
      <div class="modal-card">
        <div class="modal-icon-success">✓</div>
        <h2>¡Estudiante registrado exitosamente!</h2>
        <p class="modal-subtext">
          Las credenciales de acceso fueron enviadas al correo del apoderado.
        </p>
        <div class="modal-actions">
          <button type="button" class="btn-primary" @click="cerrarYVolver">
            Entendido y Volver
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.inscribir-admin {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  max-width: 900px;
  margin: 0 auto;
}
.volver {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  color: var(--color-primario);
  text-decoration: none;
}
.encabezado h1 {
  font-size: var(--texto-titulo);
  font-weight: 700;
}
.formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
}
.seccion {
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background-color: var(--color-superficie);
}
.seccion legend {
  padding: 0 var(--espacio-sm);
  font-weight: 700;
  color: var(--color-primario);
}
.grilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espacio-md);
}
.margen-top {
  margin-top: 1.25rem;
}

/* Modos Radio Buttons */
.modo-selector {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
}

.tarjeta-radio {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  border: 2px solid #e2e8f0;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.2s ease;
  background-color: #f8fafc;
}

.tarjeta-radio input[type='radio'] {
  margin-top: 0.25rem;
  width: 1.15rem;
  height: 1.15rem;
  accent-color: #1d4ed8;
  cursor: pointer;
}

.tarjeta-radio--activa {
  border-color: #1d4ed8;
  background-color: #eff6ff;
}

.radio-contenido strong {
  display: block;
  font-size: 0.95rem;
  color: #1e293b;
}

.radio-contenido span {
  font-size: 0.825rem;
  color: #64748b;
  line-height: 1.25;
}

/* Buscador de Apoderados */
.buscador-caja {
  position: relative;
  display: flex;
  align-items: center;
}

.icono-buscar {
  position: absolute;
  left: 0.85rem;
  width: 1.2rem;
  height: 1.2rem;
  color: #94a3b8;
}

.input-busqueda {
  width: 100%;
  padding: 0.75rem 0.85rem 0.75rem 2.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  font-size: 0.95rem;
  outline: none;
}

.input-busqueda:focus {
  border-color: #1d4ed8;
  box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.15);
}

.subtexto {
  font-size: 0.85rem;
  color: #64748b;
  margin-top: 0.5rem;
}

.subtexto.error {
  color: #dc2626;
}

.lista-resultados {
  margin-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 220px;
  overflow-y: auto;
}

.item-resultado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  background-color: #ffffff;
  cursor: pointer;
  transition: background 0.15s ease;
}

.item-resultado:hover {
  background-color: #f1f5f9;
}

.item-resultado--seleccionado {
  border-color: #16a34a;
  background-color: #f0fdf4;
}

.item-info strong {
  display: block;
  font-size: 0.95rem;
  color: #0f172a;
}

.item-info span {
  font-size: 0.8rem;
  color: #64748b;
}

.icono-check {
  width: 1.4rem;
  height: 1.4rem;
  color: #16a34a;
}

.tarjeta-seleccionado {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-top: 1rem;
  padding: 1rem;
  background-color: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 0.5rem;
}

.icono-user {
  width: 2rem;
  height: 2rem;
  color: #16a34a;
}

.tarjeta-seleccionado h3 {
  font-size: 0.85rem;
  color: #15803d;
  text-transform: uppercase;
  margin-bottom: 0.25rem;
}

.tarjeta-seleccionado p {
  font-size: 0.9rem;
  color: #1e293b;
  margin: 0;
}

.acciones {
  display: flex;
  justify-content: flex-end;
}

/* Modal Estilos */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(15, 23, 42, 0.65);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 9999;
  backdrop-filter: blur(4px);
}

.modal-card {
  background: #ffffff;
  padding: 2rem;
  border-radius: 1rem;
  max-width: 500px;
  width: 90%;
  box-shadow:
    0 20px 25px -5px rgba(0, 0, 0, 0.1),
    0 8px 10px -6px rgba(0, 0, 0, 0.1);
  text-align: center;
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

.modal-card h2 {
  font-size: 1.35rem;
  color: #1e293b;
  margin-bottom: 0.5rem;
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
}

.credential-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  font-size: 0.95rem;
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
  margin-bottom: 1.5rem;
}

.modal-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}

.btn-copy {
  background-color: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  padding: 0.6rem 1rem;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  background-color: #1d4ed8;
  color: #ffffff;
  border: none;
  padding: 0.6rem 1.25rem;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:hover {
  background-color: #1e40af;
}
</style>
