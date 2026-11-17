/**
 * Deja los elementos en los que alguno de sus campos contiene el texto buscado, sin distinguir mayúsculas.
 * Sin texto no filtra.
 */
export function filtrarPorTexto<T>(
  lista: T[],
  texto: string,
  camposDe: (item: T) => Array<string | null | undefined>,
): T[] {
  const consulta = texto.toLowerCase().trim();
  if (!consulta) {
    return lista;
  }
  return lista.filter((item) =>
    camposDe(item).some((campo) => (campo ?? '').toLowerCase().includes(consulta)),
  );
}

/** Los elementos de una página (la primera es la 1). */
export function paginar<T>(lista: T[], pagina: number, tamano: number): T[] {
  return lista.slice((pagina - 1) * tamano, pagina * tamano);
}
