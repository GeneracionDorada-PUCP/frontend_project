<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeft, Send } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoFecha from '@/modules/matricula/components/CampoFecha.vue';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import CargaDocumentos from '@/modules/matricula/components/CargaDocumentos.vue';
import FormularioFicha from '@/modules/matricula/components/FormularioFicha.vue';
import TarjetaSeccion from '@/modules/matricula/components/TarjetaSeccion.vue';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import type {
  DatosEstudianteNuevo,
  OpcionesAdmision,
  Parentesco,
} from '@/modules/matricula/types/Matricula';
import { ETIQUETA_PARENTESCO } from '@/modules/matricula/utils/formato';
import {
  aDatosFicha,
  aValoresFicha,
  validarEstudianteNuevo,
  validarFicha,
  type ValoresFicha,
} from '@/modules/matricula/utils/validacionesMatricula';

const router = useRouter();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const OPCIONES_GENERO: OpcionSeleccion[] = [
  { valor: 'Femenino', texto: 'Femenino' },
  { valor: 'Masculino', texto: 'Masculino' },
];
const OPCIONES_PARENTESCO: OpcionSeleccion[] = (
  Object.entries(ETIQUETA_PARENTESCO) as [Parentesco, string][]
).map(([valor, texto]) => ({ valor, texto }));

const opciones = ref<OpcionesAdmision | null>(null);
const estudiante = ref<Required<DatosEstudianteNuevo>>({
  dni: '',
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  fechaNacimiento: '',
  genero: '',
});
const parentesco = ref<Parentesco | ''>('');
const gradoId = ref('');
const valores = ref<ValoresFicha>(aValoresFicha(null));
const certificado = ref<File | null>(null);
const documentos = ref<File[]>([]);
const cargando = ref(true);
const enviando = ref(false);
const intentoEnvio = ref(false);

const hoy = new Date().toISOString().slice(0, 10);

const erroresEstudiante = computed(() =>
  intentoEnvio.value
    ? validarEstudianteNuevo(estudiante.value, parentesco.value, gradoId.value)
    : {},
);
const erroresFicha = computed(() =>
  intentoEnvio.value
    ? validarFicha(valores.value, valores.value.exoneracionEducacionFisica && !certificado.value)
    : {},
);
const errorDocumentos = computed(() =>
  intentoEnvio.value && documentos.value.length === 0
    ? 'Adjunte al menos un documento del estudiante en PDF.'
    : undefined,
);
const hayErrores = computed(
  () =>
    Object.keys(erroresEstudiante.value).length > 0 ||
    Object.keys(erroresFicha.value).length > 0 ||
    Boolean(errorDocumentos.value),
);

async function cargar(): Promise<void> {
  cargando.value = true;
  try {
    opciones.value = await portalApoderadoService.obtenerOpcionesAdmision();
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

watch([estudiante, valores, certificado, documentos, gradoId, parentesco], () => limpiarError(), {
  deep: true,
});

async function handleEnviar(): Promise<void> {
  intentoEnvio.value = true;
  if (hayErrores.value || !parentesco.value) {
    return;
  }
  enviando.value = true;
  limpiarError();
  try {
    const datosEstudiante: DatosEstudianteNuevo = {
      dni: estudiante.value.dni.trim(),
      nombres: estudiante.value.nombres.trim(),
      apellidoPaterno: estudiante.value.apellidoPaterno.trim(),
      apellidoMaterno: estudiante.value.apellidoMaterno?.trim() || undefined,
      fechaNacimiento: estudiante.value.fechaNacimiento,
      genero: estudiante.value.genero || undefined,
    };
    const enviada = await portalApoderadoService.inscribirEstudiante(
      {
        estudiante: datosEstudiante,
        parentesco: parentesco.value,
        gradoId: gradoId.value,
        ficha: aDatosFicha(valores.value),
      },
      { certificado: certificado.value, documentos: documentos.value },
    );
    router.push({ name: 'apoderado-matricula', query: { estudiante: enviada.estudianteId } });
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    enviando.value = false;
  }
}

onMounted(cargar);
</script>

<template>
  <section class="inscribir">
    <BotonVolver
      :destino="{ name: 'apoderado-matricula' }"
      texto="Volver a Matrícula"
    />

    <PageHeader
      titulo="Inscribir nuevo estudiante"
      subtitulo="Complete la información del estudiante. El colegio revisará la solicitud, asignará la sección y emitirá la orden de pago de la matrícula."
    >
      <template v-if="opciones" #badge>
        <span class="inscribir__periodo">Periodo {{ opciones.anio }}</span>
      </template>
    </PageHeader>

    <BaseLoader v-if="cargando" texto="Cargando…" tamano="seccion" />
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="inscribir__lista">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <form v-if="opciones" class="inscribir__formulario" novalidate @submit.prevent="handleEnviar">
      <TarjetaSeccion
        :paso="1"
        titulo="Datos básicos del estudiante"
        descripcion="Tal como figuran en su DNI"
      >
        <div class="inscribir__grilla">
          <BaseInput
            v-model="estudiante.dni"
            etiqueta="DNI"
            obligatorio
            maxlength="8"
            inputmode="numeric"
            :error="erroresEstudiante.dni"
          />
          <BaseInput
            v-model="estudiante.nombres"
            etiqueta="Nombres"
            obligatorio
            maxlength="100"
            :error="erroresEstudiante.nombres"
          />
          <BaseInput
            v-model="estudiante.apellidoPaterno"
            etiqueta="Apellido paterno"
            obligatorio
            maxlength="100"
            :error="erroresEstudiante.apellidoPaterno"
          />
          <BaseInput
            v-model="estudiante.apellidoMaterno"
            etiqueta="Apellido materno"
            maxlength="100"
            :error="erroresEstudiante.apellidoMaterno"
          />
          <CampoFecha
            v-model="estudiante.fechaNacimiento"
            etiqueta="Fecha de nacimiento"
            obligatorio
            :maximo="hoy"
            :error="erroresEstudiante.fechaNacimiento"
          />
          <CampoSeleccion
            v-model="estudiante.genero"
            etiqueta="Género"
            placeholder="Seleccione"
            :opciones="OPCIONES_GENERO"
          />
          <CampoSeleccion
            v-model="parentesco"
            etiqueta="Su parentesco con el estudiante"
            obligatorio
            placeholder="Seleccione"
            :opciones="OPCIONES_PARENTESCO"
            :error="erroresEstudiante.parentesco"
          />
          <CampoSeleccion
            v-model="gradoId"
            :etiqueta="`Grado al que postula (${opciones.anio})`"
            obligatorio
            placeholder="Seleccione el grado"
            :opciones="opciones.grados.map((g) => ({ valor: g.id, texto: g.nombre }))"
            :error="erroresEstudiante.gradoId"
          />
        </div>
      </TarjetaSeccion>

      <TarjetaSeccion
        :paso="2"
        titulo="Documentos del estudiante"
        descripcion="DNI, partida de nacimiento y certificado de estudios del colegio de procedencia, en PDF"
      >
        <CargaDocumentos v-model="documentos" />
        <p v-if="errorDocumentos" class="inscribir__error" role="alert">{{ errorDocumentos }}</p>
      </TarjetaSeccion>

      <FormularioFicha
        v-model="valores"
        v-model:certificado="certificado"
        :paso="3"
        :errores="erroresFicha"
      />

      <BaseAlerta v-if="intentoEnvio && hayErrores" tipo="error">
        Revise los campos marcados en rojo antes de enviar.
      </BaseAlerta>

      <div class="inscribir__acciones">
        <BaseBoton
          variante="cancelar"
          :deshabilitado="enviando"
          @click="router.push({ name: 'apoderado-matricula' })"
        >
          Cancelar
        </BaseBoton>
        <BaseBoton tipo="submit" :icono="Send" :cargando="enviando">
          Enviar solicitud de matrícula
        </BaseBoton>
      </div>
    </form>
  </section>
</template>

<style scoped>
.inscribir {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  max-width: var(--ancho-contenido-max);
}

.inscribir__volver {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  align-self: flex-start;
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-decoration: none;
  border-radius: var(--radio-xs);
}

.inscribir__volver:hover {
  text-decoration: underline;
}

.inscribir__volver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.inscribir__volver svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.inscribir__titulo {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.inscribir__periodo {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-pill);
}

.inscribir__subtitulo {
  color: var(--color-texto-secundario);
}

.inscribir__formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.inscribir__grilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-lg);
}

.inscribir__lista {
  padding-left: var(--espaciado-xl);
  margin-top: var(--espaciado-xs);
}

.inscribir__error {
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
}

.inscribir__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
}
</style>
