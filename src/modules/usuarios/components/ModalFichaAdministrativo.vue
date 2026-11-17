<script setup lang="ts">
import { computed } from 'vue';
import { Pencil, ShieldCheck } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';

import type { FilaAdministrativo } from '../types/usuarios';
import { etiquetaEstadoCuenta } from '../utils/estadoCuenta';
import BotonBloqueoUsuario from './BotonBloqueoUsuario.vue';
import PastillasRol from './PastillasRol.vue';

const props = defineProps<{
  abierto: boolean;
  fila: FilaAdministrativo | null;
  /** La ficha es de la persona de la sesión. */
  esUsted?: boolean;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  gestionarRoles: [personaId: string];
  editar: [fila: FilaAdministrativo];
  /** La cuenta se bloqueó o desbloqueó desde la ficha: la lista debe actualizarse. */
  bloqueoCambiado: [];
}>();

const modelAbierto = computed({
  get: () => props.abierto,
  set: (valor) => emit('update:abierto', valor),
});

const nombreCompleto = computed(() =>
  props.fila
    ? [props.fila.nombres, props.fila.apellidoPaterno, props.fila.apellidoMaterno]
        .filter(Boolean)
        .join(' ')
    : '',
);

const iniciales = computed(() =>
  props.fila
    ? `${props.fila.nombres.charAt(0)}${props.fila.apellidoPaterno.charAt(0)}`.toUpperCase()
    : '',
);

/** Los perfiles de docente y de apoderado se deducen de los roles; el de estudiante nunca aplica aquí. */
const resumenDePerfiles = computed(() => {
  const roles = props.fila?.roles ?? [];
  const perfiles = [
    roles.includes('Docente') ? 'docente' : null,
    roles.includes('Apoderado') ? 'apoderado' : null,
  ].filter((perfil) => perfil !== null);
  return perfiles.length === 0
    ? 'Sin perfil de docente, estudiante ni apoderado'
    : `Perfil de ${perfiles.join(' y de ')}`;
});
</script>

<template>
  <BaseModal v-model="modelAbierto" tamano="amplio" titulo="Ficha y Resumen">
    <div v-if="fila" class="ficha">
      <div class="ficha__resumen">
        <span class="ficha__avatar" aria-hidden="true">{{ iniciales }}</span>
        <div class="ficha__resumen-info">
          <h2 class="ficha__nombre">
            {{ nombreCompleto }}
            <span v-if="esUsted" class="ficha__usted">Usted</span>
          </h2>
          <span class="ficha__perfiles">{{ resumenDePerfiles }}</span>
        </div>
      </div>

      <section class="ficha__bloque" aria-labelledby="ficha-datos-titulo">
        <h3 id="ficha-datos-titulo" class="ficha__titulo">Datos personales y de contacto</h3>
        <dl class="ficha__datos">
          <div class="dato">
            <dt>DNI</dt>
            <dd>{{ fila.dni }}</dd>
          </div>
          <div class="dato">
            <dt>Fecha de nacimiento</dt>
            <dd>{{ fila.fechaNacimiento.split('T')[0] }}</dd>
          </div>
          <div class="dato">
            <dt>Género</dt>
            <dd>{{ fila.genero ?? 'No especificado' }}</dd>
          </div>
          <div class="dato">
            <dt>Correo</dt>
            <dd>{{ fila.correoAcceso }}</dd>
          </div>
          <div class="dato">
            <dt>Teléfono</dt>
            <dd>{{ fila.telefono ?? 'No registrado' }}</dd>
          </div>
          <div class="dato">
            <dt>Dirección</dt>
            <dd>{{ fila.direccion ?? 'No registrada' }}</dd>
          </div>
        </dl>
      </section>

      <section
        class="ficha__bloque"
        data-testid="bloque-roles"
        aria-labelledby="ficha-roles-titulo"
      >
        <div class="ficha__cabecera">
          <h3 id="ficha-roles-titulo" class="ficha__titulo">Roles y acceso</h3>
          <BaseBoton
            variante="secundario"
            :icono="ShieldCheck"
            @click="emit('gestionarRoles', fila.personaId)"
          >
            Gestionar roles
          </BaseBoton>
        </div>
        <PastillasRol :roles="fila.roles" />
        <dl class="ficha__datos">
          <div class="dato">
            <dt>Correo de acceso</dt>
            <dd>{{ fila.correoAcceso }}</dd>
          </div>
          <div class="dato">
            <dt>Cuenta</dt>
            <dd
              data-testid="estado-cuenta"
              :class="{ 'dato__valor--bloqueada': fila.estadoCuenta === 'BLOQUEADA' }"
            >
              {{ etiquetaEstadoCuenta(fila.estadoCuenta) }}
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <template #pie>
      <BotonBloqueoUsuario
        v-if="fila"
        :persona-id="fila.personaId"
        :nombre="nombreCompleto"
        @bloqueo-cambiado="emit('bloqueoCambiado')"
      />
      <BaseBoton
        variante="secundario"
        :icono="Pencil"
        :deshabilitado="!fila"
        @click="fila && emit('editar', fila)"
      >
        Editar
      </BaseBoton>
      <BaseBoton variante="primario" @click="modelAbierto = false">Cerrar</BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.ficha {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  min-width: 0;
}

.ficha__resumen {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.ficha__avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 54px;
  height: 54px;
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-primario);
  background: var(--color-primario-suave);
  border-radius: var(--radio-pildora);
}

.ficha__resumen-info {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  min-width: 0;
}

.ficha__nombre {
  margin: 0;
  font-size: var(--texto-subtitulo);
  font-weight: 700;
  color: var(--color-texto);
  overflow-wrap: anywhere;
}

.ficha__usted {
  padding: 1px var(--espacio-sm);
  margin-left: var(--espacio-xs);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-texto-secundario);
  background: var(--color-superficie);
  border-radius: var(--radio);
}

.ficha__perfiles {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.ficha__bloque {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.ficha__cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
}

.ficha__titulo {
  margin: 0;
  font-size: var(--texto-normal);
  font-weight: 600;
  color: var(--color-texto);
}

.ficha__datos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: var(--espacio-md);
  margin: 0;
}

.dato {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dato__valor--bloqueada {
  font-weight: 600;
  color: var(--color-error);
}

.dato dt {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.dato dd {
  margin: 0;
  font-size: var(--texto-secundario);
  font-weight: 500;
  color: var(--color-texto);
  overflow-wrap: anywhere;
}
</style>
