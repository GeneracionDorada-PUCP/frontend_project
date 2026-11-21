import axios from 'axios';

/**
 * Funciones que aporta el módulo de Autenticación. Se registran desde allí para que
 * `shared/` no dependa de ningún módulo (la sesión la lleva `modules/auth`).
 */
export interface ConfiguracionSesionHttp {
  obtenerToken: () => string | null;
  /**
   * El servidor rechazó el token. Recibe el token que se envió en esa petición (null si no se envió
   * ninguno) y el código de error del servidor, si lo trae.
   */
  alSesionInvalida: (token: string | null, codigo?: string) => void;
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

/** Operaciones de cierre/consolidación: pueden procesar todo el grupo y tardar más. */
export const TIEMPO_OPERACION_ACADEMICA_MS = 120000;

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
      const autorizacion: unknown = error.config?.headers?.Authorization;
      const token = typeof autorizacion === 'string' ? autorizacion.replace(/^Bearer /, '') : null;
      const datos: unknown = error.response.data;
      const codigo = (datos as { codigo?: unknown } | null)?.codigo;
      sesion?.alSesionInvalida(token, typeof codigo === 'string' ? codigo : undefined);
    }
    return Promise.reject(error);
  },
);
