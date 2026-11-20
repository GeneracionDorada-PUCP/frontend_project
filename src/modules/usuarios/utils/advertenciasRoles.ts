import type { AdvertenciaRoles } from '../types/usuarios';

/** Frase de cada aviso que el servidor envía cuando un cambio deja al colegio sin Director o con varios. */
const TEXTO_DE_ADVERTENCIA: Record<AdvertenciaRoles, string> = {
  SIN_DIRECTOR: 'El colegio no tiene un Director activo.',
  VARIOS_DIRECTORES: 'Hay más de un Director activo. Debe quedar uno solo.',
};

/** Las frases de los avisos, en el mismo orden en que llegan. */
export function textosDeAdvertencias(advertencias: readonly AdvertenciaRoles[]): string[] {
  return advertencias.map((codigo) => TEXTO_DE_ADVERTENCIA[codigo]);
}
