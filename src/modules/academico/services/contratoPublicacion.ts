/** Contrato reauditado con las correcciones locales AC09/AC10 sobre 00c4212.
 * Requiere desplegar ese backend junto con este frontend.
 * Negocio y coordinación comprobados con dobles; integración PostgreSQL pendiente.
 * Evidencia y límites: docs/incremento-3e-verificacion-actual.md.
 */
export const contratoPublicacion = Object.freeze({
  hojas: true,
  padres: true,
  motivoHojas:
    'La publicación de hojas requiere un servidor compatible con las reglas de integridad.',
  motivoPadres:
    'La publicación de padres requiere un servidor compatible y todos sus descendientes publicados.',
});
