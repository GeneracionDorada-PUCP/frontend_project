<script setup lang="ts">
import { computed } from 'vue';
import { Check, X } from '@lucide/vue';

import type { ReglasContrasena } from '@/modules/auth/composables/useReglasContrasena';

/**
 * Lista de requisitos de la contraseña nueva, que se marcan como cumplidos a medida que se escribe. La usan el
 * formulario de contraseña nueva (primer acceso y restablecimiento) y la pantalla de cambio desde el perfil.
 */
interface Props {
  /** Reglas evaluadas en vivo de la contraseña que se está escribiendo. */
  reglas: ReglasContrasena;
  /** Agrega la línea «Las contraseñas coinciden», una vez que se escribió la confirmación. */
  mostrarCoincidencia: boolean;
  /** Agrega la línea «Distinta de la contraseña actual», cuando se pide la actual. */
  mostrarDistintaDeLaActual?: boolean;
}

const props = withDefaults(defineProps<Props>(), { mostrarDistintaDeLaActual: false });

interface Requisito {
  texto: string;
  cumplido: boolean;
}

const requisitos = computed<Requisito[]>(() => {
  const { reglas } = props;
  const lista: Requisito[] = [
    { texto: 'Mínimo 8 caracteres', cumplido: reglas.tieneLongitud.value },
    { texto: 'Al menos una letra mayúscula', cumplido: reglas.tieneMayuscula.value },
    { texto: 'Al menos una letra minúscula', cumplido: reglas.tieneMinuscula.value },
    { texto: 'Al menos un número', cumplido: reglas.tieneNumero.value },
    { texto: 'Al menos un símbolo especial (!@#$%...)', cumplido: reglas.tieneSimbolo.value },
  ];
  if (props.mostrarCoincidencia) {
    lista.push({ texto: 'Las contraseñas coinciden', cumplido: reglas.contrasenasCoinciden.value });
  }
  if (props.mostrarDistintaDeLaActual) {
    lista.push({
      texto: 'Distinta de la contraseña actual',
      cumplido: reglas.distintaDeLaActual.value,
    });
  }
  return lista;
});
</script>

<template>
  <div class="requisitos" aria-live="polite">
    <p class="requisitos__titulo">Requisitos de seguridad:</p>
    <ul class="requisitos__lista">
      <li
        v-for="requisito in requisitos"
        :key="requisito.texto"
        :class="{ 'requisitos__item--cumplido': requisito.cumplido }"
      >
        <component :is="requisito.cumplido ? Check : X" class="requisitos__icono" />
        {{ requisito.texto }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* 4.5 Validador de requisitos de contraseña */
.requisitos {
  padding: var(--espaciado-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.requisitos__titulo {
  margin-bottom: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
}

.requisitos__lista {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  padding: 0;
  margin: 0;
  list-style: none;
}

.requisitos__lista li {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
  transition: color var(--transicion-foco) ease-out;
}

.requisitos__icono {
  flex-shrink: 0;
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-texto-secundario);
}

.requisitos__item--cumplido {
  font-weight: var(--peso-medio);
  color: var(--color-texto) !important;
}

.requisitos__item--cumplido .requisitos__icono {
  color: var(--color-exito);
}
</style>
