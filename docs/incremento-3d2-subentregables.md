# Incremento 3D.2: creación de subentregables

La creación reutiliza el formulario, confirmación, store, POST y mapeadores de AC09. El padre se toma del detalle seleccionado; no se introduce su ID ni se selecciona otro curso o periodo. Las raíces mantienen su peso inicial de 1. Para hijos se introduce un peso entre 0 y 100, inicialmente 1, sin exigir que los hermanos sumen 100.

La acción requiere una rama válida del contexto seleccionado, periodo ABIERTO, padre BORRADOR y competenciaId explícitamente null. Si la API omite la asociación de competencia, la acción no se ofrece. Antes del POST el store vuelve a consultar GET /entregable/:id y comprueba otra vez el padre. No elimina competencias ni publica registros.

## Validaciones comprobadas en el backend local

Se inspeccionaron CreateEntregableDto, EntregablesController, EntregablesService, EntregableEntity y las consultas Prisma, sin acceder a PostgreSQL.

| Regla | Comportamiento del servidor inspeccionado |
| --- | --- |
| Autenticación y permisos | POST usa JWT, roles y validación de titularidad de la asignación para docentes. |
| Identificadores | El DTO valida UUID v4 de asignación, periodo y padre. El ID nuevo lo genera la persistencia. |
| Padre | Debe existir y no estar eliminado. Debe coincidir con asignación y periodo del hijo. |
| Datos pedagógicos | Título y descripción obligatorios; título de hasta 150 caracteres; fecha opcional. |
| Peso | Número entre 0 y 100. No exige sumar 100 entre hermanos. |
| Estado inicial | Por defecto BORRADOR, pero el DTO admite los tres estados. Este frontend envía BORRADOR explícitamente. |
| Padre BORRADOR | No se valida en create. Este incremento lo restringe en interfaz y store. |
| Periodo abierto | Se verifica existencia del periodo, pero create no verifica su estado. La interfaz y el store exigen ABIERTO en el contexto cargado. |
| Competencias solo en hojas | create no impide agregar hijos a un nodo con competenciaId. La interfaz y el store lo bloquean, incluida una lectura reciente del padre. |
| Evidencias y notas | create no las consulta ni aplica restricciones sobre ellas. Las lecturas de AC09 tampoco incluyen evidencia ni un contador. No se puede afirmar que un borrador carezca de evidencias históricas. |
| Ciclos | La creación enlaza un ID nuevo a un padre existente. La detección explícita de ciclos del servicio se ejecuta al actualizar con currentId. La interfaz solo permite padres de una rama validada por 3D.1. |
| Profundidad | No hay máximo explícito en create/listar. El resumen de ponderaciones consulta hasta cinco niveles contando la raíz. Se conserva esa implementación; la visualización no impone ese máximo. |

Las restricciones de estado, competencia, periodo y evidencias siguen pendientes de hacerse cumplir atómicamente en el servidor. La reconsulta del padre reduce datos obsoletos, pero no sustituye esa garantía. Este incremento no modifica NestJS ni Prisma, ni utiliza Registro de notas para consultar borradores.

## Persistencia y actualización

El store bloquea confirmaciones simultáneas desde antes de la primera lectura. Inserta el ID devuelto por POST solo después del éxito y deduplica por ese ID. La jerarquía se reconstruye con los datos confirmados y se expanden los ancestros del nuevo hijo. Se vuelve al detalle del padre con sus hijos actualizados y se conserva el curso y periodo.

El resumen siempre se solicita al backend. Si falla después del POST exitoso, se informa que el registro fue creado y se ofrece Actualizar listado, que solo ejecuta GET. El hijo confirmado permanece visible; no se repite automáticamente el POST. Si una actualización del listado falla, se conserva la copia confirmada y el aviso.

Los rechazos previos al éxito mantienen los datos de revisión y permiten volver a editar o reintentar. Un corte de red después de una escritura remota puede dejar su resultado indeterminado: el endpoint no ofrece una clave de idempotencia, por lo que el frontend no puede garantizar ausencia de duplicados al reintentar manualmente ese caso. No se han añadido UUID ni mecanismos de persistencia ficticios.

La barra principal y AC10 siguen usando solo raíces y el resumen del backend. Los pesos de los hijos se muestran en la jerarquía y en los hijos directos del detalle; no se calcula manualmente el promedio del alumnado.

Quedan fuera de este incremento la edición/eliminación de descendientes (3D.3), la publicación condicionada (3E) y nuevos selectores de competencias.

## Archivos del incremento

Rutas relativas a frontend_project:

| Archivo | Cambio |
| --- | --- |
| src/modules/academico/views/RegistroEntregablesView.vue | Contexto fijo del padre, coordinación del flujo y recuperación de lecturas. |
| src/modules/academico/components/entregables/EntregableDetalle.vue | Acción Agregar subentregable habilitada por la vista. |
| src/modules/academico/components/entregables/EntregableFormulario.vue | Contexto de creación hija y entrada de peso relativo. |
| src/modules/academico/components/entregables/EntregableConfirmacion.vue | Padre, nivel y estado BORRADOR en la revisión. |
| src/modules/academico/components/entregables/EntregableArbol.vue | Expansión de ancestros del registro confirmado, conservando ramas existentes. |
| src/modules/academico/stores/entregablesStore.ts | Validación compartida y reciente del padre, inserción confirmada y recuperación sin POST. |
| src/modules/academico/services/entregablesApiService.ts | Lectura del padre mediante el endpoint existente. |
| src/modules/academico/services/entregablesService.ts | Exposición de esa lectura al store. |
| src/modules/academico/types/Entregable.ts | Asociación de competencia de lectura y contexto jerárquico del formulario. |
| src/modules/academico/types/EntregablesApi.ts | Tipado de competenciaId ya devuelto por el servidor. |
| src/modules/academico/utils/entregablesApiMapper.ts | Conservación de competencia y validación de peso antes del POST. |
| src/modules/academico/utils/creacionSubentregables.ts | Restricciones comunes de disponibilidad de la creación hija. |
| src/modules/academico/__tests__/CrearSubentregables.spec.ts | 30 pruebas nuevas de servicio, store y flujo de interfaz. |
| src/modules/academico/__tests__/fixtures/entregablesHttp.ts | GET del detalle y metadatos de competencia en el servidor de pruebas en memoria. |
| docs/incremento-3d2-subentregables.md | Diagnóstico, alcance, limitaciones, inventario y verificación. |

## Verificación ejecutada

- npm.cmd run test:unit -- --run src/modules/academico/__tests__: 162 pruebas aprobadas en 14 archivos, incluidas las 30 nuevas y las regresiones de creación raíz, jerarquía, borradores, AC10 y navegación de Registro de notas.
- npm.cmd run type-check: aprobado.
- npm.cmd run build-only: aprobado.
- ESLint localizado sobre los archivos TypeScript y Vue modificados/nuevos: aprobado.
- git diff --check: aprobado.

Las pruebas utilizan jsdom y mocks HTTP. No se ejecutaron escrituras contra el backend real, ni operaciones sobre PostgreSQL. La revisión visual en navegador queda para la prueba del incremento. No se modificó ningún archivo del backend ni se ejecutaron commits, push, merge o cambios de rama.
