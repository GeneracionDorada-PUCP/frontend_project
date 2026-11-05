<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  CreditCard,
  Eye,
  FilePenLine,
  Receipt,
  RefreshCw,
  School,
  Search,
  UserPlus, // <-- Agregar UserPlus de lucide
} from '@lucide/vue';

// Agregar la importación del componente BaseBoton
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import { matriculaService } from '@/modules/matricula/services/matriculaService';
import { useMatriculaStore } from '@/modules/matricula/stores/matriculaStore';
import type {
  EstadoProceso,
  FilaProceso,
  ListadoProceso,
  ResumenProceso,
} from '@/modules/matricula/types/Matricula';
import {
  ETIQUETA_ESTADO_PROCESO,
  ETIQUETA_TIPO_SOLICITUD,
  formatearFechaHora,
  iniciales,
  nombreCompleto,
  tiempoRelativo,
} from '@/modules/matricula/utils/formato';

const router = useRouter();
const store = useMatriculaStore();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

/** Fichas pendientes que se muestran antes de "Ver todos". */
const PENDIENTES_VISIBLES = 3;
const TAMANO_PAGINA = 5;

const resumen = ref<ResumenProceso | null>(null);
const pendientes = ref<FilaProceso[]>([]);
const listado = ref<ListadoProceso | null>(null);
const grados = ref<OpcionSeleccion[]>([]);
const verTodosPendientes = ref(false);
const gradoPendientes = ref('');
const buscar = ref('');
const gradoListado = ref('');
const estadoListado = ref<EstadoProceso | ''>('');
const pagina = ref(1);
const cargando = ref(true);
const cargandoListado = ref(false);

const anioId = computed(() => store.anioSeleccionadoId ?? undefined);

const OPCIONES_ESTADO: OpcionSeleccion[] = [
  { valor: '', texto: 'Todos los estados' },
  ...(Object.entries(ETIQUETA_ESTADO_PROCESO) as [EstadoProceso, string][])
    .filter(([valor]) => valor !== 'ANULADA')
    .map(([valor, texto]) => ({ valor, texto })),
];

const opcionesAnio = computed<OpcionSeleccion[]>(() =>
  store.anios.map((a) => ({ valor: a.anioEscolarId, texto: `Periodo ${a.anio}` })),
);

const pendientesVisibles = computed(() =>
  verTodosPendientes.value ? pendientes.value : pendientes.value.slice(0, PENDIENTES_VISIBLES),
);

const totalPaginas = computed(() =>
  listado.value ? Math.max(Math.ceil(listado.value.total / listado.value.tamanoPagina), 1) : 1,
);

const paginasVisibles = computed<(number | '…')[]>(() => {
  const total = totalPaginas.value;
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const actual = pagina.value;
  const paginas = new Set([1, 2, actual - 1, actual, actual + 1, total]);
  const ordenadas = [...paginas].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const resultado: (number | '…')[] = [];
  ordenadas.forEach((p, i) => {
    if (i > 0 && p - (ordenadas[i - 1] ?? p) > 1) {
      resultado.push('…');
    }
    resultado.push(p);
  });
  return resultado;
});

const rango = computed(() => {
  if (!listado.value || listado.value.total === 0) {
    return '0';
  }
  const inicio = (listado.value.pagina - 1) * listado.value.tamanoPagina + 1;
  const fin = Math.min(inicio + listado.value.tamanoPagina - 1, listado.value.total);
  return `${inicio} - ${fin}`;
});

async function cargarGrados(): Promise<void> {
  if (!anioId.value) {
    return;
  }
  const secciones = await matriculaService.listarSeccionesConVacantes(anioId.value);
  const unicos = new Map(secciones.map((s) => [s.gradoId, s.gradoNombre]));
  grados.value = [...unicos].map(([valor, texto]) => ({ valor, texto }));
}

async function cargarPendientes(): Promise<void> {
  pendientes.value = await matriculaService.listarPendientes(anioId.value, gradoPendientes.value);
}

async function cargarListado(): Promise<void> {
  cargandoListado.value = true;
  try {
    listado.value = await matriculaService.listarProceso({
      anioEscolarId: anioId.value,
      buscar: buscar.value,
      gradoId: gradoListado.value,
      estado: estadoListado.value,
      pagina: pagina.value,
      tamanoPagina: TAMANO_PAGINA,
    });
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargandoListado.value = false;
  }
}

async function cargarTodo(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    await store.cargarAnios();
    resumen.value = await matriculaService.obtenerResumen(anioId.value);
    if (!store.anioSeleccionadoId) {
      store.seleccionarAnio(resumen.value.anioEscolarId);
    }
    await Promise.all([cargarGrados(), cargarPendientes(), cargarListado()]);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

watch(
  () => store.anioSeleccionadoId,
  (nuevo, anterior) => {
    if (anterior && nuevo !== anterior) {
      pagina.value = 1;
      cargarTodo();
    }
  },
);
watch(gradoPendientes, () => cargarPendientes().catch(manejarError));
watch([gradoListado, estadoListado], () => {
  pagina.value = 1;
  cargarListado();
});

let temporizador: ReturnType<typeof setTimeout> | undefined;
watch(buscar, () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    pagina.value = 1;
    cargarListado();
  }, 300);
});

function irAPagina(nueva: number): void {
  if (nueva < 1 || nueva > totalPaginas.value || nueva === pagina.value) {
    return;
  }
  pagina.value = nueva;
  cargarListado();
}

function revisar(fila: FilaProceso): void {
  if (fila.matriculaId) {
    router.push({ name: 'admin-matricula-revision', params: { id: fila.matriculaId } });
  }
}

function verConstancia(fila: FilaProceso): void {
  if (fila.ordenPago?.comprobanteId) {
    router.push({ name: 'comprobante-pago', params: { id: fila.ordenPago.comprobanteId } });
  } else {
    revisar(fila);
  }
}

function gradoYSeccion(fila: FilaProceso): string {
  const grado = fila.gradoDestino?.nombre ?? '—';
  return fila.seccion ? `${grado} · Sección ${fila.seccion.nombre}` : grado;
}

onMounted(cargarTodo);
</script>

<template>
  <section class="gestion">
    <header class="gestion__encabezado">
      <div>
        <p class="gestion__periodo">
          PERIODO ORDINARIO {{ resumen?.anio ?? '' }} <span>· Convocatoria regular</span>
        </p>
        <h1 class="gestion__titulo">Gestión de Matrículas {{ resumen?.anio ?? '' }}</h1>
        <p class="gestion__subtitulo">
          Monitorea, valida fichas complementarias y gestiona los estados de matrícula del periodo
          lectivo {{ resumen?.anio ?? '' }}.
        </p>
      </div>
      <div class="gestion__cabecera-derecha">
      <BaseBoton
        :icono="UserPlus"
        @click="router.push({ name: 'admin-matricula-nuevo' })"
      >
        + Inscribir Estudiante
      </BaseBoton>
        <CampoSeleccion
          v-if="opcionesAnio.length > 1"
          :model-value="store.anioSeleccionadoId ?? ''"
          etiqueta="Año escolar"
          :opciones="opcionesAnio"
          @update:model-value="store.seleccionarAnio"
        />
        <div v-if="resumen" class="gestion__total">
          <School aria-hidden="true" />
          <span>Total de estudiantes del periodo:</span>
          <strong>{{ resumen.totalEstudiantes }}</strong>
        </div>
      </div>
    </header>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando información..." />

    <template v-if="!cargando && resumen">
      <div class="gestion__indicadores">
        <article class="indicador indicador--urgente">
          <header>
            <h2>PENDIENTE VALIDACIÓN</h2>
            <FilePenLine aria-hidden="true" />
          </header>
          <p class="indicador__valor">{{ resumen.pendienteValidacion }} <span>por revisar</span></p>
          <footer><strong>Acción del encargado</strong><span>Urgente</span></footer>
        </article>
        <article class="indicador">
          <header>
            <h2>PEND. ACTUALIZACIÓN DATOS</h2>
            <ClipboardList aria-hidden="true" />
          </header>
          <p class="indicador__valor">
            {{ resumen.pendienteActualizacion }} <span>estudiantes</span>
          </p>
          <footer><strong>Acción del apoderado</strong><span>Esperando envío</span></footer>
        </article>
        <article class="indicador">
          <header>
            <h2>PENDIENTE DE PAGO</h2>
            <CreditCard aria-hidden="true" />
          </header>
          <p class="indicador__valor">{{ resumen.pendientePago }} <span>órdenes</span></p>
          <footer><strong>Acción del apoderado</strong><span>Pasarela de pagos</span></footer>
        </article>
        <article class="indicador indicador--final">
          <header>
            <h2>MATRICULADOS</h2>
            <BadgeCheck aria-hidden="true" />
          </header>
          <p class="indicador__valor">{{ resumen.matriculados }} <span>completados</span></p>
          <footer><strong>Proceso finalizado</strong><span>Constancias emitidas</span></footer>
        </article>
      </div>

      <!-- Fichas que esperan la validación del encargado -->
      <section class="panel panel--urgente" aria-labelledby="titulo-pendientes">
        <header class="panel__encabezado">
          <h2 id="titulo-pendientes" class="panel__titulo panel__titulo--urgente">
            PENDIENTE DE VALIDACIÓN
          </h2>
          <span class="panel__contador panel__contador--urgente">
            {{ pendientes.length }} solicitudes requieren atención
          </span>
          <span class="panel__orden">Orden: más antiguo al más reciente</span>
          <CampoSeleccion
            v-model="gradoPendientes"
            class="panel__filtro"
            aria-label="Filtrar pendientes por grado"
            :opciones="[{ valor: '', texto: 'Todos los grados' }, ...grados]"
          />
        </header>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col">DNI</th>
                <th scope="col">Grado destino</th>
                <th scope="col">Fecha y hora de envío</th>
                <th scope="col" class="tabla__acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in pendientesVisibles" :key="fila.estudianteId">
                <td>
                  <span class="tabla__persona">
                    <span class="tabla__avatar" aria-hidden="true">{{ iniciales(fila) }}</span>
                    {{ nombreCompleto(fila) }}
                  </span>
                </td>
                <td class="tabla__dni">{{ fila.dni }}</td>
                <td>
                  {{ fila.gradoDestino?.nombre ?? '—' }}
                  <span class="tabla__secundario">{{ ETIQUETA_TIPO_SOLICITUD[fila.tipo] }}</span>
                </td>
                <td>
                  {{ formatearFechaHora(fila.fechaEnvio) }}
                  <span class="tabla__secundario">{{ tiempoRelativo(fila.fechaEnvio) }}</span>
                </td>
                <td class="tabla__acciones">
                  <button
                    type="button"
                    class="boton-tabla boton-tabla--urgente"
                    @click="revisar(fila)"
                  >
                    Revisar ficha <ArrowRight aria-hidden="true" />
                  </button>
                </td>
              </tr>
              <tr v-if="pendientes.length === 0">
                <td colspan="5" class="tabla__vacio">No hay fichas pendientes de validación.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer v-if="pendientes.length > PENDIENTES_VISIBLES" class="panel__pie">
          <span
            >Mostrando {{ pendientesVisibles.length }} de {{ pendientes.length }} solicitudes</span
          >
          <button
            type="button"
            class="panel__enlace"
            @click="verTodosPendientes = !verTodosPendientes"
          >
            {{ verTodosPendientes ? 'Ver menos' : `Ver todos (${pendientes.length} pendientes)` }}
            <ArrowRight aria-hidden="true" />
          </button>
        </footer>
      </section>

      <!-- Listado completo del proceso -->
      <section class="panel" aria-labelledby="titulo-listado">
        <header class="panel__encabezado">
          <h2 id="titulo-listado" class="panel__titulo">LISTADO COMPLETO</h2>
          <span class="panel__contador">{{ listado?.total ?? 0 }} registros</span>
        </header>
        <div class="panel__filtros">
          <label class="buscador">
            <Search aria-hidden="true" />
            <span class="visualmente-oculto">Buscar estudiante</span>
            <input v-model="buscar" type="search" placeholder="Buscar por estudiante o DNI..." />
          </label>
          <CampoSeleccion
            v-model="gradoListado"
            aria-label="Filtrar por grado"
            :opciones="[{ valor: '', texto: 'Todos los grados' }, ...grados]"
          />
          <CampoSeleccion
            v-model="estadoListado"
            aria-label="Filtrar por estado"
            :opciones="OPCIONES_ESTADO"
          />
          <button
            type="button"
            class="boton-icono"
            aria-label="Actualizar"
            title="Actualizar"
            @click="cargarTodo"
          >
            <RefreshCw aria-hidden="true" :class="{ girando: cargandoListado }" />
          </button>
        </div>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col">DNI</th>
                <th scope="col">Grado y sección</th>
                <th scope="col">Estado matrícula</th>
                <th scope="col" class="tabla__acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in listado?.elementos ?? []" :key="fila.estudianteId">
                <td>
                  <span class="tabla__persona">
                    <span class="tabla__avatar" aria-hidden="true">{{ iniciales(fila) }}</span>
                    {{ nombreCompleto(fila) }}
                  </span>
                </td>
                <td class="tabla__dni">{{ fila.dni }}</td>
                <td>
                  {{ gradoYSeccion(fila) }}
                  <span class="tabla__secundario">{{ ETIQUETA_TIPO_SOLICITUD[fila.tipo] }}</span>
                </td>
                <td><EtiquetaEstado :estado="fila.estado" /></td>
                <td class="tabla__acciones">
                  <span v-if="fila.estado === 'SIN_INICIAR'" class="tabla__secundario">
                    Esperando a la familia
                  </span>
                  <button
                    v-else-if="fila.estado === 'MATRICULADO'"
                    type="button"
                    class="boton-tabla"
                    @click="verConstancia(fila)"
                  >
                    <Receipt aria-hidden="true" /> Ver constancia
                  </button>
                  <button
                    v-else-if="fila.estado === 'PENDIENTE_PAGO'"
                    type="button"
                    class="boton-tabla"
                    @click="revisar(fila)"
                  >
                    <CreditCard aria-hidden="true" /> Ver orden
                  </button>
                  <button
                    v-else-if="fila.estado === 'PENDIENTE_VALIDACION'"
                    type="button"
                    class="boton-tabla boton-tabla--urgente"
                    @click="revisar(fila)"
                  >
                    Revisar ficha <ArrowRight aria-hidden="true" />
                  </button>
                  <button v-else type="button" class="boton-tabla" @click="revisar(fila)">
                    <Eye aria-hidden="true" /> Ver ficha
                  </button>
                </td>
              </tr>
              <tr v-if="listado && listado.elementos.length === 0">
                <td colspan="5" class="tabla__vacio">
                  No hay estudiantes que coincidan con los filtros.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer v-if="listado" class="panel__pie">
          <span>Mostrando {{ rango }} de {{ listado.total }} estudiantes</span>
          <nav class="paginacion" aria-label="Paginación del listado">
            <button type="button" :disabled="pagina === 1" @click="irAPagina(pagina - 1)">
              ‹ Anterior
            </button>
            <template v-for="(p, indice) in paginasVisibles" :key="`${p}-${indice}`">
              <span v-if="p === '…'" class="paginacion__salto">…</span>
              <button
                v-else
                type="button"
                :class="{ paginacion__actual: p === pagina }"
                :aria-current="p === pagina ? 'page' : undefined"
                @click="irAPagina(p)"
              >
                {{ p }}
              </button>
            </template>
            <button
              type="button"
              :disabled="pagina === totalPaginas"
              @click="irAPagina(pagina + 1)"
            >
              Siguiente ›
            </button>
          </nav>
        </footer>
      </section>
    </template>
  </section>
</template>

<style scoped>
.gestion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
}

.gestion__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
  justify-content: space-between;
}

.gestion__periodo {
  font-size: var(--texto-pequeno);
  font-weight: 700;
  color: var(--color-primario);
  letter-spacing: 0.02em;
}

.gestion__periodo span {
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.gestion__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
}

.gestion__subtitulo,
.gestion__nota {
  max-width: 640px;
  color: var(--color-texto-secundario);
}

.gestion__cabecera-derecha {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: flex-end;
}

.gestion__total {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-lg);
  font-size: var(--texto-secundario);
  background-color: var(--color-primario-suave);
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, transparent);
  border-radius: var(--radio);
}

.gestion__total svg {
  width: 18px;
  height: 18px;
  color: var(--color-primario);
}

.gestion__total strong {
  margin-left: var(--espacio-md);
  font-size: var(--texto-subtitulo);
  color: var(--color-primario);
}

.gestion__indicadores {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espacio-lg);
}

.indicador {
  --indicador-color: var(--color-primario);

  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-bottom: 3px solid var(--indicador-color);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.indicador--urgente {
  --indicador-color: var(--color-error);
}

.indicador--final {
  --indicador-color: var(--color-texto-secundario);
}

.indicador header {
  display: flex;
  gap: var(--espacio-sm);
  align-items: flex-start;
  justify-content: space-between;
}

.indicador h2 {
  font-size: var(--texto-pequeno);
  font-weight: 700;
  color: var(--indicador-color);
}

.indicador header svg {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  color: var(--indicador-color);
}

.indicador__valor {
  font-size: var(--texto-titulo);
  font-weight: 700;
  color: var(--indicador-color);
}

.indicador__valor span {
  font-size: var(--texto-secundario);
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.indicador footer {
  display: flex;
  gap: var(--espacio-sm);
  justify-content: space-between;
  padding-top: var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  border-top: 1px solid var(--color-borde);
}

.indicador footer strong {
  font-weight: 500;
  color: var(--indicador-color);
}

.panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.panel--urgente {
  border-color: color-mix(in srgb, var(--color-error) 30%, var(--color-borde));
}

.panel__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-lg) var(--espacio-xl);
  border-bottom: 1px solid var(--color-borde);
}

.panel__titulo {
  font-size: var(--texto-normal);
  font-weight: 700;
}

.panel__titulo--urgente {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  color: var(--color-error);
}

.panel__titulo--urgente::before {
  width: 10px;
  height: 10px;
  content: '';
  background-color: var(--color-error);
  border-radius: 50%;
}

.panel__contador {
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: 999px;
}

.panel__contador--urgente {
  color: var(--color-error);
  background-color: color-mix(in srgb, var(--color-error) 10%, transparent);
}

.panel__orden {
  margin-left: auto;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.panel__filtro {
  min-width: 200px;
}

.panel__filtros {
  display: grid;
  grid-template-columns: minmax(220px, 2fr) minmax(160px, 1fr) minmax(160px, 1fr) auto;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-lg) var(--espacio-xl);
}

.buscador {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
}

.buscador:focus-within {
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.buscador svg {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--color-texto-secundario);
}

.buscador input {
  flex: 1;
  min-width: 0;
  font-size: var(--texto-normal);
  border: none;
  outline: none;
}

.visualmente-oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.boton-icono {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control);
  height: var(--alto-control);
  color: var(--color-texto-secundario);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
}

.boton-icono svg {
  width: 18px;
  height: 18px;
}

.girando {
  animation: girar 1s linear infinite;
}

@keyframes girar {
  to {
    transform: rotate(360deg);
  }
}

.tabla {
  overflow-x: auto;
}

.tabla table {
  width: 100%;
  border-collapse: collapse;
}

.tabla th {
  padding: var(--espacio-md) var(--espacio-xl);
  font-size: var(--texto-pequeno);
  font-weight: 700;
  color: var(--color-texto-secundario);
  text-align: left;
  text-transform: uppercase;
  background-color: var(--color-fondo);
}

.tabla td {
  height: var(--alto-fila-tabla);
  padding: var(--espacio-md) var(--espacio-xl);
  font-size: var(--texto-secundario);
  border-top: 1px solid var(--color-borde);
}

.tabla__persona {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  font-weight: 500;
}

.tabla__avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: var(--texto-pequeno);
  font-weight: 700;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.tabla__dni {
  font-family: ui-monospace, monospace;
}

.tabla__secundario {
  display: block;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.tabla__acciones {
  text-align: right;
  white-space: nowrap;
}

.tabla__vacio {
  color: var(--color-texto-secundario);
  text-align: center;
}

.boton-tabla {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  padding: var(--espacio-xs) var(--espacio-md);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-primario);
  cursor: pointer;
  background-color: var(--color-primario-suave);
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, transparent);
  border-radius: var(--radio);
}

.boton-tabla--urgente {
  color: var(--color-texto-inverso);
  background-color: var(--color-error);
  border-color: var(--color-error);
}

.boton-tabla svg {
  width: 14px;
  height: 14px;
}

.boton-tabla:focus-visible,
.panel__enlace:focus-visible,
.paginacion button:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.panel__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-md) var(--espacio-xl);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
}

.panel__enlace {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-error);
  cursor: pointer;
  background: none;
  border: none;
}

.panel__enlace svg {
  width: 14px;
  height: 14px;
}

.paginacion {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  align-items: center;
}

.paginacion button {
  min-width: 32px;
  height: 32px;
  padding: 0 var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-texto);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.paginacion button:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.paginacion .paginacion__actual {
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-color: var(--color-primario);
}

.paginacion__salto {
  padding: 0 var(--espacio-xs);
}

@media (max-width: 900px) {
  .panel__filtros {
    grid-template-columns: 1fr 1fr;
  }

  .panel__orden {
    margin-left: 0;
  }
}
</style>
