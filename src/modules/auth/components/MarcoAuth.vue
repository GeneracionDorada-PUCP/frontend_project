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
/* 3.6 Marco de pantallas públicas */
.marco {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--color-fondo);
}

.marco__encabezado {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  height: var(--alto-header);
  padding: 0 var(--espaciado-lg);
  background-color: var(--color-superficie);
  border-bottom: 1px solid var(--color-borde);
}

.marco__marca-icono {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--color-primario);
}

.marco__icono-marca {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

.marco__marca-nombre {
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
}

.marco__principal {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-2xl) var(--espaciado-lg);
}

.marco__tarjeta {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xl);
  width: 100%;
  max-width: 440px;
  padding: var(--espaciado-3xl);
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

/* Franja superior de 6 px en --color-primario (Sección 3.6) */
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
  padding: var(--espaciado-lg);
  margin-top: var(--espaciado-2xl);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  text-align: center;
  background-color: var(--color-superficie);
  border-top: 1px solid var(--color-borde);
}

@media (max-width: 767px) {
  .marco__tarjeta {
    padding: var(--espaciado-2xl) var(--espaciado-lg);
  }
}
</style>
