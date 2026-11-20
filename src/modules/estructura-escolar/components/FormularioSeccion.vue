<script setup lang="ts">
import { computed, ref } from 'vue';
import { Save } from '@lucide/vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import type { DocenteItem } from '@/modules/usuarios/types/usuarios';
import type { Espacio } from '../types/Espacio';
import type { AnioEscolar, Grado, SeccionGradoAnio } from '../types/EstructuraEscolar';
import { nombreTutor, validarSeccion, type FormularioSeccion } from '../utils/secciones';

const props = defineProps<{
  anio: AnioEscolar;
  grados: Grado[];
  secciones: SeccionGradoAnio[];
  docentes: DocenteItem[];
  /** Espacios que se pueden elegir como aula base. */
  espacios: Espacio[];
  seccion: SeccionGradoAnio | null;
  gradoInicialId: string;
  guardando: boolean;
  cargandoDocentes: boolean;
  errorDocentes: string;
  cargandoEspacios: boolean;
  errorEspacios: string;
  mensajeError: string;
}>();
const emit = defineEmits<{
  cerrar: [];
  guardar: [datos: FormularioSeccion];
  recargarDocentes: [];
}>();
const datos = ref<FormularioSeccion>({
  nombre: props.seccion?.nombre ?? '',
  aforo: props.seccion ? String(props.seccion.aforo) : '',
  gradoId: props.seccion?.gradoId ?? props.gradoInicialId,
  tutorDocenteId: props.seccion?.tutorDocenteId ?? '',
  espacioId: props.seccion?.espacioId ?? '',
});
const intento = ref(false);
const errores = computed(() =>
  intento.value
    ? validarSeccion(datos.value, props.grados, props.secciones, props.seccion?.id, props.espacios)
    : {},
);
const opcionesGrado = computed<OpcionSelect[]>(() =>
  props.grados.filter((g) => g.vigente).map((g) => ({ valor: g.id, etiqueta: g.nombre })),
);
const gradoNombre = computed(
  () =>
    props.seccion?.grado?.nombre ??
    props.grados.find((g) => g.id === datos.value.gradoId)?.nombre ??
    'Grado no disponible',
);
const opcionesTutor = computed<OpcionSelect[]>(() => {
  const ocupados = new Set(
    props.secciones.filter((s) => s.id !== props.seccion?.id).map((s) => s.tutorDocenteId),
  );
  const opciones: OpcionSelect[] = [
    { valor: '', etiqueta: 'Sin tutor asignado' },
    ...props.docentes
      .filter((d) => d.activo)
      .map((d) => ({
        valor: d.id,
        etiqueta:
          `${d.persona.nombres} ${d.persona.apellidoPaterno} ${d.persona.apellidoMaterno ?? ''}`.trim(),
        deshabilitado: ocupados.has(d.id),
        insignia: ocupados.has(d.id)
          ? { estado: 'inactivo' as const, etiqueta: 'Con tutoría' }
          : undefined,
      })),
  ];
  if (
    props.seccion?.tutorDocenteId &&
    !opciones.some((o) => o.valor === props.seccion!.tutorDocenteId)
  ) {
    opciones.push({
      valor: props.seccion.tutorDocenteId,
      etiqueta: `${nombreTutor(props.seccion)} (actual)`,
      deshabilitado: true,
    });
  }
  return opciones;
});
/** Aulas base ya tomadas por otras secciones del año: no se pueden elegir. */
const aulasOcupadas = computed(
  () =>
    new Set(
      props.secciones
        .filter((s) => s.id !== props.seccion?.id && s.espacioId)
        .map((s) => s.espacioId),
    ),
);
const opcionesAulaBase = computed<OpcionSelect[]>(() => {
  const opciones: OpcionSelect[] = [
    { valor: '', etiqueta: 'Sin aula base' },
    ...props.espacios
      .filter((e) => e.activo)
      .map((e) => ({
        valor: e.id,
        etiqueta: `${e.nombre} · capacidad ${e.capacidad}`,
        deshabilitado: aulasOcupadas.value.has(e.id),
        insignia: aulasOcupadas.value.has(e.id)
          ? { estado: 'inactivo' as const, etiqueta: 'Con otra sección' }
          : undefined,
      })),
  ];
  const actual = props.seccion?.espacio;
  if (actual && !opciones.some((o) => o.valor === actual.id)) {
    opciones.push({
      valor: actual.id,
      etiqueta: `${actual.nombre} · capacidad ${actual.capacidad} (actual)`,
      deshabilitado: true,
    });
  }
  return opciones;
});
const aulaBase = computed<ValorSelect>({
  get: () => datos.value.espacioId ?? '',
  set: (valor) => {
    datos.value.espacioId = typeof valor === 'string' ? valor : '';
  },
});
const grado = computed<ValorSelect>({
  get: () => datos.value.gradoId || null,
  set: (valor) => {
    datos.value.gradoId = typeof valor === 'string' ? valor : '';
  },
});
const tutor = computed<ValorSelect>({
  get: () => datos.value.tutorDocenteId,
  set: (valor) => {
    datos.value.tutorDocenteId = typeof valor === 'string' ? valor : '';
  },
});
function cerrar(): void {
  if (!props.guardando) {
    emit('cerrar');
  }
}
function guardar(): void {
  if (props.guardando) {
    return;
  }
  intento.value = true;
  if (Object.keys(errores.value).length) {
    return;
  }
  emit('guardar', { ...datos.value, nombre: datos.value.nombre.trim() });
}
</script>

<template>
  <BaseModal
    :model-value="true"
    :titulo="seccion ? 'Editar sección' : 'Agregar sección'"
    :persistente="guardando"
    @update:model-value="cerrar"
  >
    <form id="formulario-seccion" class="formulario-seccion" novalidate @submit.prevent="guardar">
      <dl class="contexto-seccion">
        <div>
          <dt>Año escolar</dt>
          <dd>{{ anio.anio }}</dd>
        </div>
        <div v-if="seccion">
          <dt>Grado</dt>
          <dd>{{ gradoNombre }}</dd>
        </div>
      </dl>
      <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
      <BaseSelect
        v-if="!seccion"
        v-model="grado"
        etiqueta="Grado"
        :opciones="opcionesGrado"
        obligatorio
        :deshabilitado="guardando"
        :error="errores.gradoId"
      />
      <BaseInput
        v-model="datos.nombre"
        etiqueta="Nombre de sección"
        placeholder="Ej. A, B o Única"
        obligatorio
        maxlength="100"
        :deshabilitado="guardando"
        :error="errores.nombre"
      />
      <BaseInput
        :model-value="datos.aforo"
        @update:model-value="datos.aforo = String($event)"
        etiqueta="Aforo"
        tipo="number"
        min="1"
        step="1"
        inputmode="numeric"
        obligatorio
        :deshabilitado="guardando"
        :error="errores.aforo"
      />
      <BaseSelect
        v-model="tutor"
        etiqueta="Docente tutor (opcional)"
        :opciones="opcionesTutor"
        :cargando="cargandoDocentes"
        :deshabilitado="guardando || !!errorDocentes"
        :error="errores.tutorDocenteId"
        ayuda="Un docente puede tener una tutoría por año escolar."
      />
      <BaseSelect
        v-model="aulaBase"
        etiqueta="Aula base (opcional)"
        :opciones="opcionesAulaBase"
        :cargando="cargandoEspacios"
        :deshabilitado="guardando"
        :error="errores.espacioId"
        ayuda="El aula donde la sección recibe sus clases. Un aula es base de una sola sección por año."
      />
      <BaseAlerta v-if="errorEspacios" tipo="advertencia">
        {{ errorEspacios }} Puede guardar sin elegir el aula base.
      </BaseAlerta>
      <BaseAlerta v-if="errorDocentes" tipo="advertencia">
        {{ errorDocentes }} Puede guardar sin cambiar la tutoría.
        <BaseBoton
          variante="secundario"
          :deshabilitado="guardando"
          @click="emit('recargarDocentes')"
          >Reintentar docentes</BaseBoton
        >
      </BaseAlerta>
      <p class="ayuda-seccion">
        La sección se registra para todo el año escolar. El horario se configura después, desde
        Operaciones.
      </p>
    </form>
    <template #pie>
      <BaseBoton variante="secundario" :deshabilitado="guardando" @click="cerrar"
        >Cancelar</BaseBoton
      >
      <BaseBoton tipo="submit" form="formulario-seccion" :icono="Save" :cargando="guardando">{{
        guardando ? 'Guardando…' : 'Guardar sección'
      }}</BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.formulario-seccion {
  display: grid;
  gap: var(--espacio-lg);
}
.contexto-seccion {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  margin: 0;
  padding: var(--espacio-lg);
  background: var(--color-fondo);
  border-radius: var(--radio);
}
.contexto-seccion div {
  flex: 1;
  min-width: 0;
}
.contexto-seccion dt,
.ayuda-seccion {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
.contexto-seccion dd {
  margin: var(--espacio-xs) 0 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.formulario-seccion :deep(.base-alerta .base-boton) {
  margin-top: var(--espacio-sm);
}
@media (max-width: 480px) {
  .base-boton {
    flex: 1 1 100%;
  }
}
</style>
