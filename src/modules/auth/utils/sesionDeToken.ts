/** Cuántas veces se puede extender una sesión; el servidor es quien lo hace cumplir y esto solo decide el aviso. */
export const MAX_EXTENSIONES_SESION = 1;

/** Fechas del token de la sesión, en segundos desde 1970, y cuántas veces se extendió. */
export interface SesionDeToken {
  emitidoEn: number;
  expiraEn: number;
  extensiones: number;
}

/** Piso del aviso: con tokens muy cortos (pruebas) aún se da un margen mínimo para decidir. */
const AVISO_MINIMO_SEGUNDOS = 10;
/** Techo del aviso: con tokens muy largos no se avisa con demasiada anticipación. */
const AVISO_MAXIMO_SEGUNDOS = 300;
/** Parte de la vida del token en que se avisa, para que el aviso siga la duración configurada. */
const FRACCION_DE_AVISO = 0.1;

/**
 * Lee del token las fechas de la sesión. El cliente no verifica la firma (eso es del servidor): solo
 * necesita saber cuándo vence para avisar. Devuelve null si no es un token con esas fechas.
 */
export function leerSesionDeToken(token: string | null): SesionDeToken | null {
  const parte = token?.split('.')[1];
  if (!parte) {
    return null;
  }
  try {
    const base64 = parte.replace(/-/g, '+').replace(/_/g, '/');
    const binario = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const texto = new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)));
    const { iat, exp, ext } = JSON.parse(texto) as { iat?: unknown; exp?: unknown; ext?: unknown };
    if (typeof iat !== 'number' || typeof exp !== 'number') {
      return null;
    }
    return { emitidoEn: iat, expiraEn: exp, extensiones: typeof ext === 'number' ? ext : 0 };
  } catch {
    return null;
  }
}

/**
 * Segundos antes del vencimiento en que se muestra el aviso: una décima parte de la vida del token, entre
 * 10 s y 5 min, y nunca más de la mitad de su vida. Así cambia sola cuando se cambia la duración del token.
 */
export function segundosDeAviso(vidaSegundos: number): number {
  const proporcional = vidaSegundos * FRACCION_DE_AVISO;
  const acotado = Math.min(Math.max(proporcional, AVISO_MINIMO_SEGUNDOS), AVISO_MAXIMO_SEGUNDOS);
  return Math.min(acotado, vidaSegundos / 2);
}
