<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ClipboardPlus } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import { useMatriculaStore } from '@/modules/matricula/stores/matriculaStore';
import type {
  MatriculaIniciada,
  SeccionVacantes,
  SituacionMatriculaEstudiante,
} from '@/modules/matricula/types/Matricula';

interface Props {
  estudianteId: string;
  nombreEstudiante: string;
  /** Matrículas que ya tiene en los años abiertos; esos años no se ofrecen. */
  situacion?: SituacionMatriculaEstudiante | null;
}

const props = withDefaults(defineProps<Props>(), { situacion: null });
const abierto = defineModel<boolean>({ default: false });
const emit = defineEmits<{ iniciada: [matricula: MatriculaIniciada] }>();

const store = useMatriculaStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const anioId = ref('');
const gradoId = ref('');
const secciones = ref<SeccionVacantes[]>([]);
const cargando = ref(false);
const guardando = ref(false);
const intento = ref(false);

const aniosOcupados = computed(
  () => new Set((props.situacion?.matriculas ?? []).map((m) => m.anioEscolarId)),
);

const opcionesAnio = computed<OpcionSeleccion[]>(() =>
  store.anios
    .filter((a) => !aniosOcupados.value.has(a.anioEscolarId))
    .map((a) => ({
      valor: a.anioEscolarId,
      texto: `${a.anio} · ${a.estado === 'ACTIVO' ? 'En curso' : 'Por abrir'}`,
    })),
);

const opcionesGrado = computed<OpcionSeleccion[]>(() => {
  const grados = new Map(secciones.value.map((s) => [s.gradoId, s.gradoNombre]));
  return [...grados].map(([valor, texto]) => ({ valor, texto }));
});

const titulo = computed(() =>
  props.situacion?.accion === 'AGREGAR' ? 'Agregar matrícula' : 'Iniciar matrícula',
);

const errorAnio = computed(() =>
  intento.value && !anioId.value ? 'Seleccione el año escolar.' : undefined,
);
const errorGrado = computed(() =>
  intento.value && !gradoId.value ? 'Seleccione el grado.' : undefined,
);

async function cargarAnios(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    await store.cargarAnios(true);
    anioId.value = opcionesAnio.value[0]?.valor ?? '';
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

async function cargarGrados(): Promise<void> {
  gradoId.value = '';
  secciones.value = [];
  if (!anioId.value) {
    return;
  }
  try {
    secciones.value = await store.listarSeccionesConVacantes(anioId.value);
  } catch (error: unknown) {
    manejarError(error);
  }
}

async function handleConfirmar(): Promise<void> {
  intento.value = true;
  if (errorAnio.value || errorGrado.value) {
    return;
  }
  guardando.value = true;
  limpiarError();
  try {
    const iniciada = await store.iniciarMatriculaEstudiante(props.estudianteId, {
      anioEscolarId: anioId.value,
      gradoId: gradoId.value,
    });
    abierto.value = false;
    emit('iniciada', iniciada);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

watch(anioId, () => void cargarGrados());
watch(
  abierto,
  (valor) => {
    if (valor) {
      intento.value = false;
      void cargarAnios();
    }
  },
  { immediate: true },
);
</script>

<template>
  <BaseModal v-model="abierto" :titulo="titulo" :persistente="guardando">
    <div class="iniciar-matricula">
      <p class="iniciar-matricula__texto">
        <strong>{{ nombreEstudiante }}</strong> quedará en proceso de matrícula como admisión: su
        apoderado completa la ficha en su portal y luego el colegio la revisa y emite la orden de
        pago.
      </p>
      <ul v-if="situacion?.matriculas.length" class="iniciar-matricula__vigentes">
        <li v-for="m in situacion.matriculas" :key="m.anioEscolarId">
          Ya tiene matrícula {{ m.anio }}{{ m.grado ? ` en ${m.grado}` : '' }}.
        </li>
      </ul>

      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
      <BaseLoader v-if="cargando" texto="Cargando años escolares..." />
      <BaseAlerta v-else-if="opcionesAnio.length === 0" tipo="info">
        No hay un año escolar abierto disponible para este estudiante.
      </BaseAlerta>

      <template v-else>
        <CampoSeleccion
          v-model="anioId"
          etiqueta="Año escolar"
          obligatorio
          :opciones="opcionesAnio"
          :error="errorAnio"
          :deshabilitado="guardando"
        />
        <CampoSeleccion
          v-model="gradoId"
          etiqueta="Grado"
          obligatorio
          placeholder="Seleccione el grado"
          :opciones="opcionesGrado"
          :error="errorGrado"
          :deshabilitado="guardando || opcionesGrado.length === 0"
          ayuda="Solo se listan los grados con secciones abiertas en el año elegido"
        />
      </template>

      <div class="iniciar-matricula__botones">
        <BaseBoton variante="secundario" :deshabilitado="guardando" @click="abierto = false">
          Cancelar
        </BaseBoton>
        <BaseBoton
          :icono="ClipboardPlus"
          :cargando="guardando"
          :deshabilitado="opcionesAnio.length === 0"
          @click="handleConfirmar"
        >
          {{ titulo }}
        </BaseBoton>
      </div>
    </div>
  </BaseModal>
</template>

<style scoped>
.iniciar-matricula {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.iniciar-matricula__texto,
.iniciar-matricula__vigentes {
  color: var(--color-texto-secundario);
}

.iniciar-matricula__vigentes {
  padding-left: var(--espacio-lg);
  font-size: var(--texto-secundario);
}

.iniciar-matricula__botones {
  display: flex;
  gap: var(--espacio-sm);
  justify-content: flex-end;
}
</style>
