<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Check,
  LoaderCircle,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Shield,
  ShieldCheck,
  User,
  X,
} from '@lucide/vue';

import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

import {
  perfilService,
  type ActualizarPerfilPayload,
  type PerfilUsuario,
} from '../services/perfilService';

const toast = useToast();
const router = useRouter();
const { mensaje: errorApi, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const cargando = ref(true);
const guardando = ref(false);
const editando = ref(false);
const perfil = ref<PerfilUsuario | null>(null);

const formulario = reactive({
  telefono: '',
  correo: '',
  direccion: '',
});

const errores = reactive({
  telefono: '',
  correo: '',
  direccion: '',
});

const apellidosCompletos = computed(() => {
  if (!perfil.value) {return '';}
  return perfil.value.apellidoMaterno
    ? `${perfil.value.apellidoPaterno} ${perfil.value.apellidoMaterno}`
    : perfil.value.apellidoPaterno;
});

function formatearFecha(fechaIso: string): string {
  if (!fechaIso) {return 'No registrada';}
  const partes = fechaIso.slice(0, 10).split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return fechaIso;
}

function limpiarErroresFormulario(): void {
  errores.telefono = '';
  errores.correo = '';
  errores.direccion = '';
}

function sincronizarFormularioDesdePerfil(): void {
  formulario.telefono = perfil.value?.telefono ?? '';
  formulario.correo = perfil.value?.correo ?? '';
  formulario.direccion = perfil.value?.direccion ?? '';
  limpiarErroresFormulario();
}

async function cargarPerfil(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    perfil.value = await perfilService.obtenerMiPerfil();
    sincronizarFormularioDesdePerfil();
  } catch (err) {
    manejarError(err);
  } finally {
    cargando.value = false;
  }
}

function iniciarEdicion(): void {
  sincronizarFormularioDesdePerfil();
  limpiarError();
  editando.value = true;
}

function cancelarEdicion(): void {
  sincronizarFormularioDesdePerfil();
  limpiarError();
  editando.value = false;
}

function validarFormulario(): boolean {
  limpiarErroresFormulario();
  let esValido = true;

  const telefonoLimpio = formulario.telefono.trim();
  const correoLimpio = formulario.correo.trim();
  const direccionLimpia = formulario.direccion.trim();

  if (telefonoLimpio.length > 0) {
    if (telefonoLimpio.length > 20) {
      errores.telefono = 'El teléfono no puede superar los 20 caracteres';
      esValido = false;
    } else if (!/^[0-9+\-\s()]{7,20}$/.test(telefonoLimpio)) {
      errores.telefono =
        'El teléfono debe contener entre 7 y 20 caracteres válidos (dígitos, espacios, +, - o paréntesis)';
      esValido = false;
    }
  }

  if (correoLimpio.length > 0) {
    if (correoLimpio.length > 150) {
      errores.correo = 'El correo electrónico no puede superar los 150 caracteres';
      esValido = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
      errores.correo = 'El correo electrónico de contacto no tiene un formato válido';
      esValido = false;
    }
  }

  if (direccionLimpia.length > 200) {
    errores.direccion = 'La dirección no puede superar los 200 caracteres';
    esValido = false;
  }

  return esValido;
}

async function guardarCambios(): Promise<void> {
  if (!validarFormulario()) {
    return;
  }

  guardando.value = true;
  limpiarError();

  const payload: ActualizarPerfilPayload = {
    telefono: formulario.telefono.trim() || null,
    correo: formulario.correo.trim() || null,
    direccion: formulario.direccion.trim() || null,
  };

  try {
    const actualizado = await perfilService.actualizarMiPerfil(payload);
    perfil.value = actualizado;
    sincronizarFormularioDesdePerfil();
    editando.value = false;
    toast.exito('Datos de contacto actualizados correctamente');
  } catch (err) {
    manejarError(err);
  } finally {
    guardando.value = false;
  }
}

/** Lleva a la página donde se cambia la contraseña de acceso. */
function irACambiarContrasena(): void {
  void router.push({ name: 'cambiar-contrasena' });
}

onMounted(() => {
  void cargarPerfil();
});
</script>

<template>
  <section class="mi-perfil">
    <PageHeader
      titulo="Mi Perfil"
      subtitulo="Consulta tu información personal registrada y mantén actualizados tus datos de contacto."
    />

    <BaseAlerta
      v-if="errorApi"
      :tipo="tipoAlerta"
      :mensaje="errorApi"
      cerrable
      class="mi-perfil__alerta"
      @cerrar="limpiarError"
    />

    <div v-if="cargando" class="mi-perfil__cargando" role="status" aria-live="polite">
      <LoaderCircle class="mi-perfil__spinner" aria-hidden="true" />
      <p>Cargando datos de tu perfil...</p>
    </div>

    <div v-else-if="perfil" class="mi-perfil__grid">
      <!-- SECCIÓN 1: DATOS DE IDENTIDAD Y ACCESO (SOLO LECTURA - TR-H14 / TR-H17 CA2) -->
      <article class="mi-perfil__tarjeta" aria-labelledby="titulo-identidad">
        <header class="mi-perfil__cabecera-tarjeta">
          <div class="mi-perfil__titulo-bloque">
            <User class="mi-perfil__icono-seccion" aria-hidden="true" />
            <div>
              <h2 id="titulo-identidad" class="mi-perfil__subtitulo">
                Datos de Identidad y Acceso
              </h2>
              <p class="mi-perfil__descripcion">
                Información oficial registrada por la institución (solo lectura).
              </p>
            </div>
          </div>
          <span class="mi-perfil__etiqueta-lectura">
            <Lock class="mi-perfil__icono-mini" aria-hidden="true" />
            Solo lectura
          </span>
        </header>

        <dl class="mi-perfil__lista-datos">
          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">Nombres</dt>
            <dd class="mi-perfil__valor" data-testid="perfil-nombres">{{ perfil.nombres }}</dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">Apellidos</dt>
            <dd class="mi-perfil__valor" data-testid="perfil-apellidos">
              {{ apellidosCompletos }}
            </dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">DNI / Documento</dt>
            <dd class="mi-perfil__valor" data-testid="perfil-dni">{{ perfil.dni }}</dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">Fecha de nacimiento</dt>
            <dd class="mi-perfil__valor" data-testid="perfil-fecha-nacimiento">
              {{ formatearFecha(perfil.fechaNacimiento) }}
            </dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">Género</dt>
            <dd class="mi-perfil__valor" data-testid="perfil-genero">
              {{ perfil.genero || 'No registrado' }}
            </dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">Correo de acceso</dt>
            <dd class="mi-perfil__valor" data-testid="perfil-correo-acceso">
              {{ perfil.correoAcceso }}
            </dd>
          </div>

          <div class="mi-perfil__campo-lectura mi-perfil__campo-lectura--completo">
            <dt class="mi-perfil__etiqueta">
              <Shield class="mi-perfil__icono-mini" aria-hidden="true" />
              Roles asignados
            </dt>
            <dd class="mi-perfil__roles" data-testid="perfil-roles">
              <BaseBadgeEstado
                v-for="rol in perfil.roles"
                :key="rol"
                estado="activo"
                :etiqueta="rol"
              />
            </dd>
          </div>
        </dl>
      </article>

      <!-- SECCIÓN 2: DATOS DE CONTACTO (EDITABLES - TR-H17) -->
      <article class="mi-perfil__tarjeta" aria-labelledby="titulo-contacto">
        <header class="mi-perfil__cabecera-tarjeta">
          <div class="mi-perfil__titulo-bloque">
            <Phone class="mi-perfil__icono-seccion" aria-hidden="true" />
            <div>
              <h2 id="titulo-contacto" class="mi-perfil__subtitulo">Datos de Contacto</h2>
              <p class="mi-perfil__descripcion">
                Información personal de contacto que puedes mantener actualizada.
              </p>
            </div>
          </div>

          <BaseBoton
            v-if="!editando"
            variante="secundario"
            :icono="Pencil"
            data-testid="btn-editar-contacto"
            @click="iniciarEdicion"
          >
            Editar datos de contacto
          </BaseBoton>
        </header>

        <!-- MODO LECTURA DE CONTACTO -->
        <dl v-if="!editando" class="mi-perfil__lista-datos mi-perfil__lista-datos--una-columna">
          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">
              <Phone class="mi-perfil__icono-mini" aria-hidden="true" />
              Teléfono de contacto
            </dt>
            <dd class="mi-perfil__valor" data-testid="perfil-telefono">
              {{ perfil.telefono || 'No registrado' }}
            </dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">
              <Mail class="mi-perfil__icono-mini" aria-hidden="true" />
              Correo personal de contacto
            </dt>
            <dd class="mi-perfil__valor" data-testid="perfil-correo-contacto">
              {{ perfil.correo || 'No registrado' }}
            </dd>
          </div>

          <div class="mi-perfil__campo-lectura">
            <dt class="mi-perfil__etiqueta">
              <MapPin class="mi-perfil__icono-mini" aria-hidden="true" />
              Dirección domiciliaria
            </dt>
            <dd class="mi-perfil__valor" data-testid="perfil-direccion">
              {{ perfil.direccion || 'No registrada' }}
            </dd>
          </div>
        </dl>

        <!-- MODO EDICIÓN DE CONTACTO -->
        <form
          v-else
          class="mi-perfil__formulario"
          novalidate
          data-testid="form-editar-contacto"
          @submit.prevent="guardarCambios"
        >
          <BaseInput
            id="input-telefono"
            v-model="formulario.telefono"
            tipo="tel"
            etiqueta="Teléfono de contacto"
            placeholder="Ej. 987654321"
            :error="errores.telefono || undefined"
            :deshabilitado="guardando"
          />

          <BaseInput
            id="input-correo-contacto"
            v-model="formulario.correo"
            tipo="email"
            etiqueta="Correo personal de contacto"
            placeholder="Ej. nombre.apellido@correo.com"
            :error="errores.correo || undefined"
            :deshabilitado="guardando"
          />

          <BaseInput
            id="input-direccion"
            v-model="formulario.direccion"
            tipo="text"
            etiqueta="Dirección domiciliaria"
            placeholder="Ej. Av. Los Próceres 450, Surco"
            :error="errores.direccion || undefined"
            :deshabilitado="guardando"
          />

          <div class="mi-perfil__acciones-formulario">
            <BaseBoton
              tipo="button"
              variante="cancelar"
              :icono="X"
              :deshabilitado="guardando"
              data-testid="btn-cancelar-contacto"
              @click="cancelarEdicion"
            >
              Cancelar
            </BaseBoton>

            <BaseBoton
              tipo="submit"
              variante="primario"
              :icono="Check"
              :cargando="guardando"
              data-testid="btn-guardar-contacto"
            >
              Guardar cambios
            </BaseBoton>
          </div>
        </form>
      </article>

    </div>

    <!-- SECCIÓN 3: SEGURIDAD (CAMBIO DE CONTRASEÑA - TR-H16) -->
    <article
      v-if="perfil"
      class="mi-perfil__tarjeta"
      aria-labelledby="titulo-seguridad"
    >
      <header class="mi-perfil__cabecera-tarjeta mi-perfil__cabecera-tarjeta--sin-borde">
        <div class="mi-perfil__titulo-bloque">
          <ShieldCheck class="mi-perfil__icono-seccion" aria-hidden="true" />
          <div>
            <h2 id="titulo-seguridad" class="mi-perfil__subtitulo">Seguridad</h2>
            <p class="mi-perfil__descripcion">
              Proteja su cuenta cambiando su contraseña de acceso cuando lo necesite.
            </p>
          </div>
        </div>

        <BaseBoton
          variante="secundario"
          :icono="Lock"
          data-testid="btn-cambiar-contrasena"
          @click="irACambiarContrasena"
        >
          Cambiar contraseña
        </BaseBoton>
      </header>
    </article>
  </section>
</template>

<style scoped>
.mi-perfil {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.mi-perfil__alerta {
  margin-bottom: var(--espacio-md);
}

.mi-perfil__cargando {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-md);
  padding: var(--espacio-xxl);
  color: var(--color-texto-secundario);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.mi-perfil__spinner {
  width: 32px;
  height: 32px;
  color: var(--color-primario);
  animation: giro-spinner 1s linear infinite;
}

@keyframes giro-spinner {
  to {
    transform: rotate(360deg);
  }
}

.mi-perfil__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: var(--espacio-xl);
  align-items: start;
}

.mi-perfil__tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  padding: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.mi-perfil__cabecera-tarjeta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
}

/* La cabecera de la tarjeta de seguridad no lleva cuerpo debajo: sin división ni relleno. */
.mi-perfil__cabecera-tarjeta--sin-borde {
  padding-bottom: 0;
  border-bottom: none;
}

.mi-perfil__titulo-bloque {
  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
}

.mi-perfil__icono-seccion {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  margin-top: 2px;
  color: var(--color-primario);
}

.mi-perfil__subtitulo {
  margin: 0;
  font-size: var(--texto-subtitulo);
  font-weight: 600;
  color: var(--color-texto);
}

.mi-perfil__descripcion {
  margin: var(--espacio-xs) 0 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.mi-perfil__etiqueta-lectura {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  padding: var(--espacio-xs) var(--espacio-md);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-pildora);
}

.mi-perfil__icono-mini {
  width: 14px;
  height: 14px;
}

.mi-perfil__lista-datos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg);
  margin: 0;
}

.mi-perfil__lista-datos--una-columna {
  grid-template-columns: 1fr;
}

.mi-perfil__campo-lectura {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  padding: var(--espacio-md);
  background-color: var(--color-fondo);
  border-radius: var(--radio);
}

.mi-perfil__campo-lectura--completo {
  grid-column: 1 / -1;
}

.mi-perfil__etiqueta {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto-secundario);
}

.mi-perfil__valor {
  margin: 0;
  font-size: var(--texto-normal);
  font-weight: 600;
  color: var(--color-texto);
  word-break: break-word;
}

.mi-perfil__roles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  margin: var(--espacio-xs) 0 0;
}

.mi-perfil__formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.mi-perfil__acciones-formulario {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  justify-content: flex-end;
  padding-top: var(--espacio-sm);
}

@media (max-width: 640px) {
  .mi-perfil__lista-datos {
    grid-template-columns: 1fr;
  }
}
</style>
