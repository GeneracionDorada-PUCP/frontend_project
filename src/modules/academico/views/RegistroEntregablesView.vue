<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';

import { useEntregablesStore } from '../stores/entregablesStore';


import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { CURSOS_ASIGNADOS_DEMO } from '../utils/cursosAsignadosDemo';

//esto sera reemplazado por los datos reales del curso y periodo academico
//const ASIGNACION_DEMO = 'demo-biologia-3a';
//const PERIODO_DEMO = 'demo-bimestre-4';

const entregablesStore = useEntregablesStore();
const { entregables, cargando, mensajeError } = storeToRefs(entregablesStore);

//

const route = useRoute();

const cursoSeleccionado = computed(() => {
  const asignacionCursoId = String(
    route.params.asignacionCursoId ?? '',
  );

  return CURSOS_ASIGNADOS_DEMO.find(
    (curso) => curso.id === asignacionCursoId,
  );
});

watch(
  cursoSeleccionado,
  async (curso) => {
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


//


const mostrarFormulario = ref(false);
const nombre = ref('');
const descripcion = ref('');
const fechaLimite = ref('');
const peso = ref(1);
const errorFormulario = ref('');

function handleMostrarFormulario(): void {
  mostrarFormulario.value = true;
  errorFormulario.value = '';
}

function handleCancelar(): void {
  mostrarFormulario.value = false;
}

async function handleGuardar(): Promise<void> {

    

  errorFormulario.value = '';

  if (!nombre.value.trim() || !descripcion.value.trim()) {
    errorFormulario.value = 'Completa el nombre y la descripción.';
    return;
  }

  if (!Number.isInteger(peso.value) || peso.value <= 0) {
    errorFormulario.value = 'El peso debe ser un entero positivo.';
    return;
  }

  const curso = cursoSeleccionado.value;

    if (!curso) {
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

  <section v-if="cursoSeleccionado" class="registro-entregables">

    <RouterLink :to="{ name: 'docente-cursos-entregables' }">
    ← Volver a mis cursos
    </RouterLink>

    <header>
      <h1>Registro de entregables</h1>
      <p>
        {{ cursoSeleccionado?.nombre }}, {{ cursoSeleccionado?.grado }}, {{ cursoSeleccionado?.seccion }} y {{ cursoSeleccionado?.periodoNombre }}

      </p>
      <p>Modo demostración: los datos no se guardan en el servidor.</p>
    </header>

    <button v-if="!mostrarFormulario" type="button" @click="handleMostrarFormulario">
      + Crear entregable
    </button>

    <form v-if="mostrarFormulario" class="formulario" @submit.prevent="handleGuardar">
      <h2>Crear entregable</h2>

      <label for="nombre">Nombre *</label>
      <input id="nombre" v-model="nombre" required />

      <label for="descripcion">Descripción *</label>
      <textarea id="descripcion" v-model="descripcion" required />

      <label for="fecha">Fecha límite (opcional)</label>
      <input id="fecha" v-model="fechaLimite" type="date" />

      <label for="peso">Peso *</label>
      <input id="peso" v-model.number="peso" type="number" min="1" step="1" required />

      <p v-if="errorFormulario" role="alert">
        {{ errorFormulario }}
      </p>

      <div class="acciones">
        <button type="button" @click="handleCancelar">Cancelar</button>
        <button type="submit" :disabled="cargando">Guardar y publicar (demo)</button>
      </div>
    </form>

    <p v-if="mensajeError" role="alert">{{ mensajeError }}</p>
    <p v-if="cargando">Procesando...</p>

    <p v-if="!cargando && entregables.length === 0">
      No hay entregables registrados en este periodo.
    </p>

    <ul v-else class="lista">
      <li v-for="entregable in entregables" :key="entregable.id">
        <article class="tarjeta">
          <h2>{{ entregable.nombre }}</h2>
          <p>{{ entregable.descripcion }}</p>
          <p>Peso: {{ entregable.peso }}</p>
          <p>Estado: {{ entregable.estado }}</p>
          <p v-if="entregable.fechaLimite">Fecha límite: {{ entregable.fechaLimite }}</p>
        </article>
      </li>
    </ul>
  </section>


  <section v-else>
    <h1>Curso no encontrado</h1>
    <p>La asignación seleccionada no existe.</p>
  </section>

</template>

<style scoped>
.registro-entregables {
  display: grid;
  gap: 1.5rem;
}

.formulario,
.lista {
  display: grid;
  gap: 0.75rem;
}

.formulario {
  max-width: 600px;
}

.lista {
  padding: 0;
  list-style: none;
}

.tarjeta {
  padding: 1rem;
  border: 1px solid;
  border-radius: 0.5rem;
}

.acciones {
  display: flex;
  gap: 0.75rem;
}
</style>
