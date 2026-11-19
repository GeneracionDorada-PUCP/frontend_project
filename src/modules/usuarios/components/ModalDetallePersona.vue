<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  User,
} from '@lucide/vue';
import { storeToRefs } from 'pinia';

import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import { useRolesStore } from '../stores/rolesStore';
import type {
  ApoderadoItem,
  AsignacionDocente,
  DocenteItem,
  EstudianteItem,
  TipoPersona,
  TutoriaDocente,
  VistaRolesPersona,
} from '../types/usuarios';
import { opcionesDeAnios } from '@/modules/estructura-escolar/utils/estadoAnio';
import { etiquetaEstadoCuenta } from '../utils/estadoCuenta';
import { ubicacionDeAsignacion } from '../utils/asignaciones';
import BotonBloqueoUsuario from './BotonBloqueoUsuario.vue';
import PastillaEstadoPersona from './PastillaEstadoPersona.vue';
import PastillasRol from './PastillasRol.vue';

const props = defineProps<{
  abierto: boolean;
  tipo: TipoPersona;
  persona: DocenteItem | EstudianteItem | ApoderadoItem | null;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  gestionarCursos: [docente: DocenteItem];
  gestionarTutoria: [docente: DocenteItem];
  gestionarRoles: [personaId: string];
  editar: [persona: DocenteItem | EstudianteItem | ApoderadoItem];
  /** La cuenta se bloqueó o desbloqueó desde la ficha: la tabla de la pestaña debe actualizarse. */
  bloqueoCambiado: [];
}>();

const modelAbierto = computed({
  get: () => props.abierto,
  set: (val) => emit('update:abierto', val),
});

function handleEditar(): void {
  if (props.persona) {
    emit('editar', props.persona);
    modelAbierto.value = false;
  }
}

const tutorias = ref<TutoriaDocente[]>([]);
const asignaciones = ref<AsignacionDocente[]>([]);
// Los años y los cursos vigentes vienen del store de catálogos, que los pide una sola vez y los comparte con las demás ventanas.
const catalogos = useCatalogosUsuariosStore();
const { anios } = storeToRefs(catalogos);
const anioSeleccionadoId = ref('');
const componentesVigentesIds = ref<Set<string> | null>(null);
const cargandoExtras = ref(false);

const esDocente = computed(() => props.tipo === 'docente' && props.persona !== null);
const docente = computed(() => (esDocente.value ? (props.persona as DocenteItem) : null));
const estudiante = computed(() =>
  props.tipo === 'estudiante' ? (props.persona as EstudianteItem) : null,
);
const apoderado = computed(() =>
  props.tipo === 'apoderado' ? (props.persona as ApoderadoItem) : null,
);
const opcionesAnio = computed<OpcionSelect[]>(() => opcionesDeAnios(anios.value));

// --- Roles y acceso: la vista vive en el store, que comparte con la ventana de gestión de roles ---
const rolesStore = useRolesStore();
const { vista: vistaRoles, cargando: cargandoRoles, error: errorRoles } = storeToRefs(rolesStore);
const personaId = computed(() => props.persona?.persona.id ?? null);

/** Solo la vista de la persona de la ficha: la respuesta tardía de otra persona no se muestra. */
const rolesDePersona = computed<VistaRolesPersona | null>(() =>
  vistaRoles.value && vistaRoles.value.personaId === personaId.value ? vistaRoles.value : null,
);

const nombrePersona = computed(() =>
  props.persona
    ? [
        props.persona.persona.nombres,
        props.persona.persona.apellidoPaterno,
        props.persona.persona.apellidoMaterno,
      ]
        .filter(Boolean)
        .join(' ')
    : '',
);

/** Tras bloquear o desbloquear se vuelve a pedir el estado de la cuenta que muestra «Roles y acceso». */
function recargarRoles(): void {
  if (personaId.value) {
    void rolesStore.cargarRoles(personaId.value);
  }
  emit('bloqueoCambiado');
}

/** El rol de Estudiante es exclusivo, por lo que su ficha no ofrece gestionar roles. */
const esEstudiante = computed(
  () =>
    props.tipo === 'estudiante' || (rolesDePersona.value?.roles.includes('Estudiante') ?? false),
);

const etiquetaCuenta = computed(() => {
  const vista = rolesDePersona.value;
  if (!vista?.tieneCuenta) {
    return 'Sin cuenta de acceso';
  }
  return etiquetaEstadoCuenta(vista.estadoCuenta);
});

watch(
  [() => props.abierto, personaId],
  ([abierto, id]) => {
    if (abierto && id) {
      void rolesStore.cargarRoles(id);
    }
  },
  { immediate: true },
);

/** Deja elegido el año activo (o el primero) si todavía no hay uno elegido. */
function elegirAnioInicial(): void {
  const activo = anios.value.find((a) => a.activo === 'ACTIVO') ?? anios.value[0];
  if (activo && !anioSeleccionadoId.value) {
    anioSeleccionadoId.value = activo.id;
  }
}

/** Pide juntas las tutorías, las asignaciones y los cursos vigentes del año; ninguna depende de otra. */
async function cargarExtrasDelAnio(docenteId: string, anioId: string | undefined): Promise<void> {
  const [resTutorias, resAsignaciones] = await Promise.all([
    usuariosService.obtenerTutoriasDocente(docenteId, anioId),
    usuariosService.obtenerAsignacionesDocente(docenteId, anioId),
    anioId ? catalogos.cargarCursosDelAnio(anioId) : Promise.resolve(),
  ]);
  tutorias.value = resTutorias;
  asignaciones.value = resAsignaciones;
  componentesVigentesIds.value = anioId
    ? new Set(catalogos.cursosDelAnio(anioId).map((curso) => curso.id))
    : null;
}

watch(
  () => props.abierto,
  async (abierto) => {
    if (abierto && esDocente.value && docente.value) {
      cargandoExtras.value = true;
      try {
        const anioAntes = anioSeleccionadoId.value;
        await catalogos.cargarAnios();
        elegirAnioInicial();
        // Si elegir el año lo cambia, la carga la hace el observador del año y aquí no se repite.
        if (anioSeleccionadoId.value === anioAntes) {
          await cargarExtrasDelAnio(docente.value.id, anioSeleccionadoId.value || undefined);
        }
      } catch {
        tutorias.value = [];
        asignaciones.value = [];
      } finally {
        cargandoExtras.value = false;
      }
    }
  },
);

watch(anioSeleccionadoId, async (nuevo, anterior) => {
  if (!props.abierto || !docente.value || !nuevo || nuevo === anterior) {
    return;
  }
  cargandoExtras.value = true;
  try {
    await cargarExtrasDelAnio(docente.value.id, nuevo);
  } finally {
    cargandoExtras.value = false;
  }
});

const iniciales = computed(() => {
  if (!props.persona) {
    return '';
  }
  const nom = props.persona.persona.nombres || '';
  const ape = props.persona.persona.apellidoPaterno || '';
  return `${nom.charAt(0)}${ape.charAt(0)}`.toUpperCase();
});

const listaCursosDocente = computed(() => {
  if (!docente.value) {
    return [];
  }
  if (docente.value.componentesCurriculares && docente.value.componentesCurriculares.length > 0) {
    return docente.value.componentesCurriculares
      .filter((c) => !componentesVigentesIds.value || componentesVigentesIds.value.has(c.id))
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        codigo: c.codigo,
        horas: c.horasSemanas,
      }));
  }
  if (docente.value.docente_componente && docente.value.docente_componente.length > 0) {
    return docente.value.docente_componente
      .filter(
        (dc) =>
          !componentesVigentesIds.value ||
          componentesVigentesIds.value.has(dc.componente_curricular_id),
      )
      .map((dc) => ({
        id: dc.componente_curricular.id,
        nombre: dc.componente_curricular.nombre,
        codigo: dc.componente_curricular.codigo,
        horas: dc.componente_curricular.horas_semanas,
      }));
  }
  return [];
});

const listaApoderadosEstudiante = computed(() => {
  if (!estudiante.value) {
    return [];
  }
  if (estudiante.value.apoderados && estudiante.value.apoderados.length > 0) {
    return estudiante.value.apoderados.map((a) => ({
      id: a.id,
      parentesco: a.parentesco,
      esPrincipal: a.esPrincipal ?? a.es_principal,
      nombreCompleto: a.persona
        ? `${a.persona.nombres} ${a.persona.apellidoPaterno} ${a.persona.apellidoMaterno || ''}`.trim()
        : 'Apoderado',
    }));
  }
  if (estudiante.value.estudiante_apoderado && estudiante.value.estudiante_apoderado.length > 0) {
    return estudiante.value.estudiante_apoderado.map((a) => ({
      id: a.apoderado?.id,
      parentesco: a.parentesco,
      esPrincipal: a.es_principal ?? a.esPrincipal,
      nombreCompleto: a.apoderado?.persona
        ? `${a.apoderado.persona.nombres} ${a.apoderado.persona.apellidoPaterno}`.trim()
        : 'Apoderado',
    }));
  }
  return [];
});

const listaEstudiantesApoderado = computed(() => {
  if (!apoderado.value) {
    return [];
  }
  if (apoderado.value.estudiantes && apoderado.value.estudiantes.length > 0) {
    return apoderado.value.estudiantes.map((e) => ({
      id: e.id,
      codigoEstudiante: e.codigoEstudiante,
      parentesco: e.parentesco,
      nombreCompleto: e.persona
        ? `${e.persona.nombres} ${e.persona.apellidoPaterno} ${e.persona.apellidoMaterno || ''}`.trim()
        : 'Estudiante',
    }));
  }
  if (apoderado.value.estudiante_apoderado && apoderado.value.estudiante_apoderado.length > 0) {
    return apoderado.value.estudiante_apoderado.map((e) => ({
      id: e.estudiante?.id,
      codigoEstudiante: e.estudiante?.codigoEstudiante ?? e.estudiante?.codigo_estudiante,
      parentesco: e.parentesco,
      nombreCompleto: e.estudiante?.persona
        ? `${e.estudiante.persona.nombres} ${e.estudiante.persona.apellidoPaterno}`.trim()
        : 'Estudiante',
    }));
  }
  return [];
});
</script>

<template>
  <BaseModal
    v-model="modelAbierto"
    tamano="amplio"
    :titulo="`Resumen de ${tipo === 'docente' ? 'Docente' : tipo === 'estudiante' ? 'Estudiante' : 'Apoderado'}`"
  >
    <div v-if="persona" class="detalle-persona">
      <!-- Tarjeta superior con avatar y datos clave -->
      <div class="tarjeta-resumen">
        <div class="avatar-iniciales">{{ iniciales }}</div>
        <div class="tarjeta-resumen__info">
          <h2 class="tarjeta-resumen__nombre">
            {{ persona.persona.nombres }} {{ persona.persona.apellidoPaterno }}
            {{ persona.persona.apellidoMaterno ?? '' }}
          </h2>
          <div class="tarjeta-resumen__metas">
            <span class="meta-tag">
              <User :size="14" />
              DNI: {{ persona.persona.dni }}
            </span>
            <span v-if="docente" class="meta-tag">
              <GraduationCap :size="14" />
              Cód: {{ docente.codigoDocente }}
            </span>
            <span v-else-if="estudiante" class="meta-tag">
              <GraduationCap :size="14" />
              Cód: {{ estudiante.codigoEstudiante }}
            </span>
            <!-- El mismo estado que calcula el servidor y que muestra la tabla de la pestaña. -->
            <PastillaEstadoPersona
              v-if="persona"
              :estado="persona.estado"
              :perfil="tipo"
              data-testid="estado-persona"
            />
          </div>
        </div>
      </div>

      <!-- Sección: Información Personal y de Contacto -->
      <div class="bloque-detalle">
        <h3 class="bloque-detalle__titulo">Datos Personales y de Contacto</h3>
        <div class="grilla-datos">
          <div class="dato-item">
            <span class="dato-item__label">Correo electrónico</span>
            <span class="dato-item__valor">
              <Mail :size="14" />
              {{ persona.persona.correo || 'No registrado' }}
            </span>
          </div>
          <div class="dato-item">
            <span class="dato-item__label">Teléfono / Celular</span>
            <span class="dato-item__valor">
              <Phone :size="14" />
              {{ persona.persona.telefono || 'No registrado' }}
            </span>
          </div>
          <div class="dato-item">
            <span class="dato-item__label">Fecha de Nacimiento</span>
            <span class="dato-item__valor">
              <Calendar :size="14" />
              {{ persona.persona.fechaNacimiento?.split('T')[0] || 'No registrada' }}
            </span>
          </div>
          <div class="dato-item">
            <span class="dato-item__label">Género</span>
            <span class="dato-item__valor">{{ persona.persona.genero || 'No especificado' }}</span>
          </div>
          <div class="dato-item grilla-datos__span-2">
            <span class="dato-item__label">Dirección</span>
            <span class="dato-item__valor">
              <MapPin :size="14" />
              {{ persona.persona.direccion || 'No registrada' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Sección específica para DOCENTE -->
      <template v-if="docente">
        <div class="filtro-anio-docente">
          <BaseSelect
            v-model="anioSeleccionadoId"
            etiqueta="Año escolar para consultar"
            :opciones="opcionesAnio"
            :deshabilitado="cargandoExtras"
          />
        </div>
        <!-- Cursos que puede enseñar -->
        <div class="bloque-detalle">
          <div class="bloque-detalle__cabecera">
            <h3 class="bloque-detalle__titulo">
              <BookOpen :size="18" />
              Especialidades / Cursos que puede enseñar
            </h3>
            <BaseBoton variante="secundario" @click="emit('gestionarCursos', docente)">
              Modificar especialidades
            </BaseBoton>
          </div>

          <div v-if="listaCursosDocente.length === 0" class="vacio-mensaje">
            No tiene especialidades curriculares configuradas.
          </div>
          <div v-else class="lista-cursos">
            <div v-for="c in listaCursosDocente" :key="c.id" class="tarjeta-curso">
              <div class="tarjeta-curso__icono">
                <BookOpen :size="18" />
              </div>
              <div class="tarjeta-curso__info">
                <span class="tarjeta-curso__nombre">{{ c.nombre }}</span>
                <span class="tarjeta-curso__codigo">Código: {{ c.codigo }}</span>
              </div>
              <span v-if="c.horas" class="tarjeta-curso__horas">
                <Clock :size="14" /> {{ c.horas }} hrs/sem
              </span>
            </div>
          </div>
        </div>

        <!-- Tutorías y Secciones donde enseña -->
        <div class="bloque-detalle">
          <div class="bloque-detalle__cabecera">
            <h3 class="bloque-detalle__titulo">
              <ShieldCheck :size="18" />
              Asignación de Tutoría
            </h3>
            <BaseBoton variante="secundario" @click="emit('gestionarTutoria', docente!)">
              Asignar / Cambiar Tutoría
            </BaseBoton>
          </div>

          <div v-if="cargandoExtras" class="vacio-mensaje">Consultando registros de tutoría...</div>
          <div v-else-if="tutorias.length === 0" class="vacio-mensaje">
            El docente actualmente no es tutor de ninguna sección.
          </div>
          <div v-else class="lista-tutorias">
            <div v-for="tut in tutorias" :key="tut.seccionId ?? tut.id" class="item-tutoria">
              <CheckCircle2 :size="18" class="icono-exito" />
              <div>
                <strong>Tutor de:</strong> {{ tut.gradoNombre ?? tut.grado?.nombre }} - Sección
                {{ tut.seccionNombre ?? tut.nombre }}
                <span v-if="tut.anio"> (Año lectivo {{ tut.anio }})</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Cursos Asignados en Horario -->
        <div class="bloque-detalle">
          <h3 class="bloque-detalle__titulo">
            <Calendar :size="18" />
            Cursos Asignados en Secciones (Horarios)
          </h3>
          <div v-if="cargandoExtras" class="vacio-mensaje">
            Consultando asignaciones lectivas...
          </div>
          <div v-else-if="asignaciones.length === 0" class="vacio-mensaje">
            No tiene asignaciones lectivas en horarios activas.
          </div>
          <div v-else class="lista-asignaciones">
            <div v-for="asig in asignaciones" :key="asig.id" class="item-asignacion">
              <span class="item-asignacion__curso">
                {{
                  asig.componenteCurricular?.nombre ??
                  asig.docente_componente?.componente_curricular?.nombre
                }}
              </span>
              <span class="item-asignacion__seccion">{{ ubicacionDeAsignacion(asig) }}</span>
            </div>
          </div>
        </div>
      </template>

      <!-- Sección específica para ESTUDIANTE -->
      <template v-else-if="estudiante">
        <div class="bloque-detalle">
          <h3 class="bloque-detalle__titulo">Apoderados Vinculados</h3>
          <div v-if="listaApoderadosEstudiante.length === 0" class="vacio-mensaje">
            No cuenta con apoderados registrados formalmente.
          </div>
          <div v-else class="lista-vinculos">
            <div
              v-for="(vinculo, idx) in listaApoderadosEstudiante"
              :key="idx"
              class="item-vinculo"
            >
              <User :size="16" />
              <div>
                <strong>{{ vinculo.nombreCompleto }}</strong>
                (Parentesco: {{ vinculo.parentesco }})
                <span v-if="vinculo.esPrincipal" class="badge-principal">Principal</span>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- Sección específica para APODERADO -->
      <template v-else-if="apoderado">
        <div class="bloque-detalle">
          <h3 class="bloque-detalle__titulo">Estudiantes a Cargo</h3>
          <div v-if="listaEstudiantesApoderado.length === 0" class="vacio-mensaje">
            No cuenta con estudiantes vinculados actualmente.
          </div>
          <div v-else class="lista-vinculos">
            <div
              v-for="(vinculo, idx) in listaEstudiantesApoderado"
              :key="idx"
              class="item-vinculo"
            >
              <GraduationCap :size="16" />
              <div>
                <strong>{{ vinculo.nombreCompleto }}</strong>
                <span v-if="vinculo.codigoEstudiante"> (Cód: {{ vinculo.codigoEstudiante }})</span>
                - Parentesco: {{ vinculo.parentesco }}
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- Roles y acceso de la cuenta -->
      <div class="bloque-detalle" data-testid="bloque-roles">
        <div class="bloque-detalle__cabecera">
          <h3 class="bloque-detalle__titulo">
            <ShieldCheck :size="18" />
            Roles y acceso
          </h3>
          <BaseBoton
            v-if="!esEstudiante"
            variante="secundario"
            :icono="ShieldCheck"
            @click="personaId && emit('gestionarRoles', personaId)"
          >
            Gestionar roles
          </BaseBoton>
        </div>

        <BaseLoader v-if="cargandoRoles" texto="Cargando roles..." />
        <template v-else-if="rolesDePersona">
          <PastillasRol :roles="rolesDePersona.roles" />
          <p v-if="esEstudiante" class="nota-roles">
            <Lock :size="14" aria-hidden="true" />
            El rol de Estudiante es exclusivo: no se puede combinar con otros ni cambiar desde aquí.
          </p>
          <div class="grilla-datos grilla-datos--roles">
            <div v-if="rolesDePersona.tieneCuenta" class="dato-item">
              <span class="dato-item__label">Correo de acceso</span>
              <span class="dato-item__valor">{{ rolesDePersona.correoAcceso }}</span>
            </div>
            <div class="dato-item">
              <span class="dato-item__label">Cuenta</span>
              <span
                class="dato-item__valor"
                data-testid="estado-cuenta"
                :class="{
                  'dato-item__valor--bloqueada': rolesDePersona.estadoCuenta === 'BLOQUEADA',
                }"
                >{{ etiquetaCuenta }}</span
              >
            </div>
          </div>
        </template>
        <div v-else-if="errorRoles" class="vacio-mensaje">{{ errorRoles }}</div>
      </div>
    </div>

    <template #pie>
      <BotonBloqueoUsuario
        v-if="personaId && !esEstudiante"
        :persona-id="personaId"
        :nombre="nombrePersona"
        @bloqueo-cambiado="recargarRoles"
      />
      <BaseBoton variante="secundario" :icono="Pencil" @click="handleEditar"> Editar </BaseBoton>
      <BaseBoton variante="primario" @click="modelAbierto = false"> Cerrar </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.detalle-persona {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  min-width: 0;
  padding-right: var(--espacio-xs);
}

.filtro-anio-docente {
  max-width: 280px;
}

.tarjeta-resumen {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.avatar-iniciales {
  width: 54px;
  height: 54px;
  border-radius: var(--radio-pildora);
  background-color: var(--color-primario);
  color: var(--color-texto-inverso);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  flex-shrink: 0;
}

.tarjeta-resumen__info {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  min-width: 0;
}

.tarjeta-resumen__nombre {
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-texto);
  margin: 0;
  overflow-wrap: anywhere;
}

.tarjeta-resumen__metas {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.meta-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  background-color: var(--color-superficie);
  padding: 2px 8px;
  border-radius: var(--radio);
  border: 1px solid var(--color-borde);
}

.bloque-detalle {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  border-top: 1px solid var(--color-borde);
  padding-top: var(--espacio-lg);
}

.bloque-detalle__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
  flex-wrap: wrap;
}

.bloque-detalle__titulo {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  font-size: var(--texto-normal);
  font-weight: 600;
  color: var(--color-texto);
}

.grilla-datos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-md);
  background-color: var(--color-superficie);
  padding: var(--espacio-sm) 0;
}

.grilla-datos__span-2 {
  grid-column: span 2;
}

@media (max-width: 600px) {
  .grilla-datos__span-2 {
    grid-column: span 1;
  }
}

.grilla-datos--roles {
  padding: 0;
}

.nota-roles {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.dato-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dato-item__label {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.dato-item__valor--bloqueada {
  font-weight: 600;
  color: var(--color-error);
}

.dato-item__valor {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  font-weight: 500;
  min-width: 0;
  overflow-wrap: anywhere;
}

.vacio-mensaje {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
  padding: var(--espacio-sm);
  border-radius: var(--radio);
}

.lista-cursos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.tarjeta-curso {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  min-width: 0;
}

.tarjeta-curso__icono {
  color: var(--color-primario);
}

.tarjeta-curso__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tarjeta-curso__nombre {
  font-size: var(--texto-secundario);
  font-weight: 600;
  color: var(--color-texto);
  overflow-wrap: anywhere;
}

.tarjeta-curso__codigo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.tarjeta-curso__horas {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

.lista-tutorias,
.lista-vinculos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.item-tutoria,
.item-vinculo {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  background-color: var(--color-fondo);
  border-radius: var(--radio);
  font-size: var(--texto-secundario);
  overflow-wrap: anywhere;
}

.icono-exito {
  color: var(--color-exito);
}

.badge-principal {
  background-color: var(--color-primario-suave);
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  padding: 2px 6px;
  border-radius: var(--radio-pildora);
  margin-left: var(--espacio-xs);
}

.lista-asignaciones {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.item-asignacion {
  display: flex;
  justify-content: space-between;
  padding: var(--espacio-sm) var(--espacio-md);
  background-color: var(--color-fondo);
  border-radius: var(--radio);
  font-size: var(--texto-secundario);
  gap: var(--espacio-md);
  flex-wrap: wrap;
}

.item-asignacion__curso {
  font-weight: 600;
  color: var(--color-texto);
}

.item-asignacion__seccion {
  color: var(--color-texto-secundario);
  margin-left: auto;
  text-align: right;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .grilla-datos {
    grid-template-columns: 1fr;
  }

  .grilla-datos__span-2 {
    grid-column: span 1;
  }

  .tarjeta-curso__horas,
  .item-asignacion__seccion {
    margin-left: 0;
    text-align: left;
  }
}
</style>
