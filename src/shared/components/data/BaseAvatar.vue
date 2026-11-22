<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  /** Nombre completo; de aquí salen las iniciales cuando no hay foto. */
  nombre?: string;
  /** Iniciales explícitas (1 o 2 letras). Tienen prioridad sobre `nombre`. */
  iniciales?: string;
  /** Foto opcional; se recorta en círculo. */
  src?: string;
  /** Tamaños oficiales: sm 32 px, md 40 px (tablas y listas), lg 48 px, xl 64 px. */
  tamano?: 'sm' | 'md' | 'lg' | 'xl';
}

const props = withDefaults(defineProps<Props>(), {
  nombre: undefined,
  iniciales: undefined,
  src: undefined,
  tamano: 'md',
});

const textoIniciales = computed(() => {
  if (props.iniciales) {
    return props.iniciales.trim().slice(0, 2).toUpperCase();
  }
  const partes = (props.nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return '';
  }
  const primera = partes[0] ?? '';
  const ultima = partes.length > 1 ? (partes[partes.length - 1] ?? '') : '';
  return `${primera.charAt(0)}${ultima.charAt(0)}`.toUpperCase();
});
</script>

<template>
  <span
    class="base-avatar"
    :class="`base-avatar--${tamano}`"
    :role="nombre ? 'img' : undefined"
    :aria-label="nombre"
    :aria-hidden="nombre ? undefined : 'true'"
  >
    <img v-if="src" class="base-avatar__imagen" :src="src" alt="" />
    <span v-else class="base-avatar__iniciales" aria-hidden="true">{{ textoIniciales }}</span>
  </span>
</template>

<style scoped>
/* Anexo v4.1 §3.2.4: círculo de un solo tinte (primario); nunca un color por persona */
.base-avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--avatar-md);
  height: var(--avatar-md);
  overflow: hidden;
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  line-height: 1;
  color: var(--color-primario);
  user-select: none;
  background-color: var(--color-primario-10);
  border-radius: var(--radio-circulo);
}

.base-avatar--sm {
  width: var(--avatar-sm);
  height: var(--avatar-sm);
  font-size: var(--fuente-pequeno);
}

.base-avatar--md {
  width: var(--avatar-md);
  height: var(--avatar-md);
  font-size: var(--fuente-secundario);
}

.base-avatar--lg {
  width: var(--avatar-lg);
  height: var(--avatar-lg);
  font-size: var(--fuente-cuerpo);
}

.base-avatar--xl {
  width: var(--avatar-xl);
  height: var(--avatar-xl);
  font-size: var(--fuente-titulo-3);
}

.base-avatar__imagen {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
