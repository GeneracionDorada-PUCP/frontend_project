<script setup lang="ts">
import { ArrowRight, GraduationCap } from '@lucide/vue';
import { useRouter } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { NOMBRE_INSTITUCION } from '@/shared/config/institucion';

const router = useRouter();
const anioActual = new Date().getFullYear();

async function handleContinuar(): Promise<void> {
  await router.push('/login');
}
</script>

<template>
  <div class="home">
    <header class="home__encabezado">
      <span class="home__marca-icono">
        <GraduationCap class="home__icono-marca" aria-hidden="true" />
      </span>
      <span class="home__marca-nombre">{{ NOMBRE_INSTITUCION }}</span>
    </header>

    <main class="home__principal">
      <section class="home__tarjeta" aria-labelledby="home-titulo">
        <div class="home__identidad">
          <span class="home__escudo">
            <GraduationCap class="home__icono-escudo" aria-hidden="true" />
          </span>
          <h1 id="home-titulo" class="home__titulo">{{ NOMBRE_INSTITUCION }}</h1>
          <p class="home__lema">Gestión académica e institucional</p>
        </div>

        <div class="home__bienvenida">
          <h2 class="home__subtitulo">Bienvenido a la plataforma oficial</h2>
          <p class="home__descripcion">
            Para acceder al registro de asistencia estudiantil, control del personal, evaluaciones y
            gestión institucional, ingrese con su cuenta institucional asignada.
          </p>
        </div>

        <BaseBoton bloque :icono="ArrowRight" posicion-icono="derecha" @click="handleContinuar">
          Continuar al inicio de sesión
        </BaseBoton>

        <BaseAlerta tipo="info">
          Acceso reservado a usuarios autorizados. Los accesos al sistema quedan registrados.
        </BaseAlerta>

        <RouterLink class="home__enlace" to="/recuperar-contrasena">
          ¿Olvidó su contraseña?
        </RouterLink>
      </section>
    </main>

    <footer class="home__pie">
      © {{ anioActual }} {{ NOMBRE_INSTITUCION }}. Todos los derechos reservados.
    </footer>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--color-fondo);
}

.home__encabezado {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md) var(--espacio-xxl);
  background-color: var(--color-superficie);
  border-bottom: 1px solid var(--color-borde);
}

.home__marca-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.home__icono-marca {
  width: 16px;
  height: 16px;
}

.home__marca-nombre {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.home__principal {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
}

.home__tarjeta {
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
.home__tarjeta::before {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 6px;
  content: '';
  background-color: var(--color-primario);
}

.home__identidad {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-bottom: var(--espacio-xl);
  border-bottom: 1px solid var(--color-borde);
}

.home__escudo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: var(--espacio-lg);
  color: var(--color-primario);
  background-color: var(--color-primario-suave);
  border-radius: 50%;
}

.home__icono-escudo {
  width: 32px;
  height: 32px;
}

.home__titulo {
  font-size: var(--texto-seccion);
  font-weight: 600;
  color: var(--color-texto);
  text-align: center;
}

.home__lema {
  margin-top: var(--espacio-xs);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

.home__bienvenida {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  text-align: center;
}

.home__subtitulo {
  font-size: var(--texto-subtitulo);
  font-weight: 600;
  color: var(--color-texto);
}

.home__descripcion {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.home__enlace {
  font-size: var(--texto-secundario);
  color: var(--color-primario);
  text-align: center;
  text-decoration: none;
}

.home__enlace:hover {
  text-decoration: underline;
}

.home__enlace:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.home__pie {
  padding: var(--espacio-lg);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  text-align: center;
  background-color: var(--color-superficie);
  border-top: 1px solid var(--color-borde);
}

@media (max-width: 767px) {
  .home__encabezado {
    padding: var(--espacio-md) var(--espacio-lg);
  }

  .home__tarjeta {
    padding: calc(var(--espacio-xl) + var(--espacio-md)) var(--espacio-lg) var(--espacio-xl);
  }
}
</style>
