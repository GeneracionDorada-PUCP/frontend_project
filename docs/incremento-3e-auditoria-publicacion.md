# Incremento 3E — Auditoría previa a publicación de hojas

> Antecedente histórico de la versión `cbbc11c`. La revisión del backend actualizado `00c4212` y la implementación frontend de las tres fases se documentan en [la verificación actual](incremento-3e-verificacion-actual.md). Las restricciones de alcance de este informe anterior fueron ampliadas por el encargo posterior.

Fecha: 2026-10-22. Alcance autorizado: auditoría y, solo si el contrato resulta compatible, 3E.1. No se han implementado 3E.2 ni 3E.3.

## Decisión sobre 3E.1

**La publicación de hojas no se habilitó.** El backend acepta cambiar `estado` a `HABILITADO`, pero no garantiza las condiciones que exige el encargo ni las promesas del modal: permite publicar en un periodo cerrado, editar posteriormente los datos pedagógicos y agregar hijos a un entregable habilitado.

El encargo establece: «Si el servidor permite una publicación que viola las reglas, informa el bloqueo antes de habilitar esa operación como definitiva» e «Implementa únicamente 3E.1 cuando sea compatible con el contrato verificado». Por ello, no se añadió botón, modal ni método de publicación al frontend. No se introdujo una publicación ficticia o protegida únicamente con botones ocultos.

La diferencia de contrato ya detectada en 3D.3 sigue presente en el código actual. Los dos repositorios estaban sin cambios locales al iniciar esta auditoría.

## Resultado de las diez comprobaciones solicitadas

| Pregunta | Resultado verificado |
| --- | --- |
| ¿PATCH permite BORRADOR → HABILITADO? | Sí. `UpdateEntregableDto` hereda parcialmente de `CreateEntregableDto`, cuyo enum admite `HABILITADO`. `EntregablesService.update()` copia `datos.estado` a Prisma sin validar la transición. |
| ¿Existe una operación específica de publicación? | No se encontró un endpoint o método de publicación de entregables. El controlador expone creación, consultas, reponderación, actualización y eliminación. La operación técnicamente disponible sería `PATCH /entregable/:id` con `{ "estado": "HABILITADO" }`. |
| ¿Bloquea publicar un padre con descendientes BORRADOR? | No. `update()` no comprueba estados de hijos ni descendientes al cambiar el estado. Un padre y su hijo pueden quedar HABILITADO/BORRADOR. Esto es un hallazgo para la futura 3E.2, no una autorización para implementarla. |
| ¿Impide crear hijos bajo HABILITADO? | No. `create()`/`validateFKs()` comprueban existencia del padre, curso y periodo compatibles, pero no el estado del padre. |
| ¿Bloquea cambios posteriores a publicar? | No. `update()` permite título, descripción, fecha y cambio de padre sobre HABILITADO. `remove()` también permite eliminar un HABILITADO sin dependencias. No comprueba estados de ancestros para proteger una estructura publicada. |
| ¿Valida el estado del periodo al publicar? | No. En un PATCH de solo estado ni siquiera vuelve a consultar el periodo. Si se cambia su ID, valida existencia, no que esté ABIERTO. Tampoco comprueba año activo o correspondencia del año del periodo con la asignación para esta transición. |
| ¿Comprueba titularidad? | Sí. El controlador aplica JWT/roles y envía usuario/roles al servicio. `validarPropiedadDocente()` comprueba el docente por `asignacion_curso.docente_componente.docente_id`. Director/Administrador tienen la excepción ya existente. |
| ¿Una hoja habilitada queda disponible para notas? | Cumple la condición de estado y de hoja de Registro de notas. El listado la incluye si pertenece al docente; el guardado exige además permisos, configuración de calificación y resultados válidos. La interfaz conserva también el contexto del Periodo 1 editable. La transición sola no garantiza todas esas condiciones. |
| ¿Notas admite únicamente hojas HABILITADAS? | **Para escribir, sí.** Para listar/consultar también admite hojas CERRADAS. Excluye BORRADOR y rechaza padres. No debe confundirse consulta con permiso de escritura. |
| ¿Qué errores devuelve por publicación inválida? | No hay errores de dominio específicos para incumplir estas condiciones: el servicio acepta varias operaciones inválidas según 3E. Existen 400 por DTO/UUID/datos inválidos, 403 por propiedad/roles y 404 por inexistencia. DELETE tiene 409 por evidencias o hijos activos. Estos últimos no constituyen validación de publicación. |

## Evidencia en el código inspeccionado

Referencias relativas desde este documento:

- [Controlador de entregables](../../backend_project/src/modules/academico/entregables/api/entregables.controller.ts): guards en líneas 43–44; PATCH en 241–273; DELETE en 275–307. No contiene ruta específica de publicación.
- [CreateEntregableDto](../../backend_project/src/modules/academico/entregables/api/dto/create-entregable.dto.ts): `estado` opcional y enum en 148–157. También permite enviar un estado inicial distinto de BORRADOR por POST.
- [UpdateEntregableDto](../../backend_project/src/modules/academico/entregables/api/dto/update-entregable.dto.ts): `PartialType(CreateEntregableDto)` en 5–7.
- [Servicio de entregables](../../backend_project/src/modules/academico/entregables/aplicacion/entregables.service.ts): `validateFKs` en 68; propiedad en 169; creación en 219; actualización en 368; asignación directa del estado en 460–461; eliminación en 476. El PATCH no contiene comprobaciones de estado inicial, hoja, periodo activo o bloqueo posterior.
- [Servicio de calificaciones](../../backend_project/src/modules/academico/calificaciones/aplicacion/calificaciones.service.ts): listado en 22–48; validación común de consulta/escritura en 55–100; guardado en 142. Filtra eliminados y BORRADORES, comprueba titularidad, rechaza padres y exige HABILITADO para guardar.
- [Vista de notas](../src/modules/academico/views/CalificacionesView.vue): selección de hojas no borrador y permisos de edición en 42–43. Conserva CERRADO como consulta. No se modificó.
- [Creación de subentregables](../src/modules/academico/utils/creacionSubentregables.ts): bloqueo frontend de padres no BORRADOR. Esa protección no existe de forma equivalente en POST del backend.
- [Estado visual](../src/modules/academico/components/entregables/EntregableEstado.vue): HABILITADO ya se representa como «Publicado». No hace falta crear otro estado.

La titularidad utiliza rutas distintas en ambos servicios: entregables comprueba `docente_componente.docente_id`; calificaciones, `asignacion_curso.docente_id`. No se consultaron datos reales para certificar su equivalencia en todas las asignaciones.

Además, las consultas/escrituras del servicio de calificaciones no validan explícitamente estado del periodo/año ni filtran su listado de progreso por periodo. La interfaz selecciona el periodo compartido y bloquea su edición cuando corresponde. Esta observación se documenta sin alterar Registro de notas.

## Reproducción aislada de los hallazgos

Se ejecutaron **13 comprobaciones automáticas en memoria** sobre el `EntregablesService` real del repositorio, transpilado con el TypeScript ya instalado. Se sustituyeron Prisma por métodos simulados y el mapeador de salida por un mapeo mínimo de IDs/estado. Se conservaron las excepciones reales de NestJS y la lógica de validación del servicio.

No se importó/instanció `PrismaService` ni `PrismaClient`, no se cargó `.env` y no se hizo conexión HTTP o PostgreSQL. Son comprobaciones de la capa de servicio, no pruebas HTTP del despliegue ni de restricciones adicionales que pudieran existir en una base real. El ejecutor fue temporal en memoria; no se añadieron archivos al backend.

| Escenario simulado | Resultado del servicio actual |
| --- | --- |
| Hoja BORRADOR, docente titular, periodo abierto; `update(id, { estado: HABILITADO }, cuenta, ['Docente'])` | Actualiza a HABILITADO una vez. |
| Padre BORRADOR con hijo BORRADOR; mismo PATCH | Padre HABILITADO e hijo BORRADOR: no valida elegibilidad de padre. |
| Hoja BORRADOR con periodo CERRADO; mismo PATCH | Actualiza a HABILITADO; no consulta el periodo. **Bloqueo 3E.1.** |
| Hoja CERRADA; mismo PATCH | Permite CERRADO → HABILITADO. |
| Hoja HABILITADA; PATCH BORRADOR | Permite volver a BORRADOR. |
| Hoja HABILITADA; PATCH título, descripción y fecha | Actualiza los tres campos. **Bloqueo 3E.1.** |
| Hoja HABILITADA; crear hijo con su ID de padre | Crea el hijo. **Bloqueo 3E.1.** |
| Hoja HABILITADA; cambiar padre a otra raíz válida | Cambia su padre. |
| Hoja HABILITADA sin evidencias ni hijos; DELETE | Aplica borrado lógico. |
| Docente ajeno; PATCH HABILITADO | 403 y ninguna escritura simulada. |
| ID inexistente; PATCH HABILITADO | 404 y ninguna escritura simulada. |
| Nodo con hijos activos; DELETE | 409 y ninguna escritura simulada. |
| Nodo con evidencias; DELETE | 409 y ninguna escritura simulada. |

Las comprobaciones de incumplimientos verifican el comportamiento actual; que terminen correctamente **no significa que 3E.1 cumpla las reglas**. No se añadieron pruebas de una interfaz de publicación inexistente ni mocks que simulen un servidor con garantías que todavía no tiene.

## Cambios que necesita coordinar backend

Para desbloquear **únicamente hojas en 3E.1**, el responsable de backend debe definir y aplicar una validación reutilizable de publicación en `EntregablesService.update()` o en una operación específica, si el equipo prefiere incorporarla:

1. Comprobar entregable activo, titularidad, estado inicial BORRADOR y transición permitida a HABILITADO. Evitar cambios de estado arbitrarios por rutas alternativas.
2. Comprobar periodo ABIERTO, año y correspondencia con la asignación usando los registros reales. Respetar la configuración de periodo activo acordada con el equipo.
3. Confirmar ausencia de hijos activos en el momento de escribir. En esta fase, rechazar la publicación de padres.
4. Proteger los datos pedagógicos y relaciones de una hoja HABILITADA frente a PATCH y la creación de hijos frente a POST. Rechazar eliminaciones incompatibles con su estado publicado. Reutilizar estas reglas también para campos en snake_case.
5. Revisar que POST no permita omitir la validación creando directamente un HABILITADO. La opción de limitar creación a BORRADOR o reutilizar la validación requiere acuerdo del equipo.
6. Resolver la concurrencia entre publicación y cambios de estructura. Una lectura previa de hijos/estado seguida de una escritura sin coordinación no garantiza la regla; publicación y operaciones estructurales deben comprobarla de forma consistente al persistir.

No se propone modificar pesos ni fórmulas: la gestión de ponderaciones seguirá pasando por AC10 conforme al contrato que confirme backend.

Propuesta de errores **para acordar, no implementada**: 400 para solicitudes mal formadas; 403 para falta de permiso; 404 para entregable inexistente/eliminado; 409 con motivo claro para estado, periodo o condición de hoja incompatibles con publicar. Mantener un contrato consistente sin confundir estos códigos propuestos con respuestas actuales del servidor.

La validación de **todos los descendientes de padres**, el tratamiento de descendientes CERRADOS y el bloqueo de ramas publicadas se reservan para el contrato de 3E.2/3E.3 y requieren las autorizaciones de fase indicadas por el usuario. No se implementaron ni se asumió CERRADO equivalente a HABILITADO.

## Verificaciones ejecutadas

| Comprobación | Resultado |
| --- | --- |
| Reproducción del servicio con mocks, sin DB | 13 comprobaciones completadas; incumplimientos descritos arriba. |
| Frontend: `npm.cmd run test:unit -- --run src/modules/academico/__tests__` | 204 pruebas aprobadas en 17 archivos. Incluye hojas/borradores/cerrados, jerarquía, creación/edición/eliminación, AC10, navegación y contexto compartido. |
| Backend: `npm.cmd test -- src/modules/academico/calificaciones/aplicacion/calificaciones.service.spec.ts` | 36 pruebas existentes aprobadas con mocks; sin modificar su código. |
| Frontend: `npm.cmd run build` | Correcto. Incluye `vue-tsc --build` y `vite build`. |
| ESLint localizado | Correcto, sin errores ni advertencias en los ocho archivos frontend inspeccionados que se enumeran abajo. |

ESLint se ejecutó sobre `EntregableDetalle.vue`, `EntregableEstado.vue`, `RegistroEntregablesView.vue`, `entregablesStore.ts`, `entregablesApiService.ts`, `entregablesService.ts`, `periodoAcademicoService.ts` y `creacionSubentregables.ts`. Se verificaron archivos existentes; no se aplicó `--fix` ni se cambió su contenido.

Vitest de backend emitió un aviso de configuración sobre `vite-tsconfig-paths` y soporte nativo de Vite; las pruebas terminaron con código 0. No se modificó configuración por quedar fuera de alcance.

## Entrega y siguiente paso

Único archivo añadido en este encargo: `docs/incremento-3e-auditoria-publicacion.md`.

No se cambió código de aplicación, NestJS, Prisma, frontend de notas, rutas, permisos ni datos persistidos. No se ejecutaron migraciones, seed, reset, db push, commits, push, merge o cambios de rama.

**3E.1 sigue pendiente por dependencia de backend.** Una vez corregido y verificado el contrato, podrá implementarse la confirmación de publicación de hojas con PATCH, respuesta autoritativa, control de duplicados, conservación de contexto y tratamiento separado de errores de escritura y recarga. No se avanzará automáticamente a 3E.2 ni 3E.3.
