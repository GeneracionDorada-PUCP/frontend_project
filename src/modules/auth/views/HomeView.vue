<script setup lang="ts">
import { ArrowRight, GraduationCap } from '@lucide/vue';
import { useRouter } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';

const router = useRouter();
const institucion = useInstitucionStore();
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
      <span class="home__marca-nombre">{{ institucion.nombre }}</span>
    </header>

    <main class="home__principal">
      <section class="home__tarjeta" aria-labelledby="home-titulo">
        <div class="home__identidad">
          <span class="home__escudo">
            <GraduationCap class="home__icono-escudo" aria-hidden="true" />
          </span>
          <h1 id="home-titulo" class="home__titulo">{{ institucion.nombre }}</h1>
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
      </section>
    </main>

    <footer class="home__pie">
      © {{ anioActual }} {{ institucion.nombre }}. Todos los derechos reservados.
    </footer>
  </div>
</template>

<style scoped>
/* 3.6 Marco de pantallas públicas */
.home {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--color-fondo);
}

.home__encabezado {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  height: var(--alto-header);
  padding: 0 var(--espaciado-lg);
  background-color: var(--color-superficie);
  border-bottom: 1px solid var(--color-borde);
}

.home__marca-icono {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--color-primario);
}

.home__icono-marca {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

.home__marca-nombre {
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
}

.home__principal {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-2xl) var(--espaciado-lg);
}

.home__tarjeta {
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
  padding-bottom: var(--espaciado-xl);
  border-bottom: 1px solid var(--color-borde);
}

.home__escudo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--espaciado-5xl);
  height: var(--espaciado-5xl);
  margin-bottom: var(--espaciado-lg);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-circulo);
}

.home__icono-escudo {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

.home__titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  text-align: center;
}

.home__lema {
  margin-top: var(--espaciado-xs);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

.home__bienvenida {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  text-align: center;
}

.home__subtitulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.home__descripcion {
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.home__pie {
  padding: var(--espaciado-lg);
  margin-top: var(--espaciado-2xl);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  text-align: center;
  background-color: var(--color-superficie);
  border-top: 1px solid var(--color-borde);
}

@media (max-width: 767px) {
  .home__tarjeta {
    padding: var(--espaciado-2xl) var(--espaciado-lg);
  }
}
</style>
