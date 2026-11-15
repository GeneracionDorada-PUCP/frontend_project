<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowRight, CalendarX, FileText, Plus, X } from '@lucide/vue';

import AppLayout from '@/shared/components/layout/AppLayout.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import { ESTADOS, type EstadoBadge } from '@/shared/components/data/estados';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { usePaginacion } from '@/shared/composables/usePaginacion';
import { useToast } from '@/shared/composables/useToast';
import { correo as reglaCorreo, obligatorio, validar } from '@/shared/utils/validadores';

const nombre = ref('');
const correo = ref('correo-invalido');
const contrasena = ref('');
const alertaVisible = ref(true);
const modalAbierto = ref(false);
const modalEnvioAbierto = ref(false);
const curso = ref<ValorSelect>(null);
const grado = ref<ValorSelect>(2);
const resultadoConfirmacion = ref('');
const paginaCorta = ref(1);
const {
  pagina: paginaLarga,
  total: totalLarga,
  tamanoPagina,
  elementosPagina,
} = usePaginacion(Array.from({ length: 47 }, (_, i) => i + 1));

const toast = useToast();
const confirmar = useConfirmar();

const errorCorreo = computed(() => validar(correo.value, obligatorio(), reglaCorreo()));
const estados = Object.keys(ESTADOS) as EstadoBadge[];

const cursos: OpcionSelect[] = [
  { valor: 1, etiqueta: 'Matemática' },
  { valor: 2, etiqueta: 'Comunicación' },
  { valor: 3, etiqueta: 'Historia (sin docente)', deshabilitado: true },
  { valor: 4, etiqueta: 'Ciencia y Tecnología' },
];

const grados: OpcionSelect[] = Array.from({ length: 12 }, (_, i) => ({
  valor: i + 1,
  etiqueta: `Grado ${i + 1}`,
}));

/** Abre el modal de envío con el loader grande, igual que al enviar la ficha de matrícula, y lo cierra solo. */
function handleSimularEnvio(): void {
  modalEnvioAbierto.value = true;
  window.setTimeout(() => {
    modalEnvioAbierto.value = false;
  }, 4000);
}

async function handleEliminar(): Promise<void> {
  const aceptado = await confirmar({
    titulo: 'Eliminar curso',
    mensaje: 'Se eliminará el curso y sus horarios. Esta acción no se puede deshacer.',
    textoConfirmar: 'Eliminar',
    peligro: true,
  });
  resultadoConfirmacion.value = aceptado ? 'Confirmó la eliminación' : 'Canceló';
}
</script>

<template>
  <AppLayout
    nombre-institucion="Colegio de Ejemplo"
    :roles="['DEMO']"
    usuario-nombre="Usuario de Prueba"
    usuario-rol="Rol de prueba"
    anio-escolar="2026"
  >
    <PageHeader
      titulo="Armado de horarios"
      subtitulo="Sección 3A · 2026"
      :migas="[
        { etiqueta: 'Inicio', destino: '/' },
        { etiqueta: 'Horarios', destino: '/' },
        { etiqueta: 'Armado' },
      ]"
    >
      <template #badge><BaseBadgeEstado estado="pendiente" etiqueta="Borrador" /></template>
      <template #acciones>
        <BaseBoton variante="secundario">Reabrir</BaseBoton>
        <BaseBoton>Aprobar</BaseBoton>
      </template>
    </PageHeader>

    <h2>Botones</h2>
    <div class="demo-fila">
      <BaseBoton :icono="Plus">Registrar entregable</BaseBoton>
      <BaseBoton :icono="ArrowRight" posicion-icono="derecha">Siguiente</BaseBoton>
      <BaseBoton variante="cancelar" :icono="X">Cancelar</BaseBoton>
      <BaseBoton variante="eliminar">Eliminar</BaseBoton>
      <BaseBoton deshabilitado>Deshabilitado</BaseBoton>
      <BaseBoton cargando>Guardando</BaseBoton>
      <BaseBoton variante="secundario" :icono="FileText">Ver comprobante</BaseBoton>
    </div>

    <h2>Campos</h2>
    <div class="demo-formulario">
      <BaseInput
        v-model="nombre"
        etiqueta="Nombre del entregable"
        obligatorio
        placeholder="Ej. Resolución de problemas con ecuaciones"
        ayuda="Máximo 100 caracteres"
      />
      <BaseInput
        v-model="correo"
        tipo="email"
        etiqueta="Correo (se valida al escribir)"
        obligatorio
        :error="errorCorreo"
      />
      <BaseInput
        v-model="contrasena"
        tipo="password"
        etiqueta="Contraseña"
        obligatorio
        autocomplete="current-password"
      />
      <BaseInput etiqueta="Campo deshabilitado" deshabilitado model-value="No editable" />
    </div>

    <h2>Listas desplegables</h2>
    <div class="demo-formulario">
      <BaseSelect
        v-model="curso"
        :opciones="cursos"
        etiqueta="Curso"
        obligatorio
        placeholder="Seleccione un curso"
        ayuda="Las opciones sin docente no se pueden elegir"
      />
      <BaseSelect
        v-model="grado"
        :opciones="grados"
        etiqueta="Grado (con buscador, más de 8 opciones)"
      />
      <BaseSelect :opciones="cursos" etiqueta="Con error" error="Seleccione un curso" />
      <BaseSelect :opciones="cursos" etiqueta="Deshabilitado" deshabilitado />
    </div>

    <h2>Estados</h2>
    <div class="demo-fila">
      <BaseBadgeEstado v-for="estado in estados" :key="estado" :estado="estado" />
    </div>

    <h2>Alertas</h2>
    <div class="demo-formulario">
      <BaseAlerta tipo="exito" titulo="El entregable se registró correctamente">
        Se programó ENT-016: Resolución de problemas con ecuaciones para el 15/09/2026.
      </BaseAlerta>
      <BaseAlerta tipo="info"> El registro del estudiante no equivale a una matrícula. </BaseAlerta>
      <BaseAlerta tipo="advertencia" titulo="No se puede asignar el horario">
        El docente ya tiene una clase en el horario seleccionado.
      </BaseAlerta>
      <BaseAlerta v-if="alertaVisible" tipo="error" cerrable @cerrar="alertaVisible = false">
        No se pudo registrar el pago. Intente nuevamente.
      </BaseAlerta>
    </div>

    <h2>Avisos (toast)</h2>
    <div class="demo-fila">
      <BaseBoton variante="secundario" @click="toast.exito('Horario guardado correctamente')">
        Éxito
      </BaseBoton>
      <BaseBoton variante="secundario" @click="toast.info('El horario sigue en borrador')">
        Info
      </BaseBoton>
      <BaseBoton
        variante="secundario"
        @click="toast.advertencia('El docente ya tiene una clase en esa franja')"
      >
        Advertencia
      </BaseBoton>
      <BaseBoton
        variante="secundario"
        @click="toast.error('No se pudo guardar. Intente de nuevo.')"
      >
        Error
      </BaseBoton>
    </div>

    <h2>Ventanas</h2>
    <div class="demo-fila">
      <BaseBoton variante="secundario" @click="modalAbierto = true">Abrir modal</BaseBoton>
      <BaseBoton variante="eliminar" @click="handleEliminar">Eliminar con confirmación</BaseBoton>
      <span v-if="resultadoConfirmacion">{{ resultadoConfirmacion }}</span>
    </div>

    <BaseModal v-model="modalAbierto" titulo="Editar clase">
      <div class="demo-formulario">
        <BaseSelect v-model="curso" :opciones="cursos" etiqueta="Curso" />
        <BaseInput etiqueta="Observación" />
      </div>
      <template #pie>
        <BaseBoton variante="cancelar" @click="modalAbierto = false">Cancelar</BaseBoton>
        <BaseBoton @click="modalAbierto = false">Guardar</BaseBoton>
      </template>
    </BaseModal>

    <h2>Estado vacío</h2>
    <BaseEstadoVacio
      :icono="CalendarX"
      mensaje="Esta sección aún no tiene un horario armado."
      texto-accion="Armar horario"
    />

    <h2>Carga (BaseLoader)</h2>
    <h3>
      Normal: tarjeta con el ícono y el texto debajo. Es la carga estándar de una pantalla o de una
      zona
    </h3>
    <div class="demo-fila demo-fila--columna">
      <BaseLoader />
      <BaseLoader texto="Cargando la ficha..." />
    </div>
    <h3>
      Grande: columna con ícono grande, sin cuadro. Se usa dentro de un modal y dentro de una
      tarjeta
    </h3>
    <div class="demo-caja">
      <BaseLoader tamano="grande" texto="Enviando ficha de datos..." />
    </div>
    <div class="demo-fila demo-fila--arriba">
      <BaseBoton variante="secundario" @click="handleSimularEnvio">
        Simular envío (modal con carga)
      </BaseBoton>
      <span
        >Abre el modal como al enviar la ficha de matrícula y se cierra solo a los 4 segundos.</span
      >
    </div>
    <BaseModal v-model="modalEnvioAbierto" persistente rol="alertdialog">
      <div class="demo-modal-carga">
        <BaseLoader tamano="grande" texto="Enviando ficha de datos..." />
      </div>
    </BaseModal>

    <h2>Paginación (BasePaginacion)</h2>
    <h3>
      Con muchas páginas: la lista se pagina en el cliente con usePaginacion y se puede pulsar
    </h3>
    <ul class="demo-lista">
      <li v-for="fila in elementosPagina" :key="fila">Estudiante {{ fila }}</li>
    </ul>
    <div class="demo-caja demo-caja--ancha">
      <BasePaginacion
        v-model:pagina="paginaLarga"
        :total="totalLarga"
        :tamano-pagina="tamanoPagina"
        etiqueta="Paginación de estudiantes"
      />
    </div>
    <h3>Con pocas filas, con la etiqueta corta que usa Horarios: «secciones»</h3>
    <div class="demo-caja demo-caja--ancha">
      <BasePaginacion v-model:pagina="paginaCorta" :total="8" etiqueta="secciones" />
    </div>
    <h3>Sin resultados</h3>
    <div class="demo-caja demo-caja--ancha">
      <BasePaginacion :pagina="1" :total="0" etiqueta="secciones" />
    </div>
  </AppLayout>
</template>

<style scoped>
h2 {
  margin: var(--espacio-xxl) 0 var(--espacio-lg);
  font-size: var(--texto-seccion);
}

h3 {
  margin: var(--espacio-lg) 0 var(--espacio-sm);
  font-size: var(--texto-normal);
  font-weight: 500;
  color: var(--color-texto-secundario);
}

.demo-fila--columna {
  flex-direction: column;
  align-items: stretch;
  gap: var(--espacio-sm);
}

.demo-fila--arriba {
  margin-top: var(--espacio-lg);
}

.demo-modal-carga {
  padding: var(--espacio-lg) 0;
}

.demo-lista {
  padding: 0;
  margin: 0 0 var(--espacio-sm);
  list-style: none;
  color: var(--color-texto-secundario);
}

.demo-caja {
  max-width: 527px;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}

.demo-caja--ancha {
  max-width: none;
}

.demo-fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: center;
}

.demo-formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  max-width: 527px;
}
</style>
