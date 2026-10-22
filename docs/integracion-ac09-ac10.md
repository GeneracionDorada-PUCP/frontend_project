# Integración AC09 / AC10 con el backend actualizado

Revisión: 21 de octubre de 2026.
Contrato contrastado: `C:/Users/NAMS_/Downloads/apis.md`.
Frontend: `feature/frontend-registro-entregables`, HEAD inicial `4183bfe`.
Backend: `main`, HEAD `223c5ff`.
Ambos repositorios estaban limpios antes de editar. Se conservaron todos los commits.
El diagnóstico anterior correspondía a una versión del backend que carecía de varios endpoints;
los bloqueos de rutas, descripción y fecha límite ya están resueltos en el código actualizado.

## Contrato verificado en código

Las rutas siguientes son relativas a Axios, cuya base es `VITE_API_URL=/api`.
El backend agrega el prefijo global `api` en `src/main.ts`; no se añade otro `/api` en los servicios.

| Operación                    | Ruta y comportamiento verificados                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cursos del docente en sesión | `GET /docentes/me/asignaciones`. Solo rol Docente. Resuelve cuenta → persona → docente; devuelve `asignacionId`, curso, sección, grado y año, además de área y matrícula opcionales. |
| Periodos                     | `GET /periodo-academico?anioEscolarId=...`. Estados `ABIERTO` y `CERRADO`; no existe un estado `ACTIVO` para el periodo.                                                             |
| Entregables                  | `GET /entregable?asignacionCursoId=...&periodoAcademicoId=...&soloPadres=true`. Admite los tres filtros. Excluye eliminados; el adaptador también comprueba contexto y raíces.       |
| Crear                        | `POST /entregable`. `titulo` de hasta 150 caracteres, `descripcion` obligatoria, `fechaLimite` opcional u omitida/null, `pesoComponente` obligatorio de 0 a 100.                     |
| Resumen                      | `GET /entregable/asignacion/:asignacionCursoId/periodo/:periodoAcademicoId/resumen`. Devuelve pesos, porcentajes relativos, jerarquía y `formulaTexto`.                              |
| Reponderar                   | `PATCH /entregable/reponderar`. Recibe `{ asignacionCursoId, periodoAcademicoId, items: [{ id, pesoComponente }] }`, actualiza en transacción y devuelve el resumen.                 |

Fuentes del backend: `src/modules/usuarios/docentes/api/docentes.controller.ts`,
`src/modules/usuarios/docentes/aplicacion/docentes.service.ts`,
`src/modules/usuarios/docentes/dominio/docente-asignacion.entity.ts`,
`src/modules/academico/entregables/api/entregables.controller.ts`, sus DTO de creación y reponderación,
`src/modules/academico/entregables/aplicacion/entregables.service.ts` y
`src/modules/estructura-escolar/periodos-academicos/{api,aplicacion,dominio}`.

## Diferencias y límites respecto a apis.md

- Los cinco endpoints principales y la fecha opcional coinciden ahora con la guía.
- La guía no define la obtención del periodo activo. Se consultan los periodos del año de la asignación,
  se selecciona el `ABIERTO` y se permite consultar otros periodos. Sin abierto, se muestra un periodo
  cerrado solo para consulta; sin periodos, no se realizan peticiones con un ID inventado.
- El backend permite números finitos de 0 a 100, incluidos cero y decimales, sin exigir suma 100.
  La validación y el modal existentes se actualizaron desde enteros 1–100 para admitir el contrato real.
- El servicio verifica titularidad al crear, actualizar, eliminar y reponderar. Director y Administrador
  están exceptuados de esa comprobación. Los GET de entregables y resumen exigen autenticación,
  pero no comprueban titularidad: la afirmación general de «control estricto» de la guía no cubre lecturas.
  La vista selecciona únicamente asignaciones devueltas por `/docentes/me/asignaciones`;
  esto no sustituye una autorización del servidor.
- `create` y `reponderar` verifican existencia del periodo, pero no que esté abierto ni que corresponda
  al año de la asignación. La interfaz conserva el bloqueo de escrituras para periodos cerrados/desconocidos
  y obtiene los periodos del año correcto. No se afirma que el backend aplique ese bloqueo.
- La creación valida existencia del padre y pertenencia al mismo curso/periodo; la actualización detecta
  autorreferencias y ciclos. La reponderación comprueba pertenencia de cada ID al curso/periodo y admite
  subconjuntos e hijos; esta pantalla conserva la edición del conjunto completo de raíces de AC10.
- Los estados reales son `BORRADOR`, `HABILITADO`, `CERRADO`; el valor predeterminado del backend es
  `BORRADOR`. El botón existente «Confirmar y publicar» envía explícitamente `HABILITADO`.
  El mapper existente lo muestra como `PUBLICADO`; conserva borradores y cerrados al leerlos.
- El ejemplo de asignaciones de la guía muestra `bloquesHorarios.diaSemana`, horas cortas y nivel en
  mayúsculas. La entidad real no incluye `diaSemana`, serializa horas como fechas y deriva niveles como
  `Secundaria`/`Primaria`/`Inicial` o null. AC09/AC10 no consumen esos bloques.
- Fuera de las operaciones integradas, la guía dice que PATCH de un entregable permite borrar
  `fechaLimite` enviando null. El servicio actual usa `datos.fechaLimite ?? datos.fecha_limite`,
  por lo que null sin alias queda undefined y no borra la fecha. No se modificó ese endpoint ni se añadió
  una edición de entregables a esta pantalla.

## Integración realizada sobre el frontend existente

- Se conserva la navegación, tarjetas y modales; las vistas consultan asignaciones y periodos reales.
- `entregablesService.ts` delega al adaptador HTTP ya existente. No mantiene registros en memoria,
  no genera IDs y no utiliza fallback simulado. Los módulos demo antiguos se conservaron sin uso en este flujo.
- El store carga listado y resumen, y muestra la fórmula y porcentajes recibidos del backend.
  El modal mantiene su vista previa local para los pesos aún no confirmados.
- Tras crear, se utiliza el ID del servidor y se vuelve a consultar el resumen. Un fallo de esa consulta
  se muestra por separado y no invita a repetir un POST que ya tuvo éxito.
- Tras reponderar, los pesos y la fórmula se actualizan desde la respuesta del PATCH atómico.
  Las recargas vuelven a consultar el backend; no hay persistencia alternativa en localStorage.
- Se conserva el control de respuestas tardías al cambiar de curso y se extiende a periodos/resúmenes.
- Se reutilizan `shared/api/http.ts`, su token/interceptor 401 y el intérprete de errores existente.
  No se modificaron Axios, autenticación, rutas ni Registro de notas.
- Se ajustaron dos expectativas antiguas del sidebar a las etiquetas y opciones ya presentes en HEAD,
  sin cambiar rutas ni permisos de Docente, Tutor o Director.

## Validación y límites de ejecución

Las pruebas de integración usan respuestas HTTP controladas solo dentro de `__tests__`; no escriben
contra el servidor. Cubren cursos de la sesión, ID de asignación, creación/confirmación/detalle,
consulta tras recrear el store, reponderación y fórmula, cero/decimales, errores del backend,
periodos cerrados o ausentes y respuestas tardías. Se comprueban Inicio → Mis cursos,
sidebar → Mis cursos, alias existentes, Registro de notas y Administración del Director.
Las pruebas existentes de autenticación e interceptores cubren login, restauración de sesión y 401.

Comprobaciones ejecutadas desde Windows con `npm.cmd` (PowerShell bloquea el wrapper `npm.ps1`):

| Comprobación                                                 | Resultado                                       |
| ------------------------------------------------------------ | ----------------------------------------------- |
| `npm run type-check`                                         | Correcto, sin errores.                          |
| `npm run build`                                              | Correcto, compilación de producción completada. |
| Vitest: académico, auth, API compartida y AppSidebar         | 18 archivos y 135 pruebas correctas.            |
| ESLint sobre todos los TypeScript/Vue modificados y añadidos | Correcto, sin errores.                          |
| `git diff --check`                                           | Correcto.                                       |

No fue posible conectar a `http://localhost:3000/docs-json`: no se verificó un login real,
la respuesta de un docente real ni la persistencia en PostgreSQL. Para cerrar esa validación se requiere
el backend accesible y una sesión Docente; las escrituras de prueba necesitan autorización previa.
El contrato se comprobó contra código fuente, no contra Swagger en ejecución.

No se modificó el backend, no se ejecutaron migraciones, seed ni escrituras de prueba persistentes,
y no se realizaron commits, push, merges, cambios de rama ni operaciones destructivas de Git.
