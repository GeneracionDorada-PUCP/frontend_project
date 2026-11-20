<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { CalendarX, RefreshCw } from '@lucide/vue';

import DetalleClaseDocente from '@/modules/horarios/components/DetalleClaseDocente.vue';
import GrillaHorario, {
  type SeleccionCelda,
} from '@/modules/horarios/components/GrillaHorario.vue';
import { useMiHorarioStore } from '@/modules/horarios/stores/miHorarioStore';
import {
  aFilasGrilla,
  detalleDeClase,
  fechaLarga,
  nombreDeCurso,
  nombreDeSeccion,
} from '@/modules/horarios/utils/miHorario';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';

const MENSAJE_SIN_CLASES = 'Aún no tiene clases con horario aprobado';

const store = useMiHorarioStore();
const seleccion = ref<SeleccionCelda | null>(null);

const filas = computed(() => (store.vista?.matriz ? aFilasGrilla(store.vista.matriz) : []));
const opcionesAnio = computed<OpcionSelect[]>(() =>
  (store.vista?.anios ?? []).map((anio) => ({ valor: anio.id, etiqueta: String(anio.anio) })),
);
const hayVariosAnios = computed(() => opcionesAnio.value.length > 1);
const detalle = computed(() =>
  store.vista && seleccion.value ? detalleDeClase(store.vista, seleccion.value) : null,
);
const panelAbierto = computed({
  get: () => detalle.value !== null,
  set: (abierto: boolean) => {
    if (!abierto) {
      seleccion.value = null;
    }
  },
});

function nombreCurso(componenteId: string): string {
  return store.vista ? nombreDeCurso(store.vista, componenteId) : '';
}

// La grilla muestra bajo el curso el texto que devuelve `nombreDocente`; aquí es la sección.
function nombreSeccion(seccionId: string): string {
  return store.vista ? nombreDeSeccion(store.vista, seccionId) : '';
}

function handleSeleccionar(elegida: SeleccionCelda): void {
  seleccion.value = elegida;
}

function handleCerrarDetalle(): void {
  seleccion.value = null;
}

async function handleCambiarAnio(valor: ValorSelect): Promise<void> {
  if (typeof valor === 'string') {
    await store.cambiarAnio(valor);
  }
}

async function handleReintentar(): Promise<void> {
  await store.cargar(store.vista?.anioEscolarId ?? undefined);
}

onMounted(() => store.cargar());
</script>

<template>
  <div class="mi-horario">
    <PageHeader
      titulo="Mi horario"
      subtitulo="Sus clases de la semana, según los horarios aprobados."
      :migas="[{ etiqueta: 'Inicio', destino: { name: 'inicio' } }, { etiqueta: 'Mi horario' }]"
    />

    <div class="mi-horario__cuerpo">
      <div v-if="store.error" class="mi-horario__error">
        <BaseAlerta tipo="error">{{ store.error }}</BaseAlerta>
        <BaseBoton variante="secundario" :icono="RefreshCw" @click="handleReintentar">
          Reintentar
        </BaseBoton>
      </div>

      <BaseLoader v-if="store.cargando" texto="Cargando su horario..." />

      <template v-else-if="store.vista">
        <BaseAlerta v-if="!store.vista.docenteActivo" tipo="advertencia">
          Su perfil de docente está inactivo. Puede ver su horario, pero no puede registrar
          calificaciones ni asistencia, ni recibir clases o tutorías nuevas, hasta que la
          administración lo active.
        </BaseAlerta>

        <BaseAlerta
          v-if="store.vista.cambioReciente && store.vista.fechaUltimaAprobacion"
          tipo="info"
        >
          Se actualizó su horario el {{ fechaLarga(store.vista.fechaUltimaAprobacion) }}. Revise sus
          clases de la semana.
        </BaseAlerta>

        <div v-if="hayVariosAnios" class="mi-horario__anio">
          <BaseSelect
            :model-value="store.vista.anioEscolarId"
            :opciones="opcionesAnio"
            etiqueta="Año escolar"
            @update:model-value="handleCambiarAnio"
          />
        </div>

        <GrillaHorario
          v-if="store.vista.matriz"
          :filas="filas"
          :nombre-curso="nombreCurso"
          :nombre-docente="nombreSeccion"
          :seleccion="seleccion"
          @seleccionar="handleSeleccionar"
        />
        <BaseEstadoVacio
          v-else
          :icono="CalendarX"
          :mensaje="store.vista.mensaje ?? MENSAJE_SIN_CLASES"
        />
      </template>
    </div>

    <DetalleClaseDocente
      v-if="detalle"
      v-model="panelAbierto"
      :curso="detalle.curso"
      :seccion="detalle.seccion"
      :aula="detalle.aula"
      :dia="detalle.dia"
      :franjas="detalle.franjas"
      @cerrar="handleCerrarDetalle"
    />
  </div>
</template>

<style scoped>
.mi-horario__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.mi-horario__error {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  align-items: flex-start;
}

.mi-horario__anio {
  max-width: 240px;
}
</style>
