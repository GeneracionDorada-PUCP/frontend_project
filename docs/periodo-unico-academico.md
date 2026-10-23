# Periodo académico único para esta iteración

## Diagnóstico presentado antes de editar

AC09 obtenía el año escolar de la asignación del docente, consultaba sus periodos y seleccionaba uno según estado y, en el ajuste anterior, disponibilidad de registros. AC10 recibía el ID de esa selección. Registro de notas consultaba todos los entregables de la asignación, sin limitar periodo, y excluía borradores y padres. Sus consultas de detalle y escritura recibían el ID del entregable.

Los servicios existentes permiten GET /periodo-academico?anioEscolarId=... y también filtrar por estado. Los estados reales son ABIERTO/CERRADO para periodo y POR_ABRIR/ACTIVO/CERRADO para año escolar.

Una transacción de diagnóstico SET TRANSACTION READ ONLY confirmó que el año 2026 está ACTIVO, el Periodo 1 está CERRADO con fecha de cierre y el Periodo 4 está ABIERTO. Los periodos 2 y 3 están cerrados. El año 2027 está POR_ABRIR y no tiene periodos. No se ejecutó ninguna escritura de configuración.

## Política compartida

periodoAcademicoService.obtenerContexto centraliza el alcance solicitado: Periodo de orden 1 del año que pertenece a la asignación. El orden corresponde a la decisión explícita de esta iteración, no a un UUID fijo ni a una suposición de que esté abierto. El ID, estado y año se leen del backend.

- Si no existe exactamente un Periodo 1 del año, se muestra un error identificable y no se realizan consultas o escrituras con IDs inventados.
- Si el año está ACTIVO y el Periodo 1 es el único ABIERTO, se habilitan las operaciones previamente autorizadas.
- Si el Periodo 1 está CERRADO, se utiliza únicamente para consulta y se informa la dependencia de configuración. No se sustituye por el 4.
- Un año distinto de ACTIVO o una configuración ambigua de periodos abiertos también deja el contexto en consulta.

AC09, AC10 y Notas muestran el mismo nombre y estado del periodo. Se retiró el selector de AC09. Los servicios y DTO mantienen periodoAcademicoId; las capacidades existentes para consultar varios periodos permanecen disponibles.

AC09 conserva borradores, publicados, cerrados y jerarquías en el periodo. El store guarda el estado real del periodo y una capacidad de edición separada, sin representar un año cerrado como si el periodo hubiera cambiado de estado. Creación, edición, eliminación, creación hija y ponderaciones se bloquean si el contexto no permite edición.

Notas consulta entregables por asignación y periodo y vuelve a comprobar esos campos en la respuesta. Mantiene hojas y exclusión de BORRADOR. Los entregables CERRADOS solo admiten consulta. Los campos, eliminación de resultados y botón de guardado se bloquean en consulta. Antes de enviar notas se vuelve a consultar el contexto del periodo; las respuestas tardías de otro curso no reemplazan el contexto seleccionado.

La barra y fórmulas de AC10 siguen utilizando el resumen del backend exclusivamente para el ID del periodo compartido. No se calculan promedios ni se consolidan notas en el frontend.

## Configuración que debe coordinar el equipo

1. Para el año escolar 2026, cerrar el Periodo 4 mediante el flujo administrativo autorizado.
2. Reabrir el Periodo 1 mediante ese mismo flujo, verificando que quede como único ABIERTO. El servicio existente rechaza abrirlo mientras otro periodo esté abierto y limpia fechaCierre al reabrir, si no se especifica otra fecha de cierre.
3. Mantener el año ACTIVO y recargar las pantallas para consultar la configuración actualizada.

Cerrar el 4 bloqueará sus operaciones bajo esta política. Reabrir el 1 permitirá gestionar sus entregables autorizados y registrar notas en hojas HABILITADAS. No se trasladan entregables ni notas entre periodos, no se eliminan registros, no cambia el estado individual de los entregables y no se ejecuta consolidación. Los registros del 4 quedan conservados, fuera del periodo visible de esta iteración.

La aplicación de las restricciones de cierre en frontend no añade validaciones al servidor. En el código backend inspeccionado, create/reponderar y guardar notas no comprueban integralmente el estado del periodo. Sigue pendiente coordinar ese control en servidor si debe impedir también solicitudes directas. No se modificó NestJS ni Prisma en este trabajo.

## Archivos y alcance

- services/periodoAcademicoService.ts: resolución compartida, capacidad de edición y error de configuración.
- views/RegistroEntregablesView.vue: contexto informativo sin selector, consultas y bloqueos del periodo compartido.
- views/CalificacionesView.vue: contexto compartido, filtros, consulta sin edición y preservación de navegación y registro autorizado.
- services/calificacionesService.ts: parámetro de periodo en lectura, conservando la firma anterior para otros llamadores.
- services/entregablesService.ts y types/EntregablesApi.ts: estado del año procedente de la asignación.
- stores/entregablesStore.ts: capacidad de edición separada del estado real, con guardas en escrituras.
- components/entregables/EntregableArbol.vue: acciones de edición solo cuando el contexto es editable.
- types/Calificaciones.ts: campos de asignación, periodo y eliminación de lectura.
- __tests__/PeriodoAcademicoCompartido.spec.ts: pruebas nuevas del contexto y flujos de ambos módulos.
- __tests__/RegistroEntregables.spec.ts, CalificacionesRegresion.spec.ts, CrearSubentregables.spec.ts, GestionBorradores.spec.ts y fixtures/entregablesHttp.ts: regresiones adaptadas al Periodo 1 sin selector.
- docs/periodo-unico-academico.md y docs/correccion-entregables-historicos-ac09.md: estado actual y aviso de sustitución del ajuste previo.

Las rutas anteriores son relativas a src/modules/academico salvo docs. El servicio de consulta general de periodos y la lectura auxiliar por asignación del ajuste anterior se mantienen; ya no se utilizan para elegir otro periodo en la interfaz.

Quedan para futuras iteraciones las pantallas de selección, activación y cierre de periodos, y la consolidación de notas. No se modificaron rutas, autenticación ni sidebar. No se ejecutaron commits, push, merge, cambios de rama, migraciones, seed, reset ni db push. Las pruebas utilizan mocks y no escriben en PostgreSQL.

## Verificación final

- npm.cmd run test:unit -- --run src/modules/academico/__tests__: 175 pruebas aprobadas en 15 archivos, con cobertura de periodo compartido, ausencia de selector, aislamiento, consulta de cerrados, guardado autorizado, cierre reciente, estados del año, navegación y AC10.
- npm.cmd run type-check: aprobado.
- npm.cmd run build-only: aprobado.
- ESLint localizado sobre los archivos TypeScript/Vue modificados y nuevos: aprobado.
- git diff --check: aprobado.

La revisión visual con la configuración real queda pendiente. Con los datos actuales se espera consulta del Periodo 1 cerrado y ninguna escritura habilitada; las pruebas de escritura usan exclusivamente el escenario mock de Periodo 1 abierto.
