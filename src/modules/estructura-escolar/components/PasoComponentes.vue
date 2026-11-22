<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ArrowLeft, ArrowRight } from '@lucide/vue';

import FormularioComponenteCurricular from '@/modules/estructura-escolar/components/FormularioComponenteCurricular.vue';
import TablaComponentesCurriculares from '@/modules/estructura-escolar/components/TablaComponentesCurriculares.vue';
import { useComponentesCurricularesStore } from '@/modules/estructura-escolar/stores/componentesCurricularesStore';
import type {
  ComponenteCurricular,
  ComponenteCurricularFormularioDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const emit = defineEmits<{ anterior: []; siguiente: [] }>();
const props = withDefaults(
  defineProps<{ anioEscolarId: string; anio: number; soloLectura?: boolean }>(),
  { soloLectura: false },
);

const store = useComponentesCurricularesStore();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const enEdicion = ref<ComponenteCurricular | null>(null);
const formularioRef = ref<{ limpiar: () => void } | null>(null);
const guardando = ref(false);
const avisoExito = ref('');

onMounted(async () => {
  try {
    await store.cargar(props.anioEscolarId);
  } catch (error) {
    manejarError(error);
  }
});

async function handleGuardar(dto: ComponenteCurricularFormularioDto): Promise<void> {
  limpiarError();
  avisoExito.value = '';
  guardando.value = true;
  try {
    if (enEdicion.value) {
      await store.actualizar(enEdicion.value.id, dto);
      avisoExito.value = `Se actualizó el componente "${dto.nombre}".`;
      enEdicion.value = null;
    } else {
      await store.crear(dto);
      avisoExito.value = `Se registró el componente "${dto.nombre}".`;
      formularioRef.value?.limpiar();
    }
  } catch (error) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

function handleEditar(componente: ComponenteCurricular): void {
  limpiarError();
  avisoExito.value = '';
  enEdicion.value = componente;
}

function handleCancelarEdicion(): void {
  enEdicion.value = null;
}

async function handleEliminar(componente: ComponenteCurricular): Promise<void> {
  limpiarError();
  avisoExito.value = '';
  guardando.value = true;
  try {
    await store.eliminar(componente.id);
    if (enEdicion.value?.id === componente.id) {
      enEdicion.value = null;
    }
    avisoExito.value = `Se eliminó el componente "${componente.nombre}".`;
  } catch (error) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <section class="paso">
    <h2 class="paso__titulo">Paso 3: Registro de cursos (componentes curriculares)</h2>
    <p class="paso__subtitulo">
      Registra uno a uno los cursos propios de la institución. Las áreas y competencias del MINEDU
      ya están precargadas y no se modifican.
    </p>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="paso__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>
    <BaseAlerta v-if="avisoExito" tipo="exito" cerrable @cerrar="avisoExito = ''">
      {{ avisoExito }}
    </BaseAlerta>
    <BaseAlerta v-if="soloLectura" tipo="info">
      Vista histórica del año {{ anio }}. Se muestran los cursos que estuvieron vigentes durante ese
      año.
    </BaseAlerta>

    <FormularioComponenteCurricular
      v-if="!soloLectura"
      ref="formularioRef"
      :areas="store.areas"
      :grados="store.grados"
      :componentes="store.componentes"
      :codigos-reservados="store.codigosReservados"
      :componente="enEdicion"
      :guardando="guardando"
      @guardar="handleGuardar"
      @cancelar-edicion="handleCancelarEdicion"
    />

    <section class="listado">
      <header class="listado__cabecera">
        <h3 class="listado__titulo">
          Cursos vigentes en {{ anio }}
          <span class="listado__cantidad">({{ store.componentes.length }})</span>
        </h3>
        <p class="listado__subtitulo">
          Estructura que conformará el registro de notas y actas del periodo.
        </p>
      </header>
      <TablaComponentesCurriculares
        :componentes="store.componentes"
        :ocupado="guardando"
        :solo-lectura="soloLectura"
        @editar="handleEditar"
        @eliminar="handleEliminar"
      />
    </section>

    <div class="acciones">
      <BaseBoton variante="secundario" :icono="ArrowLeft" @click="emit('anterior')">
        Paso anterior: Periodos académicos
      </BaseBoton>
      <BaseBoton :icono="ArrowRight" posicion-icono="derecha" @click="emit('siguiente')">
        Continuar a Paso 4: Resumen y confirmación
      </BaseBoton>
    </div>
  </section>
</template>

<style scoped>
.paso {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.paso__titulo {
  margin: 0;
  font-size: var(--texto-seccion);
}

.paso__subtitulo {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.paso__detalles {
  margin: var(--espacio-xs) 0 0;
  padding-left: var(--espacio-lg);
}

.listado {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.listado__cabecera {
  padding: var(--espacio-lg);
}

.listado__titulo {
  margin: 0;
  font-size: var(--texto-subtitulo);
}

.listado__cantidad {
  color: var(--color-texto-secundario);
  font-weight: 400;
}

.listado__subtitulo {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.acciones {
  display: flex;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding-top: var(--espacio-md);
}

@media (max-width: 720px) {
  .acciones {
    flex-direction: column;
  }
}
</style>
