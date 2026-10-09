<script setup lang="ts">
import { ref } from 'vue';
import { ArrowRight, FileText, Plus, X } from '@lucide/vue';

import AppLayout from '@/shared/components/layout/AppLayout.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';

const nombre = ref('');
const correo = ref('correo-invalido');
const contrasena = ref('');
</script>

<template>
  <AppLayout
    nombre-institucion="Colegio de Ejemplo"
    rol="DEMO"
    usuario-nombre="Usuario de Prueba"
    usuario-rol="Rol de prueba"
    anio-escolar="2026"
  >
    <h2>Botones</h2>
    <div class="demo-fila">
      <BaseBoton :icono="Plus">Registrar entregable</BaseBoton>
      <BaseBoton :icono="ArrowRight" posicion-icono="derecha">Siguiente</BaseBoton>
      <BaseBoton variante="secundario" :icono="X">Cancelar</BaseBoton>
      <BaseBoton variante="eliminar">Eliminar</BaseBoton>
      <BaseBoton deshabilitado>Deshabilitado</BaseBoton>
      <BaseBoton cargando>Guardando</BaseBoton>
      <BaseBoton variante="secundario" :icono="FileText">Ver comprobante</BaseBoton>
    </div>

    <h2>Campos</h2>
    <div class="demo-formulario">
      <BaseInput
        v-model="nombre"
        etiqueta="Nombre del entregable"
        obligatorio
        placeholder="Ej. Resolución de problemas con ecuaciones"
        ayuda="Máximo 100 caracteres"
      />
      <BaseInput
        v-model="correo"
        tipo="email"
        etiqueta="Correo"
        obligatorio
        error="Ingrese un correo válido"
      />
      <BaseInput
        v-model="contrasena"
        tipo="password"
        etiqueta="Contraseña"
        obligatorio
        autocomplete="current-password"
      />
      <BaseInput etiqueta="Campo deshabilitado" deshabilitado model-value="No editable" />
    </div>
  </AppLayout>
</template>

<style scoped>
h2 {
  margin: var(--espacio-xxl) 0 var(--espacio-lg);
  font-size: var(--texto-seccion);
}

.demo-fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
}

.demo-formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  max-width: 527px;
}
</style>
