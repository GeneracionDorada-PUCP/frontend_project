# Presentación de AC09 y AC10

Revisión: 21 de octubre de 2026. Cambios de presentación sobre la integración existente.

## Diagnóstico

Mis cursos utilizaba controles nativos, tarjetas sin año escolar y espaciados distintos a
Evaluaciones/Notas. Registro de entregables combinaba tamaños, colores y botones propios con
componentes institucionales. Los modales duplicaban estilos y mostraban todos los estados en verde.
La fórmula y los porcentajes se presentaban sin una distribución visual.

Se conservaron Roboto, la paleta institucional y los tokens de `shared/styles/tokens.css`.
No se cambiaron los estilos globales ni el layout o el sidebar. MenuPrincipalView se inspeccionó
como referencia de títulos, espaciado y navegación; no necesitó cambios.

## Archivos de presentación

Rutas relativas a `src/modules/academico/`:

| Archivo                                                     | Cambio                                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `views/CursosAsignadosView.vue`                             | Encabezado, búsqueda, tarjetas con año escolar y datos opcionales, carga, errores y estados vacíos.                         |
| `views/RegistroEntregablesView.vue`                         | Contexto del curso y periodo, selector compartido, búsqueda de entregables, acciones y estados consistentes.                |
| `views/CalificacionesView.vue`                              | Encabezado, búsqueda y tarjetas compartidas con Mis cursos. Etiquetas de pesos relativos sin presentarlos como porcentajes. |
| `components/TarjetaCursoAcademico.vue`                      | Nueva tarjeta visual compartida; distingue cantidad de estudiantes y aforo.                                                 |
| `components/entregables/EntregableResumenPonderaciones.vue` | Nuevo panel de fórmula, totales y distribución.                                                                             |
| `components/entregables/PonderacionDistribucion.vue`        | Nuevo árbol recursivo de raíces e hijos con barras de participación.                                                        |
| `components/entregables/EntregableEstado.vue`               | Etiquetas de publicado, borrador y cerrado reutilizando BaseBadgeEstado.                                                    |
| `components/entregables/EntregableTarjeta.vue`              | Tarjetas y acciones alineadas con el módulo.                                                                                |
| `components/entregables/EntregableFormulario.vue`           | Botones y alertas institucionales; campos, foco, validaciones y eventos conservados.                                        |
| `components/entregables/EntregableConfirmacion.vue`         | Presentación común del diálogo de confirmación.                                                                             |
| `components/entregables/EntregableDetalle.vue`              | Estado diferenciado y paneles y acciones comunes.                                                                           |
| `components/entregables/EntregablePonderaciones.vue`        | Presentación adaptable: tabla en escritorio y filas con etiquetas en móvil.                                                 |
| `styles/academico.css`                                      | Patrones del módulo para páginas, paneles, controles y diálogos; usa los tokens existentes.                                 |

Se reutilizan `PageHeader`, `BaseBoton`, `BaseInput`, `BaseSelect`, `BaseAlerta`, `BaseEstadoVacio`
y `BaseBadgeEstado`. Los diálogos mantienen su implementación nativa y ciclo de confirmación.
Su encabezado y pie permanecen visibles; el contenido puede desplazarse sin ocultar las acciones.
El enlace de retorno, las rutas de Inicio y las opciones de menú conservan sus destinos.

## Ponderaciones y jerarquía

- `formulaTexto` se muestra exactamente como llega del servidor: no se analiza ni se transforma.
- La suma y la cantidad utilizan `totalPesoPadres` y `cantidadEntregables`.
- Cada raíz muestra su título, peso y `porcentajeRelativo`, con una barra accesible de participación.
- Los hijos aparecen anidados en desplegables. Usan `porcentajeEnPadre` y
  `porcentajeEfectivoCurso`; nunca se agregan de nuevo al total del curso.
- Los identificadores y relaciones proceden de los objetos estructurados, no del texto de la fórmula.
- Se explica que los pesos no necesitan sumar 100 y que las barras no representan avance de notas.
- El modal conserva su vista previa local para los valores todavía no confirmados; no se alteraron
  sus fórmulas ni la operación de guardado. El valor visual se convierte a string al enlazarlo con
  BaseInput; el payload continúa enviando pesos numéricos mediante el código existente.
- El selector continúa consultando los periodos reales del año de la asignación. La búsqueda es local
  sobre los datos recibidos y no agrega filtros ni periodos ficticios.

## Conservación de lógica y trabajo previo

Se conservaron los cambios de integración ya presentes. Una comparación SHA-256 confirmó que
39 archivos de servicios, stores, tipos, autenticación, rutas, configuración HTTP y estilos globales
no cambiaron durante este refactor. El cuerpo del script de CalificacionesView, excluyendo
importaciones de presentación, también se comparó y permanece igual.

No se modificaron el backend, endpoints, DTO, Prisma, autenticación, permisos ni operaciones de
Registro de notas. No se instalaron dependencias ni se realizaron commits, push o merges.

## Verificación

- Type-check y build de producción correctos.
- ESLint localizado y `git diff --check` correctos.
- 85 pruebas correctas en 12 archivos: académico, navegación desde Inicio, sidebar y regresión de notas.
- Las pruebas del resumen verifican fórmula exacta, porcentajes del servidor, cero e hijos/nietos
  sin incrementar el total de raíces. Se adaptaron las pruebas de cursos y del selector al diseño actual.
- Revisión en Chrome con perfil aislado y respuestas HTTP interceptadas, sin escrituras a la base compartida:
  cursos → entregables → creación → confirmación → detalle, reponderación y recuperación tras recarga,
  Evaluaciones/Notas y apertura del Registro de notas. Se comprobó un POST y un PATCH; ninguna escritura de notas.
- Se comprobó ausencia de desbordamiento horizontal en Mis cursos, Registro de entregables y el modal
  de ponderaciones a 320, 768, 1024 y 1440 px. También se revisaron las vistas y diálogos a 390 px.

Capturas locales de revisión, excluidas de Git, en `node_modules/.cache/academico-visual/`:
`cursos-desktop.png`, `cursos-mobile.png`, `registro-desktop.png`, `registro-mobile.png`,
`ponderaciones-desktop.png`, `ponderaciones-mobile.png`, `confirmacion-mobile.png`,
`detalle-mobile.png`, `notas-cursos-desktop.png`, `notas-cursos-mobile.png`,
`registro-notas-desktop.png` y `registro-notas-mobile.png`.

Las respuestas controladas se usaron exclusivamente en las pruebas y en el navegador de revisión;
no se añadieron datos simulados al flujo de la aplicación. Esta validación no acredita escrituras
reales en PostgreSQL: esa comprobación corresponde a una sesión Docente real y a datos autorizados.
