<script setup lang="ts">
import { GraduationCap } from '@lucide/vue';

import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';

/**
 * Marco de las pantallas públicas de acceso (inicio de sesión y recuperación de contraseña): encabezado con la
 * marca, tarjeta con franja de color y pie. El contenido de cada pantalla, con su propio título
 * `h1`, va en el espacio por defecto, dentro de la tarjeta.
 */
const institucion = useInstitucionStore();
const anioActual = new Date().getFullYear();
</script>

<template>
  <div class="marco">
    <header class="marco__encabezado">
      <span class="marco__marca-icono">
        <GraduationCap class="marco__icono-marca" aria-hidden="true" />
      </span>
      <span class="marco__marca-nombre">{{ institucion.nombre }}</span>
    </header>

    <main class="marco__principal">
      <section class="marco__tarjeta">
        <div class="marco__contenido">
          <slot />
        </div>
      </section>
    </main>

    <footer class="marco__pie">
      © {{ anioActual }} {{ institucion.nombre }}. Todos los derechos reservados.
    </footer>
  </div>
</template>

<style scoped>
.marco {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--color-fondo);
}

.marco__encabezado {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md) var(--espacio-xxl);
  background-color: var(--color-superficie);
  border-bottom: 1px solid var(--color-borde);
}

.marco__marca-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.marco__icono-marca {
  width: 16px;
  height: 16px;
}

.marco__marca-nombre {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.marco__principal {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
}

.marco__tarjeta {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  width: 100%;
  max-width: 480px;
  padding: calc(var(--espacio-xxl) + var(--espacio-md)) var(--espacio-xxl) var(--espacio-xxl);
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra-tarjeta);
}

/* Franja de color en el borde superior de la tarjeta. */
.marco__tarjeta::before {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 6px;
  content: '';
  background-color: var(--color-primario);
}

.marco__contenido {
  display: flex;
  flex-direction: column;
}

.marco__pie {
  padding: var(--espacio-lg);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  text-align: center;
  background-color: var(--color-superficie);
  border-top: 1px solid var(--color-borde);
}

@media (max-width: 767px) {
  .marco__encabezado {
    padding: var(--espacio-md) var(--espacio-lg);
  }

  .marco__tarjeta {
    padding: calc(var(--espacio-xl) + var(--espacio-md)) var(--espacio-lg) var(--espacio-xl);
  }
}
</style>
