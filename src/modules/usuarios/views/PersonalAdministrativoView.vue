<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  BookOpen,
  Eye,
  GraduationCap,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Shield,
  User,
  UserCheck,
  UserPlus,
  Users,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import ModalCrearPersona from '../components/ModalCrearPersona.vue';
import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import { usuariosService } from '../services/usuariosService';
import type {
  ApoderadoItem,
  DocenteItem,
  EstudianteItem,
  TipoPersona,
} from '../types/usuarios';

const tabActivo = ref<TipoPersona>('docente');

// Listas de personas
const docentes = ref<DocenteItem[]>([]);
const estudiantes = ref<EstudianteItem[]>([]);
const apoderados = ref<ApoderadoItem[]>([]);

// Filtros y estados
const busqueda = ref('');
const filtroEstadoDocente = ref<'todos' | 'activos' | 'inactivos'>('todos');
const cargando = ref(false);
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// Modales
const modalCrearAbierto = ref(false);
const modalDetalleAbierto = ref(false);
const modalCursosAbierto = ref(false);
const modalTutoriaAbierto = ref(false);

// Selecciones activas
const personaSeleccionada = ref<DocenteItem | EstudianteItem | ApoderadoItem | null>(null);
const docenteSeleccionado = ref<DocenteItem | null>(null);

const opcionesFiltroDocente: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos los docentes' },
  { valor: 'activos', etiqueta: 'Solo activos' },
  { valor: 'inactivos', etiqueta: 'Solo inactivos' },
];

async function cargarDatos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    const [resDocentes, resEstudiantes, resApoderados] = await Promise.all([
      usuariosService.listarDocentes(),
      usuariosService.listarEstudiantes(),
      usuariosService.listarApoderados(),
    ]);
    docentes.value = resDocentes;
    estudiantes.value = resEstudiantes;
    apoderados.value = resApoderados;
  } catch (err) {
    manejarError(err);
  } finally {
    cargando.value = false;
  }
}

onMounted(cargarDatos);

// --- FILTRADOS ---
const docentesFiltrados = computed(() => {
  let lista = docentes.value;
  if (filtroEstadoDocente.value === 'activos') {
    lista = lista.filter((d) => d.activo);
  } else if (filtroEstadoDocente.value === 'inactivos') {
    lista = lista.filter((d) => !d.activo);
  }

  const query = busqueda.value.toLowerCase().trim();
  if (!query) return lista;

  return lista.filter((d) => {
    const nombres = `${d.persona.nombres} ${d.persona.apellidoPaterno} ${d.persona.apellidoMaterno || ''}`.toLowerCase();
    const dni = d.persona.dni.toLowerCase();
    const codigo = d.codigoDocente.toLowerCase();
    const correo = (d.persona.correo || '').toLowerCase();
    return nombres.includes(query) || dni.includes(query) || codigo.includes(query) || correo.includes(query);
  });
});

const estudiantesFiltrados = computed(() => {
  let lista = estudiantes.value;
  const query = busqueda.value.toLowerCase().trim();
  if (!query) return lista;

  return lista.filter((e) => {
    const nombres = `${e.persona.nombres} ${e.persona.apellidoPaterno} ${e.persona.apellidoMaterno || ''}`.toLowerCase();
    const dni = e.persona.dni.toLowerCase();
    const codigo = e.codigoEstudiante.toLowerCase();
    const correo = (e.persona.correo || '').toLowerCase();
    return nombres.includes(query) || dni.includes(query) || codigo.includes(query) || correo.includes(query);
  });
});

const apoderadosFiltrados = computed(() => {
  let lista = apoderados.value;
  const query = busqueda.value.toLowerCase().trim();
  if (!query) return lista;

  return lista.filter((a) => {
    const nombres = `${a.persona.nombres} ${a.persona.apellidoPaterno} ${a.persona.apellidoMaterno || ''}`.toLowerCase();
    const dni = a.persona.dni.toLowerCase();
    const correo = (a.persona.correo || '').toLowerCase();
    const tel = (a.persona.telefono || '').toLowerCase();
    return nombres.includes(query) || dni.includes(query) || correo.includes(query) || tel.includes(query);
  });
});

const conteoTotal = computed(() => {
  if (tabActivo.value === 'docente') return docentes.value.length;
  if (tabActivo.value === 'estudiante') return estudiantes.value.length;
  return apoderados.value.length;
});

const conteoFiltrado = computed(() => {
  if (tabActivo.value === 'docente') return docentesFiltrados.value.length;
  if (tabActivo.value === 'estudiante') return estudiantesFiltrados.value.length;
  return apoderadosFiltrados.value.length;
});

// --- ACCIONES MODALES ---
function abrirModalCrear(): void {
  modalCrearAbierto.value = true;
}

function abrirDetalle(item: DocenteItem | EstudianteItem | ApoderadoItem): void {
  personaSeleccionada.value = item;
  modalDetalleAbierto.value = true;
}

function abrirAsignarCursos(doc: DocenteItem): void {
  docenteSeleccionado.value = doc;
  modalDetalleAbierto.value = false;
  modalCursosAbierto.value = true;
}

function abrirAsignarTutoria(doc: DocenteItem): void {
  docenteSeleccionado.value = doc;
  modalDetalleAbierto.value = false;
  modalTutoriaAbierto.value = true;
}

function obtenerCursosDocente(
  doc: DocenteItem,
): Array<{ id: string; nombre: string; codigo?: string }> {
  if (doc.componentesCurriculares && doc.componentesCurriculares.length > 0) {
    return doc.componentesCurriculares;
  }
  if (doc.docente_componente && doc.docente_componente.length > 0) {
    return doc.docente_componente.map((dc) => ({
      id: dc.componente_curricular.id,
      nombre: dc.componente_curricular.nombre,
      codigo: dc.componente_curricular.codigo,
    }));
  }
  return [];
}

function obtenerApoderadosEstudiante(
  est: EstudianteItem,
): Array<{ id?: string; nombreCompleto: string; parentesco: string; esPrincipal?: boolean }> {
  if (est.apoderados && est.apoderados.length > 0) {
    return est.apoderados.map((a) => ({
      id: a.id,
      parentesco: a.parentesco,
      esPrincipal: a.esPrincipal ?? a.es_principal,
      nombreCompleto: a.persona
        ? `${a.persona.nombres} ${a.persona.apellidoPaterno} ${a.persona.apellidoMaterno || ''}`.trim()
        : 'Apoderado',
    }));
  }
  if (est.estudiante_apoderado && est.estudiante_apoderado.length > 0) {
    return est.estudiante_apoderado.map((ea) => ({
      id: ea.apoderado?.id,
      parentesco: ea.parentesco,
      esPrincipal: ea.es_principal ?? ea.esPrincipal,
      nombreCompleto: ea.apoderado?.persona
        ? `${ea.apoderado.persona.nombres} ${ea.apoderado.persona.apellidoPaterno}`.trim()
        : 'Apoderado',
    }));
  }
  return [];
}

function obtenerEstudiantesApoderado(
  apod: ApoderadoItem,
): Array<{ id?: string; nombreCompleto: string; parentesco: string; codigoEstudiante?: string }> {
  if (apod.estudiantes && apod.estudiantes.length > 0) {
    return apod.estudiantes.map((e) => ({
      id: e.id,
      codigoEstudiante: e.codigoEstudiante,
      parentesco: e.parentesco,
      nombreCompleto: e.persona
        ? `${e.persona.nombres} ${e.persona.apellidoPaterno} ${e.persona.apellidoMaterno || ''}`.trim()
        : 'Estudiante',
    }));
  }
  if (apod.estudiante_apoderado && apod.estudiante_apoderado.length > 0) {
    return apod.estudiante_apoderado.map((ea) => ({
      id: ea.estudiante?.id,
      codigoEstudiante: ea.estudiante?.codigoEstudiante ?? ea.estudiante?.codigo_estudiante,
      parentesco: ea.parentesco,
      nombreCompleto: ea.estudiante?.persona
        ? `${ea.estudiante.persona.nombres} ${ea.estudiante.persona.apellidoPaterno}`.trim()
        : 'Estudiante',
    }));
  }
  return [];
}

async function onPersonaCreada(tipo: TipoPersona): Promise<void> {
  tabActivo.value = tipo;
  await cargarDatos();
}

async function onCursosGuardados(docenteActualizado: DocenteItem): Promise<void> {
  // Actualizar en la lista local inmediatamente
  const idx = docentes.value.findIndex((d) => d.id === docenteActualizado.id);
  if (idx !== -1) {
    docentes.value[idx] = docenteActualizado;
  }
  if (personaSeleccionada.value && personaSeleccionada.value.id === docenteActualizado.id) {
    personaSeleccionada.value = docenteActualizado;
  }
  await cargarDatos();
}

async function onTutoriaGuardada(): Promise<void> {
  await cargarDatos();
}

function formatearNombre(persona: { nombres: string; apellidoPaterno: string; apellidoMaterno?: string | null }): string {
  return `${persona.nombres} ${persona.apellidoPaterno} ${persona.apellidoMaterno || ''}`.trim();
}
</script>

<template>
  <section class="personal-admin-view">
    <!-- Encabezado Principal -->
    <PageHeader
      titulo="Personal Administrativo y Comunidad"
      subtitulo="Gestión centralizada de docentes, estudiantes y apoderados de la institución educativa."
    >
      <template #acciones>
        <BaseBoton
          variante="primario"
          @click="abrirModalCrear"
        >
          <template #icono-izquierda>
            <UserPlus :size="18" />
          </template>
          Registrar Persona
        </BaseBoton>
      </template>
    </PageHeader>

    <!-- Pestañas de Navegación por Tipo de Persona -->
    <div class="tabs-container">
      <div class="tabs-list" role="tablist">
        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'docente' }"
          role="tab"
          :aria-selected="tabActivo === 'docente'"
          @click="tabActivo = 'docente'"
        >
          <GraduationCap :size="18" />
          <span>Docentes</span>
          <span class="tab-badge">{{ docentes.length }}</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'estudiante' }"
          role="tab"
          :aria-selected="tabActivo === 'estudiante'"
          @click="tabActivo = 'estudiante'"
        >
          <User :size="18" />
          <span>Estudiantes</span>
          <span class="tab-badge">{{ estudiantes.length }}</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'apoderado' }"
          role="tab"
          :aria-selected="tabActivo === 'apoderado'"
          @click="tabActivo = 'apoderado'"
        >
          <Users :size="18" />
          <span>Apoderados</span>
          <span class="tab-badge">{{ apoderados.length }}</span>
        </button>
      </div>
    </div>

    <!-- Barra de Filtros y Búsqueda -->
    <div class="filtros-panel">
      <div class="filtro-busqueda">
        <BaseInput
          v-model="busqueda"
          tipo="search"
          placeholder="Buscar por nombre, apellidos, DNI, código..."
        >
          <template #icono-izquierda>
            <Search :size="18" class="icon-muted" />
          </template>
        </BaseInput>
      </div>

      <div v-if="tabActivo === 'docente'" class="filtro-select">
        <BaseSelect
          v-model="filtroEstadoDocente"
          etiqueta=""
          :opciones="opcionesFiltroDocente"
        />
      </div>

      <div class="filtros-acciones">
        <BaseBoton
          variante="secundario"
          :deshabilitado="cargando"
          @click="cargarDatos"
        >
          <template #icono-izquierda>
            <RefreshCw :size="16" :class="{ 'icon-spin': cargando }" />
          </template>
          Actualizar
        </BaseBoton>
        <span class="contador-texto">
          Mostrando {{ conteoFiltrado }} de {{ conteoTotal }}
        </span>
      </div>
    </div>

    <!-- Feedback de Error -->
    <BaseAlerta
      v-if="mensaje"
      :tipo="tipoAlerta"
      :mensaje="mensaje"
      descartable
      class="alerta-error"
      @descartar="limpiarError"
    />

    <!-- Estado de Carga -->
    <div v-if="cargando" class="estado-loading-panel">
      <LoaderCircle class="spinner" :size="32" />
      <p>Cargando información del personal...</p>
    </div>

    <!-- CONTENIDO: TAB DOCENTES -->
    <div v-else-if="tabActivo === 'docente'">
      <div v-if="docentesFiltrados.length === 0" class="panel-vacio">
        <BaseEstadoVacio
          mensaje="No se encontraron docentes"
          :descripcion="
            busqueda || filtroEstadoDocente !== 'todos'
              ? 'Prueba modificando tus términos de búsqueda o filtros.'
              : 'Aún no hay docentes registrados en la institución.'
          "
          texto-accion="Registrar Primer Docente"
          @accion="abrirModalCrear"
        />
      </div>

      <div v-else class="tabla-contenedor">
        <table class="tabla-moderna">
          <thead>
            <tr>
              <th>Docente</th>
              <th>DNI / Identificación</th>
              <th>Código</th>
              <th>Cursos Asignados</th>
              <th>Estado</th>
              <th class="th-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="doc in docentesFiltrados"
              :key="doc.id"
              class="fila-interactiva"
            >
              <td>
                <div class="celda-persona">
                  <div class="avatar-circulo doc-bg">
                    {{ doc.persona.nombres.charAt(0) }}{{ doc.persona.apellidoPaterno.charAt(0) }}
                  </div>
                  <div class="datos-persona">
                    <span class="nombre-persona">{{ formatearNombre(doc.persona) }}</span>
                    <span v-if="doc.persona.correo" class="correo-persona">{{ doc.persona.correo }}</span>
                  </div>
                </div>
              </td>
              <td>
                <span class="badge-dni">{{ doc.persona.dni }}</span>
              </td>
              <td>
                <span class="codigo-tag">{{ doc.codigoDocente }}</span>
              </td>
              <td>
                <div class="chips-cursos">
                  <template v-if="obtenerCursosDocente(doc).length > 0">
                    <span
                      v-for="curso in obtenerCursosDocente(doc).slice(0, 3)"
                      :key="curso.id"
                      class="curso-chip"
                      :title="curso.nombre"
                    >
                      {{ curso.nombre }}
                    </span>
                    <span
                      v-if="obtenerCursosDocente(doc).length > 3"
                      class="curso-chip-mas"
                    >
                      +{{ obtenerCursosDocente(doc).length - 3 }}
                    </span>
                  </template>
                  <span v-else class="sin-cursos">Sin cursos asignados</span>
                </div>
              </td>
              <td>
                <BaseBadgeEstado
                  :estado="doc.activo ? 'activo' : 'inactivo'"
                  :texto="doc.activo ? 'Activo' : 'Inactivo'"
                />
              </td>
              <td class="td-acciones">
                <div class="acciones-fila">
                  <BaseBoton
                    variante="secundario"
                    title="Ver Ficha y Resumen"
                    @click="abrirDetalle(doc)"
                  >
                    <template #icono-izquierda>
                      <Eye :size="16" />
                    </template>
                    Ver Ficha
                  </BaseBoton>
                  <BaseBoton
                    variante="secundario"
                    title="Asignar cursos que puede enseñar"
                    @click="abrirAsignarCursos(doc)"
                  >
                    <template #icono-izquierda>
                      <BookOpen :size="16" />
                    </template>
                    Cursos
                  </BaseBoton>
                  <BaseBoton
                    variante="secundario"
                    title="Asignar tutoría a sección sin tutor"
                    @click="abrirAsignarTutoria(doc)"
                  >
                    <template #icono-izquierda>
                      <Shield :size="16" />
                    </template>
                    Tutoría
                  </BaseBoton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- CONTENIDO: TAB ESTUDIANTES -->
    <div v-else-if="tabActivo === 'estudiante'">
      <div v-if="estudiantesFiltrados.length === 0" class="panel-vacio">
        <BaseEstadoVacio
          mensaje="No se encontraron estudiantes"
          :descripcion="
            busqueda
              ? 'Prueba modificando tus términos de búsqueda.'
              : 'Aún no hay estudiantes registrados.'
          "
          texto-accion="Registrar Primer Estudiante"
          @accion="abrirModalCrear"
        />
      </div>

      <div v-else class="tabla-contenedor">
        <table class="tabla-moderna">
          <thead>
            <tr>
              <th>Estudiante</th>
              <th>DNI</th>
              <th>Código Estudiante</th>
              <th>Apoderado(s) Vinculado(s)</th>
              <th class="th-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="est in estudiantesFiltrados"
              :key="est.id"
              class="fila-interactiva"
            >
              <td>
                <div class="celda-persona">
                  <div class="avatar-circulo est-bg">
                    {{ est.persona.nombres.charAt(0) }}{{ est.persona.apellidoPaterno.charAt(0) }}
                  </div>
                  <div class="datos-persona">
                    <span class="nombre-persona">{{ formatearNombre(est.persona) }}</span>
                    <span v-if="est.persona.correo" class="correo-persona">{{ est.persona.correo }}</span>
                  </div>
                </div>
              </td>
              <td>
                <span class="badge-dni">{{ est.persona.dni }}</span>
              </td>
              <td>
                <span class="codigo-tag">{{ est.codigoEstudiante }}</span>
              </td>
              <td>
                <div v-if="obtenerApoderadosEstudiante(est).length > 0" class="apoderados-lista">
                  <div
                    v-for="(ea, idx) in obtenerApoderadosEstudiante(est)"
                    :key="idx"
                    class="apoderado-chip"
                  >
                    <span class="chip-relacion">{{ ea.parentesco }}:</span>
                    <span class="chip-nombre">{{ ea.nombreCompleto }}</span>
                  </div>
                </div>
                <span v-else class="sin-cursos">Sin apoderado asignado</span>
              </td>
              <td class="td-acciones">
                <BaseBoton
                  variante="secundario"
                  @click="abrirDetalle(est)"
                >
                  <template #icono-izquierda>
                    <Eye :size="16" />
                  </template>
                  Ver Ficha
                </BaseBoton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- CONTENIDO: TAB APODERADOS -->
    <div v-else-if="tabActivo === 'apoderado'">
      <div v-if="apoderadosFiltrados.length === 0" class="panel-vacio">
        <BaseEstadoVacio
          mensaje="No se encontraron apoderados"
          :descripcion="
            busqueda
              ? 'Prueba modificando tus términos de búsqueda.'
              : 'Aún no hay apoderados registrados.'
          "
          texto-accion="Registrar Primer Apoderado"
          @accion="abrirModalCrear"
        />
      </div>

      <div v-else class="tabla-contenedor">
        <table class="tabla-moderna">
          <thead>
            <tr>
              <th>Apoderado</th>
              <th>DNI</th>
              <th>Contacto</th>
              <th>Estudiantes a Cargo</th>
              <th class="th-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="apod in apoderadosFiltrados"
              :key="apod.id"
              class="fila-interactiva"
            >
              <td>
                <div class="celda-persona">
                  <div class="avatar-circulo apod-bg">
                    {{ apod.persona.nombres.charAt(0) }}{{ apod.persona.apellidoPaterno.charAt(0) }}
                  </div>
                  <div class="datos-persona">
                    <span class="nombre-persona">{{ formatearNombre(apod.persona) }}</span>
                    <span v-if="apod.persona.direccion" class="direccion-persona">{{ apod.persona.direccion }}</span>
                  </div>
                </div>
              </td>
              <td>
                <span class="badge-dni">{{ apod.persona.dni }}</span>
              </td>
              <td>
                <div class="contacto-col">
                  <span v-if="apod.persona.telefono" class="contacto-tel">
                    📞 {{ apod.persona.telefono }}
                  </span>
                  <span v-if="apod.persona.correo" class="contacto-mail">
                    ✉️ {{ apod.persona.correo }}
                  </span>
                </div>
              </td>
              <td>
                <div v-if="obtenerEstudiantesApoderado(apod).length > 0" class="estudiantes-lista">
                  <div
                    v-for="(ea, idx) in obtenerEstudiantesApoderado(apod)"
                    :key="idx"
                    class="estudiante-chip"
                  >
                    <span class="chip-relacion">{{ ea.parentesco }}:</span>
                    <span class="chip-nombre">{{ ea.nombreCompleto }}</span>
                  </div>
                </div>
                <span v-else class="sin-cursos">Sin estudiantes asociados</span>
              </td>
              <td class="td-acciones">
                <BaseBoton
                  variante="secundario"
                  @click="abrirDetalle(apod)"
                >
                  <template #icono-izquierda>
                    <Eye :size="16" />
                  </template>
                  Ver Ficha
                </BaseBoton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modales del Módulo -->
    <ModalCrearPersona
      v-model:abierto="modalCrearAbierto"
      @creado="onPersonaCreada"
    />

    <ModalDetallePersona
      v-model:abierto="modalDetalleAbierto"
      :tipo="tabActivo"
      :persona="personaSeleccionada"
      @gestionarCursos="abrirAsignarCursos"
      @gestionarTutoria="abrirAsignarTutoria"
    />

    <ModalAsignarCursos
      v-model:abierto="modalCursosAbierto"
      :docente="docenteSeleccionado"
      @guardado="onCursosGuardados"
    />

    <ModalAsignarTutoria
      v-model:abierto="modalTutoriaAbierto"
      :docente="docenteSeleccionado"
      @guardado="onTutoriaGuardada"
    />
  </section>
</template>

<style scoped>
.personal-admin-view {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-4);
  width: 100%;
}

.tabs-container {
  border-bottom: 1px solid var(--color-borde);
  padding-bottom: var(--espacio-1);
}

.tabs-list {
  display: flex;
  gap: var(--espacio-2);
  overflow-x: auto;
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: var(--espacio-2);
  padding: var(--espacio-3) var(--espacio-4);
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-tamano-sm);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.tab-btn:hover {
  color: var(--color-texto);
}

.tab-btn.activo {
  color: var(--color-primario);
  border-bottom-color: var(--color-primario);
  font-weight: 600;
}

.tab-badge {
  background: var(--color-fondo);
  padding: 2px 8px;
  border-radius: var(--radio-full);
  font-size: 11px;
  font-weight: 600;
  color: inherit;
}

.tab-btn.activo .tab-badge {
  background: rgba(37, 99, 235, 0.1);
  color: var(--color-primario);
}

.filtros-panel {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-3);
  padding: var(--espacio-3) var(--espacio-4);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-lg);
}

@media (min-width: 768px) {
  .filtros-panel {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.filtro-busqueda {
  flex: 1;
}

.filtro-select {
  width: 100%;
}

@media (min-width: 768px) {
  .filtro-select {
    width: 220px;
  }
}

.filtros-acciones {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-3);
}

.contador-texto {
  font-size: var(--fuente-tamano-xs);
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

.alerta-error {
  margin-top: var(--espacio-2);
}

.estado-loading-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-12) var(--espacio-4);
  gap: var(--espacio-3);
  color: var(--color-texto-secundario);
}

.spinner {
  animation: spin 1s linear infinite;
  color: var(--color-primario);
}

.icon-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.panel-vacio {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  padding: var(--espacio-xxl);
}

.tabla-contenedor {
  overflow-x: auto;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.tabla-moderna {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  text-align: left;
  font-size: var(--texto-secundario);
}

.tabla-moderna th {
  padding: 14px 18px;
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
  font-weight: 600;
  font-size: var(--texto-pequeno);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1px solid var(--color-borde);
  white-space: nowrap;
}

.tabla-moderna td {
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-borde);
  color: var(--color-texto);
  vertical-align: middle;
}

.fila-interactiva:hover td {
  background: rgba(30, 64, 175, 0.03);
}

.celda-persona {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
}

.avatar-circulo {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 13px;
  color: #ffffff;
  flex-shrink: 0;
}

.doc-bg {
  background: #2563eb;
}

.est-bg {
  background: #0891b2;
}

.apod-bg {
  background: #7c3aed;
}

.datos-persona {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nombre-persona {
  font-weight: 600;
  color: var(--color-texto);
}

.correo-persona,
.direccion-persona {
  font-size: var(--fuente-tamano-xs);
  color: var(--color-texto-secundario);
}

.badge-dni {
  font-family: monospace;
  font-weight: 600;
  background: var(--color-fondo);
  padding: 3px 8px;
  border-radius: var(--radio-sm);
  color: var(--color-texto);
}

.codigo-tag {
  font-family: monospace;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-primario);
}

.chips-cursos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-1);
  max-width: 280px;
}

.curso-chip {
  background: rgba(37, 99, 235, 0.08);
  color: var(--color-primario);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: var(--radio-sm);
  font-weight: 500;
}

.curso-chip-mas {
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: var(--radio-sm);
  font-weight: 600;
}

.sin-cursos {
  font-size: var(--fuente-tamano-xs);
  color: var(--color-texto-secundario);
  font-style: italic;
}

.apoderados-lista,
.estudiantes-lista {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.apoderado-chip,
.estudiante-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.chip-relacion {
  color: var(--color-texto-secundario);
  font-weight: 500;
}

.chip-nombre {
  font-weight: 600;
  color: var(--color-texto);
}

.contacto-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--fuente-tamano-xs);
  color: var(--color-texto-secundario);
}

.th-acciones {
  text-align: right;
}

.td-acciones {
  text-align: right;
}

.acciones-fila {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--espacio-1);
}
</style>
