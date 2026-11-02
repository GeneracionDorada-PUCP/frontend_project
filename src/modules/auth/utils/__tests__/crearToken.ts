/** Un JWT con el payload dado: la firma no interesa porque el cliente solo lee las fechas. */
export function crearToken(payload: Record<string, unknown>): string {
  const base64Url = (objeto: object) =>
    btoa(JSON.stringify(objeto)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}.firma`;
}
