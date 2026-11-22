<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, CheckCircle2, Lock, Save, Check } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoSeleccion from '@/modules/matricula/components/CampoSeleccion.vue';
import CargaDocumentos from '@/modules/matricula/components/CargaDocumentos.vue';
import FormularioFicha from '@/modules/matricula/components/FormularioFicha.vue';
import TarjetaSeccion from '@/modules/matricula/components/TarjetaSeccion.vue';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import type { FormularioFicha as Formulario } from '@/modules/matricula/types/Matricula';
import { nombreCompleto } from '@/modules/matricula/utils/formato';
import {
  aDatosFicha,
  aValoresFicha,
  validarFicha,
  type ErroresFicha,
  type ValoresFicha,
} from '@/modules/matricula/utils/validacionesMatricula';

const route = useRoute();
const router = useRouter();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const estudianteId = computed(() => String(route.params.estudianteId));
const anioEscolarIdQuery = computed(() =>
  typeof route.query.anioEscolarId === 'string' && route.query.anioEscolarId
    ? route.query.anioEscolarId
    : undefined,
);

const formulario = ref<Formulario | null>(null);
const anioEscolarIdResuelto = ref<string | undefined>(undefined);
const valores = ref<ValoresFicha>(aValoresFicha(null));
const certificado = ref<File | null>(null);
const documentos = ref<File[]>([]);
const gradoId = ref('');
const cargando = ref(true);
const enviando = ref(false);
const intentoEnvio = ref(false);
const mostrarModalConfirmacion = ref(false);
const envioCompletado = ref(false);
const modoEdicionContinuidad = ref(false);
const confirmandoSinCambios = ref(false);
const exitoTextoModal = ref('');

const etapaContinuidadActual = computed(() => {
  return (
    formulario.value?.etapaContinuidad ??
    formulario.value?.etapa_continuidad ??
    null
  );
});

const esAdmision = computed(() => formulario.value?.tipo === 'ADMISION');
const esCorreccion = computed(() => Boolean(formulario.value?.observacion));

const esPendienteConfirmacionFicha = computed(() => {
  if (!formulario.value || esAdmision.value || esCorreccion.value) {
    return false;
  }
  const etapa = etapaContinuidadActual.value;
  return !etapa || etapa === 'PENDIENTE_CONFIRMACION_FICHA' || (etapa as string) === 'SIN_INICIAR';
});

const esSoloLecturaContinuidad = computed(
  () => esPendienteConfirmacionFicha.value && !modoEdicionContinuidad.value,
);

const errores = computed<ErroresFicha>(() => {
  if (!intentoEnvio.value || !formulario.value) {
    return {};
  }
  const exigeCertificado =
    valores.value.exoneracionEducacionFisica &&
    !formulario.value.exoneracionEducacionFisicaVigente &&
    !certificado.value &&
    !esCorreccion.value;
  return validarFicha(valores.value, exigeCertificado);
});

const errorGrado = computed(() => {
  const tieneGrado = Boolean(
    gradoId.value ||
    formulario.value?.gradoDestino?.id ||
    formulario.value?.gradoActual?.id ||
    formulario.value?.gradoId,
  );

  return intentoEnvio.value && esAdmision.value && !tieneGrado
    ? 'Seleccione el grado al que postula.'
    : undefined;
});

const errorDocumentos = computed(() =>
  intentoEnvio.value && esAdmision.value && !esCorreccion.value && documentos.value.length === 0
    ? 'Adjunte al menos un documento del estudiante en PDF.'
    : undefined,
);

const hayErrores = computed(
  () => Object.keys(errores.value).length > 0 || Boolean(errorGrado.value || errorDocumentos.value),
);

async function cargar(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    let targetAnioId = anioEscolarIdQuery.value;
    if (!targetAnioId) {
      const matFamilia = await portalApoderadoService.obtenerMatricula();
      const rep = matFamilia.representados.find((r) => r.estudianteId === estudianteId.value) as
        | (typeof matFamilia.representados[number] & { anioEscolarId?: string })
        | undefined;
      targetAnioId = rep?.anioEscolarId ?? matFamilia.anioEscolarId;
    }
    anioEscolarIdResuelto.value = targetAnioId;

    formulario.value = await portalApoderadoService.obtenerFormulario(
      estudianteId.value,
      targetAnioId,
    );
    valores.value = aValoresFicha(formulario.value.valores);
    gradoId.value = formulario.value.gradoDestino?.id ?? '';
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

watch([valores, certificado, documentos, gradoId], () => limpiarError(), { deep: true });

async function handleEnviar(): Promise<void> {
  intentoEnvio.value = true;
  if (hayErrores.value) {
    return;
  }
  envioCompletado.value = false;
  mostrarModalConfirmacion.value = true;
}

async function confirmarEnvio(): Promise<void> {
  enviando.value = true;
  limpiarError();
  try {
    const idGradoAEnviar =
      gradoId.value ||
      formulario.value?.gradoDestino?.id ||
      formulario.value?.gradoActual?.id ||
      formulario.value?.gradoId ||
      (formulario.value?.grados && formulario.value.grados[0]?.id);

    await portalApoderadoService.enviarSolicitud(
      estudianteId.value,
      {
        ficha: aDatosFicha(valores.value),
        gradoId: idGradoAEnviar,
        anioEscolarId: anioEscolarIdResuelto.value,
      },
      { certificado: certificado.value, documentos: documentos.value },
    );

    exitoTextoModal.value =
      'La ficha de datos ha sido enviada a revisión institucional correctamente. Redirigiendo al portal...';
    envioCompletado.value = true;
    setTimeout(() => {
      mostrarModalConfirmacion.value = false;
      router.push({ name: 'apoderado-matricula', query: { estudiante: estudianteId.value } });
    }, 1500);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    enviando.value = false;
  }
}

async function handleConfirmarSinCambios(): Promise<void> {
  confirmandoSinCambios.value = true;
  limpiarError();
  try {
    let matriculaId = formulario.value?.matriculaId ?? formulario.value?.id;
    if (!matriculaId) {
      const matFamilia = await portalApoderadoService.obtenerMatricula(
        anioEscolarIdResuelto.value,
      );
      const rep = matFamilia.representados.find((r) => r.estudianteId === estudianteId.value);
      matriculaId = rep?.matriculaId ?? undefined;
    }
    if (!matriculaId) {
      throw new Error('No se encontró la matrícula vigente del estudiante.');
    }

    await portalApoderadoService.confirmarFichaSinCambios(matriculaId);
    exitoTextoModal.value =
      '¡Datos confirmados sin modificaciones! La ficha quedó conforme y no requiere validación manual.';
    envioCompletado.value = true;
    mostrarModalConfirmacion.value = true;
    setTimeout(() => {
      mostrarModalConfirmacion.value = false;
      router.push({ name: 'apoderado-matricula', query: { estudiante: estudianteId.value } });
    }, 1500);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    confirmandoSinCambios.value = false;
  }
}

function handleHabilitarEdicion(): void {
  modoEdicionContinuidad.value = true;
}

function limpiarNombreArchivo(nombre: string): string {
  return nombre.replace(/^\d+[-_]/, '');
}

function handleCancelar(): void {
  router.push({ name: 'apoderado-matricula', query: { estudiante: estudianteId.value } });
}

onMounted(cargar);
</script>

<template>
  <section class="ficha-matricula">
    <RouterLink
      :to="{ name: 'apoderado-matricula', query: { estudiante: estudianteId } }"
      class="ficha-matricula__volver"
    >
      <ArrowLeft aria-hidden="true" /> Volver a Matrícula
    </RouterLink>

    <header>
      <h1 class="ficha-matricula__titulo">Verificación y Actualización de Datos</h1>
      <p v-if="formulario" class="ficha-matricula__subtitulo">
        Revisa los datos oficiales y actualiza la información de contacto y salud de
        {{ nombreCompleto(formulario) }}
      </p>
    </header>

    <BaseLoader v-if="cargando" texto="Cargando datos..." />
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="ficha-matricula__lista">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <form
      v-if="formulario"
      class="ficha-matricula__formulario"
      novalidate
      @submit.prevent="handleEnviar"
    >
      <BaseAlerta v-if="formulario.observacion" tipo="advertencia" titulo="Observación del colegio">
        {{ formulario.observacion }}
      </BaseAlerta>

      <TarjetaSeccion :paso="1" titulo="Datos básicos (Solo lectura)">
        <template #acciones>
          <span class="ficha-matricula__insignia"><Lock aria-hidden="true" /> No modificable</span>
        </template>
        <div class="ficha-matricula__grilla">
          <BaseInput
            :model-value="nombreCompleto(formulario)"
            etiqueta="Nombres completos"
            deshabilitado
          />
          <BaseInput
            :model-value="formulario.dni"
            etiqueta="Documento de identidad (DNI)"
            deshabilitado
          />
          <CampoSeleccion
            v-if="esAdmision"
            v-model="gradoId"
            :etiqueta="`Grado al que postula (${formulario.anio})`"
            obligatorio
            deshabilitado
            placeholder="Seleccione el grado"
            :opciones="formulario.grados.map((g) => ({ valor: g.id, texto: g.nombre }))"
            :error="errorGrado"
          />
          <BaseInput
            v-else
            :model-value="formulario.gradoDestino?.nombre ?? '—'"
            :etiqueta="`Grado destino (${formulario.anio})`"
            deshabilitado
          />
        </div>
        <p class="ficha-matricula__nota">
          Para correcciones en datos civiles, acérquese a Secretaría General con la partida de
          nacimiento física.
        </p>
      </TarjetaSeccion>

      <TarjetaSeccion
        v-if="esAdmision"
        :paso="2"
        titulo="Documentos del estudiante"
        descripcion="DNI, partida de nacimiento y certificado de estudios del colegio de procedencia, en PDF"
      >
        <div
          v-if="formulario.documentosPrevios?.length"
          class="ficha-matricula__documentos-previos"
        >
          <p class="ficha-matricula__nota">
            <strong>Documentos adjuntados anteriormente:</strong>
          </p>
          <ul class="ficha-matricula__lista-archivos">
            <li v-for="doc in formulario.documentosPrevios" :key="doc">
              📄 {{ limpiarNombreArchivo(doc) }}
            </li>
          </ul>
          <p class="ficha-matricula__nota" style="margin-top: 8px">
            Si no necesita cambiar sus documentos, puede dejar esta sección sin adjuntar archivos
            nuevos.
          </p>
        </div>

        <CargaDocumentos v-model="documentos" />

        <p v-if="errorDocumentos" class="ficha-matricula__error" role="alert">
          {{ errorDocumentos }}
        </p>
      </TarjetaSeccion>

      <FormularioFicha
        v-model="valores"
        v-model:certificado="certificado"
        :paso="esAdmision ? 3 : 2"
        :deshabilitado="esSoloLecturaContinuidad"
        :errores="errores"
        :grupo-sanguineo-verificado="formulario.grupoSanguineoVerificado"
        :exoneracion-fisica-vigente="formulario.exoneracionEducacionFisicaVigente"
        :certificado-previo="esCorreccion ? 'certificado médico enviado anteriormente' : null"
      />

      <BaseAlerta v-if="intentoEnvio && hayErrores" tipo="error">
        Revise los campos marcados en rojo antes de enviar.
      </BaseAlerta>

      <div v-if="esSoloLecturaContinuidad" class="via-rapida-banner">
        <BaseAlerta tipo="info">
          Los datos del estudiante han sido prellenados con la información del periodo anterior.
          Si los datos siguen siendo los mismos, puede confirmar directamente sin esperar validación.
        </BaseAlerta>
      </div>

      <div class="ficha-matricula__acciones">
        <!-- Modo solo lectura inicial (Continuidad sin cambios aún) -->
        <template v-if="esSoloLecturaContinuidad">
          <BaseBoton
            type="button"
            variante="secundario"
            :deshabilitado="confirmandoSinCambios"
            @click="handleHabilitarEdicion"
          >
            Quiero modificar algún dato
          </BaseBoton>
          <BaseBoton
            type="button"
            :icono="Check"
            :cargando="confirmandoSinCambios"
            @click="handleConfirmarSinCambios"
          >
            Está todo conforme, mantener la ficha de datos
          </BaseBoton>
        </template>

        <!-- Modo edición habilitado (o Admisión / Observada): muestra Cancelar y Enviar a revisión -->
        <template v-else>
          <BaseBoton
            type="button"
            variante="eliminar"
            :deshabilitado="enviando"
            @click="handleCancelar"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton type="submit" :icono="Save" :cargando="enviando">
            Confirmar Datos y Enviar a Revisión
          </BaseBoton>
        </template>
      </div>
    </form>
  </section>

  <!-- Modal de confirmación y estado de envío -->
  <BaseModal
    v-model="mostrarModalConfirmacion"
    :titulo="
      enviando ? '' : envioCompletado ? 'Ficha enviada con éxito' : 'Enviar ficha a revisión'
    "
    :persistente="enviando || envioCompletado"
    rol="alertdialog"
  >
    <div v-if="enviando" class="modal-carga">
      <BaseLoader tamano="grande" texto="Enviando ficha de datos..." />
    </div>

    <div v-else-if="envioCompletado" class="modal-exito-contenido">
      <div class="modal-icono-exito">
        <CheckCircle2 aria-hidden="true" />
      </div>
      <p class="modal-exito-texto">
        {{
          exitoTextoModal ||
          'La ficha de datos ha sido enviada a revisión institucional correctamente. Redirigiendo al portal...'
        }}
      </p>
    </div>

    <template v-else>
      <p class="modal-confirmacion-texto">
        ¿Está seguro de que desea enviar la ficha de datos del estudiante para revisión
        institucional?
      </p>
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="modal-alerta">
        {{ mensaje }}
      </BaseAlerta>
    </template>

    <template v-if="!enviando && !envioCompletado" #pie>
      <BaseBoton variante="cancelar" data-autofocus @click="mostrarModalConfirmacion = false">
        Cancelar
      </BaseBoton>
      <BaseBoton @click="confirmarEnvio"> Sí, enviar ficha </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.ficha-matricula {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  max-width: 1040px;
}

.ficha-matricula__volver {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  align-self: flex-start;
  font-size: var(--texto-secundario);
  color: var(--color-primario);
  text-decoration: none;
}

.ficha-matricula__volver svg {
  width: 16px;
  height: 16px;
}

.ficha-matricula__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
}

.ficha-matricula__subtitulo,
.ficha-matricula__nota {
  color: var(--color-texto-secundario);
}

.ficha-matricula__nota {
  font-size: var(--texto-pequeno);
}

.ficha-matricula__formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.ficha-matricula__grilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espacio-lg);
}

.ficha-matricula__insignia {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  border: 1px solid var(--color-borde);
  border-radius: 999px;
}

.ficha-matricula__insignia svg {
  width: 12px;
  height: 12px;
}

.ficha-matricula__lista {
  padding-left: var(--espacio-xl);
  margin-top: var(--espacio-xs);
}

.ficha-matricula__error {
  font-size: var(--texto-pequeno);
  color: var(--color-error);
}

.ficha-matricula__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  justify-content: flex-end;
}

.modal-carga {
  padding: var(--espacio-lg) 0;
}

.modal-confirmacion-texto {
  line-height: 1.5;
  color: var(--color-texto);
}

.modal-alerta {
  margin-top: var(--espacio-md);
}

.modal-exito-contenido {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--espacio-md) 0;
  text-align: center;
}

.modal-icono-exito {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: var(--espacio-md);
  color: var(--color-exito, #16a34a);
  background-color: color-mix(in srgb, var(--color-exito, #16a34a) 15%, transparent);
  border-radius: 50%;
}

.modal-icono-exito svg {
  width: 30px;
  height: 30px;
}

.modal-exito-texto {
  font-size: var(--texto-normal);
  line-height: 1.5;
  color: var(--color-texto);
}
</style>
