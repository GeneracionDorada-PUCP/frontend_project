<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Check, LogIn } from '@lucide/vue';

import FormularioAreaCurricular from '@/modules/estructura-escolar/components/FormularioAreaCurricular.vue';
import TablaAreasCurriculares from '@/modules/estructura-escolar/components/TablaAreasCurriculares.vue';
import { useAreasCurricularesStore } from '@/modules/estructura-escolar/stores/areasCurricularesStore';
import type {
  AreaCurricular,
  CreateAreaCurricularDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const router = useRouter();
const store = useAreasCurricularesStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const areaEnEdicion = ref<AreaCurricular | null>(null);
const formularioRef = ref<{ limpiar: () => void } | null>(null);
const avisoExito = ref('');
const cambiosGuardados = ref(false);

onMounted(async () => {
  try {
    await store.cargar();
  } catch (error) {
    manejarError(error);
  }
});

async function handleGuardar(dto: CreateAreaCurricularDto): Promise<void> {
  limpiarError();
  avisoExito.value = '';
  cambiosGuardados.value = false;

  try {
    if (areaEnEdicion.value) {
      await store.actualizar(areaEnEdicion.value.id, dto);
      avisoExito.value = `Se actualizó correctamente el área curricular "${dto.nombre}".`;
      areaEnEdicion.value = null;
    } else {
      await store.crear(dto);
      avisoExito.value = `Se registró exitosamente el área curricular "${dto.nombre}".`;
      formularioRef.value?.limpiar();
    }
    cambiosGuardados.value = true;
  } catch (error) {
    manejarError(error);
  }
}

function handleEditar(area: AreaCurricular): void {
  limpiarError();
  avisoExito.value = '';
  cambiosGuardados.value = false;
  areaEnEdicion.value = area;
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // Entornos de prueba como jsdom pueden no implementar scrollTo
    }
  }
}

function handleCancelarEdicion(): void {
  areaEnEdicion.value = null;
}

async function handleEliminar(area: AreaCurricular): Promise<void> {
  limpiarError();
  avisoExito.value = '';
  cambiosGuardados.value = false;

  try {
    await store.eliminar(area.id);
    if (areaEnEdicion.value?.id === area.id) {
      areaEnEdicion.value = null;
    }
    avisoExito.value = `Se eliminó el área curricular "${area.nombre}". Se aplicó borrado lógico para conservar la trazabilidad histórica.`;
    cambiosGuardados.value = true;
  } catch (error) {
    manejarError(error);
  }
}

function handleSalir(): void {
  router.push({ name: 'director-administracion' });
}
</script>

<template>
  <div class="configuracion">
    <header class="configuracion__cabecera">
      <div>
        <h1 class="configuracion__titulo">Configuración curricular</h1>
        <p class="configuracion__subtitulo">
          Gestión de las áreas curriculares y cursos que conforman la malla curricular oficial del
          MINEDU.
        </p>
      </div>

      <div class="configuracion__acciones">
        <span v-if="cambiosGuardados" class="guardado">
          <Check class="guardado__icono" aria-hidden="true" />
          Cambios guardados
        </span>
        <BaseBoton
          variante="secundario"
          :icono="LogIn"
          posicion-icono="izquierda"
          @click="handleSalir"
        >
          Salir
        </BaseBoton>
      </div>
    </header>

    <BaseAlerta tipo="info">
      El sistema aplica un borrado lógico al eliminar áreas curriculares. Los registros se conservan
      en la base de datos para no romper la trazabilidad de evaluaciones ni componentes de años
      anteriores, pero dejan de considerarse como activos.
    </BaseAlerta>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseAlerta v-if="avisoExito" tipo="exito">{{ avisoExito }}</BaseAlerta>

    <p v-if="store.cargando && !store.areas.length" class="estado" role="status">
      Cargando áreas curriculares…
    </p>

    <template v-else>
      <FormularioAreaCurricular
        ref="formularioRef"
        :area="areaEnEdicion"
        :guardando="store.guardando"
        @guardar="handleGuardar"
        @cancelar-edicion="handleCancelarEdicion"
      />

      <TablaAreasCurriculares
        :areas="store.areas"
        :ocupado="store.guardando"
        @editar="handleEditar"
        @eliminar="handleEliminar"
      />
    </template>
  </div>
</template>

<style scoped>
.configuracion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  width: 100%;
  padding: 10px 30px;
}

.configuracion__cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espacio-lg);
}

.configuracion__titulo {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  margin: 0;
  font-size: var(--texto-titulo);
}

.configuracion__subtitulo {
  margin: var(--espacio-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.configuracion__acciones {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}

.guardado {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-xs);
  padding: 6px 12px;
  border: 1px solid var(--color-exito);
  border-radius: var(--radio);
  color: var(--color-exito-texto);
  background-color: color-mix(in srgb, var(--color-exito) 14%, transparent);
  font-size: var(--texto-secundario);
  white-space: nowrap;
}

.guardado__icono {
  width: 18px;
  height: 18px;
}

.estado {
  color: var(--color-texto-secundario);
}

@media (max-width: 900px) {
  .configuracion__cabecera {
    flex-direction: column;
  }
}
</style>
