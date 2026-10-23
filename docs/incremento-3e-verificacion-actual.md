# AC09 3E — correcciones de integridad y reauditoría final

> Actualización posterior: se integró el avance de Publicar de `fc42994` y se corrigieron los conflictos y duplicados. La [verificación de integración](integracion-publicacion-fc42994.md) registra los archivos actuales y las 776 pruebas frontend aprobadas. Los resultados siguientes corresponden a la revisión previa de AC09/AC10.

Fecha: 22 de octubre de 2026.

## Estado del incremento

**IMPLEMENTADO CON PRUEBAS PENDIENTES.**

Los cinco defectos están corregidos en el código local. Pasaron las reglas de negocio, seguridad y coordinación simulada; el frontend habilita publicación de hojas y padres. Quedan pendientes la concurrencia real en PostgreSQL y el recorrido manual contra una instalación aislada con ambos repositorios actualizados. No se certifica integración real con el servidor desplegado.

Este informe reemplaza la decisión anterior de bloqueo. La auditoría histórica se conserva en [incremento-3e-auditoria-publicacion.md](incremento-3e-auditoria-publicacion.md). Los casos B1–B7 del ejecutor de auditoría ahora exigen resultados correctos; ya no afirman los defectos antiguos.

## Versiones inspeccionadas

| Repositorio | Rama | HEAD base |
| --- | --- | --- |
| Backend | `fix/registro-entregables` | `00c4212fe3516b098f906c0a421c5a395d59ac3d` |
| Frontend | `feature/frontend-registro-entregables` | `bf7c6e07fd4c85affa95bc0809881b2f28464b5d` |

Backend inicialmente limpio; frontend con el trabajo 3E ya existente. Se conservaron los cambios previos. Estos HEAD identifican las bases: las correcciones están en el directorio de trabajo, sin commit.

No se ejecutó checkout, pull, merge, reset, commit ni push. No se ejecutaron migraciones, seed, db push, login ni solicitudes HTTP reales. No se modificaron datos de PostgreSQL ni se utilizó la URL compartida de .env.

## Cinco defectos: resultado y evidencia

| Defecto | Métodos afectados y solución | Pruebas que exigen el resultado correcto | Estado del código |
| --- | --- | --- | --- |
| 1. Padres válidos rechazados | `update` / `validarCondicionesPublicacion`: recorrido iterativo por todos los descendientes, sin límite de niveles; cada activo debe estar exactamente HABILITADO. Revalida pedagogía y contexto; modifica solo el estado del objetivo. | Integridad: hoja, hijo, nieto y cadena de 100 niveles; rechaza nieto BORRADOR/CERRADO. Auditoría B1 publica al padre y conserva al hijo. | CORREGIDO |
| 2. Republicación y transiciones | `update` solo admite BORRADOR → HABILITADO mediante una petición que contiene exclusivamente estado. `create` solo crea BORRADOR. | Integridad: republicación HABILITADO/CERRADO, transiciones arbitrarias, POST HABILITADO/CERRADO, publicación mezclada con pedagogía/peso/relaciones. Auditoría B2, B3 y B7. | CORREGIDO |
| 3. Descendientes bajo publicados | `ramaBorrador`, `validarPadre`, `create/update/remove`: comprueban nodo y cadena completa de origen/destino, contexto activo y titularidad. Protegen también descendientes históricos BORRADOR bajo HABILITADO/CERRADO. | Integridad: crear, editar, borrar, mover y asociar competencia bajo ancestro; destino publicado, ciclos, alias contradictorios y titularidad del destino. Auditoría B4 en sus tres operaciones. | CORREGIDO |
| 4. Carrera crear/publicar | `transaccionEntregables`, usado por todas las escrituras AC09/AC10: transacción interactiva y advisory lock PostgreSQL común por curso/periodo, antes de validar y escribir. Los contextos origen/destino se bloquean en orden estable. | Integridad: operaciones simultáneas, forzando primero crear y después primero publicar; solo una termina con éxito en el doble. Auditoría B5 exige ausencia de padre publicado con nuevo hijo BORRADOR. Pruebas específicas de errores de bloqueo. | CORREGIDO en código; PostgreSQL PENDIENTE |
| 5. Reponderación fuera de periodo | `reponderar` y PATCH individual de peso usan `contextoEditable`: periodo ABIERTO, año ACTIVO, año de asignación coincidente, titularidad y pertenencia. Todo el lote se valida antes de escribir, dentro de la transacción. | Integridad: periodo/año cerrados, asignación ajena/inconsistente, elemento inexistente/eliminado/ajeno/duplicado/peso inválido; rollback simulado al fallar la segunda escritura. Auditoría B6 rechaza periodo cerrado. | CORREGIDO |

No se encontró otra escritura de entregables en el código de aplicación fuera de este servicio. POST, PATCH de estado/datos/peso, DELETE y PATCH reponderar pasan por las validaciones comunes. Los guards JWT/roles y las excepciones directivas existentes se conservan.

Los alias camelCase y snake_case se normalizan y se rechazan si contienen valores contradictorios. Los movimientos verifican ambas asignaciones; no se cambia el contexto de un nodo con descendientes mediante una actualización individual.

## Eliminación lógica e inconsistencias

Un descendiente eliminado lógicamente no cuenta para exigir HABILITADO. El recorrido también inspecciona sus relaciones para que un eliminado no oculte descendientes activos: en tal caso rechaza la publicación con un conflicto explícito. También rechaza ciclos, relaciones de otro contexto y padres con competencia asociada.

No se repararon ni publicaron automáticamente datos históricos. Las competencias siguen correspondiendo a hojas.

## Transacciones: alcance y límites

El helper usa PostgreSQL `pg_advisory_xact_lock(3909, hashtext(curso:periodo))` y Prisma READ COMMITTED. Todos los escritores de entregables adquieren el mismo bloqueo de contexto. Al esperar, las consultas siguientes ven el estado confirmado más reciente. Esto protege también inserciones, que un bloqueo únicamente sobre hijos ya existentes no cubre.

Orden: claves de contexto únicas y ordenadas, asignaciones, periodos, años; las filas se ordenan por ID. Los bloqueos FOR SHARE de asignación/periodo/año impiden que esas filas cambien entre la validación y la escritura. Reponderaciones se escriben por ID ordenado. Las consultas están parametrizadas, no hay HTTP dentro de la transacción ni migraciones.

Tiempo de espera de lock: 5 segundos; transacción: 15 segundos. Conflictos/timeout/deadlock reconocidos se traducen a HTTP 409, sin reintentar automáticamente una publicación. Una excepción hace rollback de la transacción.

**Verificado con dobles:** llamadas interactivas, bloqueos comunes, orden de adquisición, dos órdenes de llegada, lecturas tras adquirir el bloqueo, exclusión de escrituras inválidas, validación previa del lote y rollback simulado.

**No verificado en PostgreSQL:** ejecución real del SQL, aislamiento efectivo, esperas de dos conexiones, rollback real, comportamiento del pool y bloqueos concurrentes con cierres de periodo/año.

No se encontró una base aislada configurada ni herramientas PostgreSQL/Docker disponibles en PATH. No se usó la conexión compartida como sustituto. Aprobar estos mocks no demuestra garantías de PostgreSQL.

### Prueba real pendiente

En una base PostgreSQL desechable y expresamente aislada, con esquema compatible y fixtures locales:

1. Instanciar el servicio con Prisma real y dos conexiones; preparar un padre BORRADOR sin hijos, curso autorizado, periodo ABIERTO y año ACTIVO.
2. Forzar con barreras de prueba que POST de hijo adquiera primero el bloqueo y mantenga abierta la transacción. Iniciar publicación del padre desde la segunda conexión; confirmar que espera. Liberar la primera: crear debe completar y publicar debe rechazar por hijo BORRADOR.
3. Restablecer exclusivamente el fixture aislado y forzar el orden inverso. Publicar completa; el POST que esperaba debe rechazar por padre publicado.
4. Confirmar en SQL que nunca existen simultáneamente padre HABILITADO e hijo activo BORRADOR como resultado de ambas operaciones exitosas. Repetir con nietos y con reparentado hacia la rama.
5. Probar timeout, rollback de lote al fallar una escritura y cierre concurrente de periodo/año. Comprobar que no hay cambios parciales ni éxito basado en un contexto ya cerrado.
6. Conservar salida del ejecutor, versiones de Prisma/PostgreSQL y estados finales. Esta prueba queda PENDIENTE; no se ejecutó en esta sesión.

## Archivos backend

Bajo `backend_project/`:

- `src/modules/academico/entregables/aplicacion/entregables.service.ts`: correcciones focalizadas en validación y mutaciones.
- `src/modules/academico/entregables/aplicacion/transaccion-entregables.ts`: coordinación compartida.
- `src/modules/academico/entregables/aplicacion/entregables.service.spec.ts`: conserva las 20 pruebas existentes, adapta Prisma a transacción interactiva y consultas de descendientes; tipos de mocks y lint.
- `src/modules/academico/entregables/aplicacion/entregables-integridad.spec.ts`: 37 regresiones nuevas.
- `src/modules/academico/entregables/aplicacion/transaccion-entregables.spec.ts`: 5 casos de conflictos/propagación.
- `test/fixtures/entregables-memoria.doble.ts`: doble con coordinación simulada por lock, staging y rollback; fuera del build de producción.

Las fórmulas de porcentajes y ponderación se conservan. El resumen se consulta dentro de la misma transacción que repondera. No se exige suma 100: se mantienen pesos finitos entre 0 y 100 y su interpretación relativa. La profundidad del resumen existente no se amplió; la validación de publicación sí recorre toda la profundidad.

No se modificaron modelos, permisos, controladores ni el servicio de calificaciones. Sus 36 pruebas siguen exigiendo hojas HABILITADAS para registrar notas; padres/BORRADOR se rechazan y CERRADO conserva consulta.

## Frontend

Se inspeccionaron `RegistroEntregablesView.vue`, `EntregablePublicacionConfirmacion.vue`, `entregablesStore.ts`, `publicacionEntregables.ts` y el servicio HTTP. Se reutiliza la implementación existente.

Cambios de esta ejecución, bajo `frontend_project/`:

- `src/modules/academico/services/contratoPublicacion.ts`: hojas y padres habilitados tras reauditar el servicio corregido; contrato fijo, sin bypass por entorno.
- `src/modules/academico/__tests__/PublicacionElegibilidad.spec.ts`: expectativa del contrato vigente.
- `src/modules/academico/__tests__/PublicacionContratoVigente.spec.ts`: dos pruebas de store/HTTP con el contrato real sin sustituirlo.
- `src/modules/academico/__tests__/PublicacionEntregables.spec.ts`: comentario actualizado; conserva escenarios compatibles y defensa ante capacidad incompatible.
- `src/modules/academico/__tests__/ContratoPublicacionBackend.audit.ts`: transforma las 19 pruebas para exigir el contrato correcto y carga también el helper transaccional real.
- `docs/incremento-3e-verificacion-actual.md`: este informe.

Se conservan todos los archivos de la implementación frontend previa, incluidos detalle, confirmación, store, servicios, mapper, tipos, vista y regresiones de borradores/creación/ponderaciones.

### Comportamiento habilitado

- Botón Publicar disponible para hoja BORRADOR válida y padre BORRADOR con todos los descendientes activos exactamente HABILITADOS; muestra motivos de bloqueo.
- Confirmación explícita con curso, sección, periodo, breadcrumb, peso, fecha y estados.
- Solicitud real de aplicación: `PATCH /api/entregable/:id`, cuerpo exclusivo `{ "estado": "HABILITADO" }`. En pruebas se intercepta con Axios en memoria.
- Revalida curso autorizado, periodo/año y listado plano completo antes de enviar; no usa solo el árbol visible.
- Sin publicación optimista ni doble confirmación; tras éxito actualiza solo el objetivo y recarga árbol/resumen.
- Si la escritura confirma y falla un GET posterior, muestra que se publicó y ofrece actualizar; no repite el PATCH.
- Mantiene bloqueados datos y estructura de publicados/cerrados, incluidos descendientes bajo ancestros publicados.
- AC10 continúa permitido en contexto activo; cerrar periodo/año impide publicar y reponderar.
- Registro de notas mantiene hojas HABILITADAS y el contexto/breadcrumb.

**Compatibilidad de despliegue:** el frontend desbloqueado requiere este backend corregido. No debe combinarse con un servidor que aún ejecute únicamente el commit base 00c4212 sin estos cambios. No se desplegó ninguno de los repositorios en esta sesión.

## Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| Backend, suite unitaria completa: `npm.cmd test` | **396/396**, 34 archivos |
| Backend, entregables + calificaciones | **98/98**, 4 archivos; subconjunto de la suite completa |
| Backend, entregables tras ubicar el fixture fuera de src | **62/62**, 3 archivos; subconjunto |
| Frontend, `npm.cmd run test:unit -- --run --maxWorkers=4` | **753/753**, 60 archivos |
| Reauditoría explícita: `npx.cmd --no-install vitest run --config vitest.config.backend-audit.ts` | **19/19**, separada de ambas suites |
| Backend build: `npm.cmd run build` | Aprobado |
| Backend type-check: `node node_modules/typescript/bin/tsc --noEmit --incremental false -p tsconfig.json` | Aprobado |
| Frontend build, incluye `vue-tsc --build` | Aprobado |
| Frontend type-check separado | Aprobado |
| Backend lint localizado, Oxlint con tipos | Sin errores ni advertencias |
| Frontend ESLint localizado en TS/Vue modificados/nuevos | Sin errores ni advertencias |
| `git diff --check`, ambos repositorios | Aprobado |

Las pruebas de auditoría se ejecutan desde el frontend pero cargan el servicio y helper backend reales, con Prisma en memoria y mapeadores sustituidos. No forman parte del total 753 ni del total 396. Total automático único: **1168 pruebas aprobadas** (753 + 396 + 19); los subconjuntos no se suman otra vez.

No se ejecutó el E2E de AppModule que inicializa Prisma real, ni pruebas con escrituras contra PostgreSQL compartido. El mensaje de error de AuditoriaService “base de datos caída” es un caso de fallo simulado esperado y aprobado. Vitest backend avisa que vite-tsconfig-paths puede sustituirse por una opción nativa; no afecta el resultado.

Errores de pruebas/build/type-check/lint pendientes: ninguno. Pendientes de entorno: concurrencia real PostgreSQL y recorrido manual integrado.

## Prueba manual del flujo (pendiente, solo entorno aislado)

1. Arrancar ambos repositorios con estas modificaciones y una base de pruebas aislada. Entrar como docente titular y seleccionar curso/periodo abierto de un año activo.
2. Crear padre y una cadena de hijo/nieto BORRADOR con consigna y pesos relativos, por ejemplo 7 y 13. Verificar breadcrumb y que el padre muestra el bloqueo por descendientes pendientes.
3. Abrir el detalle del nieto, pulsar Publicar, revisar contexto y confirmar. En Network debe existir un solo PATCH con únicamente estado. Árbol/detalle deben mostrar HABILITADO tras confirmación.
4. Intentar publicar el padre mientras el hijo siga BORRADOR: debe bloquearse. Publicar el hijo y luego el padre; comprobar que no se modifican los pesos ni se vuelven a publicar descendientes.
5. Intentar agregar, editar, mover, cambiar competencia o eliminar en la rama publicada: interfaz bloqueada y petición directa rechazada por backend. Verificar también un fixture histórico BORRADOR bajo ancestro publicado, sin repararlo automáticamente.
6. Reponderar durante el periodo abierto con pesos cuya suma no sea 100. Confirmar cambio solo de pesos, fórmula relativa coherente y estado conservado. Enviar lote con un ID inválido y comprobar que no cambia ninguno.
7. Cerrar el periodo o año exclusivamente en el fixture aislado: publicación y ambos mecanismos de reponderación deben rechazarse. Probar docente sin titularidad y cambio hacia una asignación ajena.
8. En Registro de notas verificar que solo las hojas HABILITADAS reciben notas; padres y BORRADOR no pueden calificarse. Comprobar consulta de CERRADO.
9. Simular 403/409/500 y fallo de recarga: conservar el contexto, mostrar el error y evitar estado optimista o repetir una publicación ya confirmada.
10. Ejecutar la prueba de concurrencia PostgreSQL descrita arriba y adjuntar su evidencia antes de clasificar el incremento como COMPLETO Y VERIFICADO.
