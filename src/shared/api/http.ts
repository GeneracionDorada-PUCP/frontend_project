import axios from 'axios';

/**
 * Funciones que aporta el módulo de Autenticación. Se registran desde allí para que
 * `shared/` no dependa de ningún módulo (la sesión la lleva `modules/auth`).
 */
export interface ConfiguracionSesionHttp {
  obtenerToken: () => string | null;
  alSesionInvalida: () => void;
}

let sesion: ConfiguracionSesionHttp | null = null;

export function configurarSesionHttp(configuracion: ConfiguracionSesionHttp): void {
  sesion = configuracion;
}

/**
 * Tiempo máximo de espera de una petición, en milisegundos. Pasado ese tiempo Axios la aborta y
 * lanza un error, así la pantalla no queda esperando indefinidamente si el servidor no responde.
 * Es el valor por defecto de todas las peticiones; una operación que tarde más (por ejemplo,
 * importar un archivo) puede indicar su propio `timeout` en esa llamada.
 */
export const TIEMPO_ESPERA_MS = 15000;

/** Única instancia de Axios del frontend (Estándar de programación 2.2.10). */
export const http = axios.create({
  // Sin `.env` el login daría 404 en `/auth/login`; en desarrollo `/api` lo reenvía el proxy de Vite.
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: TIEMPO_ESPERA_MS,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = sesion?.obtenerToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Ante un 401 el servidor ya no reconoce la sesión: se avisa para limpiarla y volver al login.
// El error se relanza sin tocarlo; el mensaje para el usuario lo arma `useErrorApi`.
http.interceptors.response.use(
  (respuesta) => respuesta,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      sesion?.alSesionInvalida();
    }
    return Promise.reject(error);
  },
);
