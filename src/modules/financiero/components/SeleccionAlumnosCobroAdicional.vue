
<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, ChevronRight, Search, X } from '@lucide/vue';
import type { SeccionVacantes } from '@/modules/matricula/types/Matricula';
import type { CandidatoCobro } from '@/modules/financiero/types/PagosAdmin';

interface Grado {
  gradoId: string;
  gradoNombre: string;
  secciones: SeccionVacantes[];
}

const props = defineProps<{
  grados: Grado[];
  candidatos: CandidatoCobro[];
  seccionesElegidas: string[];
  excluidos: string[];
  cargando?: boolean;
}>();

const emit = defineEmits<{
  cambiar: [secciones: string[], excluidos: string[]];
}>();

const busqueda = ref('');
const gradosAbiertos = ref<string[]>([]);

const modal = ref<{
  seccion: SeccionVacantes;
  grado: string;
} | null>(null);

const busquedaModal = ref('');
const filtroModal = ref<'todos' | 'seleccionados' | 'excluidos'>('todos');
const seleccionTemporal = ref<string[]>([]);

function normalizar(texto: string): string {
  return texto.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function alumnosDe(seccionId: string): CandidatoCobro[] {
  return props.candidatos.filter(a => a.seccionId === seccionId);
}

function seleccionado(a: CandidatoCobro): boolean {
  return props.seccionesElegidas.includes(a.seccionId)
    && !props.excluidos.includes(a.matriculaId);
}

function cantidadSeleccionada(seccionId: string): number {
  return alumnosDe(seccionId).filter(seleccionado).length;
}

const seleccionados = computed(() =>
  props.candidatos.filter(seleccionado)
);

const resultadosBusqueda = computed(() => {
  const termino = normalizar(busqueda.value);
  if (!termino){
    return [];
  }

  return props.candidatos.filter(a =>
    normalizar(`${a.estudiante} ${a.codigoEstudiante}`)
      .includes(termino)
  );
});

function completo(seccionId: string): boolean {
  const alumnos = alumnosDe(seccionId);

  return alumnos.length > 0
    && alumnos.every(seleccionado);
}

function completoGrado(grado: Grado): boolean {
  const secciones = grado.secciones.filter(s => alumnosDe(s.id).length > 0);

  return secciones.length > 0
    && secciones.every(s => completo(s.id));
}

function parcialGrado(grado: Grado): boolean {
  return !completoGrado(grado)
    && grado.secciones.some(s => cantidadSeleccionada(s.id) > 0);
}

function alternarAbierto(lista: string[], id: string): string[] {
  return lista.includes(id)
    ? lista.filter(x => x !== id)
    : [...lista, id];
}

function alternarGradoAbierto(id: string): void {
  gradosAbiertos.value = alternarAbierto(gradosAbiertos.value, id);
}

function actualizarSeleccion(ids: string[], excluidos: string[]): void {
  emit('cambiar', [...new Set(ids)], [...new Set(excluidos)]);
}

function seleccionarSeccion(id: string, marcar: boolean): void {
  const idsAlumnos = new Set(
    alumnosDe(id).map(a => a.matriculaId)
  );

  const secciones = marcar
    ? [...new Set([...props.seccionesElegidas, id])]
    : props.seccionesElegidas.filter(x => x !== id);

  const exclusiones = props.excluidos.filter(
    x => !idsAlumnos.has(x)
  );

  actualizarSeleccion(secciones, exclusiones);
}

function alternarSeccion(id: string): void {
  seleccionarSeccion(id, !completo(id));
}

function alternarGrado(grado: Grado, marcar: boolean): void {
  const ids = grado.secciones
    .filter(s => alumnosDe(s.id).length > 0)
    .map(s => s.id);

  const matriculas = new Set(
    props.candidatos
      .filter(a => ids.includes(a.seccionId))
      .map(a => a.matriculaId)
  );

  const secciones = marcar
    ? [...props.seccionesElegidas, ...ids]
    : props.seccionesElegidas.filter(id => !ids.includes(id));

  const exclusiones = props.excluidos.filter(
    id => !matriculas.has(id)
  );

  actualizarSeleccion(secciones, exclusiones);

  if (marcar) {
    // Mostrar las secciones del grado seleccionado.
    gradosAbiertos.value = [
      ...new Set([...gradosAbiertos.value, grado.gradoId])
    ];
  } else {
    // Contraer el grado.
    gradosAbiertos.value = gradosAbiertos.value.filter(
      id => id !== grado.gradoId
    );
  }
}

function alternarAlumno(alumno: CandidatoCobro): void {
  const alumnos = alumnosDe(alumno.seccionId);
  const actualmenteSeleccionados = new Set(
    alumnos.filter(seleccionado).map(a => a.matriculaId)
  );

  if (actualmenteSeleccionados.has(alumno.matriculaId)) {
    actualmenteSeleccionados.delete(alumno.matriculaId);
  } else {
    actualmenteSeleccionados.add(alumno.matriculaId);
  }

  aplicarSeleccionSeccion(alumno.seccionId, [...actualmenteSeleccionados]);
}

function aplicarSeleccionSeccion(id: string, marcados: string[]): void {
  const todos = alumnosDe(id).map(a => a.matriculaId);
  const incluidos = new Set(marcados);

  const secciones = props.seccionesElegidas.filter(x => x !== id);
  if (incluidos.size > 0){
    secciones.push(id);
  }

  const idsAlumnos = new Set(todos);
  const exclusiones = props.excluidos.filter(x => !idsAlumnos.has(x));

  if (incluidos.size > 0) {
    exclusiones.push(...todos.filter(x => !incluidos.has(x)));
  }

  actualizarSeleccion(secciones, exclusiones);
}

function abrirModal(seccion: SeccionVacantes, grado: string): void {
  modal.value = { seccion, grado };
  busquedaModal.value = '';
  filtroModal.value = 'todos';

  seleccionTemporal.value = alumnosDe(seccion.id)
    .filter(seleccionado)
    .map(a => a.matriculaId);
}

function cerrarModal(): void {
  modal.value = null;
}

const alumnosModal = computed(() =>
  modal.value ? alumnosDe(modal.value.seccion.id) : []
);

const alumnosFiltrados = computed(() => {
  const termino = normalizar(busquedaModal.value);

  return alumnosModal.value.filter(a => {
    const coincide = !termino ||
      normalizar(`${a.estudiante} ${a.codigoEstudiante}`).includes(termino);

    const marcado = seleccionTemporal.value.includes(a.matriculaId);

    return coincide && (
      filtroModal.value === 'todos' ||
      (filtroModal.value === 'seleccionados' && marcado) ||
      (filtroModal.value === 'excluidos' && !marcado)
    );
  });
});

function alternarTemporal(id: string): void {
  seleccionTemporal.value = seleccionTemporal.value.includes(id)
    ? seleccionTemporal.value.filter(x => x !== id)
    : [...seleccionTemporal.value, id];
}

function seleccionarTodosModal(): void {
  seleccionTemporal.value =
    seleccionTemporal.value.length === alumnosModal.value.length
      ? []
      : alumnosModal.value.map(a => a.matriculaId);
}

function aplicarModal(): void {
  if (!modal.value){
    return;
  }

  aplicarSeleccionSeccion(
    modal.value.seccion.id,
    seleccionTemporal.value
  );

  cerrarModal();
}
</script>

<template>
  <div class="selector-alumnos">
    <div class="selector-columnas">
      <section class="selector-panel">
        <header class="selector-encabezado">
          <div>
            <h3>Grados y secciones</h3>
            <p>Selecciona grados, secciones o alumnos específicos.</p>
          </div>
          <span class="contador">{{ grados.length }} grados</span>
        </header>

        <label class="selector-buscador">
          <Search :size="17" />
          <input
            v-model="busqueda"
            type="search"
            placeholder="Buscar alumno por nombre o código..."
            aria-label="Buscar alumnos"
          />
        </label>

        <p v-if="cargando" class="mensaje-selector">
          Cargando alumnos...
        </p>

        <!-- Resultados de búsqueda general -->
        <div v-else-if="busqueda.trim()" class="resultados">
          <p class="mensaje-selector">
            {{ resultadosBusqueda.length }} resultados encontrados
          </p>

          <label
            v-for="alumno in resultadosBusqueda"
            :key="alumno.matriculaId"
            class="resultado-alumno"
          >
            <input
              type="checkbox"
              :checked="seleccionado(alumno)"
              @change="alternarAlumno(alumno)"
            />
            <span>
              <strong>{{ alumno.estudiante }}</strong>
              <small>{{ alumno.grado }} — Sección {{ alumno.seccion }}</small>
            </span>
          </label>

          <p v-if="!resultadosBusqueda.length" class="mensaje-selector">
            No se encontraron alumnos.
          </p>
        </div>

        <!-- Grados desplegables -->
        <div v-else class="lista-grados">
          <article
            v-for="grado in grados"
            :key="grado.gradoId"
            class="grado-item"
          >
            <div class="fila-grado">
              <input
                type="checkbox"
                :checked="completoGrado(grado)"
                :indeterminate="parcialGrado(grado)"
                @change="alternarGrado(grado, ($event.target as HTMLInputElement).checked)"
              />

              <button
                type="button"
                class="expandir"
                @click="alternarGradoAbierto(grado.gradoId)"
              >
                <strong>{{ grado.gradoNombre }}</strong>
                <span>{{ grado.secciones.length }} secciones</span>
                <ChevronDown
                  v-if="gradosAbiertos.includes(grado.gradoId)"
                  :size="16"
                />
                <ChevronRight v-else :size="16" />
              </button>
            </div>

            <div
              v-if="gradosAbiertos.includes(grado.gradoId)"
              class="lista-secciones"
            >
                <div
                    v-for="seccion in grado.secciones"
                    :key="seccion.id"
                    class="seccion-item"
                >
                <div class="fila-seccion fila-seccion--compacta">
                    <input
                        type="checkbox"
                        :disabled="alumnosDe(seccion.id).length === 0"
                        :checked="completo(seccion.id)"
                        :indeterminate="
                            cantidadSeleccionada(seccion.id) > 0 &&
                            !completo(seccion.id)
                        "
                        :aria-label="`Seleccionar sección ${seccion.nombre}`"
                        @change="alternarSeccion(seccion.id)"
                    />

                    <div class="seccion-informacion">
                        <span class="seccion-nombre">
                            Sección {{ seccion.nombre }}
                        </span>

                        <span class="seccion-cantidad">
                            {{ cantidadSeleccionada(seccion.id) }}
                            de {{ alumnosDe(seccion.id).length }} seleccionados
                        </span>
                    </div>

                    <button
                        type="button"
                        class="boton-secundario boton-ver-alumnos"
                        :disabled="alumnosDe(seccion.id).length === 0"
                        @click="abrirModal(seccion, grado.gradoNombre)"
                    >
                        Ver alumnos
                        </button>
                    </div>
                </div>
            </div>
          </article>
        </div>
      </section>

      <!-- Resumen de seleccionados -->
      <section class="selector-panel">
        <header class="selector-encabezado">
          <div>
            <h3>Alumnos seleccionados</h3>
            <p>Resumen organizado por grado y sección.</p>
          </div>
          <span class="contador">{{ seleccionados.length }} alumnos</span>
        </header>

        <template v-for="grado in grados" :key="grado.gradoId">
          <div
            v-for="seccion in grado.secciones.filter(
              s => cantidadSeleccionada(s.id) > 0
            )"
            :key="seccion.id"
            class="resumen-seccion"
          >
            <div class="resumen-encabezado">
              <strong>
                {{ grado.gradoNombre }} — Sección {{ seccion.nombre }}
              </strong>
              <span>{{ cantidadSeleccionada(seccion.id) }} alumnos</span>
            </div>

            <div class="vista-previa">
              <span
                v-for="alumno in alumnosDe(seccion.id)
                  .filter(seleccionado).slice(0, 5)"
                :key="alumno.matriculaId"
              >
                {{ alumno.estudiante }}
              </span>

              <span v-if="cantidadSeleccionada(seccion.id) > 5">
                +{{ cantidadSeleccionada(seccion.id) - 5 }} más
              </span>
            </div>

            <button
              type="button"
              class="boton-secundario"
              @click="abrirModal(seccion, grado.gradoNombre)"
            >
              Editar selección
            </button>
          </div>
        </template>

        <p v-if="seleccionados.length === 0" class="mensaje-selector">
          Aún no has seleccionado alumnos.
        </p>
      </section>
    </div>

    <!-- Modal de alumnos -->
    <div v-if="modal" class="modal-fondo" @click.self="cerrarModal">
      <section
        class="modal-alumnos"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-alumnos"
      >
        <header class="modal-encabezado">
          <div>
            <h2 id="titulo-modal-alumnos">
              Alumnos de {{ modal.grado }} — Sección {{ modal.seccion.nombre }}
            </h2>
            <p>Selecciona los alumnos que serán incluidos en la actividad.</p>
          </div>
          <button type="button" aria-label="Cerrar" @click="cerrarModal">
            <X :size="20" />
          </button>
        </header>

        <label class="selector-buscador">
          <Search :size="17" />
          <input
            v-model="busquedaModal"
            type="search"
            placeholder="Buscar alumno por nombre..."
          />
        </label>

        <nav class="filtros-modal">
          <button
            v-for="filtro in [
              { id: 'todos', nombre: 'Todos' },
              { id: 'seleccionados', nombre: 'Seleccionados' },
              { id: 'excluidos', nombre: 'No seleccionados' }
            ]"
            :key="filtro.id"
            type="button"
            :class="{ activo: filtroModal === filtro.id }"
            @click="filtroModal = filtro.id as typeof filtroModal"
          >
            {{ filtro.nombre }}
          </button>
        </nav>

        <div class="seleccionar-todos">
          <label>
            <input
              type="checkbox"
              :checked="
                seleccionTemporal.length === alumnosModal.length &&
                alumnosModal.length > 0
              "
              :indeterminate="
                seleccionTemporal.length > 0 &&
                seleccionTemporal.length < alumnosModal.length
              "
              @change="seleccionarTodosModal"
            />
            Seleccionar toda la sección
          </label>

          <strong>
            {{ seleccionTemporal.length }} de {{ alumnosModal.length }}
            seleccionados
          </strong>
        </div>

        <div class="lista-alumnos-modal">
          <label
            v-for="alumno in alumnosFiltrados"
            :key="alumno.matriculaId"
          >
            <input
              type="checkbox"
              :checked="seleccionTemporal.includes(alumno.matriculaId)"
              @change="alternarTemporal(alumno.matriculaId)"
            />
            <span>{{ alumno.estudiante }}</span>
          </label>

          <p v-if="alumnosFiltrados.length === 0" class="mensaje-selector">
            No hay alumnos con este filtro.
          </p>
        </div>

        <footer class="modal-pie">
          <small>Los cambios se guardarán al aplicar la selección.</small>

          <div class="acciones-modal">
            <button type="button" class="boton-secundario" @click="cerrarModal">
              Cancelar
            </button>
            <button type="button" class="boton-primario" @click="aplicarModal">
              Aplicar selección
            </button>
          </div>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.selector-alumnos {
  color: var(--color-texto, #17233c);
}

.selector-columnas {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.85fr);
  gap: 16px;
}

.selector-panel {
  min-width: 0;
  padding: 16px;
  border: 1px solid #e0e6ef;
  border-radius: 9px;
  background: #fff;
}

.selector-encabezado,
.resumen-encabezado {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: flex-start;
}

.selector-encabezado {
  margin-bottom: 14px;
}

.selector-encabezado h3 {
  margin: 0 0 4px;
  font-size: 15px;
}

.selector-encabezado p,
.modal-encabezado p {
  margin: 0;
  font-size: 12px;
  color: #64748b;
}

.contador {
  flex-shrink: 0;
  padding: 4px 7px;
  border-radius: 12px;
  background: #eff4fb;
  color: #36527d;
  font-size: 11px;
}

.selector-buscador {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 11px;
  margin-bottom: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  color: #64748b;
}

.selector-buscador input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font: inherit;
}

.lista-grados {
  max-height: 580px;
  overflow-y: auto;
}

.grado-item {
  margin: 8px 0;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
  overflow: hidden;
}

.fila-grado,
.fila-seccion {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 11px;
  background: #f8fafc;
}

.fila-seccion {
  padding: 10px;
  background: #fff;
  border-top: 1px solid #edf2f7;
}

.selector-alumnos input[type='checkbox'] {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  accent-color: #1e40af;
  cursor: pointer;
}

.expandir {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding: 0;
  background: none;
  border: 0;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.expandir > svg,
.expandir > .contador {
  margin-left: auto;
}

.expandir strong {
  font-size: 13px;
}

.expandir span {
  font-size: 12px;
}

.mensaje-selector {
  margin: 10px 0;
  color: #64748b;
  font-size: 12px;
}

.vista-previa {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 10px 0;
}

.vista-previa span {
  padding: 4px 7px;
  border-radius: 5px;
  background: #f1f5f9;
  font-size: 11px;
}

.resultados {
  max-height: 400px;
  overflow-y: auto;
}

.resultado-alumno {
  display: flex;
  gap: 10px;
  padding: 10px;
  border-bottom: 1px solid #edf2f7;
  cursor: pointer;
}

.resultado-alumno span {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.resultado-alumno strong {
  font-size: 12px;
}

.resultado-alumno small {
  color: #64748b;
}

.resumen-seccion {
  margin: 10px 0;
  padding: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
}

.resumen-encabezado {
  font-size: 12px;
}

.resumen-encabezado span {
  color: #1d4ed8;
  font-size: 11px;
}

.boton-secundario,
.boton-primario {
  padding: 8px 12px;
  border: 1px solid #bfcbdf;
  border-radius: 6px;
  background: #fff;
  color: #1d4ed8;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.boton-primario {
  background: #1e40af;
  border-color: #1e40af;
  color: #fff;
}

.boton-secundario:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-fondo {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.55);
}

.modal-alumnos {
  display: flex;
  flex-direction: column;
  width: min(720px, 100%);
  max-height: 90vh;
  padding: 22px;
  border-radius: 10px;
  background: white;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
}

.modal-encabezado {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.modal-encabezado h2 {
  margin: 0 0 6px;
  font-size: 18px;
}

.modal-encabezado > button {
  align-self: flex-start;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.filtros-modal {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 16px;
}

.filtros-modal button {
  padding: 7px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 20px;
  background: white;
  cursor: pointer;
}

.filtros-modal button.activo {
  background: #dbeafe;
  color: #1d4ed8;
  border-color: #bfdbfe;
}

.seleccionar-todos {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f1f5f9;
  border-radius: 6px;
  font-size: 12px;
}

.seleccionar-todos label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.seleccionar-todos strong {
  color: #1d4ed8;
}

.lista-alumnos-modal {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 20px;
  min-height: 80px;
  max-height: 320px;
  overflow-y: auto;
  padding: 10px;
  border: 1px solid #e2e8f0;
}

.lista-alumnos-modal label {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 4px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12px;
  cursor: pointer;
}

.modal-pie {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 18px;
}

.modal-pie small {
  color: #64748b;
}

.acciones-modal {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

@media (max-width: 800px) {
  .selector-columnas {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 550px) {
  .lista-alumnos-modal {
    grid-template-columns: 1fr;
  }

  .modal-pie {
    flex-direction: column;
    align-items: stretch;
  }

  .acciones-modal {
    justify-content: flex-end;
  }
}

/* Filas compactas de secciones */
.fila-seccion--compacta {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #fff;
}

.seccion-informacion {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.seccion-nombre {
  font-size: 13px;
  font-weight: 500;
  color: #17233c;
}

.seccion-cantidad {
  font-size: 11px;
  color: #64748b;
}

.boton-ver-alumnos {
  flex-shrink: 0;
  white-space: nowrap;
}

@media (max-width: 480px) {
  .fila-seccion--compacta {
    flex-wrap: wrap;
  }

  .boton-ver-alumnos {
    margin-left: 27px;
  }
}

/* Modal más compacto */
.modal-alumnos {
  width: min(620px, 95vw);
  max-height: 85vh;
  padding: 18px 20px;
}

.modal-encabezado {
  margin-bottom: 14px;
}

.modal-encabezado h2 {
  font-size: 16px;
  margin-bottom: 4px;
}

.modal-encabezado p {
  font-size: 12px;
}

/* Buscador dentro del modal */
.modal-alumnos .selector-buscador {
  height: 36px;
  margin-bottom: 10px;
}

/* Filtros compactos */
.filtros-modal {
  gap: 6px;
  margin: 0 0 12px;
}

.filtros-modal button {
  padding: 5px 10px;
  font-size: 12px;
}

/* Seleccionar toda la sección */
.seleccionar-todos {
  padding: 9px 11px;
  font-size: 12px;
}

.seleccionar-todos strong {
  font-size: 11px;
}

/* Lista de alumnos */
.lista-alumnos-modal {
  max-height: 280px;
  min-height: 0;
  gap: 0 14px;
  padding: 5px 10px;
}

.lista-alumnos-modal label {
  padding: 6px 3px;
  font-size: 12px;
}

/* Pie del modal */
.modal-pie {
  padding-top: 12px;
}

.modal-pie small {
  font-size: 11px;
}

.acciones-modal button {
  padding: 7px 11px;
  font-size: 12px;
}

</style>
