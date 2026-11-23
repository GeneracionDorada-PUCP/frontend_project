<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Eye, RefreshCw } from '@lucide/vue';
import { useRouter } from 'vue-router';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAvatar from '@/shared/components/data/BaseAvatar.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';

import { useRolesStore } from '../stores/rolesStore';
import type { AdvertenciaRoles, FilaAdministrativo } from '../types/usuarios';
import { textosDeAdvertencias } from '../utils/advertenciasRoles';
import {
  filtrarPorEstado,
  OPCIONES_FILTRO_ADMINISTRATIVO,
  type FiltroEstado,
} from '../utils/estadoPersona';
import ModalFichaAdministrativo from './ModalFichaAdministrativo.vue';
import MenuAccionesPersona, { type AccionMenu } from './MenuAccionesPersona.vue';
import ModalGestionarRoles from './ModalGestionarRoles.vue';
import PastillaEstadoPersona from './PastillaEstadoPersona.vue';
import PastillasRol from './PastillasRol.vue';

const TAMANO_PAGINA = 10;

/** Atajos del menú de cada fila; el bloqueo lo agrega el propio menú. */
const ACCIONES_FILA: AccionMenu[] = [
  { clave: 'editar', etiqueta: 'Editar datos' },
  { clave: 'roles', etiqueta: 'Gestionar roles' },
];

/**
 * La carga de la lista es la de toda la pantalla (la misma de las otras pestañas): `cargando` dice si está en
 * curso y `actualizar` pide repetirla. `rolesGuardados`: los roles cambiados aquí pueden sumar o quitar docentes
 * y apoderados de otras pestañas.
 */
const props = defineProps<{ cargando?: boolean }>();
const emit = defineEmits<{ rolesGuardados: []; actualizar: [] }>();

const store = useRolesStore();
const { administrativos, resumen, cargandoAdministrativos, errorLista } = storeToRefs(store);
const authStore = useAuthStore();
const router = useRouter();

/** El texto de búsqueda es el mismo de las otras pestañas: lo guarda la pantalla que las reúne. */
const busqueda = defineModel<string>('busqueda', { default: '' });
/** Carga de la pantalla o recarga puntual de esta lista tras cambiar roles. */
const cargandoLista = computed(() => props.cargando === true || cargandoAdministrativos.value);
const filtroEstado = ref<FiltroEstado>('todos');
const pagina = ref(1);
/** Solo el fallo de cargar esta lista: los de otras acciones de roles no se muestran aquí. */
const errorCarga = errorLista;
/** Avisos del servidor sobre el Director tras la última asignación o edición que lo involucró. */
const avisos = ref<AdvertenciaRoles[]>([]);

const modalFichaAbierto = ref(false);
const modalRolesAbierto = ref(false);
/** Persona de la ficha abierta; la fila se busca en el store para que la ficha siga a la lista. */
const personaFichaId = ref<string | null>(null);
const personaRolesId = ref<string | null>(null);
/** Si la persona en edición era Director al abrir la ventana, para saber si el cambio lo involucró. */
const eraDirector = ref(false);

function nombreCompleto(fila: FilaAdministrativo): string {
  return [fila.nombres, fila.apellidoPaterno, fila.apellidoMaterno].filter(Boolean).join(' ');
}

function iniciales(fila: FilaAdministrativo): string {
  return `${fila.nombres.charAt(0)}${fila.apellidoPaterno.charAt(0)}`.toUpperCase();
}

function coincide(fila: FilaAdministrativo, consulta: string): boolean {
  return [nombreCompleto(fila), fila.dni, fila.correoAcceso].some((campo) =>
    campo.toLowerCase().includes(consulta),
  );
}

const filtradas = computed<FilaAdministrativo[]>(() => {
  const consulta = busqueda.value.trim().toLowerCase();
  return filtrarPorEstado(administrativos.value, filtroEstado.value).filter(
    (fila) => !consulta || coincide(fila, consulta),
  );
});

const visibles = computed<FilaAdministrativo[]>(() => {
  const ultima = Math.max(1, Math.ceil(filtradas.value.length / TAMANO_PAGINA));
  const inicio = (Math.min(pagina.value, ultima) - 1) * TAMANO_PAGINA;
  return filtradas.value.slice(inicio, inicio + TAMANO_PAGINA);
});

const hayFiltros = computed(() => busqueda.value.trim() !== '' || filtroEstado.value !== 'todos');

const filaFicha = computed<FilaAdministrativo | null>(
  () => administrativos.value.find((f) => f.personaId === personaFichaId.value) ?? null,
);

/** Con ningún Director o con más de uno el aviso de arriba pasa de informativo a advertencia. */
const reglaDeDirectorEnRiesgo = computed(
  () => resumen.value !== null && resumen.value.directores !== 1,
);

const textoDeConteo = computed(() => {
  const { directores, administradores } = resumen.value ?? { directores: 0, administradores: 0 };
  const directoresTexto = `${directores} ${directores === 1 ? 'Director' : 'Directores'}`;
  const administradoresTexto = `${administradores} ${administradores === 1 ? 'Administrador' : 'Administradores'}`;
  return `${directoresTexto} y ${administradoresTexto}`;
});

watch([busqueda, filtroEstado], () => {
  pagina.value = 1;
});

async function recargar(): Promise<void> {
  await store.cargarAdministrativos();
}

/** Si una recarga ya no trae a la persona de la ficha abierta, se cierran la ficha y la edición. */
watch(filaFicha, (fila) => {
  if (fila === null) {
    modalFichaAbierto.value = false;
  }
});

function abrirFicha(fila: FilaAdministrativo): void {
  personaFichaId.value = fila.personaId;
  modalFichaAbierto.value = true;
}

/** Como en las demás fichas: se cierra la ficha y queda solo la ventana de roles. */
function abrirGestionarRoles(personaId: string): void {
  personaRolesId.value = personaId;
  eraDirector.value =
    administrativos.value.find((f) => f.personaId === personaId)?.roles.includes('Director') ??
    false;
  modalFichaAbierto.value = false;
  modalRolesAbierto.value = true;
}

/** Tras editar: recarga y muestra los avisos solo si la persona ganó o perdió el rol de Director. */
async function alEditarRoles(advertencias: AdvertenciaRoles[]): Promise<void> {
  emit('rolesGuardados');
  await recargar();
  const fila = administrativos.value.find((f) => f.personaId === personaRolesId.value);
  const esDirector = fila?.roles.includes('Director') ?? false;
  avisos.value = esDirector !== eraDirector.value ? advertencias : [];
}

/** Los datos de quien no tiene perfil se editan en la pantalla propia de edición. */
function abrirEdicionDe(personaId: string | null): void {
  if (!personaId) {
    return;
  }
  void router.push({
    name: 'admin-personal-administrativo-editar',
    params: { tipo: 'administrativo', id: personaId },
  });
}

/** «Editar» de la ficha abierta. */
function abrirEdicion(): void {
  abrirEdicionDe(personaFichaId.value);
}

function alElegirAccion(fila: FilaAdministrativo, clave: string): void {
  if (clave === 'editar') {
    abrirEdicionDe(fila.personaId);
  } else if (clave === 'roles') {
    abrirGestionarRoles(fila.personaId);
  }
}

</script>

<template>
  <div class="lista-administrativos">
    <BaseAlerta
      v-if="resumen"
      data-testid="aviso-director"
      :tipo="reglaDeDirectorEnRiesgo ? 'advertencia' : 'info'"
    >
      Debe haber siempre un Director activo y solo uno. Hoy hay {{ textoDeConteo }}.
    </BaseAlerta>

    <BaseAlerta
      v-if="avisos.length > 0"
      data-testid="advertencias-roles"
      tipo="advertencia"
      cerrable
      @cerrar="avisos = []"
    >
      <template v-for="texto in textosDeAdvertencias(avisos)" :key="texto">
        {{ texto }}
        <br />
      </template>
    </BaseAlerta>

    <BaseAlerta v-if="errorCarga" data-testid="error-lista" tipo="error">
      {{ errorCarga }}
      <BaseBoton variante="secundario" @click="emit('actualizar')">Reintentar</BaseBoton>
    </BaseAlerta>

    <section class="lista-administrativos__filtros" aria-labelledby="filtros-comunes-titulo">
      <h3 id="filtros-comunes-titulo" class="lista-administrativos__filtros-titulo">
        Filtros comunes
      </h3>
      <div class="lista-administrativos__controles">
        <BaseInput
          v-model="busqueda"
          tipo="search"
          etiqueta="Buscar por nombre, apellido o DNI"
          placeholder="Nombre, apellido, DNI o correo..."
        />
        <BaseSelect
          v-model="filtroEstado"
          etiqueta="Estado"
          :opciones="OPCIONES_FILTRO_ADMINISTRATIVO"
        />
        <BaseBoton
          variante="secundario"
          :cargando="cargandoLista"
          :icono="RefreshCw"
          @click="emit('actualizar')"
        >
          Actualizar
        </BaseBoton>
      </div>
    </section>

    <div class="lista-administrativos__panel" :aria-busy="cargandoLista">
      <BaseLoader v-if="cargandoLista" texto="Cargando información del personal..." />

      <!-- Con error de carga la lista vacía no significa que no haya personal: solo se ve la alerta -->
      <BaseEstadoVacio
        v-else-if="filtradas.length === 0 && !errorCarga"
        mensaje="No se encontró personal administrativo"
        :descripcion="
          hayFiltros
            ? 'Pruebe modificando la búsqueda o el filtro.'
            : 'Aún no hay personal administrativo registrado.'
        "
      />

      <div v-else class="lista-administrativos__tabla">
        <table aria-label="Personal administrativo">
          <thead>
            <tr>
              <th>Persona</th>
              <th>Correo de acceso</th>
              <th>Roles</th>
              <th>Estado</th>
              <th class="lista-administrativos__th-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in visibles" :key="fila.cuentaId">
              <td>
                <div class="persona">
                  <BaseAvatar
                    :nombre="nombreCompleto(fila)"
                    :iniciales="iniciales(fila)"
                    tamano="md"
                    class="persona__avatar"
                  />
                  <div class="persona__datos">
                    <span class="persona__nombre">
                      {{ nombreCompleto(fila) }}
                      <span v-if="fila.cuentaId === authStore.usuario?.id" class="persona__usted">
                        Usted
                      </span>
                    </span>
                    <span class="persona__dni">DNI {{ fila.dni }}</span>
                  </div>
                </div>
              </td>
              <td class="lista-administrativos__correo">{{ fila.correoAcceso }}</td>
              <td><PastillasRol :roles="fila.roles" /></td>
              <td>
                <PastillaEstadoPersona :estado="fila.estado" perfil="administrativo" />
              </td>
              <td class="lista-administrativos__td-acciones">
                <div class="lista-administrativos__acciones">
                  <BaseBoton variante="secundario" :icono="Eye" @click="abrirFicha(fila)">
                    Ver Ficha
                  </BaseBoton>
                  <MenuAccionesPersona
                    :persona-id="fila.personaId"
                    :nombre="nombreCompleto(fila)"
                    :acciones="ACCIONES_FILA"
                    @accion="alElegirAccion(fila, $event)"
                    @bloqueo-cambiado="recargar"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer v-if="!cargandoAdministrativos" class="lista-administrativos__pie">
        <BasePaginacion
          v-model:pagina="pagina"
          :total="filtradas.length"
          :tamano-pagina="TAMANO_PAGINA"
          etiqueta="Paginación de personal administrativo"
        />
      </footer>
    </div>

    <ModalFichaAdministrativo
      v-model:abierto="modalFichaAbierto"
      :fila="filaFicha"
      :es-usted="filaFicha?.cuentaId === authStore.usuario?.id"
      @gestionar-roles="abrirGestionarRoles"
      @editar="abrirEdicion"
      @bloqueo-cambiado="recargar"
    />
    <ModalGestionarRoles
      v-model:abierto="modalRolesAbierto"
      :persona-id="personaRolesId"
      @guardado="alEditarRoles"
    />
  </div>
</template>

<style scoped>
.lista-administrativos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.lista-administrativos__panel {
  min-width: 0;
  overflow: hidden;
  background: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.lista-administrativos__pie {
  padding: var(--espaciado-lg) var(--espacio-xl);
  border-top: 1px solid var(--color-borde-suave);
}

.lista-administrativos__filtros {
  min-width: 0;
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.lista-administrativos__filtros-titulo {
  margin: 0 0 var(--espacio-md);
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.lista-administrativos__controles {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 220px) auto;
  gap: var(--espacio-xl);
  align-items: end;
}

@media (max-width: 640px) {
  .lista-administrativos__controles {
    grid-template-columns: 1fr;
  }
}

.lista-administrativos__tabla {
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
}

table {
  width: 100%;
  min-width: 820px;
  font-size: var(--texto-secundario);
  text-align: left;
  border-collapse: collapse;
}

th,
td {
  padding: var(--espacio-lg) var(--espacio-xl);
  vertical-align: middle;
  border-bottom: 1px solid var(--color-borde-suave);
}

th {
  font-weight: 600;
  color: var(--color-texto-secundario);
  white-space: nowrap;
  background: transparent;
  border-bottom: 1px solid var(--color-borde);
  height: 48px;
}

.lista-administrativos__correo {
  overflow-wrap: anywhere;
  color: var(--color-texto);
}

.lista-administrativos__th-acciones,
.lista-administrativos__td-acciones {
  text-align: right;
  white-space: nowrap;
}

.lista-administrativos__acciones {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
}

.persona {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
}

.persona__avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: var(--alto-control);
  height: var(--alto-control);
  font-weight: 700;
  color: var(--color-primario);
  background: var(--color-primario-suave);
  border-radius: var(--radio-pildora);
}

.persona__datos {
  display: grid;
  gap: var(--espacio-xs);
}

.persona__nombre {
  font-weight: 600;
}

.persona__usted {
  padding: 1px var(--espacio-sm);
  margin-left: var(--espacio-xs);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-texto-secundario);
  background: var(--color-fondo);
  border-radius: var(--radio);
}

.persona__dni {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  font-variant-numeric: tabular-nums;
}
</style>
