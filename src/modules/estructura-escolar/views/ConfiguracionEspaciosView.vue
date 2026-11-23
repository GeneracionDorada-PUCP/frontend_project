<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Ban, DoorOpen, FilterX, Pencil, Plus, RefreshCw, Undo2 } from '@lucide/vue';

import { obtenerCodigoError, obtenerDetalleError } from '@/shared/api/errores';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePaginacion } from '@/shared/composables/usePaginacion';
import { useRefrescoPeriodico } from '@/shared/composables/useRefrescoPeriodico';
import { useToast } from '@/shared/composables/useToast';
import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';
import FormularioEspacio from '../components/FormularioEspacio.vue';
import { useEspaciosStore, type FiltroEstadoEspacio } from '../stores/espaciosStore';
import type { DatosEspacio, Espacio, TipoEspacio, UsoEspacio } from '../types/Espacio';
import { ETIQUETAS_TIPO_ESPACIO, OPCIONES_TIPO_ESPACIO } from '../utils/tiposEspacio';

const store = useEspaciosStore();
const confirmacion = useConfirmacionStore();
const toast = useToast();
const errorLista = useErrorApi();
const errorGuardado = useErrorApi();
const errorAccion = useErrorApi();

const {
  pagina,
  total,
  tamanoPagina,
  elementosPagina: espaciosPagina,
} = usePaginacion(() => store.espaciosFiltrados);

const opcionesEstado: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos los estados' },
  { valor: 'activos', etiqueta: 'Activos' },
  { valor: 'inactivos', etiqueta: 'Inactivos' },
];
const opcionesTipo: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos los tipos' },
  ...OPCIONES_TIPO_ESPACIO,
];

const estadoElegido = computed<ValorSelect>({
  get: () => store.filtroEstado,
  set: (valor) => {
    store.filtroEstado = (typeof valor === 'string' ? valor : 'todos') as FiltroEstadoEspacio;
  },
});
const tipoElegido = computed<ValorSelect>({
  get: () => store.filtroTipo,
  set: (valor) => {
    store.filtroTipo = (typeof valor === 'string' ? valor : 'todos') as 'todos' | TipoEspacio;
  },
});

// ---------- carga ----------
async function cargar(accion: () => Promise<void>): Promise<void> {
  errorLista.limpiarError();
  try {
    await accion();
  } catch (error) {
    errorLista.manejarError(error);
  }
}

async function actualizar(): Promise<void> {
  await cargar(() => store.actualizar());
  marcarActualizado();
}

// La lista se guarda en memoria: se muestra al instante al volver y se renueva sola, sin cargadores ni
// avisos, para traer lo que otra persona cambió.
const { marcarActualizado } = useRefrescoPeriodico(() => store.actualizar({ silencioso: true }));

onMounted(() => cargar(() => store.inicializar()));

// ---------- formulario ----------
const formularioAbierto = ref(false);
const espacioEnEdicion = ref<Espacio | null>(null);
const guardando = ref(false);
const erroresCampo = ref<{ nombre?: string; capacidad?: string }>({});

function abrirFormulario(espacio: Espacio | null): void {
  espacioEnEdicion.value = espacio;
  erroresCampo.value = {};
  errorGuardado.limpiarError();
  formularioAbierto.value = true;
}

function cerrarFormulario(): void {
  formularioAbierto.value = false;
  espacioEnEdicion.value = null;
}

/** Los errores de nombre y de capacidad del servidor se muestran bajo su campo; el resto, arriba. */
function mostrarErrorDeGuardado(error: unknown): void {
  const codigo = obtenerCodigoError(error);
  errorGuardado.manejarError(error);
  if (codigo === 'ESPACIO_NOMBRE_DUPLICADO') {
    erroresCampo.value = { nombre: errorGuardado.mensaje.value };
    errorGuardado.limpiarError();
  } else if (codigo === 'ESPACIO_CAPACIDAD_INSUFICIENTE') {
    erroresCampo.value = { capacidad: errorGuardado.mensaje.value };
    errorGuardado.limpiarError();
  }
}

async function guardar(datos: DatosEspacio): Promise<void> {
  guardando.value = true;
  erroresCampo.value = {};
  errorGuardado.limpiarError();
  try {
    const actual = espacioEnEdicion.value;
    await (actual ? store.modificar(actual.id, datos) : store.crear(datos));
    marcarActualizado();
    cerrarFormulario();
    toast.exito(`Espacio «${datos.nombre}» ${actual ? 'actualizado' : 'agregado'}.`);
  } catch (error) {
    mostrarErrorDeGuardado(error);
  } finally {
    guardando.value = false;
  }
}

// ---------- desactivar y reactivar ----------

/** El error de una acción sobre una fila se avisa con un aviso que aparece al instante, no con una alerta fija arriba. */
function avisarErrorDeAccion(error: unknown): void {
  errorAccion.manejarError(error);
  toast.error(errorAccion.mensaje.value);
  errorAccion.limpiarError();
}
const usoBloqueante = ref<{ espacio: Espacio; uso: UsoEspacio } | null>(null);
/** Espacio cuya acción de desactivar o reactivar está en curso; su botón muestra el cargador. */
const espacioEnAccion = ref<string | null>(null);

async function desactivar(espacio: Espacio): Promise<void> {
  errorAccion.limpiarError();
  const confirmado = await confirmacion.pedir({
    titulo: '¿Desactivar el espacio?',
    mensaje: `«${espacio.nombre}» dejará de poder asignarse a secciones y clases. Las clases ya armadas no cambian y podrá reactivarlo cuando lo necesite.`,
    textoConfirmar: 'Desactivar espacio',
    peligro: true,
  });
  if (!confirmado) {
    return;
  }
  espacioEnAccion.value = espacio.id;
  try {
    await store.desactivar(espacio.id);
    marcarActualizado();
    toast.exito(`«${espacio.nombre}» desactivado.`);
  } catch (error) {
    if (obtenerCodigoError(error) === 'ESPACIO_EN_USO') {
      usoBloqueante.value = { espacio, uso: obtenerDetalleError(error) as UsoEspacio };
      return;
    }
    avisarErrorDeAccion(error);
  } finally {
    espacioEnAccion.value = null;
  }
}

async function reactivar(espacio: Espacio): Promise<void> {
  errorAccion.limpiarError();
  espacioEnAccion.value = espacio.id;
  try {
    await store.reactivar(espacio.id);
    marcarActualizado();
    toast.exito(`«${espacio.nombre}» reactivado.`);
  } catch (error) {
    avisarErrorDeAccion(error);
  } finally {
    espacioEnAccion.value = null;
  }
}

const usoAbierto = computed({
  get: () => usoBloqueante.value !== null,
  set: (abierto: boolean) => {
    if (!abierto) {
      usoBloqueante.value = null;
    }
  },
});

function textoClases(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'clase' : 'clases'} en el horario`;
}
</script>

<template>
  <div class="espacios">
    <PageHeader
      titulo="Configuración de espacios"
      subtitulo="Registre las aulas y salas del colegio, su capacidad y para qué se usan."
    >
      <template #acciones>
        <BotonVolver
          :destino="{ name: 'director-administracion' }"
          texto="Volver a Configuración"
        />
        <BaseBoton :icono="Plus" @click="abrirFormulario(null)">Agregar espacio</BaseBoton>
      </template>
    </PageHeader>

    <BaseAlerta
      v-if="errorLista.mensaje.value"
      :tipo="errorLista.tipoAlerta.value"
      class="espacios__alerta"
    >
      {{ errorLista.mensaje.value }}
    </BaseAlerta>

    <div class="espacios__filtros" role="search">
      <div class="espacios__selectores">
        <BaseSelect v-model="estadoElegido" etiqueta="Estado" :opciones="opcionesEstado" />
        <BaseSelect v-model="tipoElegido" etiqueta="Tipo" :opciones="opcionesTipo" />
      </div>
      <div class="espacios__acciones">
        <BaseBoton
          variante="secundario"
          :icono="FilterX"
          :deshabilitado="!store.hayFiltros"
          @click="store.limpiarFiltros()"
        >
          Limpiar filtros
        </BaseBoton>
        <BaseBoton
          variante="secundario"
          :icono="RefreshCw"
          :cargando="store.actualizando"
          @click="actualizar"
        >
          Actualizar
        </BaseBoton>
      </div>
    </div>

    <BaseLoader
      v-if="store.cargando || store.actualizando"
      :texto="store.actualizando ? 'Actualizando espacios…' : 'Cargando espacios…'"
    />
    <BaseEstadoVacio
      v-else-if="store.cargada && total === 0"
      :icono="DoorOpen"
      :mensaje="
        store.hayFiltros
          ? 'No hay espacios para los filtros elegidos.'
          : 'Aún no hay espacios registrados.'
      "
      :descripcion="
        store.hayFiltros
          ? 'Pruebe cambiando o limpiando los filtros.'
          : 'Agregue el primero con «Agregar espacio».'
      "
    />
    <div v-else-if="store.cargada" class="espacios__panel">
      <div class="espacios__tabla-contenedor">
        <table class="espacios__tabla" aria-label="Espacios del colegio">
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Tipo</th>
              <th scope="col">Capacidad</th>
              <th scope="col">Uso</th>
              <th scope="col">Estado</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="espacio in espaciosPagina" :key="espacio.id">
              <td class="espacios__nombre">{{ espacio.nombre }}</td>
              <td>{{ ETIQUETAS_TIPO_ESPACIO[espacio.tipo] }}</td>
              <td>{{ espacio.capacidad }}</td>
              <td class="espacios__uso">{{ espacio.descripcion ?? '—' }}</td>
              <td>
                <BaseBadgeEstado :estado="espacio.activo ? 'activo' : 'inactivo'" />
              </td>
              <td>
                <div class="espacios__fila-acciones">
                  <BaseBoton
                    variante="secundario"
                    :icono="Pencil"
                    :aria-label="`Editar ${espacio.nombre}`"
                    @click="abrirFormulario(espacio)"
                  >
                    Editar
                  </BaseBoton>
                  <BaseBoton
                    v-if="espacio.activo"
                    variante="secundario"
                    :icono="Ban"
                    :aria-label="`Desactivar ${espacio.nombre}`"
                    :cargando="espacioEnAccion === espacio.id"
                    :deshabilitado="espacioEnAccion !== null"
                    @click="desactivar(espacio)"
                  >
                    Desactivar
                  </BaseBoton>
                  <BaseBoton
                    v-else
                    variante="secundario"
                    :icono="Undo2"
                    :aria-label="`Reactivar ${espacio.nombre}`"
                    :cargando="espacioEnAccion === espacio.id"
                    :deshabilitado="espacioEnAccion !== null"
                    @click="reactivar(espacio)"
                  >
                    Reactivar
                  </BaseBoton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="espacios__pie-paginacion">
        <BasePaginacion
          v-model:pagina="pagina"
          :total="total"
          :tamano-pagina="tamanoPagina"
          nombre="espacios"
        />
      </footer>
    </div>

    <FormularioEspacio
      v-if="formularioAbierto"
      :espacio="espacioEnEdicion"
      :guardando="guardando"
      :errores="erroresCampo"
      :mensaje-error="errorGuardado.mensaje.value"
      @cerrar="cerrarFormulario"
      @guardar="guardar"
    />

    <BaseModal v-model="usoAbierto" titulo="No se puede desactivar">
      <div v-if="usoBloqueante" class="espacios__uso-bloqueante">
        <p class="espacios__uso-titulo">{{ usoBloqueante.espacio.nombre }}</p>
        <BaseAlerta tipo="error">
          El espacio está en uso en un año escolar vigente. Para desactivarlo, primero cambie el
          aula base de esas secciones y libere sus clases.
        </BaseAlerta>
        <p v-if="usoBloqueante.uso.secciones.length > 0">
          <strong>Es el aula base de:</strong>
          {{
            usoBloqueante.uso.secciones
              .map((seccion) => `${seccion.gradoNombre} ${seccion.nombre}`)
              .join(', ')
          }}
        </p>
        <p v-if="usoBloqueante.uso.clases > 0">
          <strong>Clases que lo usan:</strong> {{ textoClases(usoBloqueante.uso.clases) }}
        </p>
      </div>
      <template #pie>
        <BaseBoton @click="usoBloqueante = null">Entendido</BaseBoton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.espacios {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.espacios__alerta {
  margin: 0;
}

.espacios__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
  justify-content: space-between;
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.espacios__selectores {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
}

.espacios__selectores > * {
  min-width: 220px;
}

.espacios__acciones {
  display: flex;
  gap: var(--espacio-md);
}

.espacios__panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.espacios__tabla-contenedor {
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
}

.espacios__pie-paginacion {
  padding: var(--espaciado-lg) var(--espacio-lg);
  border-top: 1px solid var(--color-borde-suave);
}

.espacios__tabla {
  width: 100%;
  font-size: var(--texto-normal);
  border-collapse: collapse;
}

.espacios__tabla th,
.espacios__tabla td {
  min-height: var(--alto-fila-tabla, 56px);
  padding: var(--espacio-md) var(--espacio-lg);
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--color-borde-suave);
}

.espacios__tabla th {
  height: 48px;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  background-color: transparent;
  border-bottom: 1px solid var(--color-borde);
}

.espacios__tabla tbody tr:last-child td {
  border-bottom: 0;
}

.espacios__nombre {
  font-weight: 500;
  color: var(--color-texto);
}

.espacios__uso {
  color: var(--color-texto-secundario);
}

.espacios__fila-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.espacios__uso-bloqueante {
  display: grid;
  gap: var(--espacio-md);
}

.espacios__uso-bloqueante p {
  margin: 0;
}

.espacios__uso-titulo {
  font-weight: 700;
}
</style>
