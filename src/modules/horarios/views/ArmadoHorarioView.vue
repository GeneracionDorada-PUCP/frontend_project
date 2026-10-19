<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CalendarX, CircleCheck, RotateCcw } from '@lucide/vue';

import GrillaHorario, {
  type SeleccionCelda,
} from '@/modules/horarios/components/GrillaHorario.vue';
import PanelClase from '@/modules/horarios/components/PanelClase.vue';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { AvanceCurso } from '@/modules/horarios/types/Horario';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import type { EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePermisos } from '@/shared/composables/usePermisos';
import { useToast } from '@/shared/composables/useToast';

const route = useRoute();
const router = useRouter();
const store = useArmadoHorarioStore();
const toast = useToast();
const confirmar = useConfirmar();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const esAdministrador = usePermisos(['Administrador']);

const seleccion = ref<SeleccionCelda | null>(null);

const seccionId = computed(() => String(route.params.seccionId));
const vista = computed(() => store.vista);
const existe = computed(() => vista.value?.existe === true);

/** Solo el Administrador edita, y solo un horario en borrador de un año que no esté cerrado. */
const puedeEditar = computed(() => esAdministrador.value && store.editable);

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

const fechaAprobacion = computed(() => {
  const fecha = vista.value?.fechaAprobacion;
  return fecha ? new Date(fecha).toLocaleDateString('es-PE') : '';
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
      :subtitulo="vista ? `Año escolar ${store.anioSeleccionado?.anio ?? ''}`.trim() : undefined"
      :migas="[
        { etiqueta: 'Inicio', destino: { name: 'inicio' } },
        { etiqueta: 'Horarios' },
        { etiqueta: 'Armado de horarios', destino: { name: 'admin-horarios' } },
        { etiqueta: titulo },
      ]"
    >
      <template v-if="badge" #badge><BaseBadgeEstado v-bind="badge" /></template>
      <template #acciones>
        <BaseBoton variante="secundario" @click="handleVolver">Volver a secciones</BaseBoton>
        <BaseBoton
          v-if="esAdministrador && store.esAprobado && !store.anioCerrado"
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

    <template v-if="vista">
      <BaseEstadoVacio
        v-if="!existe"
        :icono="CalendarX"
        mensaje="Esta sección aún no tiene un horario."
        :texto-accion="esAdministrador && !store.anioCerrado ? 'Crear horario' : undefined"
        @accion="handleCrear"
      />

      <template v-else>
        <BaseAlerta v-if="store.anioCerrado" tipo="info" class="armado__alerta">
          El año escolar está cerrado: el horario es de solo lectura.
        </BaseAlerta>
        <BaseAlerta v-else-if="store.esAprobado" tipo="info" class="armado__alerta">
          Horario aprobado<template v-if="fechaAprobacion"> el {{ fechaAprobacion }}</template
          >.
          <template v-if="esAdministrador">Reábralo para volver a editarlo.</template>
        </BaseAlerta>
        <BaseAlerta v-else-if="!esAdministrador" tipo="info" class="armado__alerta">
          Solo el Administrador puede editar el horario.
        </BaseAlerta>
        <BaseAlerta
          v-else-if="!store.puedeAprobar && store.cursosPendientes.length > 0"
          tipo="advertencia"
          class="armado__alerta"
        >
          Para aprobar el horario, cada curso debe tener exactamente sus horas semanales.
        </BaseAlerta>

        <div class="armado__cuerpo" :class="{ 'armado__cuerpo--con-panel': seleccion }">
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
            class="armado__panel"
            @cerrar="handleCerrarPanel"
          />
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.armado__alerta {
  margin-bottom: var(--espacio-lg);
}

.armado__detalles {
  padding-left: var(--espacio-lg);
  margin-top: var(--espacio-xs);
}

.armado__cuerpo {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--espacio-xl);
  align-items: start;
}

@media (min-width: 1100px) {
  .armado__cuerpo--con-panel {
    grid-template-columns: minmax(0, 1fr) 380px;
  }

  .armado__panel {
    position: sticky;
    top: var(--espacio-lg);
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
