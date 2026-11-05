<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowRight, CircleCheck, Receipt } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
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

const datos = ref<MatriculaFamilia | null>(null);
const cargando = ref(true);
const seleccionadoId = ref('');

const opciones = computed<OpcionRepresentado[]>(() =>
  (datos.value?.representados ?? []).map((r) => ({
    id: r.estudianteId,
    nombres: r.nombres,
    apellidoPaterno: r.apellidoPaterno,
    apellidoMaterno: r.apellidoMaterno,
    detalle: ETIQUETA_ESTADO_PROCESO[r.estado],
  })),
);

const representado = computed<RepresentadoMatricula | null>(
  () => datos.value?.representados.find((r) => r.estudianteId === seleccionadoId.value) ?? null,
);

const grado = computed(
  () =>
    representado.value?.gradoDestino?.nombre ??
    (representado.value?.gradoActual ? `${representado.value.gradoActual.nombre} (actual)` : null),
);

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

// Recuerda el hijo elegido en la URL para volver a él al recargar o al regresar
watch(seleccionadoId, (id) => {
  if (id && route.query.estudiante !== id) {
    router.replace({ query: { ...route.query, estudiante: id } });
  }
});

function handleIniciar(): void {
  if (representado.value) {
    router.push({
      name: 'apoderado-matricula-ficha',
      params: { estudianteId: representado.value.estudianteId },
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

    <h1 class="matricula-familia__titulo">MATRÍCULA {{ datos?.anio ?? '' }}</h1>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" />

    <template v-else-if="datos">
      <BaseAlerta v-if="datos.representados.length === 0" tipo="info">
        Aún no tiene estudiantes vinculados a su cuenta. Si su hijo ingresa por primera vez al
        colegio, inscríbalo con el botón de abajo.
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

        <!-- Ficha enviada: espera la validación del encargado -->
        <div
          v-else-if="representado.estado === 'PENDIENTE_VALIDACION'"
          class="matricula-familia__espera"
        >
          <p class="matricula-familia__chip">
            <CircleCheck aria-hidden="true" />
            Actualización de datos completada
            <span>· {{ formatearFechaHora(representado.fechaEnvio) }}</span>
          </p>
          <p>
            La ficha de datos actualizada está en proceso de revisión. Se le comunicará cuando sea
            aprobada.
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
          <BaseAlerta tipo="exito" :titulo="`¡Matrícula ${datos.anio} completada con éxito!`">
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

        <BaseAlerta v-else tipo="error">La matrícula de este estudiante fue anulada.</BaseAlerta>
      </div>


    </template>
  </section>
</template>

<style scoped>
.matricula-familia {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  max-width: 760px;
  margin: 0 auto;
}

.matricula-familia__selector {
  align-self: flex-start;
}

.matricula-familia__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  text-align: center;
}

.matricula-familia__contenido {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.matricula-familia__accion {
  align-self: center;
}

.matricula-familia__nota {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.matricula-familia__lista {
  padding-left: var(--espacio-xl);
  margin-top: var(--espacio-xs);
}

.matricula-familia__espera {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  align-items: center;
  text-align: center;
}

.matricula-familia__chip {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  align-items: center;
  justify-content: center;
  padding: var(--espacio-sm) var(--espacio-md);
  font-weight: 500;
  color: var(--color-exito);
  background-color: color-mix(in srgb, var(--color-exito) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-exito) 35%, transparent);
  border-radius: var(--radio);
}

.matricula-familia__chip span {
  font-size: var(--texto-pequeno);
  font-weight: 400;
}

.matricula-familia__chip svg {
  width: 18px;
  height: 18px;
}

.matricula-familia__pago {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
  justify-content: space-between;
  padding: var(--espacio-xl);
  background-color: color-mix(in srgb, var(--color-error) 5%, var(--color-superficie));
  border: 1px solid color-mix(in srgb, var(--color-error) 25%, transparent);
  border-radius: var(--radio-modal);
}

.matricula-familia__pago-titulo {
  margin-bottom: var(--espacio-sm);
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-error);
}

.matricula-familia__orden {
  display: grid;
  gap: var(--espacio-xs);
  min-width: 280px;
  margin: var(--espacio-md) 0 0;
  font-size: var(--texto-secundario);
}

.matricula-familia__orden div {
  display: flex;
  gap: var(--espacio-lg);
  justify-content: space-between;
}

.matricula-familia__orden dt {
  color: var(--color-texto-secundario);
}

.matricula-familia__orden dd {
  margin: 0;
  font-weight: 500;
}

.matricula-familia__orden-total dt,
.matricula-familia__orden-total dd {
  font-weight: 700;
  color: var(--color-texto);
}

.matricula-familia__admision {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-lg) var(--espacio-xl);
  border: 1px dashed var(--color-campo-borde);
  border-radius: var(--radio-modal);
}

.matricula-familia__admision-titulo {
  font-size: var(--texto-normal);
  font-weight: 500;
}
</style>
