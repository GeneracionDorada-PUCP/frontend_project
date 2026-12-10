<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowRight, CircleCheck, Receipt } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import SelectorRepresentado, {
  type OpcionRepresentado,
} from '@/modules/matricula/components/SelectorRepresentado.vue';
import TarjetaEstudiante from '@/modules/matricula/components/TarjetaEstudiante.vue';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import type { MatriculaFamilia, RepresentadoMatricula } from '@/modules/matricula/types/Matricula';
import {
  ETIQUETA_ESTADO_PROCESO,
  formatearFecha,
  formatearFechaHora,
  formatearSoles,
  nombreCompleto,
} from '@/modules/matricula/utils/formato';

const route = useRoute();
const router = useRouter();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const tituloMatricula = computed(() => {
  if (representadoEgresado.value) {
    return 'EL ESTUDIANTE HA EGRESADO';
  }
  if (representado.value?.estado === 'RETIRADO') {
    const anio = representado.value.fechaRetiro
      ? ` (${new Date(representado.value.fechaRetiro).getFullYear()})`
      : '';
    return `ALUMNO RETIRADO${anio}`;
  }
  return `MATRÍCULA ${anioMostrado.value}`;
});

const datos = ref<MatriculaFamilia | null>(null);
const cargando = ref(true);
const seleccionadoId = ref('');

const esEgresado = (r?: RepresentadoMatricula | null): boolean =>
  Boolean(r?.motivoNoDisponible?.includes('Culminó la secundaria'));

const opciones = computed<OpcionRepresentado[]>(() =>
  (datos.value?.representados ?? []).map((r) => ({
    id: r.estudianteId,
    nombres: r.nombres,
    apellidoPaterno: r.apellidoPaterno,
    apellidoMaterno: r.apellidoMaterno,
    detalle: esEgresado(r) ? 'Egresado' : ETIQUETA_ESTADO_PROCESO[r.estado],
  })),
);

const representado = computed<
  (RepresentadoMatricula & { anio?: number; anioEscolarId?: string }) | null
>(
  () =>
    (datos.value?.representados.find((r) => r.estudianteId === seleccionadoId.value) as
      (RepresentadoMatricula & { anio?: number; anioEscolarId?: string }) | undefined) ?? null,
);

const representadoEgresado = computed(() => esEgresado(representado.value));

const anioMostrado = computed(() => representado.value?.anio ?? datos.value?.anio ?? '');

const grado = computed(() => {
  if (representadoEgresado.value && representado.value?.gradoActual) {
    return `${representado.value.gradoActual.nombre} (culminado satisfactoriamente)`;
  }
  return (
    representado.value?.gradoDestino?.nombre ??
    (representado.value?.gradoActual ? `${representado.value.gradoActual.nombre} (actual)` : null)
  );
});

async function cargar(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    datos.value = await portalApoderadoService.obtenerMatricula();
    const pedido = typeof route.query.estudiante === 'string' ? route.query.estudiante : '';
    const existe = datos.value.representados.some((r) => r.estudianteId === pedido);
    seleccionadoId.value = existe ? pedido : (datos.value.representados[0]?.estudianteId ?? '');
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

watch(seleccionadoId, (id) => {
  if (id && route.query.estudiante !== id) {
    router.replace({ query: { ...route.query, estudiante: id } });
  }
});

function handleIniciar(): void {
  if (representado.value) {
    const anioDestinoId = representado.value.anioEscolarId ?? datos.value?.anioEscolarId;
    router.push({
      name: 'apoderado-matricula-ficha',
      params: { estudianteId: representado.value.estudianteId },
      query: anioDestinoId ? { anioEscolarId: anioDestinoId } : undefined,
    });
  }
}

function handleIrAPagar(): void {
  const orden = representado.value?.ordenPago;
  if (orden) {
    router.push({ name: 'apoderado-pago-detalle', params: { obligacionId: orden.obligacionId } });
  }
}

function handleVerComprobante(id: string): void {
  router.push({ name: 'comprobante-pago', params: { id } });
}

onMounted(cargar);
</script>

<template>
  <section class="matricula-familia">
    <div v-if="opciones.length > 1" class="matricula-familia__selector">
      <SelectorRepresentado v-model="seleccionadoId" :opciones="opciones" etiqueta="Hijo(a)" />
    </div>

    <PageHeader :titulo="tituloMatricula" />
    <p v-if="datos?.periodoMatricula" class="matricula-familia__periodo">
      Periodo de matrícula {{ datos.anio }}: del
      {{ formatearFecha(datos.periodoMatricula.inicio) }} al
      {{ formatearFecha(datos.periodoMatricula.fin) }}
    </p>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" />

    <template v-else-if="datos">
      <BaseAlerta v-if="datos.representados.length === 0" tipo="info">
        No hay matrícula vigente.
      </BaseAlerta>

      <div v-if="representado" class="matricula-familia__contenido">
        <TarjetaEstudiante
          :nombre="nombreCompleto(representado)"
          :dni="representado.dni"
          :grado="grado"
        />

        <!-- Aún no inicia: puede actualizar sus datos o tiene impedimentos -->
        <template v-if="representado.estado === 'SIN_INICIAR'">
          <template v-if="representado.puedeIniciar">
            <BaseAlerta tipo="info">
              Al iniciar la matrícula podrás actualizar datos personales y ficha médica.
            </BaseAlerta>
            <BaseBoton class="matricula-familia__accion" @click="handleIniciar">
              INICIAR MATRÍCULA
            </BaseBoton>
          </template>
          <BaseAlerta
            v-else-if="representadoEgresado"
            tipo="exito"
            :titulo="`Año ${Number(anioMostrado) - 1} culminado — Egresado`"
          >
            Obtuvo la condición de egresado en
            {{ representado.gradoActual?.nombre ?? '5to de Secundaria' }} en el año
            {{ Number(anioMostrado) - 1 }}. Ha concluido su etapa de secundaria satisfactoriamente.
            No existe un proceso de matrícula pendiente.
          </BaseAlerta>
          <BaseAlerta v-else tipo="advertencia" titulo="No es posible iniciar la matrícula">
            {{ representado.motivoNoDisponible }}
            <ul v-if="representado.impedimentos.length" class="matricula-familia__lista">
              <li v-for="impedimento in representado.impedimentos" :key="impedimento">
                {{ impedimento }}
              </li>
            </ul>
          </BaseAlerta>
          <BaseBoton
            v-if="representado.impedimentos.length"
            variante="secundario"
            class="matricula-familia__accion"
            @click="
              router.push({
                name: 'apoderado-pagos',
                query: { estudiante: representado.estudianteId },
              })
            "
          >
            Ver pagos pendientes
          </BaseBoton>
        </template>

        <!-- El colegio devolvió la ficha -->
        <template v-else-if="representado.estado === 'OBSERVADA'">
          <BaseAlerta tipo="advertencia" titulo="El colegio observó la ficha de datos">
            {{ representado.observacion ?? 'Revise los datos y vuelva a enviarlos.' }}
          </BaseAlerta>
          <BaseBoton class="matricula-familia__accion" @click="handleIniciar">
            Corregir datos
          </BaseBoton>
        </template>

        <!-- Ficha enviada o confirmada sin cambios -->
        <div
          v-else-if="representado.estado === 'PENDIENTE_VALIDACION'"
          class="matricula-familia__espera"
        >
          <p class="matricula-familia__chip">
            <CircleCheck aria-hidden="true" />
            {{
              representado.etapaContinuidad === 'PENDIENTE_VALIDACION_DESCUENTO'
                ? 'Ficha de datos confirmada sin modificaciones'
                : 'Ficha de datos enviada con éxito'
            }}
            <span v-if="representado.fechaEnvio"
              >· {{ formatearFechaHora(representado.fechaEnvio) }}</span
            >
          </p>
          <p>
            {{
              representado.etapaContinuidad === 'PENDIENTE_VALIDACION_DESCUENTO'
                ? 'Su ficha quedó conforme. El colegio habilitará su orden de pago a la brevedad.'
                : 'La ficha de datos actualizada está en proceso de revisión. Se le comunicará cuando sea aprobada.'
            }}
          </p>
        </div>

        <!-- Ficha aprobada: orden de pago emitida -->
        <template v-else-if="representado.estado === 'PENDIENTE_PAGO'">
          <BaseAlerta tipo="exito">La actualización de datos procedió con éxito.</BaseAlerta>
          <article class="matricula-familia__pago">
            <div>
              <h2 class="matricula-familia__pago-titulo">Pago pendiente</h2>
              <p>Es necesario proceder con el pago para confirmar la matrícula.</p>
              <dl v-if="representado.ordenPago" class="matricula-familia__orden">
                <div>
                  <dt>{{ representado.ordenPago.concepto }}</dt>
                  <dd>{{ formatearSoles(representado.ordenPago.montoBase) }}</dd>
                </div>
                <div v-if="representado.ordenPago.descuento > 0">
                  <dt>Descuento ({{ representado.porcentajeDescuento }} %)</dt>
                  <dd>- {{ formatearSoles(representado.ordenPago.descuento) }}</dd>
                </div>
                <div v-if="representado.motivoDescuento">
                  <dt>Motivo del descuento</dt>
                  <dd>{{ representado.motivoDescuento }}</dd>
                </div>
                <div class="matricula-familia__orden-total">
                  <dt>Total a pagar</dt>
                  <dd>{{ formatearSoles(representado.ordenPago.montoTotal) }}</dd>
                </div>
                <div>
                  <dt>Fecha límite</dt>
                  <dd>{{ formatearFecha(representado.ordenPago.fechaLimitePago) }}</dd>
                </div>
                <div v-if="representado.seccion">
                  <dt>Sección asignada</dt>
                  <dd>
                    {{ representado.gradoDestino?.nombre }} — {{ representado.seccion.nombre }}
                  </dd>
                </div>
              </dl>
            </div>
            <BaseBoton :icono="ArrowRight" posicion-icono="derecha" @click="handleIrAPagar">
              Ir a pagos
            </BaseBoton>
          </article>
        </template>

        <!-- Matrícula pagada -->
        <template v-else-if="representado.estado === 'MATRICULADO'">
          <BaseAlerta tipo="exito" :titulo="`¡Matrícula ${anioMostrado} completada con éxito!`">
            {{ representado.nombres }} está matriculado(a) en {{ representado.gradoDestino?.nombre
            }}<template v-if="representado.seccion">
              , sección {{ representado.seccion.nombre }}</template
            >.
          </BaseAlerta>
          <BaseBoton
            v-if="representado.ordenPago?.comprobanteId"
            variante="secundario"
            :icono="Receipt"
            class="matricula-familia__accion"
            @click="handleVerComprobante(representado.ordenPago.comprobanteId)"
          >
            Ver comprobante
          </BaseBoton>
        </template>

        <!-- Estudiante retirado -->
        <BaseAlerta
          v-else-if="representado.estado === 'RETIRADO'"
          tipo="advertencia"
          titulo="Estudiante retirado del colegio"
        >
          El estudiante figura como retirado
          <template v-if="representado.fechaRetiro">
            desde el {{ formatearFecha(representado.fechaRetiro) }}
          </template>
          <template v-if="representado.motivoRetiro">
            (MOTIVO: {{ representado.motivoRetiro }}) </template
          >. Puede seguir consultando sus constancias de notas y pagos en las demás secciones del
          portal.
        </BaseAlerta>

        <BaseAlerta v-else tipo="error">La matrícula de este estudiante fue anulada.</BaseAlerta>
      </div>
    </template>
  </section>
</template>

<style scoped>
.matricula-familia {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-2xl);
  max-width: 760px;
  margin: 0 auto;
}

.matricula-familia__selector {
  align-self: flex-start;
}

.matricula-familia__titulo {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  text-align: center;
}

.matricula-familia__contenido {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.matricula-familia__accion {
  align-self: center;
}

.matricula-familia__nota {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.matricula-familia__lista {
  padding-left: var(--espaciado-xl);
  margin-top: var(--espaciado-xs);
}

.matricula-familia__espera {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
  align-items: center;
  text-align: center;
}

.matricula-familia__chip {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-sm) var(--espaciado-md);
  font-weight: var(--peso-medio);
  color: var(--color-exito);
  background-color: var(--color-exito-8);
  border: 1px solid var(--color-exito-35);
  border-radius: var(--radio-sm);
}

.matricula-familia__chip span {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
}

.matricula-familia__chip svg {
  width: var(--icono-md);
  height: var(--icono-md);
}

.matricula-familia__pago {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: flex-end;
  justify-content: space-between;
  padding: var(--espaciado-2xl);
  background-color: var(--color-error-8);
  border: 1px solid var(--color-error-35);
  border-radius: var(--radio-md);
}

.matricula-familia__pago-titulo {
  margin-bottom: var(--espaciado-sm);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-error);
}

.matricula-familia__orden {
  display: grid;
  gap: var(--espaciado-xs);
  min-width: 280px;
  margin: var(--espaciado-md) 0 0;
  font-size: var(--fuente-secundario);
}

.matricula-familia__orden div {
  display: flex;
  gap: var(--espaciado-lg);
  justify-content: space-between;
}

.matricula-familia__orden dt {
  color: var(--color-texto-secundario);
}

.matricula-familia__orden dd {
  margin: 0;
  font-weight: var(--peso-medio);
}

.matricula-familia__orden-total dt,
.matricula-familia__orden-total dd {
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}
.matricula-familia__periodo {
  margin-top: calc(-1 * var(--espaciado-sm, 0.5rem));
  color: var(--color-texto-secundario);
}
</style>
