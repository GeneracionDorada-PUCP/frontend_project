<script setup lang="ts">
import { computed, ref, type Component } from 'vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import {
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Shield,
  UserCog,
} from '@lucide/vue';

import TarjetaDashboard from '@/modules/auth/components/TarjetaDashboard.vue';
import ResumenRepresentados from '@/modules/matricula/components/ResumenRepresentados.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';

interface TarjetaAcceso {
  id: string;
  titulo: string;
  descripcion: string;
  icono: Component;
  /**
   * Ruta destino cuando el módulo ya está implementado. Si se omite, al hacer clic se muestra el
   * aviso de "en construcción" (comportamiento por defecto de las tarjetas sin ruta).
   */
  ruta?: RouteLocationRaw;
}

const authStore = useAuthStore();
const router = useRouter();
const moduloEnConstruccion = ref<string | null>(null);

const TARJETAS_DIRECTOR: TarjetaAcceso[] = [
  {
    id: 'mis-cursos',
    titulo: 'Mis cursos',
    descripcion: 'Consulta y gestión de asignaturas y contenidos curriculares.',
    icono: BookOpen,
    ruta: { name: 'director-mis-cursos' },
  },
  {
    id: 'evaluaciones',
    titulo: 'Evaluaciones/Notas',
    descripcion: 'Consolidación de notas, actas oficiales y rendimiento académico.',
    icono: BarChart3,
    ruta: { name: 'director-evaluaciones-notas' },
  },
  {
    id: 'asistencia',
    titulo: 'Asistencia',
    descripcion: 'Supervisión y control de asistencia de personal y estudiantes.',
    icono: ClipboardCheck,
    ruta: { name: 'director-asistencia' },
  },
  {
    id: 'administracion',
    titulo: 'Administración',
    descripcion: 'Configuración de aforos, periodos lectivos y estructura anual.',
    icono: Shield,
    ruta: { name: 'director-administracion' },
  },
  {
    id: 'pagos',
    titulo: 'Pagos',
    descripcion: 'Supervisión de pensiones, matrículas y recaudación escolar.',
    icono: CreditCard,
    ruta: { name: 'director-pagos' },
  },
];

const TARJETAS_ADMINISTRADOR: TarjetaAcceso[] = [
  {
    id: 'matricula',
    titulo: 'Matrícula',
    descripcion: 'Gestión de expedientes de admisión, continuidad y vacantes.',
    icono: ClipboardList,
    ruta: { name: 'admin-matricula' },
  },
  {
    id: 'horarios',
    titulo: 'Horarios',
    descripcion: 'Elaboración de matrices horarias y asignación docente por aula.',
    icono: Calendar,
    ruta: { name: 'admin-horarios' },
  },
  {
    id: 'cobros-adicionales',
    titulo: 'Cobros adicionales',
    descripcion: 'Creación y publicación de cobros por actividades escolares.',
    icono: CreditCard,
    ruta: { name: 'admin-pagos' },
  },
  {
    id: 'usuarios',
    titulo: 'Personal Administrativo',
    descripcion: 'Registro de personal administrativo y credenciales.',
    icono: UserCog,
    ruta: { name: 'admin-personal-administrativo' },
  },
];

const TARJETAS_DOCENTE: TarjetaAcceso[] = [
  {
    id: 'mis-cursos',
    titulo: 'Mis cursos',
    descripcion: 'Planificación de contenidos y sesiones de aprendizaje asignadas.',
    icono: BookOpen,
    ruta: { name: 'docente-rendimiento' },
  },
  {
    id: 'evaluaciones',
    titulo: 'Evaluaciones/Notas',
    descripcion: 'Registro de evidencias, entregables y calificaciones por competencia.',
    icono: BarChart3,
    ruta: { name: 'docente-entregables' },
  },
  {
    id: 'horarios',
    titulo: 'Horarios',
    descripcion: 'Consulta de horarios semanales y asignación de aulas.',
    icono: Calendar,
  },
];

const TARJETAS_TUTOR: TarjetaAcceso[] = [
  {
    id: 'mis-cursos',
    titulo: 'Mis cursos',
    descripcion: 'Seguimiento curricular de las asignaturas a cargo.',
    icono: BookOpen,
    ruta: { name: 'docente-rendimiento' },
  },
  {
    id: 'evaluaciones',
    titulo: 'Evaluaciones/Notas',
    descripcion: 'Consulta de libretas de calificaciones de los estudiantes de la sección.',
    icono: BarChart3,
    ruta: { name: 'docente-entregables' },
  },
  {
    id: 'libreta-seccion',
    titulo: 'Libreta de mi sección',
    descripcion: 'Consulta la libreta de los estudiantes de tu sección tutorada.',
    icono: ClipboardList,
    ruta: { name: 'docente-libreta' },
  },
  {
    id: 'asistencia',
    titulo: 'Asistencia',
    descripcion: 'Toma de asistencia diaria y registro de justificaciones de la sección.',
    icono: ClipboardCheck,
    ruta: { name: 'tutor-asistencia' },
  },
  {
    id: 'horarios',
    titulo: 'Horarios',
    descripcion: 'Consulta de la matriz de horarios de la sección a cargo.',
    icono: Calendar,
  },
];

const TARJETAS_ESTUDIANTE: TarjetaAcceso[] = [
  {
    id: 'evaluaciones',
    titulo: 'Evaluaciones/Notas',
    descripcion: 'Consulta de calificaciones bimestrales, entregables y libreta de notas.',
    icono: BarChart3,
  },
  {
    id: 'horarios',
    titulo: 'Horarios',
    descripcion: 'Consulta del horario de clases semanal de la sección.',
    icono: Calendar,
  },
];

const TARJETAS_APODERADO: TarjetaAcceso[] = [
  {
    id: 'evaluaciones',
    titulo: 'Evaluaciones/Notas',
    descripcion: 'Seguimiento académico y calificaciones de sus representados.',
    icono: BarChart3,
    ruta: { name: 'apoderado-libreta' },
  },
  {
    id: 'asistencia',
    titulo: 'Asistencia',
    descripcion: 'Asistencia, tardanzas y justificaciones de sus representados.',
    icono: ClipboardCheck,
    ruta: { name: 'apoderado-asistencia' },
  },
  {
    id: 'horario',
    titulo: 'Horario',
    descripcion: 'Horario de clases de la sección de cada representado.',
    icono: Calendar,
    ruta: { name: 'apoderado-horario' },
  },
  {
    id: 'matricula',
    titulo: 'Matrícula',
    descripcion: 'Ficha del estudiante, verificación de datos y trámite de matrícula.',
    icono: ClipboardList,
    ruta: { name: 'apoderado-matricula' },
  },
  {
    id: 'pagos',
    titulo: 'Pagos y pensiones',
    descripcion: 'Cronograma de cuotas, estado de cuenta y pagos en línea.',
    icono: CreditCard,
    ruta: { name: 'apoderado-pagos' },
  },
];

const rolNormalizado = computed<string>(() => {
  return authStore.rolPrincipal?.trim().toLowerCase() ?? '';
});

const esApoderado = computed(() => rolNormalizado.value === 'apoderado');

const tarjetas = computed<TarjetaAcceso[]>(() => {
  switch (rolNormalizado.value) {
    case 'director':
      return TARJETAS_DIRECTOR;
    case 'administrador':
    case 'admin':
      return TARJETAS_ADMINISTRADOR;
    case 'docente':
      return TARJETAS_DOCENTE;
    case 'tutor':
      return TARJETAS_TUTOR;
    case 'estudiante':
    case 'alumno':
      return TARJETAS_ESTUDIANTE;
    case 'apoderado':
      return TARJETAS_APODERADO;
    default:
      return [];
  }
});

function handleSeleccionarTarjeta(tarjeta: TarjetaAcceso): void {
  if (tarjeta.ruta) {
    void router.push(tarjeta.ruta);
    return;
  }
  moduloEnConstruccion.value = tarjeta.titulo;
}
</script>

<template>
  <section class="menu-principal">
    <header class="menu-principal__encabezado">
      <h1 class="menu-principal__titulo">Bienvenido, {{ authStore.nombreCompleto }}</h1>
      <p class="menu-principal__subtitulo">Rol: {{ authStore.rolPrincipal }}</p>
    </header>

    <BaseAlerta
      v-if="moduloEnConstruccion"
      tipo="info"
      cerrable
      class="menu-principal__alerta"
      @cerrar="moduloEnConstruccion = null"
    >
      El módulo «{{ moduloEnConstruccion }}» se encuentra en construcción para los siguientes
      sprints.
    </BaseAlerta>

    <!-- AD-H07: tras la matrícula, el apoderado ve el resumen de sus hijos del periodo activo -->
    <ResumenRepresentados v-if="esApoderado" />

    <h2 v-if="esApoderado && tarjetas.length > 0" class="menu-principal__seccion">
      Accesos directos
    </h2>
    <div v-if="tarjetas.length > 0" class="menu-principal__grilla">
      <TarjetaDashboard
        v-for="tarjeta in tarjetas"
        :key="tarjeta.id"
        :titulo="tarjeta.titulo"
        :descripcion="tarjeta.descripcion"
        :icono="tarjeta.icono"
        @click="handleSeleccionarTarjeta(tarjeta)"
      />
    </div>

    <BaseAlerta v-else tipo="info" class="menu-principal__alerta">
      No hay accesos directos configurados para el rol «{{ authStore.rolPrincipal }}».
    </BaseAlerta>
  </section>
</template>

<style scoped>
.menu-principal {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  max-width: 1200px;
}

.menu-principal__encabezado {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.menu-principal__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-texto);
}

.menu-principal__subtitulo {
  font-size: var(--texto-subtitulo);
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.menu-principal__seccion {
  font-size: var(--texto-seccion);
  font-weight: 700;
}

.menu-principal__alerta {
  margin-bottom: var(--espacio-xs);
}

.menu-principal__grilla {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--espacio-lg);
}
</style>
