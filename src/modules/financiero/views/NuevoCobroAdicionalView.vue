<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Send, Users } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import type { SeccionVacantes } from '@/modules/matricula/types/Matricula';
import { formatearSoles } from '@/modules/matricula/utils/formato';
import { usePagosAdminStore } from '@/modules/financiero/stores/pagosAdminStore';
import type { AnioFinanciero, CandidatoCobro } from '@/modules/financiero/types/PagosAdmin';
import { hoyIso } from '@/modules/financiero/utils/pagosAdmin';
import SeleccionAlumnosCobroAdicional from '@/modules/financiero/components/SeleccionAlumnosCobroAdicional.vue';

/** Reglas del formulario; coinciden con CreateCobroAdicionalDto del backend. */
const NOMBRE_MINIMO = 3;
const NOMBRE_MAXIMO = 100;
const DESCRIPCION_MAXIMA = 500;
const MONTO_MAXIMO = 99_999_999.99;
const PATRON_MONTO = /^\d+(\.\d{1,2})?$/;

interface GradoConSecciones {
  gradoId: string;
  gradoNombre: string;
  secciones: SeccionVacantes[];
}

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const pagosStore = usePagosAdminStore();
const idDescripcion = useId();

const anios = ref<AnioFinanciero[]>([]);
const anioId = ref('');
const secciones = ref<SeccionVacantes[]>([]);
const seccionesElegidas = ref<string[]>([]);
const candidatos = ref<CandidatoCobro[]>([]);
const excluidos = ref<string[]>([]);
const cargando = ref(true);
const cargandoCandidatos = ref(false);
const publicando = ref(false);
const intento = ref(false);
const mostrarConfirmacion = ref(false);

const nombre = ref('');
const descripcion = ref('');
const monto = ref('');
const fechaInicio = ref(hoyIso());
const fechaLimite = ref('');

const opcionesAnio = computed<OpcionSeleccion[]>(() =>
  anios.value
    .filter((a) => a.estado !== 'CERRADO')
    .map((a) => ({ valor: a.id, texto: `Año escolar ${a.anio}` })),
);

const grados = computed<GradoConSecciones[]>(() => {
  const mapa = new Map<string, GradoConSecciones>();
  for (const seccion of secciones.value) {
    const grado = mapa.get(seccion.gradoId) ?? {
      gradoId: seccion.gradoId,
      gradoNombre: seccion.gradoNombre,
      secciones: [],
    };
    grado.secciones.push(seccion);
    mapa.set(seccion.gradoId, grado);
  }
  return [...mapa.values()];
});

const seleccionados = computed(() =>
  candidatos.value.filter(
    c =>
      seccionesElegidas.value.includes(c.seccionId) &&
      !excluidos.value.includes(c.matriculaId)
  )
);
const montoNumero = computed(() => (PATRON_MONTO.test(monto.value) ? Number(monto.value) : 0));
const totalEstimado = computed(() => montoNumero.value * seleccionados.value.length);

const errores = computed(() => {
  if (!intento.value) {
    return {} as Record<string, string | undefined>;
  }
  const texto = nombre.value.trim();
  return {
    nombre:
      texto.length < NOMBRE_MINIMO
        ? `Ingrese un título de al menos ${NOMBRE_MINIMO} caracteres.`
        : texto.length > NOMBRE_MAXIMO
          ? `El título no debe superar los ${NOMBRE_MAXIMO} caracteres.`
          : undefined,
    descripcion:
      descripcion.value.trim().length > DESCRIPCION_MAXIMA
        ? `La descripción no debe superar los ${DESCRIPCION_MAXIMA} caracteres.`
        : undefined,
    monto:
      !PATRON_MONTO.test(monto.value) || montoNumero.value <= 0
        ? 'Ingrese un monto mayor a cero con hasta 2 decimales.'
        : montoNumero.value > MONTO_MAXIMO
          ? 'El monto es demasiado alto.'
          : undefined,
    fechaLimite: !fechaLimite.value
      ? 'Ingrese la fecha límite de pago.'
      : fechaLimite.value < hoyIso()
        ? 'La fecha límite no puede ser anterior a hoy.'
        : undefined,
    fechaInicio:
      fechaInicio.value && fechaLimite.value && fechaInicio.value > fechaLimite.value
        ? 'El inicio de pago no puede ser posterior a la fecha límite.'
        : undefined,
    secciones:
      seccionesElegidas.value.length === 0 ? 'Seleccione al menos una sección.' : undefined,
    alumnos:
      seccionesElegidas.value.length > 0 && seleccionados.value.length === 0
        ? 'Debe quedar al menos un alumno seleccionado.'
        : undefined,
  };
});

const formularioValido = computed(() => Object.values(errores.value).every((e) => !e));

function actualizarSeleccion(
  secciones: string[],
  matriculasExcluidas: string[]
): void {
  seccionesElegidas.value = secciones;
  excluidos.value = matriculasExcluidas;
}

async function cargarSecciones(): Promise<void> {
  secciones.value = anioId.value ? await pagosStore.listarSecciones(anioId.value) : [];
}


let solicitudCandidatos = 0;

async function cargarCandidatos(): Promise<void> {
  const solicitud = ++solicitudCandidatos;
  const anioActual = anioId.value;

  if (!anioActual || secciones.value.length === 0) {
    candidatos.value = [];
    cargandoCandidatos.value = false;
    return;
  }

  cargandoCandidatos.value = true;

  try {
    const ids = secciones.value.map(s => s.id);

    const resultado = await pagosStore.listarCandidatos(
      anioActual,
      ids
    );

    if (solicitud !== solicitudCandidatos){
      return;
    }

    candidatos.value = resultado;
  } catch (error: unknown) {
    if (solicitud === solicitudCandidatos) {
      candidatos.value = [];
      manejarError(error);
    }
  } finally {
    if (solicitud === solicitudCandidatos) {
      cargandoCandidatos.value = false;
    }
  }
}

function handlePublicar(): void {
  intento.value = true;
  limpiarError();
  if (formularioValido.value) {
    mostrarConfirmacion.value = true;
  }
}

async function handleConfirmarPublicar(): Promise<void> {
  publicando.value = true;
  limpiarError();
  try {
    const cobro = await pagosStore.publicarCobro({
      anioEscolarId: anioId.value,
      nombre: nombre.value.trim(),
      descripcion: descripcion.value.trim() || undefined,
      monto: montoNumero.value,
      fechaInicioPago: fechaInicio.value || undefined,
      fechaLimitePago: fechaLimite.value,
      seccionIds: seccionesElegidas.value,
      matriculasExcluidas: excluidos.value,
    });
    toast.exito(`Cobro publicado para ${cobro.totalAlumnos} alumnos.`);
    await router.push({ name: 'admin-pagos-cobro-detalle', params: { id: cobro.id } });
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    publicando.value = false;
  }
}

watch(anioId, async () => {
  ++solicitudCandidatos;
  seccionesElegidas.value = [];
  candidatos.value = [];
  excluidos.value = [];
  secciones.value = [];
  cargandoCandidatos.value = false;

  try {
    await cargarSecciones();
    await cargarCandidatos();
  } catch (error: unknown) {
    manejarError(error);
  }
});

onMounted(async () => {
  try {
    anios.value = await pagosStore.cargarAnios();
    const pedido = typeof route.query.anio === 'string' ? route.query.anio : '';
    const abiertos = anios.value.filter((a) => a.estado !== 'CERRADO');
    anioId.value =
      abiertos.find((a) => a.id === pedido)?.id ??
      abiertos.find((a) => a.estado === 'ACTIVO')?.id ??
      abiertos[0]?.id ??
      '';
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <section class="pagina">
    <RouterLink :to="{ name: 'admin-pagos', query: { vista: 'cobros' } }" class="volver">
      <ArrowLeft aria-hidden="true" /> Volver a cobros adicionales
    </RouterLink>

    <header class="pagina__encabezado">
      <div>
        <p class="pagina__antetitulo">COBROS ADICIONALES</p>
        <h1 class="pagina__titulo">Nuevo cobro por actividad</h1>
        <p class="pagina__subtitulo">
          Al publicarlo, el cobro aparece en «Pagos y pensiones» de los apoderados de los alumnos
          seleccionados. Si vence sin pago, el alumno queda como no participante y no se genera
          mora.
        </p>
      </div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando..." />
    <BaseAlerta v-else-if="opcionesAnio.length === 0" tipo="advertencia">
      No hay un año escolar abierto para registrar cobros.
    </BaseAlerta>

    <div v-else class="formulario">
      <div class="formulario__principal">
        <section class="panel" aria-labelledby="titulo-datos">
          <h2 id="titulo-datos" class="panel__titulo">1. Datos del cobro</h2>
          <div class="formulario__grilla">
            <CampoSeleccion
              v-model="anioId"
              etiqueta="Año escolar"
              obligatorio
              :opciones="opcionesAnio"
            />
            <BaseInput
              v-model="nombre"
              etiqueta="Título"
              obligatorio
              placeholder="Ej.: Paseo de integración"
              :maxlength="NOMBRE_MAXIMO"
              :error="errores.nombre"
            />
            <BaseInput
              v-model="monto"
              etiqueta="Monto por alumno (S/)"
              obligatorio
              inputmode="decimal"
              placeholder="0.00"
              :error="errores.monto"
            />
            <BaseInput
              v-model="fechaInicio"
              tipo="date"
              etiqueta="Inicio de pago"
              ayuda="Por defecto, hoy"
              :error="errores.fechaInicio"
            />
            <BaseInput
              v-model="fechaLimite"
              tipo="date"
              etiqueta="Fecha límite de pago"
              obligatorio
              :error="errores.fechaLimite"
            />
          </div>
          <BaseCampo
            :id-control="idDescripcion"
            etiqueta="Descripción"
            ayuda="Qué incluye la actividad; la verá el apoderado antes de pagar"
            :error="errores.descripcion"
          >
            <textarea
              :id="idDescripcion"
              v-model="descripcion"
              rows="3"
              :maxlength="DESCRIPCION_MAXIMA"
              class="formulario__texto"
            ></textarea>
          </BaseCampo>
        </section>

        <section class="panel" aria-labelledby="titulo-secciones">
          <h2 id="titulo-secciones" class="panel__titulo">
            2. Seleccionar alumnos
          </h2>

          <p class="panel__nota">
            Selecciona los grados, secciones o alumnos a quienes
            se asignará el cobro de la actividad.
          </p>

          <p
            v-if="errores.secciones"
            class="formulario__error"
            role="alert"
          >
            {{ errores.secciones }}
          </p>

          <p
            v-if="errores.alumnos"
            class="formulario__error"
            role="alert"
          >
            {{ errores.alumnos }}
          </p>

          <SeleccionAlumnosCobroAdicional
            :grados="grados"
            :candidatos="candidatos"
            :secciones-elegidas="seccionesElegidas"
            :excluidos="excluidos"
            :cargando="cargandoCandidatos"
            @cambiar="actualizarSeleccion"
          />
        </section>
      </div>

      <aside class="resumen panel" aria-label="Resumen del cobro">
        <h2 class="panel__titulo">Resumen</h2>
        <dl class="resumen__datos">
          <div>
            <dt>Alumnos seleccionados</dt>
            <dd>
              <Users aria-hidden="true" /> {{ seleccionados.length }} alumnos
            </dd>
          </div>
          <div>
            <dt>Monto por alumno</dt>
            <dd>{{ formatearSoles(montoNumero) }}</dd>
          </div>
          <div class="resumen__total">
            <dt>Total por recaudar</dt>
            <dd>{{ formatearSoles(totalEstimado) }}</dd>
          </div>
        </dl>
        <BaseBoton :icono="Send" bloque :cargando="publicando" @click="handlePublicar">
          Publicar cobro
        </BaseBoton>
      </aside>
    </div>

    <BaseModalConfirmacion
      v-model="mostrarConfirmacion"
      titulo="Publicar cobro adicional"
      :mensaje="`Se cobrará ${formatearSoles(montoNumero)} a ${seleccionados.length} alumnos por «${nombre.trim()}». Los apoderados lo verán de inmediato en su portal.`"
      texto-confirmar="Publicar"
      @confirmar="handleConfirmarPublicar"
    />
  </section>
</template>

<style scoped src="../styles/pagosAdmin.css"></style>
<style scoped>
.formulario {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: var(--espaciado-xl);
  align-items: start;
}

.formulario__principal {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xl);
}

.formulario__grilla {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--espaciado-md);
}

.formulario__texto {
  width: 100%;
  padding: var(--espaciado-sm) var(--espaciado-md);
  font: inherit;
  color: var(--color-texto);
  resize: vertical;
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.formulario__texto:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.formulario__error {
  font-size: var(--fuente-secundario);
  color: var(--color-error);
}

.grados {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: var(--espaciado-md);
}

.grado {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.grado legend {
  padding: 0 var(--espaciado-xs);
  font-weight: var(--peso-fuerte);
}

.casilla {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
  cursor: pointer;
}

.resumen {
  position: sticky;
  top: var(--espaciado-lg);
}

.resumen__datos {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
}

.resumen__datos dt {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.resumen__datos dd {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: center;
  font-weight: var(--peso-enfasis);
}

.resumen__datos svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.resumen__total dd {
  font-size: var(--fuente-titulo-2);
  color: var(--color-primario);
}

@media (max-width: 960px) {
  .formulario {
    grid-template-columns: 1fr;
  }

  .resumen {
    position: static;
  }
}
</style>
