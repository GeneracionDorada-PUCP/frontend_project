<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  HeartPulse,
  Info,
  Pencil,
  Scale,
  ShieldCheck,
  UserRound,
  Users,
} from '@lucide/vue';

import BaseCabeceraEntidad from '@/shared/components/data/BaseCabeceraEntidad.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import TablaObligaciones from '@/modules/matricula/components/TablaObligaciones.vue';
import SelectorSeccion from '@/modules/matricula/components/SelectorSeccion.vue';
import TarjetaSeccion from '@/modules/matricula/components/TarjetaSeccion.vue';
import { matriculaService } from '@/modules/matricula/services/matriculaService';
import type {
  CampoComparado,
  DocumentoMatricula,
  GrupoCampo,
  ObligacionPago,
  RevisionSolicitud,
} from '@/modules/matricula/types/Matricula';
import {
  diasHasta,
  formatearFecha,
  formatearFechaHora,
  formatearSoles,
  formatearTamano,
  formatearValorCampo,
  nombreCompleto,
} from '@/modules/matricula/utils/formato';
import { calcularLiquidacion } from '@/modules/matricula/utils/liquidacion';
import {
  MOTIVO_DESCUENTO_MAXIMO,
  validarMotivoDescuento,
  validarPorcentaje,
} from '@/modules/matricula/utils/validacionesMatricula';

const route = useRoute();
const router = useRouter();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const idObservacion = useId();

const revision = ref<RevisionSolicitud | null>(null);
const cobros = ref<ObligacionPago[]>([]);
const cargando = ref(true);
const procesando = ref(false);
const exito = ref('');
const porcentaje = ref('0');
const motivoDescuento = ref('');
const editandoDescuento = ref(false);
const mostrarObservacion = ref(false);
const observacion = ref('');
const intentoObservar = ref(false);

// Control de visibilidad del Modal de Éxito
const mostrarModalExito = ref(false);

// Control de visibilidad del Modal de Confirmación de Aprobación
const mostrarModalConfirmacionAprobacion = ref(false);
const aprobacionCompletada = ref(false);

// Control de visibilidad del Modal de Confirmación de Devolución/Observación
const mostrarModalConfirmacionObservar = ref(false);
const observacionCompletada = ref(false);

const matriculaId = computed(() => String(route.params.id));
const pendiente = computed(() => revision.value?.estado === 'PENDIENTE_VALIDACION');
const aprobada = computed(
  () => revision.value?.estado === 'PENDIENTE_PAGO' || revision.value?.estado === 'MATRICULADO',
);

const GRUPOS: { grupo: GrupoCampo; titulo: string; icono: typeof Users }[] = [
  { grupo: 'COMPLEMENTARIOS', titulo: 'Datos de contacto', icono: UserRound },
  { grupo: 'EMERGENCIA', titulo: 'Contacto de emergencia', icono: Users },
  { grupo: 'SALUD', titulo: 'Salud', icono: HeartPulse },
];

const camposPorGrupo = computed(() => {
  const mapa = new Map<GrupoCampo, CampoComparado[]>();
  for (const campo of revision.value?.campos ?? []) {
    mapa.set(campo.grupo, [...(mapa.get(campo.grupo) ?? []), campo]);
  }
  return mapa;
});

const exoneracion = (clave: string) =>
  revision.value?.campos.find((c) => c.clave === clave) ?? null;

const errorPorcentaje = computed(() => validarPorcentaje(porcentaje.value));
const errorMotivoDescuento = computed(() =>
  validarMotivoDescuento(Number(porcentaje.value), motivoDescuento.value),
);
const porcentajeNumero = computed(() =>
  errorPorcentaje.value ? (revision.value?.porcentajeDescuento ?? 0) : Number(porcentaje.value),
);
/** El derecho de matrícula es igual para todos: el descuento solo se aplica a las pensiones. */
const vistaPrevia = computed(() =>
  revision.value?.tarifas ? calcularLiquidacion(revision.value.tarifas.montoMatricula, 0) : null,
);
const pensionPrevia = computed(() =>
  revision.value?.tarifas
    ? calcularLiquidacion(revision.value.tarifas.montoPension, porcentajeNumero.value)
    : null,
);

/** Sección que elige el encargado; no hay asignación automática. */
const seccionElegida = ref('');
const intentoAprobar = ref(false);
const errorSeccion = computed(() =>
  intentoAprobar.value && !seccionElegida.value
    ? 'Elija la sección antes de emitir la orden de pago.'
    : undefined,
);
const nombreSeccionElegida = computed(
  () =>
    revision.value?.seccionesDisponibles.find((s) => s.id === seccionElegida.value)?.nombre ?? '',
);

const hayVacantesDisponibles = computed(() =>
  (revision.value?.seccionesDisponibles ?? []).some((s) => s.vacantes > 0),
);

const puedeAprobar = computed(
  () =>
    pendiente.value &&
    hayVacantesDisponibles.value &&
    Boolean(seccionElegida.value) &&
    !errorPorcentaje.value &&
    !errorMotivoDescuento.value &&
    revision.value?.tarifas !== null &&
    (revision.value?.impedimentos.length ?? 0) === 0,
);

const errorObservacion = computed(() => {
  if (!intentoObservar.value) {
    return undefined;
  }
  const texto = observacion.value.trim();
  if (texto.length < 10) {
    return 'Explique a la familia qué debe corregir (al menos 10 caracteres).';
  }
  return texto.length > 500 ? 'La observación no debe superar los 500 caracteres.' : undefined;
});

function aplicarRevision(datos: RevisionSolicitud): void {
  revision.value = datos;
  porcentaje.value = String(datos.porcentajeDescuento);
  motivoDescuento.value = datos.motivoDescuento ?? '';
}

async function cargarCobros(): Promise<void> {
  if (aprobada.value) {
    cobros.value = (await matriculaService.obtener(matriculaId.value)).obligaciones ?? [];
  }
}

async function cargar(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    aplicarRevision(await matriculaService.obtenerRevision(matriculaId.value));
    await cargarCobros();
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

watch([porcentaje, observacion], () => {
  limpiarError();
  exito.value = '';
});

async function handleAprobar(): Promise<void> {
  intentoAprobar.value = true;
  if (!puedeAprobar.value) {
    return;
  }
  aprobacionCompletada.value = false;
  mostrarModalConfirmacionAprobacion.value = true;
}

async function confirmarAprobacion(): Promise<void> {
  procesando.value = true;
  limpiarError();
  try {
    aplicarRevision(
      await matriculaService.aprobar(matriculaId.value, {
        seccionGradoAnioId: seccionElegida.value,
        porcentajeDescuento: Number(porcentaje.value),
        motivoDescuento: motivoDescuento.value.trim() || undefined,
      }),
    );
    await cargarCobros();
    exito.value = `Ficha aprobada. Se asignó la Sección ${revision.value?.seccionAsignada?.nombre ?? ''} y se emitió la orden de pago.`;
    aprobacionCompletada.value = true;
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    procesando.value = false;
  }
}

async function handleObservar(): Promise<void> {
  intentoObservar.value = true;
  if (errorObservacion.value) {
    return;
  }
  observacionCompletada.value = false;
  mostrarModalConfirmacionObservar.value = true;
}

async function confirmarObservar(): Promise<void> {
  procesando.value = true;
  limpiarError();
  try {
    aplicarRevision(await matriculaService.observar(matriculaId.value, observacion.value.trim()));
    mostrarObservacion.value = false;
    exito.value = 'La ficha se devolvió a la familia con su observación.';
    observacionCompletada.value = true;
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    procesando.value = false;
  }
}

async function handleActualizarDescuento(): Promise<void> {
  if (errorPorcentaje.value || errorMotivoDescuento.value) {
    return;
  }
  procesando.value = true;
  limpiarError();
  try {
    const resultado = await matriculaService.actualizarDescuento(
      matriculaId.value,
      Number(porcentaje.value),
      motivoDescuento.value.trim() || undefined,
    );
    aplicarRevision(await matriculaService.obtenerRevision(matriculaId.value));
    cobros.value =
      resultado.obligaciones ??
      (await matriculaService.obtener(matriculaId.value)).obligaciones ??
      [];
    editandoDescuento.value = false;
    exito.value = ['Descuento actualizado.', ...resultado.advertencias].join(' ');
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    procesando.value = false;
  }
}

function irAMatricula(): void {
  mostrarModalExito.value = false;
  router.push({ name: 'admin-matricula' });
}

async function handleVerDocumento(documento: DocumentoMatricula, descargar = false): Promise<void> {
  try {
    const contenido = await matriculaService.descargarDocumento(matriculaId.value, documento);
    const url = URL.createObjectURL(new Blob([contenido], { type: 'application/pdf' }));
    if (descargar) {
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = documento.nombre;
      enlace.click();
    } else {
      window.open(url, '_blank', 'noopener');
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error: unknown) {
    manejarError(error);
  }
}

function nombreDocumento(documento: DocumentoMatricula): string {
  return documento.nombre.replace(/^\d+-/, '');
}

onMounted(cargar);
</script>

<template>
  <section class="revision">
    <BotonVolver :destino="{ name: 'admin-matricula' }" texto="Volver a Solicitudes de Matrícula" />

    <BaseLoader v-if="cargando" texto="Cargando la ficha..." />
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="revision__lista">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <template v-if="revision">
      <BaseCabeceraEntidad
        :nombre="nombreCompleto(revision.estudiante)"
        :metadatos="[
          { texto: `Solicitud #${revision.codigoSolicitud}` },
          { texto: `DNI: ${revision.estudiante.dni}` },
          { texto: `Grado: ${revision.gradoDestino?.nombre ?? '—'}` },
          ...(revision.apoderadoPrincipal
            ? [{ texto: `Apoderado: ${revision.apoderadoPrincipal}` }]
            : []),
        ]"
      >
        <template #estado>
          <EtiquetaEstado :estado="revision.estado" />
        </template>
        <template v-if="revision.fechaEnvio" #acciones>
          <p class="revision__recibido">
            <Clock aria-hidden="true" /> Recibido: {{ formatearFechaHora(revision.fechaEnvio) }}
          </p>
        </template>
      </BaseCabeceraEntidad>

      <BaseAlerta
        v-if="revision.estado === 'OBSERVADA'"
        tipo="advertencia"
        titulo="Ficha devuelta a la familia"
      >
        {{ revision.observacionAnterior }} — Se espera que la familia corrija y vuelva a enviar.
      </BaseAlerta>

      <div class="revision__cuerpo">
        <div class="revision__principal">
          <TarjetaSeccion :paso="1" titulo="Datos básicos (Solo lectura)">
            <template #acciones><span class="revision__insignia">NO MODIFICABLE</span></template>
            <div class="revision__grilla">
              <BaseInput
                :model-value="nombreCompleto(revision.estudiante)"
                etiqueta="Nombres y apellidos del estudiante"
                deshabilitado
              />
              <BaseInput
                :model-value="revision.estudiante.dni"
                etiqueta="DNI estudiante"
                deshabilitado
              />
              <BaseInput
                :model-value="formatearFecha(revision.estudiante.fechaNacimiento)"
                etiqueta="Fecha de nacimiento"
                deshabilitado
              />
              <BaseInput
                :model-value="revision.gradoDestino?.nombre ?? '—'"
                :etiqueta="`Grado destino (${revision.anio})`"
                deshabilitado
              />
              <BaseInput
                v-if="revision.gradoActual"
                :model-value="`${revision.gradoActual.nombre} — Sección ${revision.seccionActual ?? '—'}`"
                :etiqueta="`Grado actual (${revision.anio - 1})`"
                deshabilitado
              />
            </div>
          </TarjetaSeccion>

          <TarjetaSeccion
            :paso="2"
            titulo="Asignación de sección"
            :descripcion="`Aula del ${revision.gradoDestino?.nombre ?? 'grado destino'} en ${revision.anio}`"
          >
            <template #acciones><span class="revision__insignia">OBLIGATORIA</span></template>
            <div v-if="pendiente" class="revision__seccion">
              <p class="revision__nota">
                Elija el aula del {{ revision.gradoDestino?.nombre ?? 'grado destino' }} según su
                ocupación. La orden de pago se emite con la sección elegida.
              </p>
              <SelectorSeccion
                v-model="seccionElegida"
                :secciones="revision.seccionesDisponibles"
                :deshabilitado="procesando"
                :error="errorSeccion"
              />
            </div>
            <BaseInput
              v-else
              :model-value="
                revision.seccionAsignada
                  ? `${revision.gradoDestino?.nombre ?? ''} — Sección ${revision.seccionAsignada.nombre}`
                  : 'Sin sección asignada'
              "
              etiqueta="Sección asignada"
              deshabilitado
            />
          </TarjetaSeccion>

          <TarjetaSeccion
            :paso="3"
            titulo="Datos complementarios"
            descripcion="Revisión y cotejo de cambios enviados por la familia"
          >
            <section
              v-for="bloque in GRUPOS"
              :key="bloque.grupo"
              class="revision__bloque"
              :aria-label="bloque.titulo"
            >
              <h3 class="revision__subtitulo">
                <component :is="bloque.icono" aria-hidden="true" /> {{ bloque.titulo }}
              </h3>
              <dl class="revision__campos">
                <div
                  v-for="campo in camposPorGrupo.get(bloque.grupo) ?? []"
                  :key="campo.clave"
                  class="revision__campo"
                  :class="{ 'revision__campo--modificado': campo.modificado }"
                >
                  <dt>
                    {{ campo.etiqueta }}
                    <span v-if="campo.modificado" class="revision__modificado"
                      >Modificado por la familia</span
                    >
                  </dt>
                  <dd>{{ formatearValorCampo(campo.clave, campo.propuesto) }}</dd>
                  <dd v-if="campo.modificado" class="revision__anterior">
                    Anterior: {{ formatearValorCampo(campo.clave, campo.anterior) }}
                  </dd>
                </div>
              </dl>
            </section>

            <section class="revision__bloque" aria-label="Exoneraciones">
              <h3 class="revision__subtitulo"><Scale aria-hidden="true" /> Exoneraciones</h3>
              <div class="revision__exoneraciones">
                <article
                  v-for="clave in ['exoneracionReligion', 'exoneracionEducacionFisica']"
                  :key="clave"
                  class="revision__exoneracion"
                  :class="{ 'revision__exoneracion--activa': exoneracion(clave)?.propuesto }"
                >
                  <header>
                    <strong>{{ exoneracion(clave)?.etiqueta }}</strong>
                    <span class="revision__insignia">
                      {{ exoneracion(clave)?.propuesto ? 'Solicitada' : 'No solicitada' }}
                    </span>
                  </header>
                  <p v-if="exoneracion(clave)?.modificado" class="revision__anterior">
                    Antes: {{ formatearValorCampo(clave, exoneracion(clave)?.anterior) }}
                  </p>
                  <template
                    v-if="clave === 'exoneracionEducacionFisica' && exoneracion(clave)?.propuesto"
                  >
                    <div v-if="revision.certificadoEducacionFisica" class="revision__documento">
                      <FileText aria-hidden="true" />
                      <span>
                        Certificado médico
                        <small
                          >{{ formatearTamano(revision.certificadoEducacionFisica.tamanoBytes) }} ·
                          Sustento adjunto</small
                        >
                      </span>
                      <button
                        type="button"
                        @click="handleVerDocumento(revision.certificadoEducacionFisica)"
                      >
                        <Eye aria-hidden="true" /> Ver
                      </button>
                      <button
                        type="button"
                        aria-label="Descargar certificado"
                        @click="handleVerDocumento(revision.certificadoEducacionFisica, true)"
                      >
                        <Download aria-hidden="true" />
                      </button>
                    </div>
                    <p v-else class="revision__nota">
                      Sin certificado nuevo (exoneración vigente).
                    </p>
                  </template>
                </article>
              </div>
            </section>
          </TarjetaSeccion>

          <TarjetaSeccion
            v-if="revision.documentos.length > 0"
            :paso="4"
            titulo="Documentos del estudiante"
            descripcion="Adjuntados por la familia en PDF"
          >
            <ul class="revision__documentos">
              <li
                v-for="documento in revision.documentos"
                :key="documento.nombre"
                class="revision__documento"
              >
                <FileText aria-hidden="true" />
                <span>
                  {{ nombreDocumento(documento) }}
                  <small
                    >{{ formatearTamano(documento.tamanoBytes) }} ·
                    {{ formatearFechaHora(documento.fechaCarga) }}</small
                  >
                </span>
                <button type="button" @click="handleVerDocumento(documento)">
                  <Eye aria-hidden="true" /> Ver
                </button>
                <button
                  type="button"
                  :aria-label="`Descargar ${nombreDocumento(documento)}`"
                  @click="handleVerDocumento(documento, true)"
                >
                  <Download aria-hidden="true" />
                </button>
              </li>
            </ul>
          </TarjetaSeccion>

          <TarjetaSeccion
            v-if="aprobada && cobros.length > 0"
            titulo="Compromiso de pago"
            descripcion="Derecho de matrícula y pensiones generados al aprobar la ficha"
          >
            <TablaObligaciones :obligaciones="cobros" />
          </TarjetaSeccion>
        </div>

        <!-- Vista previa / orden de pago -->
        <aside class="orden">
          <header class="orden__encabezado">
            {{ aprobada ? 'Orden de pago emitida' : 'Vista previa de orden de pago' }}
          </header>
          <div class="orden__cuerpo">
            <BaseAlerta v-if="revision.impedimentos.length" tipo="error" titulo="Impedimentos">
              <ul class="revision__lista">
                <li v-for="impedimento in revision.impedimentos" :key="impedimento">
                  {{ impedimento }}
                </li>
              </ul>
            </BaseAlerta>
            <BaseAlerta v-for="aviso in revision.advertencias" :key="aviso" tipo="advertencia">
              {{ aviso }}
            </BaseAlerta>

            <!-- Antes de aprobar: vista previa con el descuento que escribe el encargado -->
            <template v-if="!aprobada && vistaPrevia">
              <dl class="orden__montos">
                <div>
                  <dt>Derecho de matrícula:</dt>
                  <dd>{{ formatearSoles(vistaPrevia.montoBase) }}</dd>
                </div>
                <div class="orden__descuento">
                  <dt>Descuento en pensiones:</dt>
                  <dd>
                    <label
                      class="orden__porcentaje"
                      :class="{ 'orden__porcentaje--error': errorPorcentaje }"
                    >
                      <input
                        v-model="porcentaje"
                        inputmode="decimal"
                        :disabled="!pendiente"
                        aria-label="Porcentaje de descuento"
                        :aria-invalid="errorPorcentaje ? 'true' : undefined"
                      />
                      %
                      <Pencil aria-hidden="true" />
                    </label>
                  </dd>
                </div>
                <p v-if="errorPorcentaje" class="orden__error">{{ errorPorcentaje }}</p>
                <div v-if="Number(porcentaje) > 0" class="orden__motivo">
                  <BaseInput
                    v-model="motivoDescuento"
                    etiqueta="Motivo del descuento"
                    obligatorio
                    placeholder="Ej.: Beca por rendimiento académico"
                    ayuda="El apoderado verá este motivo en su portal"
                    :maxlength="MOTIVO_DESCUENTO_MAXIMO"
                    :deshabilitado="!pendiente"
                    :error="errorMotivoDescuento"
                  />
                </div>
                <div v-if="pensionPrevia && pensionPrevia.descuento > 0">
                  <dt>Descuento por pensión:</dt>
                  <dd>- {{ formatearSoles(pensionPrevia.descuento) }}</dd>
                </div>
              </dl>
              <p class="orden__total">
                <span>Monto total a pagar</span>
                <strong>{{ formatearSoles(vistaPrevia.montoNeto) }}</strong>
              </p>
              <p v-if="pensionPrevia && revision.tarifas" class="revision__nota">
                Pensión mensual: {{ formatearSoles(pensionPrevia.montoNeto) }} ({{
                  revision.tarifas.numeroPensiones
                }}
                cuotas). El derecho de matrícula es igual para todos; el descuento se aplica a las
                pensiones.
              </p>
              <p v-if="pendiente && !hayVacantesDisponibles" class="orden__aviso">
                <Info aria-hidden="true" />
                No quedan vacantes disponibles en las secciones de este grado.
              </p>
              <div v-if="revision.tarifas" class="orden__fecha">
                <span>
                  Fecha límite de pago
                  <strong>{{ formatearFecha(revision.tarifas.fechaLimitePago) }}</strong>
                </span>
                <span class="orden__dias"
                  >{{ diasHasta(revision.tarifas.fechaLimitePago) }} días</span
                >
              </div>
              <p class="orden__info">
                <Info aria-hidden="true" />
                <template v-if="nombreSeccionElegida">
                  Al confirmar, el estudiante quedará en la Sección {{ nombreSeccionElegida }} y se
                  generará la orden de pago oficial.
                </template>
                <template v-else>Elija la sección para poder emitir la orden de pago.</template>
              </p>
            </template>

            <!-- Después de aprobar -->
            <template v-else-if="aprobada && revision.ordenPago">
              <dl class="orden__montos">
                <div>
                  <dt>Monto original:</dt>
                  <dd>{{ formatearSoles(revision.ordenPago.montoBase) }}</dd>
                </div>
                <div>
                  <dt>Descuento en pensiones:</dt>
                  <dd>{{ revision.porcentajeDescuento }} %</dd>
                </div>
                <div v-if="revision.motivoDescuento">
                  <dt>Motivo del descuento:</dt>
                  <dd>{{ revision.motivoDescuento }}</dd>
                </div>
                <div>
                  <dt>Sección asignada:</dt>
                  <dd>
                    {{ revision.gradoDestino?.nombre }} — {{ revision.seccionAsignada?.nombre }}
                  </dd>
                </div>
                <div>
                  <dt>Fecha límite:</dt>
                  <dd>{{ formatearFecha(revision.ordenPago.fechaLimitePago) }}</dd>
                </div>
              </dl>
              <p class="orden__total">
                <span>{{
                  revision.estado === 'MATRICULADO' ? 'Monto pagado' : 'Monto total a pagar'
                }}</span>
                <strong>{{ formatearSoles(revision.ordenPago.montoTotal) }}</strong>
              </p>
              <template v-if="editandoDescuento">
                <BaseInput
                  v-model="porcentaje"
                  etiqueta="Nuevo porcentaje de descuento"
                  inputmode="decimal"
                  ayuda="Se recalculan solo los cobros que aún no se pagaron"
                  :error="errorPorcentaje"
                />
                <div v-if="Number(porcentaje) > 0" class="orden__motivo">
                  <BaseInput
                    v-model="motivoDescuento"
                    etiqueta="Motivo del descuento"
                    obligatorio
                    :maxlength="MOTIVO_DESCUENTO_MAXIMO"
                    :error="errorMotivoDescuento"
                  />
                </div>
                <div class="orden__botones">
                  <BaseBoton variante="cancelar" @click="editandoDescuento = false"
                    >Cancelar</BaseBoton
                  >
                  <BaseBoton
                    :cargando="procesando"
                    :deshabilitado="Boolean(errorPorcentaje || errorMotivoDescuento)"
                    @click="handleActualizarDescuento"
                  >
                    Guardar descuento
                  </BaseBoton>
                </div>
              </template>
              <BaseBoton
                v-else
                variante="secundario"
                :icono="Pencil"
                bloque
                @click="editandoDescuento = true"
              >
                Registrar otro descuento
              </BaseBoton>
              <BaseBoton
                v-if="revision.ordenPago.comprobanteId"
                variante="secundario"
                bloque
                @click="
                  router.push({
                    name: 'comprobante-pago',
                    params: { id: revision.ordenPago.comprobanteId },
                  })
                "
              >
                Ver constancia de pago
              </BaseBoton>
            </template>

            <template v-if="pendiente">
              <BaseBoton
                :icono="ShieldCheck"
                bloque
                :cargando="procesando && !mostrarObservacion"
                :deshabilitado="!puedeAprobar || procesando"
                @click="handleAprobar"
              >
                Aprobar y Emitir Órden de Pago
              </BaseBoton>
              <BaseBoton
                v-if="!mostrarObservacion"
                variante="secundario"
                bloque
                :deshabilitado="procesando"
                @click="mostrarObservacion = true"
              >
                Devolver con observaciones
              </BaseBoton>
              <div v-else class="orden__observacion">
                <BaseCampo
                  :id-control="idObservacion"
                  etiqueta="Observación para la familia"
                  obligatorio
                  :error="errorObservacion"
                  ayuda="La familia verá este mensaje en su portal y podrá corregir la ficha"
                >
                  <textarea
                    :id="idObservacion"
                    v-model="observacion"
                    rows="4"
                    maxlength="500"
                    class="orden__texto"
                  ></textarea>
                </BaseCampo>
                <div class="orden__botones">
                  <BaseBoton variante="cancelar" @click="mostrarObservacion = false"
                    >Cancelar</BaseBoton
                  >
                  <BaseBoton variante="eliminar" :cargando="procesando" @click="handleObservar">
                    Devolver ficha
                  </BaseBoton>
                </div>
              </div>
            </template>
          </div>
        </aside>
      </div>
    </template>

    <!-- Modal de Confirmación y Estado para Aprobar y Emitir Orden de Pago -->
    <BaseModal
      v-model="mostrarModalConfirmacionAprobacion"
      :titulo="
        procesando
          ? ''
          : aprobacionCompletada
            ? 'Cambios guardados con éxito'
            : 'Aprobar y generar orden de pago'
      "
      :persistente="procesando"
      rol="alertdialog"
    >
      <div v-if="procesando" class="modal-carga">
        <BaseLoader tamano="grande" texto="Aprobando ficha y generando orden de pago..." />
      </div>

      <div v-else-if="aprobacionCompletada" class="modal-exito-contenido">
        <div class="modal-icono modal-icono--exito">
          <CheckCircle2 aria-hidden="true" />
        </div>
        <h2 class="modal-titulo">Cambios guardados con éxito</h2>
        <p class="modal-mensaje">
          {{ exito }}
        </p>
      </div>

      <template v-else>
        <p class="modal-confirmacion-texto">
          ¿Desea aprobar la ficha de matrícula y generar la orden de pago correspondiente para el
          apoderado?
        </p>
        <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="modal-alerta">
          {{ mensaje }}
        </BaseAlerta>
      </template>

      <template #pie>
        <template v-if="aprobacionCompletada">
          <BaseBoton @click="irAMatricula"> Volver a Matrícula </BaseBoton>
        </template>
        <template v-else-if="!procesando">
          <BaseBoton
            variante="cancelar"
            data-autofocus
            @click="mostrarModalConfirmacionAprobacion = false"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton @click="confirmarAprobacion"> Aprobar y Generar Órden </BaseBoton>
        </template>
      </template>
    </BaseModal>

    <!-- Modal de Confirmación y Estado para Devolver Ficha con Observaciones -->
    <BaseModal
      v-model="mostrarModalConfirmacionObservar"
      :titulo="
        procesando
          ? ''
          : observacionCompletada
            ? 'Ficha devuelta con éxito'
            : 'Confirmar devolución de ficha'
      "
      :persistente="procesando"
      rol="alertdialog"
    >
      <div v-if="procesando" class="modal-carga">
        <BaseLoader tamano="grande" texto="Devolviendo ficha a la familia..." />
      </div>

      <div v-else-if="observacionCompletada" class="modal-exito-contenido">
        <div class="modal-icono modal-icono--exito">
          <CheckCircle2 aria-hidden="true" />
        </div>
        <h2 class="modal-titulo">Ficha devuelta</h2>
        <p class="modal-mensaje">
          {{ exito }}
        </p>
      </div>

      <template v-else>
        <p class="modal-confirmacion-texto">
          ¿Está seguro de que desea devolver la ficha de matrícula con observaciones a la familia
          para su corrección?
        </p>
        <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="modal-alerta">
          {{ mensaje }}
        </BaseAlerta>
      </template>

      <template #pie>
        <template v-if="observacionCompletada">
          <BaseBoton @click="irAMatricula"> Volver a Matrícula </BaseBoton>
        </template>
        <template v-else-if="!procesando">
          <BaseBoton
            variante="cancelar"
            data-autofocus
            @click="mostrarModalConfirmacionObservar = false"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton variante="eliminar" @click="confirmarObservar"> Sí, devolver ficha </BaseBoton>
        </template>
      </template>
    </BaseModal>

    <!-- Modal Pop-Up de Éxito al Observar Ficha -->
    <BaseModal
      v-model="mostrarModalExito"
      tamano="sm"
      titulo="Cambios guardados con éxito"
      @cerrar="irAMatricula"
    >
      <div class="modal-exito-contenido">
        <div class="modal-icono modal-icono--exito">
          <CheckCircle2 aria-hidden="true" />
        </div>
        <p class="modal-mensaje">
          {{ exito }}
        </p>
      </div>
      <template #pie>
        <BaseBoton @click="irAMatricula"> Volver a Matrícula </BaseBoton>
      </template>
    </BaseModal>
  </section>
</template>

<style scoped>
.revision {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.revision__volver {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  align-self: flex-start;
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-decoration: none;
  border-radius: var(--radio-xs);
}

.revision__volver:hover {
  text-decoration: underline;
}

.revision__volver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.revision__volver svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.revision__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: flex-start;
  justify-content: space-between;
}

.revision__titulo {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.revision__nota {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.revision__recibido {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-md);
  font-size: var(--fuente-pequeno);
  color: var(--color-primario);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.revision__recibido svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.revision__cuerpo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: var(--espaciado-2xl);
  align-items: start;
}

.revision__principal {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.revision__grilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-lg);
}

.revision__insignia {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--estado-inactivo-texto);
  background-color: var(--estado-inactivo-fondo);
  border-radius: var(--radio-pill);
}

.revision__bloque {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
  padding-top: var(--espaciado-lg);
  border-top: 1px solid var(--color-borde);
}

.revision__bloque:first-child {
  padding-top: 0;
  border-top: none;
}

.revision__subtitulo {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.revision__subtitulo svg {
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.revision__campos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-md);
  margin: 0;
}

.revision__campo {
  padding: var(--espaciado-sm) var(--espaciado-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.revision__campo--modificado {
  background-color: var(--color-primario-10);
  border-color: var(--color-primario-35);
}

.revision__campo dt {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
  align-items: center;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.revision__campo dd {
  margin: var(--espaciado-xs) 0 0;
  font-weight: var(--peso-medio);
  word-break: break-word;
}

.revision__modificado {
  padding: 0 var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-radius: var(--radio-xs);
}

.revision__campo .revision__anterior,
.revision__anterior {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
  color: var(--color-texto-secundario);
}

.revision__exoneraciones {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--espaciado-md);
}

.revision__exoneracion {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.revision__exoneracion--activa {
  border-color: var(--color-primario);
}

.revision__exoneracion header {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: space-between;
}

.revision__documentos {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  padding: 0;
  list-style: none;
}

.revision__documento {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  padding: var(--espaciado-md);
  background-color: var(--color-superficie-neutra);
  border-radius: var(--radio-sm);
}

.revision__documento > svg {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.revision__documento > span {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  font-size: var(--fuente-secundario);
  word-break: break-all;
}

.revision__documento small {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.revision__documento button {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  justify-content: center;
  height: var(--alto-control-sm);
  padding: 0 var(--espaciado-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-sm);
}

.revision__documento button:hover {
  background-color: var(--color-primario-8);
}

.revision__documento button:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.revision__documento button svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.revision__lista {
  padding-left: var(--espaciado-lg);
}

.orden {
  position: sticky;
  top: calc(var(--alto-header) + var(--espaciado-lg));
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.orden__encabezado {
  padding: var(--espaciado-lg);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
}

.orden__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg);
}

.orden__montos {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  margin: 0;
  font-size: var(--fuente-secundario);
}

.orden__montos div {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
}

/* El motivo ocupa todo el ancho: no se alinea en dos columnas como los montos */
.orden__montos .orden__motivo {
  display: block;
}

.orden__montos .orden__motivo > div {
  align-items: stretch;
}

.orden__montos dt {
  color: var(--color-texto-secundario);
}

.orden__montos dd {
  margin: 0;
  font-weight: var(--peso-medio);
  text-align: right;
}

.orden__porcentaje {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-sm);
}

.orden__porcentaje--error {
  border-color: var(--color-error);
}

.orden__porcentaje input {
  width: 56px;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
  text-align: right;
  background: transparent;
  border: none;
  outline: none;
}

.orden__porcentaje svg {
  width: var(--icono-xs);
  height: var(--icono-xs);
}

.orden__error {
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
}

.orden__total {
  display: flex;
  gap: var(--espaciado-md);
  align-items: baseline;
  justify-content: space-between;
  padding-top: var(--espaciado-md);
  border-top: 1px solid var(--color-borde);
}

.orden__total span {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}

.orden__total strong {
  font-size: var(--fuente-titulo-2);
  color: var(--color-primario);
}

.orden__fecha {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espaciado-sm) var(--espaciado-md);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
  border-radius: var(--radio-sm);
}

.orden__fecha strong {
  display: block;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.orden__dias {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-pill);
}

.orden__info {
  display: flex;
  gap: var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.orden__info svg {
  flex-shrink: 0;
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-primario);
}

.orden__observacion {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
}

.orden__texto {
  width: 100%;
  min-height: 96px;
  padding: var(--espaciado-md);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  resize: vertical;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.orden__texto:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.orden__botones {
  display: flex;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
}

.modal-icono--exito {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--espaciado-5xl);
  height: var(--espaciado-5xl);
  margin-bottom: var(--espaciado-md);
  color: var(--color-exito);
  background-color: var(--color-exito-15);
  border-radius: var(--radio-circulo);
}

.modal-icono--exito svg {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

.modal-titulo {
  margin-bottom: var(--espaciado-xs);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.modal-mensaje {
  margin-bottom: var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.modal-carga {
  padding: var(--espaciado-lg) 0;
}

.modal-confirmacion-texto {
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.modal-alerta {
  margin-top: var(--espaciado-md);
}

.modal-exito-contenido {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--espaciado-md) 0;
  text-align: center;
}

@media (max-width: 1100px) {
  .revision__cuerpo {
    grid-template-columns: 1fr;
  }

  .orden {
    position: static;
  }
}

.revision__seccion {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  max-width: 480px;
}

.orden__aviso {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: flex-start;
  font-size: var(--fuente-pequeno);
  color: var(--color-advertencia-texto);
}

.orden__aviso svg {
  flex-shrink: 0;
  width: var(--icono-sm);
  height: var(--icono-sm);
}
</style>
