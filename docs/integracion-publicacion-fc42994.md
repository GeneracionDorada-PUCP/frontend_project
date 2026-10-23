# Integración de Publicar después de actualizar la rama

Fecha: 22 de octubre de 2026. Frontend: `feature/frontend-registro-entregables`, base `fc42994`. Backend inspeccionado: `fix/registro-entregables`, base `00c4212` con las correcciones locales AC09/AC10 ya existentes.

## Inconsistencias encontradas

- Conflictos de integración en `RegistroEntregablesView.vue` y `PublicacionEntregables.spec.ts`.
- Duplicados sin marcadores de conflicto: dos acciones `publicar` en el store, dos métodos HTTP, dos propiedades del servicio y dos manejadores de la vista.
- Dos botones Publicar en el detalle y dos componentes de confirmación.
- La versión incorporada permitía únicamente hojas; la implementación 3E previa permite también padres con todos sus descendientes HABILITADOS.
- El método HTTP duplicado omitía comprobar que el servidor confirmara el ID, el estado y la vigencia del entregable.

## Resultado de la integración

Se conserva el acceso Publicar de las tarjetas y se conecta al mismo flujo del detalle. Ambos usan la evaluación completa del curso/periodo y la jerarquía; se permite publicar hojas y padres válidos. Los descendientes bajo ancestros publicados siguen protegidos.

La confirmación se unificó en `EntregablePublicarConfirmacion.vue`, conservando el nombre incorporado por el compañero e integrando las validaciones, contexto, breadcrumb y resumen de descendientes de 3E. Se retiró el componente duplicado `EntregablePublicacionConfirmacion.vue`.

Cancelar desde una tarjeta vuelve al listado; cancelar desde un detalle vuelve al detalle de origen. La publicación sigue sin ser optimista, evita doble confirmación y revalida autorización, periodo/año y listado completo antes del PATCH. El fallo de una lectura posterior al éxito no provoca otra publicación.

El store y los servicios exponen una sola acción `publicar`. El adaptador conserva la comprobación de la respuesta del servidor y envía exclusivamente `{ estado: 'HABILITADO' }`.

## Archivos corregidos

- `src/modules/academico/views/RegistroEntregablesView.vue`.
- `src/modules/academico/stores/entregablesStore.ts`.
- `src/modules/academico/services/entregablesApiService.ts` y `entregablesService.ts`.
- `src/modules/academico/components/entregables/EntregableArbol.vue`, `EntregableTarjeta.vue`, `EntregableDetalle.vue` y `EntregablePublicarConfirmacion.vue`.
- `src/modules/academico/__tests__/PublicacionEntregables.spec.ts`: conserva las 29 regresiones completas de 3E.
- `src/modules/academico/__tests__/PublicacionAcciones.spec.ts`: conserva y adapta las 13 pruebas incorporadas, y añade tres casos para tarjetas: padre válido, ancestro publicado y cierre de periodo al confirmar.
- `src/modules/academico/__tests__/entregablesApiService.spec.ts`: tres regresiones para respuestas no confirmadas.
- `src/modules/academico/__tests__/fixtures/entregablesHttp.ts`: tipa el cambio de estado del doble sin `any`.

Se conservaron los avances de asignación de cursos y tutoría del commit incorporado y las correcciones backend existentes. No se modificó `.env` ni se accedió a PostgreSQL.

## Verificación

| Comprobación | Resultado |
| --- | --- |
| Suite frontend completa | **776/776**, 62 archivos |
| Subconjunto de publicación y adaptador HTTP | **96/96**, incluido en el total anterior |
| Reauditoría del servicio backend real con Prisma simulado | **19/19**, suite separada |
| Build frontend y type-check | Aprobados |
| ESLint localizado | Aprobado |
| Marcadores de conflicto y definiciones duplicadas revisadas | Eliminados |

No se realizaron commit, push ni cambios de rama. La prueba real de concurrencia en PostgreSQL aislado sigue pendiente conforme al [informe AC09/AC10](incremento-3e-verificacion-actual.md).

## Comprobación manual sugerida

1. Abrir el curso y un periodo abierto. Desde la tarjeta de una hoja BORRADOR, abrir Publicar y cancelar: debe volver al listado.
2. Abrir su detalle, pulsar Publicar y cancelar: debe volver al mismo detalle, con un único botón Publicar.
3. Confirmar una publicación: debe emitir un solo PATCH de estado y actualizar el árbol/detalle tras la respuesta.
4. Probar un padre con descendientes HABILITADOS y otro con un descendiente BORRADOR/CERRADO; solo el primero debe publicarse.
5. Verificar que se mantiene bloqueada la estructura publicada, que AC10 funciona con periodo abierto y que Registro de notas recibe únicamente hojas HABILITADAS.
