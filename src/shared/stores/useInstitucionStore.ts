import { ref } from 'vue';
import { defineStore } from 'pinia';

import { obtenerNombreInstitucion } from '@/shared/services/institucionService';

/** Nombre que se muestra mientras no se conoce el de la institución (primera visita sin conexión). */
export const NOMBRE_RESPALDO = 'Colegio';

/** Clave del navegador donde queda el último nombre conocido, para mostrarlo sin esperar al servidor. */
export const CLAVE_NOMBRE_GUARDADO = 'institucion_nombre';

/** Último nombre guardado en el navegador, o `null` si no hay o el navegador no deja leerlo. */
function leerNombreGuardado(): string | null {
  try {
    return localStorage.getItem(CLAVE_NOMBRE_GUARDADO);
  } catch {
    return null;
  }
}

function guardarNombre(nombre: string): void {
  try {
    localStorage.setItem(CLAVE_NOMBRE_GUARDADO, nombre);
  } catch {
    // Sin almacenamiento el nombre vive solo en memoria hasta recargar la página.
  }
}

/**
 * Nombre de la institución que muestran las pantallas. Parte del último nombre guardado en el navegador
 * (o «Colegio») y se actualiza con `cargar()`, que no bloquea la pantalla ni muestra errores.
 */
export const useInstitucionStore = defineStore('institucion', () => {
  const nombre = ref<string>(leerNombreGuardado() ?? NOMBRE_RESPALDO);

  /** Lee el nombre del servidor; si falla, deja el que ya había. */
  async function cargar(): Promise<void> {
    try {
      nombre.value = await obtenerNombreInstitucion();
      guardarNombre(nombre.value);
    } catch {
      // La pantalla ya muestra el último nombre conocido o «Colegio»: no hay nada que avisar.
    }
  }

  return { nombre, cargar };
});
