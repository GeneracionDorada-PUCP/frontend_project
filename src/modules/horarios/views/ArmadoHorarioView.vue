<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CalendarX, CircleCheck, LoaderCircle, RotateCcw } from '@lucide/vue';

import GrillaHorario, {
  type SeleccionCelda,
} from '@/modules/horarios/components/GrillaHorario.vue';
import PanelClase from '@/modules/horarios/components/PanelClase.vue';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import { DIAS_SEMANA, type AvanceCurso } from '@/modules/horarios/types/Horario';
import { describirRango } from '@/modules/horarios/utils/grilla';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

const route = useRoute();
const router = useRouter();
const store = useArmadoHorarioStore();
const toast = useToast();
const confirmar = useConfirmar();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const seleccion = ref<SeleccionCelda | null>(null);

const seccionId = computed(() => String(route.params.seccionId));
const vista = computed(() => store.vista);
const existe = computed(() => vista.value?.existe === true);

/** Solo el Administrador edita, y solo un horario en borrador de un año que no esté cerrado. */
const puedeEditar = computed(() => store.editable);

/** Qué hacer ante un docente no disponible según el estado del horario; el año cerrado no se edita. */
const guiaDocenteNoDisponible = computed(() => {
  if (store.anioCerrado) {
    return null;
  }
  return store.esAprobado
    ? 'Reabra el horario, cambie el docente y vuelva a aprobarlo.'
    : 'Cambie el docente de ese curso para poder aprobar el horario.';
});

const hayDocenteNoDisponible = computed(() =>
  store.advertencias.some((advertencia) => advertencia.codigo === 'DOCENTE_NO_DISPONIBLE'),
);

const titulo = computed(() =>
  vista.value
    ? `${vista.value.seccion.gradoNombre} · Sección ${vista.value.seccion.nombre}`
    : 'Horario',
);

const badge = computed<{ estado: EstadoBadge; etiqueta: string } | null>(() => {
  if (store.esAprobado) {
    return { estado: 'activo', etiqueta: 'Aprobado' };
  }
  return store.esBorrador ? { estado: 'pendiente', etiqueta: 'Borrador' } : null;
});

/**
 * Aula base de la sección, a la vista desde el principio: es lo que decide el aula de las clases sin espacio
 * propio y lo que exige la aprobación. El Administrador no la configura: sin ella se la pide al Director.
 */
const badgeAulaBase = computed<{ estado: EstadoBadge; etiqueta: string } | null>(() => {
  if (!vista.value) {
    return null;
  }
  return store.aulaBase
    ? { estado: 'justificado', etiqueta: `Aula base: ${store.aulaBase.nombre}` }
    : { estado: 'pendiente', etiqueta: 'Sin aula base · pídala al Director' };
});

// El año solo se conoce si se llegó desde la búsqueda; con un enlace directo no se muestra.
const subtituloAnio = computed(() =>
  vista.value && store.anioSeleccionado ? `Año escolar ${store.anioSeleccionado.anio}` : undefined,
);

const fechaAprobacion = computed(() => {
  const fecha = vista.value?.fechaAprobacion;
  return fecha ? new Date(fecha).toLocaleDateString('es-PE') : '';
});

/**
 * Clases que todavía no tienen aula, para avisarlo mientras se arma: sin aula no se aprueba. Cada una con
 * su curso, día y hora. Solo aplica a un horario en borrador.
 */
const clasesSinAula = computed(() => {
  if (!store.editable) {
    return [];
  }
  return store.clasesSinAula.map((clase) => {
    const franjas = store.franjas.filter((franja) => clase.franjaIds.includes(franja.id));
    const dia = DIAS_SEMANA.find((d) => d.valor === clase.dia)?.etiqueta ?? clase.dia;
    return {
      clave: `${clase.componenteId}-${clase.dia}-${clase.franjaIds[0]}`,
      texto: `${store.nombreCurso(clase.componenteId)} · ${dia} ${describirRango(franjas)}`,
    };
  });
});

function badgeCurso(curso: AvanceCurso): { estado: EstadoBadge; etiqueta: string } {
  switch (curso.estado) {
    case 'COMPLETO':
      return { estado: 'activo', etiqueta: 'Completo' };
    case 'INCOMPLETO':
      return {
        estado: 'pendiente',
        etiqueta: `Faltan ${(curso.horasRequeridas ?? 0) - curso.horasAsignadas} h`,
      };
    case 'EXCEDIDO':
      return {
        estado: 'falta',
        etiqueta: `Sobran ${curso.horasAsignadas - (curso.horasRequeridas ?? 0)} h`,
      };
    default:
      return { estado: 'inactivo', etiqueta: 'Sin horas definidas' };
  }
}

function handleSeleccionar(celda: SeleccionCelda): void {
  seleccion.value = celda;
}

function handleCerrarPanel(): void {
  seleccion.value = null;
}

/** Ejecuta una acción de la cabecera: muestra su error en la alerta y cierra el panel abierto. */
async function ejecutar(accion: () => Promise<void>, exito: string): Promise<void> {
  limpiarError();
  try {
    await accion();
    seleccion.value = null;
    toast.exito(exito);
  } catch (error) {
    manejarError(error);
  }
}

function handleCrear(): Promise<void> {
  return ejecutar(() => store.crearHorario(), 'Horario creado en borrador.');
}

async function handleAprobar(): Promise<void> {
  const aceptado = await confirmar({
    titulo: 'Aprobar horario',
    mensaje:
      'Una vez aprobado, el horario no se podrá editar hasta que se reabra. ¿Desea aprobarlo?',
    textoConfirmar: 'Aprobar',
  });
  if (aceptado) {
    await ejecutar(() => store.aprobar(), 'Horario aprobado.');
  }
}

async function handleReabrir(): Promise<void> {
  const aceptado = await confirmar({
    titulo: 'Reabrir horario',
    mensaje: 'El horario volverá a borrador y se podrá editar de nuevo. ¿Desea reabrirlo?',
    textoConfirmar: 'Reabrir',
  });
  if (aceptado) {
    await ejecutar(() => store.reabrir(), 'Horario reabierto en borrador.');
  }
}

function handleVolver(): void {
  void router.push({
    name: 'admin-horarios',
    query: vista.value ? { anio: vista.value.seccion.anioEscolarId } : undefined,
  });
}

onMounted(async () => {
  try {
    await store.abrirHorario(seccionId.value);
  } catch (error) {
    manejarError(error);
  }
});

onBeforeUnmount(() => store.cerrarHorario());
</script>

<template>
  <div class="armado">
    <PageHeader
      :titulo="titulo"
      :subtitulo="subtituloAnio"
      :migas="[
        { etiqueta: 'Inicio', destino: { name: 'inicio' } },
        { etiqueta: 'Horarios', destino: { name: 'admin-horarios' } },
        { etiqueta: titulo },
      ]"
    >
      <template v-if="badge || badgeAulaBase" #badge>
        <BaseBadgeEstado v-if="badge" v-bind="badge" />
        <BaseBadgeEstado v-if="badgeAulaBase" v-bind="badgeAulaBase" data-testid="aula-base" />
      </template>
      <template #acciones>
        <BaseBoton variante="secundario" @click="handleVolver">Volver a secciones</BaseBoton>
        <BaseBoton
          v-if="store.esAprobado && !store.anioCerrado"
          variante="secundario"
          :icono="RotateCcw"
          :cargando="store.guardando"
          @click="handleReabrir"
        >
          Reabrir
        </BaseBoton>
        <BaseBoton
          v-if="puedeEditar"
          :icono="CircleCheck"
          :deshabilitado="!store.puedeAprobar"
          :cargando="store.guardando"
          @click="handleAprobar"
        >
          Aprobar horario
        </BaseBoton>
      </template>
    </PageHeader>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta" class="armado__alerta">
      {{ mensaje }}
      <ul v-if="detalles.length" class="armado__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <div v-if="store.cargando && !vista" class="armado__cargando" role="status">
      <LoaderCircle class="armado__giro" aria-hidden="true" />
      <p>Cargando horario…</p>
    </div>

    <template v-else-if="vista">
      <BaseEstadoVacio
        v-if="!existe"
        :icono="CalendarX"
        mensaje="Esta sección aún no tiene un horario."
        :texto-accion="store.anioCerrado ? undefined : 'Crear horario'"
        @accion="handleCrear"
      />

      <template v-else>
        <BaseAlerta v-if="store.anioCerrado" tipo="info" class="armado__alerta">
          El año escolar está cerrado: el horario es de solo lectura.
        </BaseAlerta>
        <BaseAlerta v-else-if="store.esAprobado" tipo="info" class="armado__alerta">
          Horario aprobado<template v-if="fechaAprobacion"> el {{ fechaAprobacion }}</template
          >. Reábralo para volver a editarlo.
        </BaseAlerta>
        <BaseAlerta
          v-else-if="!store.puedeAprobar && store.cursosPendientes.length > 0"
          tipo="advertencia"
          class="armado__alerta"
        >
          Para aprobar el horario, cada curso debe tener exactamente sus horas semanales.
        </BaseAlerta>

        <BaseAlerta
          v-if="clasesSinAula.length > 0"
          tipo="advertencia"
          class="armado__alerta"
          data-testid="clases-sin-aula"
        >
          <p v-if="store.sinAulaBase">
            Esta sección no tiene aula base. Configúrela en Secciones o asigne un espacio a cada
            clase: sin aula no se puede aprobar el horario.
          </p>
          <p v-else>Hay clases sin aula; asígneles un espacio para poder aprobar el horario.</p>
          <ul class="armado__detalles">
            <li v-for="clase in clasesSinAula" :key="clase.clave">{{ clase.texto }}</li>
          </ul>
        </BaseAlerta>

        <BaseAlerta
          v-if="store.advertencias.length > 0"
          tipo="advertencia"
          class="armado__alerta"
          data-testid="advertencias-horario"
        >
          <p
            v-for="advertencia in store.advertencias"
            :key="advertencia.mensaje"
            class="armado__advertencia"
          >
            {{ advertencia.mensaje }}
          </p>
          <p v-if="hayDocenteNoDisponible && guiaDocenteNoDisponible" class="armado__guia">
            {{ guiaDocenteNoDisponible }}
          </p>
        </BaseAlerta>

        <div class="armado__principal">
          <GrillaHorario
            :filas="store.filas"
            :nombre-curso="store.nombreCurso"
            :nombre-docente="(id) => store.nombreDocente(id)"
            :editable="puedeEditar"
            :seleccion="seleccion"
            @seleccionar="handleSeleccionar"
          />

          <section class="armado__avance" aria-labelledby="titulo-avance">
            <h2 id="titulo-avance" class="armado__titulo-avance">Avance de cursos</h2>
            <ul class="armado__cursos">
              <li v-for="curso in vista.cursos" :key="curso.componenteId" class="armado__curso">
                <div>
                  <p class="armado__curso-nombre">{{ curso.nombre }}</p>
                  <p class="armado__curso-detalle">
                    {{ curso.horasAsignadas
                    }}<template v-if="curso.horasRequeridas !== null">
                      / {{ curso.horasRequeridas }}</template
                    >
                    h · {{ store.nombreDocente(curso.docenteId) }}
                  </p>
                </div>
                <BaseBadgeEstado v-bind="badgeCurso(curso)" />
              </li>
            </ul>
          </section>
        </div>

        <PanelClase
          v-if="seleccion"
          :key="`${seleccion.dia}-${seleccion.indiceFranja}`"
          :seleccion="seleccion"
          :solo-lectura="!puedeEditar"
          @cerrar="handleCerrarPanel"
        />
      </template>
    </template>
  </div>
</template>

<style scoped>
.armado__alerta {
  margin-bottom: var(--espacio-lg);
}

.armado__advertencia,
.armado__guia {
  margin: 0;
}

.armado__guia {
  margin-top: var(--espacio-xs);
  font-weight: 600;
}

.armado__detalles {
  padding-left: var(--espacio-lg);
  margin-top: var(--espacio-xs);
}

.armado__cargando {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}

.armado__giro {
  width: 40px;
  height: 40px;
  color: var(--color-primario);
  animation: armado-giro 1s linear infinite;
}

@keyframes armado-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .armado__giro {
    animation-duration: 3s;
  }
}

.armado__principal {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  min-width: 0;
}

.armado__titulo-avance {
  margin-bottom: var(--espacio-md);
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-texto);
}

.armado__cursos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--espacio-md);
  padding: 0;
  margin: 0;
  list-style: none;
}

.armado__curso {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-md) var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.armado__curso-nombre {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.armado__curso-detalle {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
</style>
