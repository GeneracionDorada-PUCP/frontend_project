<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  AlertCircle,
  Calendar,
  FolderLock,
  Plus,
  RefreshCw,
} from '@lucide/vue';
import { isAxiosError } from 'axios';

import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import ModalCrearAnioEscolar from '../components/ModalCrearAnioEscolar.vue';
import TarjetaAnioEscolar from '../components/TarjetaAnioEscolar.vue';
import { configuracionFinancieraService } from '../services/configuracionFinancieraService';
import type { AnioEscolarDetallado } from '../types/ConfiguracionFinanciera';

const cargando = ref(false);
const errorCarga = ref('');
const mensajeGlobalExito = ref('');
const mensajeGlobalError = ref('');

const aniosEscolares = ref<AnioEscolarDetallado[]>([]);

// Modales
const modalCrearAbierto = ref(false);
const modalConfirmarPonerEnCurso = ref(false);
const modalConfirmarCerrar = ref(false);
const anioTransicion = ref<AnioEscolarDetallado | null>(null);
const procesandoTransicion = ref(false);

// Desplegable de años cerrados
const mostrarAñosCerrados = ref(false);
const idAnioCerradoSeleccionado = ref('');

// Hover tooltip para botón deshabilitado
const hoverBotonCabecera = ref(false);
const hoverBotonVacio = ref(false);

async function cargarAnios(): Promise<void> {
  cargando.value = true;
  errorCarga.value = '';

  try {
    const lista = await configuracionFinancieraService.listarAniosEscolaresCompletos();
    // Ordenar descendente por año
    aniosEscolares.value = [...lista].sort((a, b) => b.anio - a.anio);

    // Si hay años cerrados y ninguno seleccionado, seleccionar el más reciente
    const cerrados = aniosEscolares.value.filter((a) => a.activo === 'CERRADO');
    if (cerrados.length > 0 && (!idAnioCerradoSeleccionado.value || !cerrados.some(c => c.id === idAnioCerradoSeleccionado.value))) {
      idAnioCerradoSeleccionado.value = cerrados[0]!.id;
    }
  } catch (err: unknown) {
    let mensaje = 'No se pudieron cargar los años escolares.';
    if (isAxiosError(err)) {
      const resp = err.response?.data as { message?: string | string[] } | undefined;
      if (Array.isArray(resp?.message)) {
        mensaje = resp.message.join(' ');
      } else if (typeof resp?.message === 'string') {
        mensaje = resp.message;
      }
    }
    errorCarga.value = mensaje;
  } finally {
    cargando.value = false;
  }
}

onMounted(() => {
  void cargarAnios();
});

// Clasificación de años
const anioPorAbrir = computed(() => {
  return aniosEscolares.value.find((a) => a.activo === 'POR_ABRIR') ?? null;
});

const anioActivo = computed(() => {
  return aniosEscolares.value.find((a) => a.activo === 'ACTIVO') ?? null;
});

const aniosCerrados = computed(() => {
  return aniosEscolares.value.filter((a) => a.activo === 'CERRADO');
});

const anioCerradoSeleccionado = computed(() => {
  return aniosCerrados.value.find((a) => a.id === idAnioCerradoSeleccionado.value) ?? null;
});

// Años en visualización principal (Caso 3, Caso 4 y Activo solo)
const aniosPrincipales = computed<AnioEscolarDetallado[]>(() => {
  const lista: AnioEscolarDetallado[] = [];
  // Requerimiento Caso 4: siempre primero arriba el año POR_ABRIR y debajo el año ACTIVO
  if (anioPorAbrir.value) {
    lista.push(anioPorAbrir.value);
  }
  if (anioActivo.value) {
    lista.push(anioActivo.value);
  }
  return lista;
});

// Lógica de deshabilitación del botón "+ Crear nuevo año escolar"
const botonCrearDeshabilitado = computed(() => {
  return anioPorAbrir.value !== null;
});

const mensajeBloqueoBotonCrear = computed(() => {
  if (anioPorAbrir.value && !anioActivo.value) {
    return 'Ya existe un año pendiente por abrir. Debes iniciarlo (ponerlo en curso) antes de poder registrar uno nuevo.';
  }
  if (anioPorAbrir.value && anioActivo.value) {
    return 'Ya tienes un año en curso y otro pendiente por abrir. Para crear un nuevo año, primero debes cerrar el año en curso e iniciar el que está por abrir.';
  }
  return '';
});

// Sugerencia para el siguiente año
const anioSugerido = computed(() => {
  if (aniosEscolares.value.length > 0) {
    const maxAnio = Math.max(...aniosEscolares.value.map((a) => a.anio));
    return maxAnio + 1;
  }
  return new Date().getFullYear();
});

function abrirModalCrear(): void {
  if (botonCrearDeshabilitado.value) {return;}
  modalCrearAbierto.value = true;
}

function handleAnioCreado(): void {
  mensajeGlobalExito.value = 'El nuevo año escolar se ha creado exitosamente en estado POR ABRIR.';
  mensajeGlobalError.value = '';
  void cargarAnios();
}

function handleAnioGuardado(actualizado: AnioEscolarDetallado): void {
  mensajeGlobalExito.value = `Los cambios para el año escolar ${actualizado.anio} se guardaron correctamente.`;
  mensajeGlobalError.value = '';
  void cargarAnios();
}

// Transición a ACTIVO
function solicitarPonerEnCurso(anio: AnioEscolarDetallado): void {
  anioTransicion.value = anio;
  modalConfirmarPonerEnCurso.value = true;
}

async function confirmarPonerEnCurso(): Promise<void> {
  if (!anioTransicion.value) {return;}
  procesandoTransicion.value = true;
  mensajeGlobalExito.value = '';
  mensajeGlobalError.value = '';

  try {
    await configuracionFinancieraService.cambiarEstadoAnioEscolar(anioTransicion.value.id, {
      estado: 'ACTIVO',
    });
    mensajeGlobalExito.value = `El año escolar ${anioTransicion.value.anio} ahora se encuentra EN CURSO.`;
    void cargarAnios();
  } catch (err: unknown) {
    let mensaje = 'No se pudo poner el año escolar en curso.';
    if (isAxiosError(err)) {
      const resp = err.response?.data as { message?: string | string[] } | undefined;
      if (Array.isArray(resp?.message)) {
        mensaje = resp.message.join(' ');
      } else if (typeof resp?.message === 'string') {
        mensaje = resp.message;
      }
    }
    mensajeGlobalError.value = mensaje;
  } finally {
    procesandoTransicion.value = false;
    modalConfirmarPonerEnCurso.value = false;
    anioTransicion.value = null;
  }
}

// Transición a CERRADO
function solicitarCerrar(anio: AnioEscolarDetallado): void {
  anioTransicion.value = anio;
  modalConfirmarCerrar.value = true;
}

async function confirmarCerrar(): Promise<void> {
  if (!anioTransicion.value) {return;}
  procesandoTransicion.value = true;
  mensajeGlobalExito.value = '';
  mensajeGlobalError.value = '';

  try {
    await configuracionFinancieraService.cambiarEstadoAnioEscolar(anioTransicion.value.id, {
      estado: 'CERRADO',
    });
    mensajeGlobalExito.value = `El año escolar ${anioTransicion.value.anio} ha sido CERRADO. Su información pasa a solo lectura.`;
    void cargarAnios();
  } catch (err: unknown) {
    let mensaje = 'No se pudo cerrar el año escolar.';
    if (isAxiosError(err)) {
      const resp = err.response?.data as { message?: string | string[] } | undefined;
      if (Array.isArray(resp?.message)) {
        mensaje = resp.message.join(' ');
      } else if (typeof resp?.message === 'string') {
        mensaje = resp.message;
      }
    }
    mensajeGlobalError.value = mensaje;
  } finally {
    procesandoTransicion.value = false;
    modalConfirmarCerrar.value = false;
    anioTransicion.value = null;
  }
}
</script>

<template>
  <section class="vista-anios-escolares">
    <!-- Encabezado de la página -->
    <header class="vista-anios-escolares__encabezado">
      <div class="vista-anios-escolares__titulos">
        <h1 class="vista-anios-escolares__titulo">Configuración de años escolares</h1>
        <p class="vista-anios-escolares__subtitulo">
          Gestiona los periodos lectivos, fechas institucionales y la configuración financiera de cada año escolar.
        </p>
      </div>

      <!-- Botón "+ Crear nuevo año escolar" en cabecera con contenedor hover -->
      <div
        class="contenedor-boton-crear"
        @mouseenter="hoverBotonCabecera = true"
        @mouseleave="hoverBotonCabecera = false"
      >
        <button
          type="button"
          class="boton-crear-anio"
          :disabled="botonCrearDeshabilitado"
          aria-describedby="tooltip-crear-cabecera"
          @click="abrirModalCrear"
        >
          <Plus class="icono-boton" aria-hidden="true" />
          <span>Crear nuevo año escolar</span>
        </button>

        <!-- Tooltip/Mensaje en texto rojo al pasar el mouse sobre el botón deshabilitado -->
        <div
          v-if="botonCrearDeshabilitado && hoverBotonCabecera"
          id="tooltip-crear-cabecera"
          class="tooltip-aviso-rojo"
          role="tooltip"
        >
          {{ mensajeBloqueoBotonCrear }}
        </div>
      </div>
    </header>

    <!-- Alertas globales -->
    <div v-if="mensajeGlobalExito" class="alerta-global alerta-global--exito" role="status">
      <span>{{ mensajeGlobalExito }}</span>
      <button type="button" class="alerta-global__cerrar" @click="mensajeGlobalExito = ''">
        &times;
      </button>
    </div>

    <div v-if="mensajeGlobalError" class="alerta-global alerta-global--error" role="alert">
      <span>{{ mensajeGlobalError }}</span>
      <button type="button" class="alerta-global__cerrar" @click="mensajeGlobalError = ''">
        &times;
      </button>
    </div>

    <!-- Indicador de carga -->
    <div v-if="cargando" class="estado-pantalla">
      <RefreshCw class="icono-carga girando" aria-hidden="true" />
      <p>Cargando información de años escolares...</p>
    </div>

    <!-- Error al cargar -->
    <div v-else-if="errorCarga" class="estado-pantalla estado-pantalla--error">
      <AlertCircle class="icono-estado" aria-hidden="true" />
      <p>{{ errorCarga }}</p>
      <BaseBoton
        variante="secundario"
        class="boton-reintentar"
        @click="cargarAnios"
      >
        Reintentar
      </BaseBoton>
    </div>

    <!-- Contenido principal según los 4 escenarios -->
    <div v-else class="vista-anios-escolares__contenido">
      <!-- CASO 1: 0 años registrados -->
      <div v-if="aniosEscolares.length === 0" class="caja-vacio">
        <Calendar class="caja-vacio__icono" aria-hidden="true" />
        <h2 class="caja-vacio__titulo">No hay años escolares registrados</h2>
        <p class="caja-vacio__descripcion">
          Comienza creando el primer año lectivo institucional para configurar su cronograma y montos.
        </p>

        <div
          class="contenedor-boton-crear"
          @mouseenter="hoverBotonVacio = true"
          @mouseleave="hoverBotonVacio = false"
        >
          <button
            type="button"
            class="boton-crear-anio boton-crear-anio--grande"
            :disabled="botonCrearDeshabilitado"
            @click="abrirModalCrear"
          >
            <Plus class="icono-boton" aria-hidden="true" />
            <span>Crear nuevo año escolar</span>
          </button>
        </div>
      </div>

      <!-- CASO 2: Solo años CERRADO (sin años por abrir ni en curso) -->
      <div
        v-else-if="!anioPorAbrir && !anioActivo && aniosCerrados.length > 0"
        class="seccion-solo-cerrados"
      >
        <div class="caja-vacio">
          <FolderLock class="caja-vacio__icono" aria-hidden="true" />
          <h2 class="caja-vacio__titulo">No hay años escolares en curso o por abrir</h2>
          <p class="caja-vacio__descripcion">
            Todos los años escolares anteriores han sido cerrados. Crea un nuevo año escolar para iniciar el periodo lectivo.
          </p>

          <div
            class="contenedor-boton-crear"
            @mouseenter="hoverBotonVacio = true"
            @mouseleave="hoverBotonVacio = false"
          >
            <button
              type="button"
              class="boton-crear-anio boton-crear-anio--grande"
              :disabled="botonCrearDeshabilitado"
              @click="abrirModalCrear"
            >
              <Plus class="icono-boton" aria-hidden="true" />
              <span>Crear nuevo año escolar</span>
            </button>
          </div>
        </div>

        <!-- Botón desplegable de años cerrados -->
        <div class="seccion-desplegable-cerrados">
          <button
            type="button"
            class="boton-alternar-cerrados"
            @click="mostrarAñosCerrados = !mostrarAñosCerrados"
          >
            <span>
              {{
                mostrarAñosCerrados
                  ? 'Ocultar años escolares cerrados ↑'
                  : `Ver años escolares cerrados (${aniosCerrados.length}) ↓`
              }}
            </span>
          </button>

          <!-- Vista expandida de año cerrado seleccionado -->
          <div v-if="mostrarAñosCerrados" class="panel-anios-cerrados">
            <div class="selector-anio-cerrado-wrapper">
              <label for="select-anio-cerrado" class="label-selector-cerrado">
                Selecciona el año escolar cerrado para ver su configuración:
              </label>
              <select
                id="select-anio-cerrado"
                v-model="idAnioCerradoSeleccionado"
                class="select-anio-cerrado"
              >
                <option v-for="c in aniosCerrados" :key="c.id" :value="c.id">
                  Año {{ c.anio }} (CERRADO)
                </option>
              </select>
            </div>

            <TarjetaAnioEscolar
              v-if="anioCerradoSeleccionado"
              :anio-escolar="anioCerradoSeleccionado"
              :solo-lectura="true"
              :inicialmente-abierta="true"
            />
          </div>
        </div>
      </div>

      <!-- CASO 3 y 4 (y caso solo Activo): Hay años principales (POR_ABRIR y/o ACTIVO) -->
      <div v-else class="seccion-anios-principales">
        <!-- Tarjetas principales: POR_ABRIR siempre arriba de ACTIVO según Requerimiento 4 -->
        <TarjetaAnioEscolar
          v-for="item in aniosPrincipales"
          :key="item.id"
          :anio-escolar="item"
          :hay-activo="anioActivo !== null"
          :inicialmente-abierta="item.activo === 'POR_ABRIR'"
          @guardado="handleAnioGuardado"
          @solicitar-poner-en-curso="solicitarPonerEnCurso"
          @solicitar-cerrar="solicitarCerrar"
        />

        <!-- Desplegable de años cerrados al final si existen -->
        <div v-if="aniosCerrados.length > 0" class="seccion-desplegable-cerrados">
          <button
            type="button"
            class="boton-alternar-cerrados"
            @click="mostrarAñosCerrados = !mostrarAñosCerrados"
          >
            <span>
              {{
                mostrarAñosCerrados
                  ? 'Ocultar años escolares cerrados ↑'
                  : `Ver años escolares cerrados (${aniosCerrados.length}) ↓`
              }}
            </span>
          </button>

          <div v-if="mostrarAñosCerrados" class="panel-anios-cerrados">
            <div class="selector-anio-cerrado-wrapper">
              <label for="select-anio-cerrado-general" class="label-selector-cerrado">
                Selecciona el año escolar cerrado para consultar su histórico:
              </label>
              <select
                id="select-anio-cerrado-general"
                v-model="idAnioCerradoSeleccionado"
                class="select-anio-cerrado"
              >
                <option v-for="c in aniosCerrados" :key="c.id" :value="c.id">
                  Año {{ c.anio }} (CERRADO)
                </option>
              </select>
            </div>

            <TarjetaAnioEscolar
              v-if="anioCerradoSeleccionado"
              :anio-escolar="anioCerradoSeleccionado"
              :solo-lectura="true"
              :inicialmente-abierta="true"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Modal para crear nuevo año escolar -->
    <ModalCrearAnioEscolar
      v-model:abierto="modalCrearAbierto"
      :anio-sugerido="anioSugerido"
      @creado="handleAnioCreado"
    />

    <!-- Modal de confirmación: Poner en curso -->
    <BaseModalConfirmacion
      v-model="modalConfirmarPonerEnCurso"
      titulo="Poner año escolar en curso"
      :mensaje="`¿Deseas poner en curso el año escolar ${anioTransicion?.anio}? Este año pasará a ser el año institucional activo.`"
      texto-confirmar="Poner año en curso"
      texto-cancelar="Cancelar"
      @confirmar="confirmarPonerEnCurso"
    />

    <!-- Modal de confirmación: Cerrar año -->
    <BaseModalConfirmacion
      v-model="modalConfirmarCerrar"
      titulo="Cerrar año escolar"
      :mensaje="`¿Estás seguro de cerrar el año escolar ${anioTransicion?.anio}? Esta acción marcará el año lectivo como concluido y su configuración pasará a solo lectura permanente.`"
      texto-confirmar="Cerrar año escolar"
      texto-cancelar="Cancelar"
      :peligro="true"
      @confirmar="confirmarCerrar"
    />
  </section>
</template>

<style scoped>
.vista-anios-escolares {
  padding: var(--espaciado-2xl);
  max-width: var(--ancho-contenido-max);
  margin: 0 auto;
  color: var(--color-texto);
}

/* Encabezado */
.vista-anios-escolares__encabezado {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--espaciado-xl);
  margin-bottom: var(--espaciado-2xl);
}

.vista-anios-escolares__titulo {
  margin: 0 0 var(--espaciado-xs);
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.vista-anios-escolares__subtitulo {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  line-height: var(--interlineado-base);
}

/* Contenedor del botón con tooltip hover */
.contenedor-boton-crear {
  position: relative;
  display: inline-flex;
  flex-direction: column;
}

.boton-crear-anio {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-sm);
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-xl);
  background-color: var(--color-primario);
  color: var(--color-texto-inverso);
  border: none;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  cursor: pointer;
  transition: background-color var(--transicion-hover) ease;
  box-shadow: var(--sombra-sm);
}

.boton-crear-anio:hover:not(:disabled) {
  background-color: var(--color-secundario);
}

.boton-crear-anio:disabled {
  background-color: var(--color-deshabilitado-fondo);
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  box-shadow: none;
}

.boton-crear-anio--grande {
  padding: var(--espaciado-md) var(--espaciado-2xl);
  font-size: var(--fuente-cuerpo);
}

.icono-boton {
  width: var(--icono-md);
  height: var(--icono-md);
}

/* Tooltip rojo al pasar el mouse sobre el botón deshabilitado */
.tooltip-aviso-rojo {
  position: absolute;
  top: calc(100% + var(--espaciado-sm));
  right: 0;
  z-index: var(--capa-dropdown);
  width: 320px;
  padding: var(--espaciado-sm) var(--espaciado-md);
  background-color: var(--color-error-10);
  border: 1px solid var(--color-error-35);
  border-radius: var(--radio-sm);
  color: var(--color-error);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  line-height: var(--interlineado-base);
  box-shadow: var(--sombra-md);
  text-align: left;
  pointer-events: none;
  animation: aparecerTooltip var(--transicion-hover) ease-out;
}

@keyframes aparecerTooltip {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Alertas globales */
.alerta-global {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-md);
  padding: var(--espaciado-md) var(--espaciado-xl);
  border-radius: var(--radio-md);
  margin-bottom: var(--espaciado-2xl);
  font-size: var(--fuente-secundario);
}

.alerta-global--exito {
  background-color: var(--color-exito-10);
  border: 1px solid var(--color-exito-35);
  border-left: 4px solid var(--color-exito);
  color: var(--color-exito);
}

.alerta-global--error {
  background-color: var(--color-error-10);
  border: 1px solid var(--color-error-35);
  border-left: 4px solid var(--color-error);
  color: var(--color-error);
}

.alerta-global__cerrar {
  background: none;
  border: none;
  font-size: var(--fuente-titulo-3);
  line-height: 1;
  color: inherit;
  cursor: pointer;
  padding: 0 var(--espaciado-xs);
}

/* Estado de pantalla: Carga y error */
.estado-pantalla {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--espaciado-md);
  padding: var(--espaciado-5xl) var(--espaciado-xl);
  text-align: center;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-cuerpo);
}

.estado-pantalla--error {
  color: var(--color-error);
}

.icono-carga,
.icono-estado {
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
}

.girando {
  animation: giro 1s linear infinite;
}

@keyframes giro {
  to {
    transform: rotate(360deg);
  }
}

.boton-reintentar {
  margin-top: var(--espaciado-sm);
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-lg);
  background-color: var(--color-primario);
  color: var(--color-texto-inverso);
  border: none;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  cursor: pointer;
}

/* Caja de estado vacío */
.caja-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: var(--espaciado-5xl) var(--espaciado-2xl);
  background: var(--color-superficie);
  border: 1px dashed var(--color-borde-campo);
  border-radius: var(--radio-md);
  margin-bottom: var(--espaciado-2xl);
}

.caja-vacio__icono {
  width: var(--espaciado-5xl);
  height: var(--espaciado-5xl);
  color: var(--color-deshabilitado-texto);
  margin-bottom: var(--espaciado-lg);
}

.caja-vacio__titulo {
  margin: 0 0 var(--espaciado-sm);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.caja-vacio__descripcion {
  margin: 0 0 var(--espaciado-2xl);
  max-width: 480px;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  line-height: var(--interlineado-base);
}

/* Sección de desplegable de años cerrados */
.seccion-desplegable-cerrados {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: var(--espaciado-3xl);
  margin-bottom: var(--espaciado-2xl);
}

.boton-alternar-cerrados {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-sm);
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-pill);
  color: var(--color-icono-utilitario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  cursor: pointer;
  box-shadow: var(--sombra-sm);
  transition: all var(--transicion-hover) ease;
}

.boton-alternar-cerrados:hover {
  background-color: var(--color-fondo);
  border-color: var(--color-primario);
  color: var(--color-texto);
}

.panel-anios-cerrados {
  width: 100%;
  margin-top: var(--espaciado-2xl);
}

.selector-anio-cerrado-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--espaciado-md);
  margin-bottom: var(--espaciado-xl);
  flex-wrap: wrap;
}

.label-selector-cerrado {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-icono-utilitario);
}

.select-anio-cerrado {
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-lg);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  background-color: var(--color-superficie);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  cursor: pointer;
}

.select-anio-cerrado:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}
</style>
