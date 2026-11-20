<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { AlertTriangle, CalendarClock, CreditCard, GraduationCap, PartyPopper } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import { useMatriculaStore } from '@/modules/matricula/stores/matriculaStore';
import type { ResumenApoderado, ResumenHijo } from '@/modules/matricula/types/Matricula';
import {
  formatearFecha,
  formatearSoles,
  iniciales,
  nombreCompleto,
} from '@/modules/matricula/utils/formato';

const router = useRouter();
const { mensaje, tipoAlerta, manejarError } = useErrorApi();
const matriculaStore = useMatriculaStore();

const resumen = ref<ResumenApoderado | null>(null);
const cargando = ref(true);

function handleVerPagos(hijo: ResumenHijo): void {
  void router.push({
    name: 'apoderado-pagos',
    query: { estudiante: hijo.estudianteId, periodo: hijo.anioEscolarId ?? undefined },
  });
}

function handlePagar(hijo: ResumenHijo): void {
  if (hijo.proximoPago) {
    void router.push({
      name: 'apoderado-pago-detalle',
      params: { obligacionId: hijo.proximoPago.obligacionId },
    });
  }
}

function handleVerMatricula(): void {
  void router.push({ name: 'apoderado-matricula' });
}

onMounted(async () => {
  try {
    resumen.value = await matriculaStore.obtenerResumenApoderado();
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="representados" aria-labelledby="titulo-representados">
    <header class="representados__encabezado">
      <h2 id="titulo-representados" class="representados__titulo">Mis representados</h2>
      <span v-if="resumen?.anioActivo" class="representados__periodo">
        Periodo lectivo {{ resumen.anioActivo }}
      </span>
    </header>

    <BaseLoader v-if="cargando" texto="Cargando el resumen de sus hijos..." />
    <BaseAlerta v-else-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseAlerta v-else-if="resumen && resumen.hijos.length === 0" tipo="info">
      Aún no tiene estudiantes vinculados a su cuenta.
    </BaseAlerta>

    <div v-else-if="resumen" class="representados__grilla">
      <article v-for="hijo in resumen.hijos" :key="hijo.estudianteId" class="hijo">
        <header class="hijo__encabezado">
          <span class="hijo__avatar" aria-hidden="true">{{ iniciales(hijo) }}</span>
          <div>
            <h3 class="hijo__nombre">{{ nombreCompleto(hijo) }}</h3>
            <p class="hijo__codigo">{{ hijo.codigoEstudiante }}</p>
          </div>
        </header>

        <dl class="hijo__datos">
          <div>
            <dt><GraduationCap aria-hidden="true" /> Grado y sección</dt>
            <dd>
              <template v-if="hijo.grado">
                {{ hijo.grado }} — Sección {{ hijo.seccion ?? '—' }}
              </template>
              <template v-else>Sin matrícula en el periodo</template>
            </dd>
          </div>
          <div v-if="hijo.tutor">
            <dt>Tutor(a)</dt>
            <dd>{{ hijo.tutor }}</dd>
          </div>
          <div v-if="hijo.estadoMatricula">
            <dt>Matrícula {{ hijo.anio }}</dt>
            <dd><EtiquetaEstado :estado="hijo.estadoMatricula" /></dd>
          </div>
          <div v-if="hijo.anioSiguiente && hijo.estadoMatriculaSiguiente">
            <dt>Matrícula {{ hijo.anioSiguiente }}</dt>
            <dd>
              <button type="button" class="hijo__enlace" @click="handleVerMatricula">
                <EtiquetaEstado :estado="hijo.estadoMatriculaSiguiente" />
              </button>
            </dd>
          </div>
        </dl>

        <div class="hijo__finanzas">
          <p v-if="hijo.cantidadVencidas > 0" class="hijo__alerta">
            <AlertTriangle aria-hidden="true" />
            {{ hijo.cantidadVencidas }} pago{{ hijo.cantidadVencidas === 1 ? '' : 's' }} vencido{{
              hijo.cantidadVencidas === 1 ? '' : 's'
            }}
            por {{ formatearSoles(hijo.montoVencido) }}
          </p>
          <p class="hijo__linea">
            <CreditCard aria-hidden="true" />
            Por pagar: <strong>{{ formatearSoles(hijo.montoPendiente) }}</strong> ({{
              hijo.cantidadPendientes
            }})
          </p>
          <p v-if="hijo.actividadesPendientes > 0" class="hijo__linea">
            <PartyPopper aria-hidden="true" />
            {{ hijo.actividadesPendientes }} actividad{{
              hijo.actividadesPendientes === 1 ? '' : 'es'
            }}
            por pagar
          </p>
          <p v-if="hijo.proximoPago" class="hijo__linea">
            <CalendarClock aria-hidden="true" />
            Próximo: {{ hijo.proximoPago.concepto }} ·
            {{ formatearFecha(hijo.proximoPago.fechaLimitePago) }} ·
            {{ formatearSoles(hijo.proximoPago.monto) }}
          </p>
          <p v-else class="hijo__linea hijo__linea--ok">Está al día con sus pagos.</p>
        </div>

        <footer class="hijo__acciones">
          <button type="button" class="hijo__boton" @click="handleVerPagos(hijo)">
            Estado de cuenta
          </button>
          <button
            v-if="hijo.proximoPago"
            type="button"
            class="hijo__boton hijo__boton--primario"
            @click="handlePagar(hijo)"
          >
            Pagar ahora
          </button>
        </footer>
      </article>
    </div>
  </section>
</template>

<style scoped>
.representados {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.representados__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: baseline;
  justify-content: space-between;
}

.representados__titulo {
  font-size: var(--texto-seccion);
  font-weight: 700;
}

.representados__periodo {
  padding: 2px var(--espacio-md);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio-pildora);
}

.representados__grilla {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--espacio-lg);
}

.hijo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra-tarjeta);
}

.hijo__encabezado {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
}

.hijo__avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  font-weight: 700;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: 50%;
}

.hijo__nombre {
  font-size: var(--texto-subtitulo);
  font-weight: 700;
}

.hijo__codigo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.hijo__datos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  font-size: var(--texto-secundario);
}

.hijo__datos div {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  justify-content: space-between;
}

.hijo__datos dt {
  display: flex;
  gap: var(--espacio-xs);
  align-items: center;
  color: var(--color-texto-secundario);
}

.hijo__datos svg,
.hijo__finanzas svg {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
}

.hijo__datos dd {
  font-weight: 500;
  text-align: right;
}

.hijo__enlace {
  padding: 0;
  cursor: pointer;
  background: none;
  border: none;
}

.hijo__finanzas {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  padding-top: var(--espacio-md);
  font-size: var(--texto-secundario);
  border-top: 1px solid var(--color-borde);
}

.hijo__linea,
.hijo__alerta {
  display: flex;
  gap: var(--espacio-xs);
  align-items: center;
}

.hijo__alerta {
  font-weight: 600;
  color: var(--color-error);
}

.hijo__linea--ok {
  color: var(--color-exito-texto);
}

.hijo__acciones {
  display: flex;
  gap: var(--espacio-sm);
  margin-top: auto;
}

.hijo__boton {
  flex: 1;
  height: var(--alto-control);
  font: inherit;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-primario);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-primario);
  border-radius: var(--radio);
}

.hijo__boton--primario {
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
}

.hijo__boton:focus-visible,
.hijo__enlace:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
</style>
