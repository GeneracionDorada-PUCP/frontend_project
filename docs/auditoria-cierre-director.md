# Auditoría funcional y presentación del cierre del Director

## Alcance

Cambios exclusivos de frontend. No se modificaron reglas del backend, datos PostgreSQL, notas, estados de periodos ni se ejecutaron aperturas o cierres reales. Las pruebas de acciones usan servicios simulados.

## Contrato actual

`GET /api/cierre-general/periodos/:periodoAcademicoId` devuelve `puedeCerrar`, estado del periodo, asignaciones con `bloquea`, `motivo`, `observaciones` y `detalleBloqueos`, resumen y bloqueos anuales. El detalle no incluye una clasificación individual de severidad ni una confirmación de que un curso EN_PROCESO esté listo para finalizar.

El filtro de sección del endpoint limita filas y resumen, pero `puedeCerrar` es global. La nueva vista solicita la respuesta sin ese filtro y filtra localmente, para conservar siempre el resumen institucional completo.

## Respuestas de la auditoría

1. **Finalización de asignación (AC-H25).** Se comprueba titularidad, consistencia del año, periodo ABIERTO e idempotencia. Una configuración INCOMPLETA bloquea; NO_EVALUABLE no exige competencias. Actualmente `validar` retorna antes de revisar cobertura y resultados cuando el periodo no es el último. En el último periodo sí consulta cobertura, resultados, exoneraciones y cobertura anual. No se ha corregido ni extendido esa regla en este trabajo.
2. **Cierre global.** Requiere periodo ABIERTO, asignaciones existentes, configuración válida, finalización de las asignaciones evaluables y completitud de resultados oficiales persistidos. En el último periodo se agregan validaciones anuales. El frontend utiliza exclusivamente `puedeCerrar` para habilitar la acción; un progreso del 100 % no sustituye ese permiso.
3. **SIN_ENTREGABLE_EVALUABLE en B1.** El servicio de seguimiento añade este detalle a partir del catálogo de cobertura. No implica por sí mismo un impedimento de AC-H25 durante B1. Se muestra como información en periodos intermedios, sin cambiar el valor global `bloquea` de la asignación.
4. **PENDIENTE.** Con hojas pendientes indica evidencias por completar; sin hojas puede significar ausencia de consolidación oficial. El contrato no permite concluir que una competencia sea no trabajada solo por aparecer PENDIENTE. Además, la lectura persistida actual trata PENDIENTE sin nivel como NO_TRABAJADA: es una interpretación existente del backend, no una regla nueva del panel.
5. **Cobertura anual.** La validación anual del cierre global se invoca únicamente para el último periodo. El mensaje anterior sobre validaciones anuales era genérico y los diagnósticos de cobertura podían parecer exigencias anuales en B1. Ahora la cobertura informativa se diferencia y la sección anual solo aparece si el backend devuelve bloqueos anuales.
6. **Educación Física y exoneraciones.** La consolidación excluye de las evidencias exigidas las autorizaciones aplicables. EXONERADO_SIN_NOTA no representa cero, C ni una nota faltante; NO_VERIFICABLE requiere revisión. El panel solo representa estos estados recibidos y no concede ni modifica exoneraciones.
7. **Incompletos = 0 con pendientes.** Ese contador corresponde a configuraciones curriculares INCOMPLETAS. No cuenta notas, validaciones ni cursos pendientes de finalización. Se renombró a «Configuración curricular incompleta» y se separó de «Por finalizar» y de los bloqueos del cierre.

## Presentación implementada

- Resumen global del año y periodo, finalizadas, por finalizar, configuraciones incompletas, progreso y mensaje de preparación.
- Seguimiento agrupado por sección con filtros locales de sección y docente, sin mezclar filas de secciones distintas.
- Tabla compacta: curso, sección, docente, estado, pendientes y Ver detalle.
- Modal de solo lectura con diagnósticos agrupados por motivo y nombre del estudiante. Sin UUID visibles; si falta el nombre en la respuesta, se informa esa limitación en lugar de inventarlo.
- Distinción entre finalización docente pendiente, consolidación oficial pendiente y cierre institucional autorizado. EN_PROCESO no equivale a errores de validación.
- Los controles existentes de apertura y cierre conservan sus servicios y confirmaciones. No se invocaron contra el servidor durante este trabajo.

## Archivos principales

- [Vista del Director](../src/modules/academico/views/CierreGeneralView.vue)
- [Panel de seguimiento](../src/modules/academico/components/evaluaciones/SeguimientoCierrePanel.vue)
- [Detalle de solo lectura](../src/modules/academico/components/evaluaciones/DetallePreparacionCierre.vue)
- [Clasificación de presentación](../src/modules/academico/utils/seguimientoCierre.ts)

## Validación

Las pruebas frontend cubren finalización docente pendiente sin diagnósticos, notas obligatorias pendientes, NO_TRABAJADA, cobertura informativa en B1, exoneraciones, asignaciones finalizadas, autorización global del backend, filtros sin modificación del permiso, y ocultación de identificadores. Las pruebas backend existentes se ejecutaron sin modificar su lógica.

No se comprobó visualmente con una sesión de Director: la pestaña compartida estaba en login. No se solicitó ni cambió de cuenta.
