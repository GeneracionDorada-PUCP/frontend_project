<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowRight, FileText, Plus, X } from '@lucide/vue';

import AppLayout from '@/shared/components/layout/AppLayout.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { correo as reglaCorreo, obligatorio, validar } from '@/shared/utils/validadores';

const nombre = ref('');
const correo = ref('correo-invalido');
const contrasena = ref('');
const alertaVisible = ref(true);

const errorCorreo = computed(() => validar(correo.value, obligatorio(), reglaCorreo()));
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
        etiqueta="Correo (se valida al escribir)"
        obligatorio
        :error="errorCorreo"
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

    <h2>Alertas</h2>
    <div class="demo-formulario">
      <BaseAlerta tipo="exito" titulo="El entregable se registró correctamente">
        Se programó ENT-016: Resolución de problemas con ecuaciones para el 15/09/2026.
      </BaseAlerta>
      <BaseAlerta tipo="info"> El registro del estudiante no equivale a una matrícula. </BaseAlerta>
      <BaseAlerta tipo="advertencia" titulo="No se puede asignar el horario">
        El docente ya tiene una clase en el horario seleccionado.
      </BaseAlerta>
      <BaseAlerta v-if="alertaVisible" tipo="error" cerrable @cerrar="alertaVisible = false">
        No se pudo registrar el pago. Intente nuevamente.
      </BaseAlerta>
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
