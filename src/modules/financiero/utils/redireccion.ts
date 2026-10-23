/**
 * Redirige el navegador a una URL externa (la pasarela de pagos). Está aislado en una función
 * para poder reemplazarlo en las pruebas, donde `window.location` no se puede asignar.
 */
export function redirigirA(url: string): void {
  window.location.assign(url);
}
