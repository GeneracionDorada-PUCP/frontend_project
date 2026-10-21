
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ClipboardList,
  FilePlus2,
  Plus,
  Users,
} from '@lucide/vue';

import EntregableTarjeta from '../components/entregables/EntregableTarjeta.vue';
import { useEntregablesStore } from '../stores/entregablesStore';
import { CURSOS_ASIGNADOS_DEMO } from '../utils/cursosAsignadosDemo';

const route = useRoute();
const entregablesStore = useEntregablesStore();

const { entregables, cargando, mensajeError } = storeToRefs(entregablesStore);

const mostrarFormulario = ref(false);
const nombre = ref('');
const descripcion = ref('');
const fechaLimite = ref('');
const peso = ref(1);
const errorFormulario = ref('');

const cursoSeleccionado = computed(() => {
  const asignacionCursoId = String(route.params.asignacionCursoId ?? '');

  return CURSOS_ASIGNADOS_DEMO.find(
    (curso) => curso.id === asignacionCursoId,
  );
});

const sumaPesos = computed(() => {
  return entregables.value.reduce(
    (total, entregable) => total + entregable.peso,
    0,
  );
});

watch(
  cursoSeleccionado,
  async (curso) => {
    mostrarFormulario.value = false;

    if (!curso) {
      return;
    }

    await entregablesStore.cargar(
      curso.id,
      curso.periodoAcademicoId,
    );
  },
  { immediate: true },
);

function handleMostrarFormulario(): void {
  errorFormulario.value = '';
  mostrarFormulario.value = true;
}

function handleCancelar(): void {
  mostrarFormulario.value = false;
  errorFormulario.value = '';
}

async function handleGuardar(): Promise<void> {
  errorFormulario.value = '';

  const curso = cursoSeleccionado.value;

  if (!curso) {
    errorFormulario.value = 'No se encontró el curso seleccionado.';
    return;
  }

  if (!nombre.value.trim() || !descripcion.value.trim()) {
    errorFormulario.value = 'Completa el nombre y la descripción.';
    return;
  }

  if (!Number.isInteger(peso.value) || peso.value <= 0) {
    errorFormulario.value = 'El peso debe ser un entero positivo.';
    return;
  }

  const guardado = await entregablesStore.registrar({
    asignacionCursoId: curso.id,
    periodoAcademicoId: curso.periodoAcademicoId,
    entregablePadreId: null,
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    fechaLimite: fechaLimite.value || null,
    peso: peso.value,
  });

  if (guardado) {
    nombre.value = '';
    descripcion.value = '';
    fechaLimite.value = '';
    peso.value = 1;
    mostrarFormulario.value = false;
  }
}
</script>

<template>
  <section
    v-if="cursoSeleccionado"
    class="registro-entregables"
  >
    <!-- Navegación al listado de cursos -->
    <RouterLink
      class="volver"
      :to="{ name: 'docente-cursos-entregables' }"
    >
      <ArrowLeft :size="18" aria-hidden="true" />
      Volver a mis cursos
    </RouterLink>

    <!-- Información del curso -->
    <header class="encabezado-curso panel">
      <h1>
        {{ cursoSeleccionado.nombre }} —
        {{ cursoSeleccionado.grado }}
        {{ cursoSeleccionado.seccion }}
      </h1>

      <p>
        Área curricular:
        <strong>{{ cursoSeleccionado.areaCurricular }}</strong>
      </p>
    </header>

    <!-- Navegación interna, aún sin lógica de competencias -->
    <div class="pestanas">
      <span class="pestana pestana-activa">
        <ClipboardList :size="17" aria-hidden="true" />
        Entregables ({{ entregables.length }})
      </span>

      <span class="pestana pestana-pendiente">
        Competencias · Próximamente
      </span>
    </div>

    <!-- Resumen del curso y periodo -->
    <div class="resumen">
      <article class="indicador panel">
        <h2>Curso y sección</h2>
        <p>
          <BookOpen :size="18" aria-hidden="true" />
          {{ cursoSeleccionado.nombre }}
          ({{ cursoSeleccionado.grado }}
          {{ cursoSeleccionado.seccion }})
        </p>
      </article>

      <article class="indicador panel">
        <h2>Periodo</h2>
        <p>
          <CalendarDays :size="18" aria-hidden="true" />
          {{ cursoSeleccionado.periodoNombre }} ·
          {{ cursoSeleccionado.anioEscolar }}
        </p>
      </article>

      <article class="indicador panel">
        <h2>Entregables creados</h2>
        <p>
          <ClipboardList :size="18" aria-hidden="true" />
          {{ entregables.length }} entregables
        </p>
      </article>

      <article class="indicador panel">
        <h2>Estudiantes matriculados</h2>
        <p>
          <Users :size="18" aria-hidden="true" />
          {{ cursoSeleccionado.estudiantesMatriculados }}
          estudiantes
        </p>
      </article>
    </div>

    <p class="aviso-demo">
      Modo demostración: los datos no se guardan en el servidor.
    </p>

    <!-- Resumen de ponderaciones numéricas -->
    <div
      v-if="entregables.length > 0 && !mostrarFormulario"
      class="barra-listado panel"
    >
      <div>
        <h2>Entregables del periodo</h2>
        <p>
          Suma de pesos relativos:
          <strong>{{ sumaPesos }}</strong>
        </p>
      </div>

      <button
        type="button"
        class="boton-primario"
        @click="handleMostrarFormulario"
      >
        <Plus :size="17" aria-hidden="true" />
        Crear entregable
      </button>
    </div>

    <!-- Formulario provisional: se convertirá en modal en 2C -->
    <form
      v-if="mostrarFormulario"
      class="formulario panel"
      @submit.prevent="handleGuardar"
    >
      <h2>Crear entregable</h2>

      <label for="nombre-entregable">
        Nombre del entregable *
      </label>
      <input
        id="nombre-entregable"
        v-model="nombre"
        required
      />

      <label for="descripcion-entregable">
        Descripción *
      </label>
      <textarea
        id="descripcion-entregable"
        v-model="descripcion"
        rows="4"
        required
      />

      <label for="fecha-entregable">
        Fecha límite (opcional)
      </label>
      <input
        id="fecha-entregable"
        v-model="fechaLimite"
        type="date"
      />

      <label for="peso-entregable">
        Peso relativo *
      </label>
      <input
        id="peso-entregable"
        v-model.number="peso"
        type="number"
        min="1"
        step="1"
        required
      />

      <p
        v-if="errorFormulario"
        class="error"
        role="alert"
      >
        {{ errorFormulario }}
      </p>

      <p
        v-if="mensajeError"
        class="error"
        role="alert"
      >
        {{ mensajeError }}
      </p>

      <div class="acciones">
        <button
          type="button"
          class="boton-secundario"
          @click="handleCancelar"
        >
          Cancelar
        </button>

        <button
          type="submit"
          class="boton-primario"
          :disabled="cargando"
        >
          Guardar y publicar (demo)
        </button>
      </div>
    </form>

    <!-- Estados del listado -->
    <div
      v-else-if="cargando"
      class="estado-listado panel"
      role="status"
    >
      Cargando entregables...
    </div>

    <div
      v-else-if="mensajeError"
      class="estado-listado panel error"
      role="alert"
    >
      {{ mensajeError }}
    </div>

    <div
      v-else-if="entregables.length === 0"
      class="estado-vacio panel"
    >
      <div class="icono-vacio">
        <FilePlus2 :size="36" aria-hidden="true" />
      </div>

      <h2>
        No hay entregables creados para este periodo
      </h2>

      <p>
        Comienza creando un entregable para organizar las
        evaluaciones del curso. Podrás configurar sus pesos
        relativos y asociarlo a competencias cuando corresponda.
      </p>

      <button
        type="button"
        class="boton-primario"
        @click="handleMostrarFormulario"
      >
        <Plus :size="18" aria-hidden="true" />
        Crear entregable
      </button>
    </div>

    <div
      v-else
      class="lista-entregables"
    >
      <EntregableTarjeta
        v-for="entregable in entregables"
        :key="entregable.id"
        :entregable="entregable"
      />
    </div>
  </section>

  <!-- La URL no corresponde a un curso disponible -->
  <section v-else class="curso-inexistente panel">
    <h1>Curso no encontrado</h1>
    <p>No existe una asignación con el identificador solicitado.</p>
    <RouterLink :to="{ name: 'docente-cursos-entregables' }">
      Volver a mis cursos
    </RouterLink>
  </section>
</template>

<style scoped>
.registro-entregables {
  display: grid;
  gap: 1.5rem;
}

.panel {
  background: var(--color-superficie, #fff);
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.625rem;
  padding: 1.25rem;
}

.volver {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  width: fit-content;
  color: var(--color-primario, #2344b4);
  text-decoration: none;
  font-weight: 500;
}

.encabezado-curso h1 {
  margin: 0 0 0.5rem;
  font-size: 1.6rem;
}

.encabezado-curso p {
  margin: 0;
  color: var(--color-texto-secundario, #64748b);
}

.pestanas {
  display: flex;
  gap: 1.5rem;
  border-bottom: 1px solid var(--color-borde, #dce4ef);
}

.pestana {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 0;
  font-weight: 600;
}

.pestana-activa {
  color: var(--color-primario, #2344b4);
  border-bottom: 2px solid currentColor;
}

.pestana-pendiente {
  color: var(--color-texto-secundario, #64748b);
  opacity: 0.7;
}

.resumen {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
}

.indicador h2 {
  margin: 0 0 0.75rem;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: var(--color-texto-secundario, #64748b);
}

.indicador p {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-weight: 600;
}

.indicador svg {
  flex-shrink: 0;
  color: var(--color-primario, #2344b4);
}

.aviso-demo {
  margin: 0;
  color: var(--color-texto-secundario, #64748b);
  font-size: 0.875rem;
}

.barra-listado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.barra-listado h2 {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
}

.barra-listado p {
  margin: 0;
  color: var(--color-texto-secundario, #64748b);
}

.boton-primario,
.boton-secundario {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.375rem;
  padding: 0.75rem 1rem;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.boton-primario {
  background: var(--color-primario, #2344b4);
  color: #fff;
  border: 1px solid transparent;
}

.boton-secundario {
  background: transparent;
  color: var(--color-primario, #2344b4);
  border: 1px solid var(--color-borde, #dce4ef);
}

.boton-primario:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.formulario {
  display: grid;
  gap: 0.75rem;
  max-width: 720px;
}

.formulario h2 {
  margin: 0 0 0.5rem;
}

.formulario label {
  font-weight: 600;
  font-size: 0.875rem;
}

.formulario input,
.formulario textarea {
  width: 100%;
  padding: 0.75rem;
  font: inherit;
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.375rem;
}

.acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.error {
  color: #b91c1c;
}

.estado-listado {
  text-align: center;
}

.estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
  min-height: 400px;
  text-align: center;
}

.estado-vacio h2,
.estado-vacio p {
  margin: 0;
}

.estado-vacio p {
  max-width: 620px;
  color: var(--color-texto-secundario, #64748b);
  line-height: 1.6;
}

.icono-vacio {
  display: grid;
  place-items: center;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: #eef4ff;
  color: var(--color-primario, #2344b4);
}

.lista-entregables {
  display: grid;
  gap: 1rem;
}

.curso-inexistente {
  display: grid;
  gap: 1rem;
}

@media (max-width: 1000px) {
  .resumen {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .resumen {
    grid-template-columns: 1fr;
  }

  .barra-listado {
    flex-direction: column;
    align-items: stretch;
  }

  .estado-vacio {
    min-height: 300px;
  }
}
</style>
