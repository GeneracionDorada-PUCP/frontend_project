<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Lock, Minus, Plus } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useToast } from '@/shared/composables/useToast';

import { useRolesStore } from '../stores/rolesStore';
import type {
  AdvertenciaRoles,
  OpcionRol,
  RolGestionable,
  RolNombre,
  VistaRolesPersona,
} from '../types/usuarios';
import SeleccionCursos from './SeleccionCursos.vue';

const props = defineProps<{
  abierto: boolean;
  personaId: string | null;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  guardado: [advertencias: AdvertenciaRoles[]];
}>();

/** Roles que la ventana muestra, en orden; Tutor y Estudiante se gestionan en otros lugares. */
const ROLES_VISIBLES: readonly RolGestionable[] = [
  'Director',
  'Administrador',
  'Docente',
  'Apoderado',
];

/** Frase de una línea que acompaña a cada rol en la ventana. */
const DESCRIPCION_DE_ROL: Partial<Record<RolNombre, string>> = {
  Director: 'Dirige la institución. Solo puede haber uno activo.',
  Administrador: 'Gestiona usuarios, estructura escolar y configuración.',
  Docente: 'Dicta cursos, califica y registra asistencia.',
  Apoderado: 'Ve a sus hijos matriculados y consulta pensiones.',
};

/** Lo que ocurre con el perfil de un rol que se quita; la baja es lógica y el historial se conserva. */
const EXPLICACION_DE_BAJA: Partial<Record<RolNombre, string>> = {
  Docente:
    'Se dará de baja su perfil de Docente: dejará de figurar entre los docentes y de poder dictar clases. Su historial se conserva y, si más adelante vuelve a darle el rol, se reactivará.',
  Apoderado:
    'Se dará de baja su perfil de Apoderado. Sus datos se conservan y, si más adelante vuelve a darle el rol, se reactivará.',
};

const ETIQUETA_DE_PERFIL = {
  crear: 'Se creará su perfil',
  reactivar: 'Se reactivará su perfil',
  baja: 'Se dará de baja su perfil',
} as const;

type CambioDePerfil = keyof typeof ETIQUETA_DE_PERFIL;

const store = useRolesStore();
const toast = useToast();
const { vista, cargando, guardando, error, motivosRechazo, cursos } = storeToRefs(store);

/** Estado de cada casilla; parte de lo que la persona tiene al abrir la ventana. */
const seleccion = ref<Record<string, boolean>>({});
/** Cursos elegidos para el perfil de docente que se crea o se reactiva. */
const cursosSeleccionados = ref<string[]>([]);
const cargandoCursos = ref(false);
/** Diálogo de confirmación; se abre cuando el cambio da de baja un perfil. */
const confirmando = ref(false);

/** Solo la vista de la persona pedida: una respuesta tardía de otra persona no se muestra. */
const vistaActual = computed<VistaRolesPersona | null>(() =>
  vista.value && vista.value.personaId === props.personaId ? vista.value : null,
);

const opcionesVisibles = computed<OpcionRol[]>(() =>
  ROLES_VISIBLES.flatMap((rol) => vistaActual.value?.opciones.find((o) => o.rol === rol) ?? []),
);

/** Qué le ocurre al perfil de la opción con la selección actual; `null` si no cambia. */
function cambioDePerfil(opcion: OpcionRol): CambioDePerfil | null {
  if (opcion.rol !== 'Docente' && opcion.rol !== 'Apoderado') {
    return null;
  }
  if (!seleccion.value[opcion.rol]) {
    return opcion.marcado && opcion.tienePerfil ? 'baja' : null;
  }
  if (opcion.marcado || opcion.tienePerfil) {
    return null;
  }
  const hayCursosAnteriores = (vistaActual.value?.cursosAnteriores.length ?? 0) > 0;
  return opcion.rol === 'Docente' && hayCursosAnteriores ? 'reactivar' : 'crear';
}

const perfilPorRol = computed(
  () =>
    Object.fromEntries(opcionesVisibles.value.map((o) => [o.rol, cambioDePerfil(o)])) as Partial<
      Record<RolNombre, CambioDePerfil | null>
    >,
);

const docenteConPerfilNuevo = computed(
  () => perfilPorRol.value.Docente === 'crear' || perfilPorRol.value.Docente === 'reactivar',
);

const hayBajas = computed(() => Object.values(perfilPorRol.value).includes('baja'));

/** Lo que el diálogo de confirmación lista: cada rol que se agrega o se quita, con la explicación de la baja. */
const cambios = computed(() =>
  opcionesVisibles.value
    .filter((o) => seleccion.value[o.rol] !== o.marcado)
    .map((o) => ({
      rol: o.rol,
      agrega: seleccion.value[o.rol] === true,
      explicacion: perfilPorRol.value[o.rol] === 'baja' ? EXPLICACION_DE_BAJA[o.rol] : undefined,
    })),
);

/** Lo que el diálogo de confirmación muestra; se fija al abrirlo. */
const cambiosConfirmados = ref<typeof cambios.value>([]);

const iniciales = computed(() =>
  (vistaActual.value?.nombre ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join(''),
);

/** No se guarda un Docente nuevo antes de que lleguen los cursos que se le ofrecen. */
const puedeGuardar = computed(
  () =>
    vistaActual.value?.tieneCuenta === true &&
    cambios.value.length > 0 &&
    !(docenteConPerfilNuevo.value && cargandoCursos.value),
);

const lineasDeRechazo = computed(() =>
  motivosRechazo.value.map((r) => store.textoDeMotivo(r.motivo, r.cantidad)),
);

/** Aviso de Director: solo si la casilla de Director difiere de su valor inicial y rompe la regla de uno solo. */
const advertencia = computed<{ titulo: string; detalle: string } | null>(() => {
  const director = vistaActual.value?.opciones.find((o) => o.rol === 'Director');
  if (!vistaActual.value || !director || seleccion.value.Director === director.marcado) {
    return null;
  }
  const otros = vistaActual.value.directoresActivosOtros;
  if (!seleccion.value.Director && otros === 0) {
    return {
      titulo: 'El colegio quedaría sin Director activo',
      detalle:
        'Puede guardar el cambio, pero asigne el rol de Director a otra persona cuanto antes.',
    };
  }
  if (seleccion.value.Director && otros >= 1) {
    return {
      titulo: 'Habrá más de un Director activo',
      detalle: 'Puede guardar el cambio, pero debe quedar uno solo.',
    };
  }
  return null;
});

watch(vistaActual, (actual) => {
  seleccion.value = Object.fromEntries((actual?.opciones ?? []).map((o) => [o.rol, o.marcado]));
  cursosSeleccionados.value = [...(actual?.cursosAnteriores ?? [])];
});

async function cargarCursosAlAbrir(): Promise<void> {
  cargandoCursos.value = true;
  await store.cargarCursos();
  cargandoCursos.value = false;
}

// Roles y cursos se cargan una sola vez, al abrir y en paralelo: ambas cargas limpian el error al
// empezar, así que ninguna borra después el rechazo de un guardado. `cargarRoles` no descarta
// respuestas fuera de orden; por eso `vistaActual` compara la persona.
watch(
  () => props.abierto,
  async (abierto) => {
    if (abierto && props.personaId) {
      await Promise.all([store.cargarRoles(props.personaId), cargarCursosAlAbrir()]);
    }
  },
  { immediate: true },
);

function cerrar(): void {
  emit('update:abierto', false);
}

/** Si el cambio da de baja un perfil, pide confirmación antes de guardar. */
async function pedirGuardar(): Promise<void> {
  if (hayBajas.value) {
    // Foto de lo que se confirma: la recarga de la vista al guardar no debe vaciar el diálogo.
    cambiosConfirmados.value = cambios.value;
    confirmando.value = true;
    return;
  }
  await guardar();
}

async function guardar(): Promise<void> {
  if (!props.personaId || !vistaActual.value) {
    return;
  }
  const marcados = opcionesVisibles.value.map((o) => o.rol).filter((rol) => seleccion.value[rol]);
  // Se filtra contra el catálogo al enviar (no al premarcar, que ocurre antes de que llegue): un curso
  // anterior ya eliminado no tiene ficha para desmarcarlo y el servidor rechazaría el guardado.
  const cursosIds = docenteConPerfilNuevo.value
    ? cursosSeleccionados.value.filter((id) => cursos.value.some((c) => c.id === id))
    : undefined;
  const advertencias = await store.guardarRoles(props.personaId, marcados, cursosIds);
  confirmando.value = false;
  if (advertencias) {
    toast.exito(`Roles de ${vistaActual.value.nombre} actualizados.`);
    emit('guardado', advertencias);
    cerrar();
  }
}
</script>

<template>
  <BaseModal
    :model-value="abierto"
    titulo="Editar roles"
    :persistente="guardando"
    @update:model-value="emit('update:abierto', $event)"
  >
    <div class="gestionar-roles">
      <p class="gestionar-roles__subtitulo">Defina qué puede hacer esta persona en el sistema.</p>

      <BaseLoader v-if="cargando" texto="Cargando roles..." />

      <template v-else-if="vistaActual">
        <div class="gestionar-roles__persona">
          <span class="gestionar-roles__avatar" aria-hidden="true">{{ iniciales }}</span>
          <div class="gestionar-roles__datos">
            <strong class="gestionar-roles__nombre">{{ vistaActual.nombre }}</strong>
            <span v-if="vistaActual.correoAcceso" class="gestionar-roles__correo">
              {{ vistaActual.correoAcceso }}
            </span>
          </div>
        </div>

        <BaseAlerta v-if="!vistaActual.tieneCuenta" tipo="info">
          Esta persona todavía no tiene cuenta de acceso. Genere sus credenciales primero.
        </BaseAlerta>

        <ul v-else class="gestionar-roles__lista">
          <li v-for="opcion in opcionesVisibles" :key="opcion.rol">
            <label
              class="rol-fila"
              :class="{
                'rol-fila--marcado': seleccion[opcion.rol],
                'rol-fila--bloqueado': !opcion.editable,
              }"
              :data-rol="opcion.rol"
            >
              <input
                v-model="seleccion[opcion.rol]"
                type="checkbox"
                :disabled="!opcion.editable || guardando"
              />
              <span class="rol-fila__cuerpo">
                <span class="rol-fila__encabezado">
                  <strong class="rol-fila__nombre">{{ opcion.rol }}</strong>
                  <span
                    v-if="perfilPorRol[opcion.rol]"
                    class="rol-fila__perfil"
                    :class="`rol-fila__perfil--${perfilPorRol[opcion.rol]}`"
                  >
                    {{ ETIQUETA_DE_PERFIL[perfilPorRol[opcion.rol]!] }}
                  </span>
                </span>
                <span class="rol-fila__descripcion">{{ DESCRIPCION_DE_ROL[opcion.rol] }}</span>
                <span v-if="opcion.motivo" class="rol-fila__motivo">
                  <Lock class="rol-fila__candado" aria-hidden="true" />
                  {{ store.textoDeMotivo(opcion.motivo, opcion.cantidad) }}
                </span>
              </span>
            </label>
          </li>
        </ul>

        <SeleccionCursos
          v-if="docenteConPerfilNuevo"
          v-model:seleccion="cursosSeleccionados"
          :cursos="cursos"
          :cargando="cargandoCursos"
        />

        <BaseAlerta v-if="advertencia" tipo="advertencia" :titulo="advertencia.titulo">
          {{ advertencia.detalle }}
        </BaseAlerta>
      </template>

      <BaseAlerta v-if="error" tipo="error">
        {{ error }}
        <template v-for="linea in lineasDeRechazo" :key="linea">
          <br />
          {{ linea }}
        </template>
      </BaseAlerta>
    </div>

    <template #pie>
      <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="cerrar">
        Cancelar
      </BaseBoton>
      <BaseBoton
        variante="primario"
        :cargando="guardando"
        :deshabilitado="!puedeGuardar"
        @click="pedirGuardar"
      >
        Guardar cambios
      </BaseBoton>
    </template>
  </BaseModal>

  <BaseModal
    v-model="confirmando"
    titulo="Confirmar cambios de roles"
    rol="alertdialog"
    :persistente="guardando"
  >
    <div class="gestionar-roles">
      <p class="gestionar-roles__subtitulo">
        Revise lo que se va a modificar en {{ vistaActual?.nombre }}.
      </p>
      <ul class="cambios">
        <li v-for="cambio in cambiosConfirmados" :key="cambio.rol" class="cambio">
          <component
            :is="cambio.agrega ? Plus : Minus"
            class="cambio__signo"
            :class="cambio.agrega ? 'cambio__signo--agrega' : 'cambio__signo--quita'"
            aria-hidden="true"
          />
          <span class="cambio__texto">
            <strong>
              {{ cambio.agrega ? 'Se agregará' : 'Se quitará' }} el rol {{ cambio.rol }}
            </strong>
            <span v-if="cambio.explicacion" class="cambio__explicacion">
              {{ cambio.explicacion }}
            </span>
          </span>
        </li>
      </ul>
    </div>

    <template #pie>
      <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="confirmando = false">
        Volver
      </BaseBoton>
      <BaseBoton variante="eliminar" :cargando="guardando" @click="guardar">
        Confirmar y guardar
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.gestionar-roles {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.gestionar-roles__subtitulo {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.gestionar-roles__persona {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  background: var(--color-fondo);
  border-radius: var(--radio);
}

.gestionar-roles__avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-primario);
  background: var(--color-primario-suave);
  border-radius: var(--radio-pildora);
}

.gestionar-roles__datos {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.gestionar-roles__nombre {
  font-weight: 700;
  color: var(--color-texto);
}

.gestionar-roles__correo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  overflow-wrap: anywhere;
}

.gestionar-roles__lista {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  padding: 0;
  margin: 0;
  list-style: none;
}

.rol-fila {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  cursor: pointer;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.rol-fila--marcado {
  border-color: var(--color-primario);
}

.rol-fila--bloqueado {
  cursor: default;
  color: var(--color-texto-deshabilitado);
  background: var(--color-campo-deshabilitado);
  border-color: var(--color-borde);
}

.rol-fila input[type='checkbox'] {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  accent-color: var(--color-primario);
}

.rol-fila--bloqueado input[type='checkbox'] {
  cursor: not-allowed;
}

.rol-fila__cuerpo {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rol-fila__encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-sm);
}

.rol-fila__perfil {
  padding: 0 var(--espacio-sm);
  font-size: var(--texto-pequeno);
  border-radius: var(--radio-pildora);
}

.rol-fila__perfil--crear,
.rol-fila__perfil--reactivar {
  color: var(--color-exito-texto);
  background: rgba(21, 128, 61, 0.12);
}

.rol-fila__perfil--baja {
  color: var(--color-advertencia-texto);
  background: rgba(217, 119, 6, 0.14);
}

.cambios {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: 0;
  margin: 0;
  list-style: none;
}

.cambio {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-md);
}

.cambio__signo {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin-top: 3px;
}

.cambio__signo--agrega {
  color: var(--color-exito);
}

.cambio__signo--quita {
  color: var(--color-error);
}

.cambio__texto {
  display: flex;
  flex-direction: column;
  font-size: var(--texto-secundario);
  color: var(--color-texto);
}

.cambio__explicacion {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.rol-fila__nombre {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.rol-fila--bloqueado .rol-fila__nombre {
  color: var(--color-texto-secundario);
}

.rol-fila__descripcion,
.rol-fila__motivo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.rol-fila__motivo {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-xs);
  margin-top: var(--espacio-xs);
}

.rol-fila__candado {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  margin-top: 2px;
}
</style>
