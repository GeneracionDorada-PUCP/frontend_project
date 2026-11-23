<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeft, UserPlus, Search, CheckCircle, UserCheck } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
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
    <BotonVolver
      :destino="{ name: 'admin-matricula' }"
      texto="Volver a Gestión"
    />

    <PageHeader
      titulo="Inscribir Nuevo Estudiante (Administrador)"
      subtitulo="Crea el registro del estudiante, la matrícula pendiente y gestiona la asignación del apoderado."
    />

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
    <BaseModal
      v-model="mostrarModal"
      tamano="sm"
      titulo="¡Estudiante registrado exitosamente!"
      @cerrar="cerrarYVolver"
    >
      <div class="modal-card-exito">
        <div class="modal-icon-success">
          <CheckCircle aria-hidden="true" />
        </div>
        <p class="modal-subtext">
          Las credenciales de acceso fueron enviadas al correo del apoderado.
        </p>
      </div>
      <template #pie>
        <BaseBoton @click="cerrarYVolver">Entendido y Volver</BaseBoton>
      </template>
    </BaseModal>
  </section>
</template>

<style scoped>
.inscribir-admin {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  max-width: var(--ancho-contenido-max);
  margin: 0 auto;
}

.volver {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  align-self: flex-start;
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-decoration: none;
  border-radius: var(--radio-xs);
}

.volver:hover {
  text-decoration: underline;
}

.volver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.volver svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.encabezado h1 {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.encabezado p {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-2xl);
}

.seccion {
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.seccion legend {
  padding: 0 var(--espaciado-sm);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
}

.grilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-lg);
}

.margen-top {
  margin-top: var(--espaciado-xl);
}

/* 4.4.4 Radio Cards de modo de apoderado */
.modo-selector {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: var(--espaciado-lg);
}

.tarjeta-radio {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  padding: var(--espaciado-lg);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-md);
  transition:
    border-color var(--transicion-hover) ease-out,
    background-color var(--transicion-hover) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.tarjeta-radio:hover {
  border-color: var(--color-primario);
}

.tarjeta-radio input[type='radio'] {
  width: var(--icono-md);
  height: var(--icono-md);
  margin-top: var(--espaciado-xs);
  cursor: pointer;
  accent-color: var(--color-primario);
}

.tarjeta-radio--activa {
  background-color: var(--color-primario-8);
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.radio-contenido strong {
  display: block;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.radio-contenido span {
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

/* 4.1.3 Buscador de Apoderados */
.buscador-caja {
  position: relative;
  display: flex;
  align-items: center;
}

.icono-buscar {
  position: absolute;
  left: var(--espaciado-md);
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-icono-utilitario);
  pointer-events: none;
}

.input-busqueda {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md) 0 var(--espaciado-4xl);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  outline: none;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.input-busqueda::placeholder {
  color: var(--color-placeholder);
}

.input-busqueda:focus {
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.subtexto {
  margin-top: var(--espaciado-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.subtexto.error {
  color: var(--color-error);
}

.lista-resultados {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  max-height: 220px;
  margin-top: var(--espaciado-md);
  overflow-y: auto;
}

.item-resultado {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--espaciado-md) var(--espaciado-lg);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  transition: background-color var(--transicion-hover) ease-out;
}

.item-resultado:hover {
  background-color: var(--color-primario-8);
}

.item-resultado--seleccionado {
  background-color: var(--color-exito-10);
  border-color: var(--color-exito);
}

.item-info strong {
  display: block;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.item-info span {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.icono-check {
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-exito);
}

.tarjeta-seleccionado {
  display: flex;
  gap: var(--espaciado-lg);
  align-items: center;
  padding: var(--espaciado-lg);
  margin-top: var(--espaciado-lg);
  background-color: var(--color-exito-10);
  border: 1px solid var(--color-exito-40);
  border-radius: var(--radio-md);
}

.icono-user {
  flex-shrink: 0;
  width: var(--icono-lg);
  height: var(--icono-lg);
  color: var(--color-exito);
}

.tarjeta-seleccionado h3 {
  margin-bottom: var(--espaciado-xs);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-exito);
}

.tarjeta-seleccionado p {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.acciones {
  display: flex;
  justify-content: flex-end;
}

.modal-card-exito {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.modal-icon-success {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--espaciado-5xl);
  height: var(--espaciado-5xl);
  margin: 0 auto var(--espaciado-md);
  color: var(--color-exito);
  background-color: var(--color-exito-15);
  border-radius: var(--radio-circulo);
}

.modal-icon-success svg {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

.modal-subtext {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}
</style>
