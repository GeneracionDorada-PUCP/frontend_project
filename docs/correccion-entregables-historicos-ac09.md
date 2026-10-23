# Consulta de entregables anteriores en AC09

> Diagnóstico histórico. La selección inicial y las pruebas descritas aquí fueron sustituidas por el alcance de periodo único en [periodo-unico-academico.md](periodo-unico-academico.md). AC09 ya no ofrece un selector ni elige automáticamente otro periodo por disponibilidad de registros.

## Causa comprobada

AC09 seleccionaba siempre el periodo ABIERTO al entrar a un curso, incluso cuando no contenía entregables. Registro de notas consulta GET /entregable/asignacion/:id, que no limita el periodo. Por eso un mismo curso podía verse vacío en AC09 y mostrar evaluaciones anteriores en Notas.

La selección del abierto ya estaba presente antes de 3D.1 (revisión 0bafd65); 3D.1 y 3D.2 no introdujeron un filtro de lectura por BORRADOR. La distribución de los registros entre periodos hizo visible esa diferencia.

Se contrastó el código con dos transacciones de diagnóstico declaradas SET TRANSACTION READ ONLY. En la lectura había 12 entregables activos en el periodo 1, CERRADO, incluidos los 5 HABILITADOS, y 7 BORRADORES nuevos en el periodo 4, ABIERTO. Los registros nuevos incluían dos raíces y cinco descendientes. No se encontraron padres ausentes ni padres de otro contexto entre los registros activos. Los años de las asignaciones y de sus periodos coincidían. No se extrajeron datos personales ni se escribieron registros.

El estado CERRADO del periodo no significa que todos sus entregables estén en estado CERRADO: se conservan sus estados individuales.

## Revisión de las rutas y filtros

- El curso usa asignacionId del endpoint de asignaciones y lo conserva como asignacionCursoId real.
- GET /entregable recibe asignacionCursoId y periodoAcademicoId; no recibe estado ni soloPadres. NestJS solo añade un filtro por estado cuando se envía explícitamente.
- El listado y mapeador conservan BORRADOR, HABILITADO y CERRADO. Excluyen eliminados y contextos diferentes. No filtran por fecha de creación ni por ausencia de competencia.
- Los hijos se reconstruyen por ID del padre. Las ramas inválidas se apartan con error; esa condición no estaba presente en los registros activos inspeccionados.
- El store limita las respuestas tardías mediante versionCarga. La consulta auxiliar añadida por esta corrección nunca sustituye el listado del store ni mezcla periodos.
- Registro de notas mantiene su consulta por asignación, la selección de hojas y la exclusión de BORRADOR. No se modificó ninguno de sus archivos.
- Se observó que el normalizador rechaza relaciones anidadas contradictorias, pero no hay evidencia de que fueran la causa de este caso. No se modificó esa validación.

## Corrección limitada a la selección inicial

1. Se consulta el endpoint existente por asignación para identificar los periodos con entregables activos de ese mismo curso, sin discriminar estados.
2. Si el periodo abierto tiene datos, se conserva como selección inicial.
3. En caso contrario, se selecciona el periodo de mayor orden que tenga entregables.
4. Si no hay datos, o falla la consulta auxiliar, se mantiene el criterio anterior: abierto y, en su ausencia, primer periodo disponible.

La consulta definitiva sigue siendo por curso y periodo seleccionados. Cambiar manualmente al abierto vacío lo mantiene vacío; no se mezclan entregables históricos ni se cambia de periodo automáticamente después de la selección inicial. Los periodos cerrados conservan las restricciones de escritura existentes. Para crear en el abierto, se selecciona ese periodo en el control actual.

## Archivos

| Archivo | Cambio |
| --- | --- |
| src/modules/academico/views/RegistroEntregablesView.vue | Selección inicial con conocimiento de los periodos que contienen datos. |
| src/modules/academico/services/entregablesApiService.ts | Lectura auxiliar mediante el endpoint existente por asignación; devuelve únicamente IDs de periodos activos en el curso. |
| src/modules/academico/services/entregablesService.ts | Exposición de esa lectura. |
| src/modules/academico/__tests__/fixtures/entregablesHttp.ts | Simulación del endpoint por asignación en memoria. |
| src/modules/academico/__tests__/EntregablesHistoricos.spec.ts | Siete pruebas nuevas de selección, estados, históricos, descendientes, aislamiento, eliminados y recargas. |
| docs/correccion-entregables-historicos-ac09.md | Diagnóstico y verificación. |

## Verificación

Antes del cambio, tres pruebas nuevas fallaron porque se seleccionaba el periodo vacío o el primer cerrado en lugar del último con datos. Después del cambio:

- npm.cmd run test:unit -- --run src/modules/academico/__tests__: 169 pruebas aprobadas en 15 archivos. Incluye las siete nuevas y la regresión existente que excluye borradores en Registro de notas.
- npm.cmd run type-check: aprobado.
- npm.cmd run build-only: aprobado.
- ESLint localizado en los cinco archivos TypeScript/Vue modificados o nuevos: aprobado.
- git diff --check: aprobado.

Todas las pruebas usan mocks. No se recrearon entregables ni se modificaron registros persistidos, NestJS, Prisma, ponderaciones, publicación, creación hija, rutas, autenticación o sidebar. No se ejecutaron migraciones, seeds ni operaciones de Git de escritura. La comprobación visual con el backend en ejecución queda para la revisión del usuario.
