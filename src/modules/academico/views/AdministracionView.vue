<script setup lang="ts">
import { computed, defineComponent, h, ref, watch, type PropType } from 'vue';
import { CalendarCog, CircleDollarSign, DoorOpen, GraduationCap, Layers } from '@lucide/vue';
import { useRoute } from 'vue-router';

import { configuracionEvaluacionService } from '@/modules/academico/services/configuracionEvaluacionService';
import { espaciosService } from '@/modules/estructura-escolar/services/espaciosService';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import { configuracionFinancieraService } from '@/modules/financiero/services/configuracionFinancieraService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { obtenerCodigoError } from '@/shared/api/errores';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';

type EstadoBloque = 'cargando' | 'sin-configurar' | 'disponible' | 'error';

interface BloqueResumen {
  estado: EstadoBloque;
  detalle: string;
  datos?: string[];
}

interface BloquesResumen {
  secciones: BloqueResumen;
  horarios: BloqueResumen;
  espacios: BloqueResumen;
  academica: BloqueResumen;
  financiera: BloqueResumen;
}

const ResumenBloque = defineComponent({
  props: { resumen: { type: Object as PropType<BloqueResumen>, required: true } },
  setup(props) {
    return () =>
      h('div', { class: 'resumen-bloque' }, [
        h(
          'span',
          { class: `resumen-bloque__estado resumen-bloque__estado--${props.resumen.estado}` },
          props.resumen.detalle,
        ),
        ...(props.resumen.datos?.map((dato) => h('small', { key: dato }, dato)) ?? []),
      ]);
  },
});

const route = useRoute();
const esPanel = computed(() => route.name === 'director-administracion');
const anios = ref<AnioEscolar[]>([]);
const anioActivo = ref<AnioEscolar | null>(null);
const cargando = ref(true);
const errorGeneral = ref('');
const bloques = ref<BloquesResumen>({
  secciones: { estado: 'cargando', detalle: 'Consultando secciones…' },
  horarios: { estado: 'cargando', detalle: 'Consultando jornada…' },
  espacios: { estado: 'cargando', detalle: 'Consultando espacios…' },
  academica: { estado: 'cargando', detalle: 'Consultando configuración académica…' },
  financiera: { estado: 'cargando', detalle: 'Consultando configuración financiera…' },
});

const tituloAnio = computed(() => (anioActivo.value ? `Año escolar ${anioActivo.value.anio}` : ''));

function esNoConfigurado(error: unknown): boolean {
  if (obtenerCodigoError(error) === 'JORNADA_NO_CONFIGURADA') {
    return true;
  }
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false;
  }
  return (error as { response?: { status?: number } }).response?.status === 404;
}

async function cargarSecciones(id: string): Promise<void> {
  try {
    const [grados, secciones] = await Promise.all([
      estructuraEscolarService.listarGradosVigentes(),
      estructuraEscolarService.listarSecciones(id),
    ]);
    bloques.value.secciones = secciones.length
      ? {
          estado: 'disponible',
          detalle: 'Información disponible',
          datos: [
            `${grados.length} grados vigentes`,
            `${secciones.length} secciones`,
            `${secciones.reduce((total, seccion) => total + seccion.aforo, 0)} vacantes de aforo`,
          ],
        }
      : { estado: 'sin-configurar', detalle: 'No hay secciones configuradas.' };
  } catch {
    bloques.value.secciones = { estado: 'error', detalle: 'No se pudo consultar las secciones.' };
  }
}

async function cargarHorarios(id: string): Promise<void> {
  try {
    const configuracion = await configuracionHorarioService.consultar(id);
    bloques.value.horarios = {
      estado: 'disponible',
      detalle: 'Información disponible',
      datos: [
        `Jornada desde ${configuracion.horaInicio} hasta ${configuracion.horaFin}`,
        `${configuracion.cantidadHoras} horas pedagógicas`,
        `${configuracion.horariosArmados} horarios armados`,
      ],
    };
  } catch (error) {
    bloques.value.horarios = esNoConfigurado(error)
      ? { estado: 'sin-configurar', detalle: 'No hay una jornada configurada.' }
      : { estado: 'error', detalle: 'No se pudo consultar la jornada.' };
  }
}

async function cargarEspacios(): Promise<void> {
  try {
    const espacios = await espaciosService.listar();
    const activos = espacios.filter((espacio) => espacio.activo).length;
    bloques.value.espacios = espacios.length
      ? {
          estado: 'disponible',
          detalle: 'Información disponible',
          datos: [`${activos} ${activos === 1 ? 'espacio activo' : 'espacios activos'}`],
        }
      : { estado: 'sin-configurar', detalle: 'Aún no hay espacios registrados.' };
  } catch {
    bloques.value.espacios = { estado: 'error', detalle: 'No se pudo consultar los espacios.' };
  }
}

async function cargarAcademica(id: string): Promise<void> {
  try {
    const configuracion = await configuracionEvaluacionService.obtener(id);
    bloques.value.academica = configuracion.configurada
      ? {
          estado: 'disponible',
          detalle: 'Información disponible',
          datos: [
            `Régimen: ${configuracion.tipoRegistro ?? 'No indicado'}`,
            configuracion.bloqueado ? 'Configuración en solo lectura' : 'Configuración editable',
          ],
        }
      : { estado: 'sin-configurar', detalle: 'La configuración académica está pendiente.' };
  } catch {
    bloques.value.academica = {
      estado: 'error',
      detalle: 'No se pudo consultar la configuración académica.',
    };
  }
}

async function cargarFinanciera(id: string): Promise<void> {
  try {
    const configuracion = await configuracionFinancieraService.obtenerConfiguracionFinanciera(id);
    bloques.value.financiera = configuracion.configurado
      ? {
          estado: 'disponible',
          detalle: 'Información disponible',
          datos: [
            `Matrícula S/ ${(configuracion.montoMatricula ?? 0).toFixed(2)}`,
            `Pensión S/ ${(configuracion.montoPension ?? 0).toFixed(2)} × ${configuracion.numeroPensiones ?? 0}`,
            configuracion.puedeEditar ? 'Configuración editable' : 'Configuración en solo lectura',
          ],
        }
      : { estado: 'sin-configurar', detalle: 'La configuración financiera está pendiente.' };
  } catch {
    bloques.value.financiera = {
      estado: 'error',
      detalle: 'No se pudo consultar la configuración financiera.',
    };
  }
}

async function cargarResumen(): Promise<void> {
  cargando.value = true;
  errorGeneral.value = '';
  try {
    anios.value = await estructuraEscolarService.listarAniosEscolares();
    const activos = anios.value.filter((anio) => anio.activo === 'ACTIVO');
    if (activos.length === 0) {
      errorGeneral.value = 'No existe un año escolar ACTIVO para mostrar el resumen.';
      return;
    }
    if (activos.length > 1) {
      errorGeneral.value =
        'La institución tiene más de un año escolar ACTIVO. Revise los datos antes de continuar.';
      return;
    }
    const activo = activos[0];
    if (!activo) {
      return;
    }
    anioActivo.value = activo;
    cargando.value = false;
    // Las tarjetas se actualizan de forma independiente: una consulta lenta no bloquea el panel.
    void Promise.all([
      cargarSecciones(activo.id),
      cargarHorarios(activo.id),
      cargarEspacios(),
      cargarAcademica(activo.id),
      cargarFinanciera(activo.id),
    ]);
  } catch {
    errorGeneral.value = 'No se pudo consultar el año escolar ACTIVO.';
  } finally {
    cargando.value = false;
  }
}

// La vista es la ruta padre de las configuraciones: sigue montada al entrar a una ruta hija, así que
// el resumen se pide cada vez que la ruta pasa a ser el panel y no solo al montar.
watch(
  esPanel,
  (visible) => {
    if (visible) {
      void cargarResumen();
    }
  },
  { immediate: true },
);
</script>

<template>
  <section v-if="esPanel" class="administracion">
    <PageHeader
      titulo="Configuración"
      :subtitulo="anioActivo ? `Resumen de configuraciones institucionales · ${tituloAnio}` : 'Resumen de configuraciones institucionales.'"
    />

    <BaseLoader v-if="cargando" texto="Cargando el resumen institucional…" tamano="pagina" />
    <BaseAlerta v-else-if="errorGeneral" tipo="advertencia">{{ errorGeneral }}</BaseAlerta>

    <div v-else-if="anioActivo" class="administracion__grilla">
      <RouterLink class="configuracion-card" :to="{ name: 'director-configuracion-secciones' }">
        <Layers class="configuracion-card__icono" aria-hidden="true" />
        <strong>Configuración de secciones</strong>
        <ResumenBloque :resumen="bloques.secciones" />
      </RouterLink>
      <RouterLink class="configuracion-card" :to="{ name: 'director-configuracion-horario' }">
        <CalendarCog class="configuracion-card__icono" aria-hidden="true" />
        <strong>Configuración de horarios</strong>
        <ResumenBloque :resumen="bloques.horarios" />
      </RouterLink>
      <RouterLink class="configuracion-card" :to="{ name: 'director-configuracion-espacios' }">
        <DoorOpen class="configuracion-card__icono" aria-hidden="true" />
        <strong>Configuración de espacios</strong>
        <ResumenBloque :resumen="bloques.espacios" />
      </RouterLink>
      <RouterLink class="configuracion-card" :to="{ name: 'director-configuracion-academica' }">
        <GraduationCap class="configuracion-card__icono" aria-hidden="true" />
        <strong>Configuración académica</strong>
        <ResumenBloque :resumen="bloques.academica" />
      </RouterLink>
      <RouterLink class="configuracion-card" :to="{ name: 'director-configuracion-financiera' }">
        <CircleDollarSign class="configuracion-card__icono" aria-hidden="true" />
        <strong>Configuración financiera</strong>
        <ResumenBloque :resumen="bloques.financiera" />
      </RouterLink>
    </div>
  </section>
  <RouterView v-else />
</template>

<style scoped>
.administracion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  max-width: 1200px;
}
.administracion__encabezado {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}
.administracion__encabezado h1 {
  margin: 0;
  color: var(--color-texto);
  font-size: var(--fuente-titulo-1);
}
.administracion__encabezado p {
  margin: 0;
  color: var(--color-texto-secundario);
}
.administracion__eyebrow {
  color: var(--color-primario) !important;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}
.administracion__anio {
  font-weight: var(--peso-fuerte);
  color: var(--color-texto) !important;
}
.administracion__grilla {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg);
}
.configuracion-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--espacio-sm);
  min-height: 180px;
  padding: var(--espacio-xl);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  color: var(--color-texto);
  text-decoration: none;
  box-shadow: var(--sombra-sm);
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}
.configuracion-card:not(.configuracion-card--deshabilitada):hover {
  transform: translateY(-2px);
  box-shadow: var(--sombra-md);
}
.configuracion-card__icono {
  width: 32px;
  height: 32px;
  color: var(--color-primario);
}
.configuracion-card strong {
  font-size: var(--fuente-titulo-3);
}
.configuracion-card--deshabilitada {
  opacity: 0.7;
}
.resumen-bloque {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  color: var(--color-texto-secundario);
}
.resumen-bloque__estado {
  font-weight: var(--peso-enfasis);
}
.resumen-bloque__estado--error {
  color: var(--color-error);
}
@media (max-width: 700px) {
  .administracion__grilla {
    grid-template-columns: 1fr;
  }
}
</style>
