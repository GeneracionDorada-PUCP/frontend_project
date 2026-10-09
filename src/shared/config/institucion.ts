/**
 * Nombre de la institución que se muestra en las pantallas públicas (inicio e inicio de sesión), donde
 * todavía no hay una sesión de la que leerlo. Se configura por despliegue con `VITE_INSTITUCION_NOMBRE`.
 */
export const NOMBRE_INSTITUCION: string =
  import.meta.env.VITE_INSTITUCION_NOMBRE ?? 'Colegio San Martín';
