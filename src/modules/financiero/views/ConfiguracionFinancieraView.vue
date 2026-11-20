<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  FolderLock,
  Plus,
  RefreshCw,
} from '@lucide/vue';
import { isAxiosError } from 'axios';

import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';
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
      <button type="button" class="boton-reintentar" @click="cargarAnios">Reintentar</button>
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
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
  color: #1e293b;
}

/* Encabezado */
.vista-anios-escolares__encabezado {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 28px;
}

.vista-anios-escolares__titulo {
  margin: 0 0 6px;
  font-size: 28px;
  font-weight: 700;
  color: #0f172a;
}

.vista-anios-escolares__subtitulo {
  margin: 0;
  font-size: 14.5px;
  color: #64748b;
  line-height: 1.5;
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
  gap: 8px;
  padding: 11px 22px;
  background-color: #2563eb;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);
}

.boton-crear-anio:hover:not(:disabled) {
  background-color: #1d4ed8;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(37, 99, 235, 0.25);
}

.boton-crear-anio:disabled {
  background-color: #cbd5e1;
  color: #64748b;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

.boton-crear-anio--grande {
  padding: 13px 26px;
  font-size: 15px;
}

.icono-boton {
  width: 18px;
  height: 18px;
}

/* Tooltip rojo al pasar el mouse sobre el botón deshabilitado */
.tooltip-aviso-rojo {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 50;
  width: 320px;
  padding: 10px 14px;
  background-color: #fef2f2;
  border: 1px solid #f87171;
  border-radius: 6px;
  color: #b91c1c;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.1);
  text-align: left;
  pointer-events: none;
  animation: aparecerTooltip 0.15s ease-out;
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
  gap: 12px;
  padding: 14px 20px;
  border-radius: 8px;
  margin-bottom: 24px;
  font-size: 14px;
}

.alerta-global--exito {
  background-color: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.alerta-global--error {
  background-color: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.alerta-global__cerrar {
  background: none;
  border: none;
  font-size: 20px;
  line-height: 1;
  color: inherit;
  cursor: pointer;
  padding: 0 4px;
}

/* Estado de pantalla: Carga y error */
.estado-pantalla {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 60px 20px;
  text-align: center;
  color: #64748b;
  font-size: 15px;
}

.estado-pantalla--error {
  color: #b91c1c;
}

.icono-carga,
.icono-estado {
  width: 32px;
  height: 32px;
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
  margin-top: 8px;
  padding: 8px 18px;
  background-color: #2563eb;
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 13.5px;
  cursor: pointer;
}

/* Caja de estado vacío */
.caja-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 60px 24px;
  background: white;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  margin-bottom: 28px;
}

.caja-vacio__icono {
  width: 48px;
  height: 48px;
  color: #94a3b8;
  margin-bottom: 16px;
}

.caja-vacio__titulo {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}

.caja-vacio__descripcion {
  margin: 0 0 24px;
  max-width: 480px;
  font-size: 14px;
  color: #64748b;
  line-height: 1.5;
}

/* Sección de desplegable de años cerrados */
.seccion-desplegable-cerrados {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 32px;
  margin-bottom: 24px;
}

.boton-alternar-cerrados {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 24px;
  background-color: white;
  border: 1px solid #cbd5e1;
  border-radius: 9999px;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  transition: all 0.2s ease;
}

.boton-alternar-cerrados:hover {
  background-color: #f8fafc;
  border-color: #94a3b8;
  color: #1e293b;
}

.panel-anios-cerrados {
  width: 100%;
  margin-top: 24px;
}

.selector-anio-cerrado-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.label-selector-cerrado {
  font-size: 14px;
  font-weight: 600;
  color: #475569;
}

.select-anio-cerrado {
  min-height: 40px;
  padding: 8px 16px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background-color: white;
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
  cursor: pointer;
}

.select-anio-cerrado:focus {
  outline: 2px solid #93c5fd;
}
</style>
