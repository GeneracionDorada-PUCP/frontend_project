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
.requisitos {
  padding: var(--espacio-md);
  background-color: var(--color-superficie-variante, #f8fafc);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm, 6px);
}

.requisitos__titulo {
  font-size: var(--texto-xs, 0.75rem);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-texto-secundario);
  margin-bottom: var(--espacio-xs);
}

.requisitos__lista {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.requisitos__lista li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--texto-sm, 0.85rem);
  color: var(--color-texto-secundario);
  transition: color 0.2s ease;
}

.requisitos__icono {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--color-error, #ef4444);
}

.requisitos__item--cumplido {
  color: var(--color-exito, #16a34a) !important;
  font-weight: 500;
}

.requisitos__item--cumplido .requisitos__icono {
  color: var(--color-exito, #16a34a);
}
</style>
