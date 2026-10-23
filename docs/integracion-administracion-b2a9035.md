# Integración de administración: conflictos y correcciones

Fecha: 22 de octubre de 2026. Rama actual: `feature/frontend-registro-entregables`, base `c4f2cb4`. Versión entrante: `b2a9035` (Integración de módulos). Backend inspeccionado: `fix/registro-entregables`, `4730910`, sin cambios en esta ejecución.

## Por qué ocurrieron los conflictos

Git detectó **22 conflictos de tipo add/add**: ambas ramas habían agregado por separado los mismos archivos de entregables y auditoría después de su ancestro común. La rama administrativa contenía una versión anterior de esos archivos; por eso no bastaba con aceptar íntegramente una de las versiones.

Se revisaron las diferencias de los 22 archivos y se conservaron las funciones vigentes de AC09/AC10 junto con las mejoras compatibles de pruebas de administración. Los módulos nuevos de matrícula y pagos se integraron con sus rutas reales.

## Errores y regresiones evitadas

| Hallazgo | Resolución |
| --- | --- |
| La copia entrante de entregables no tenía Publicar ni sus métodos de servicio/store. | Se conservó el flujo vigente de hojas y padres, una única confirmación y el PATCH exclusivo de estado. |
| Esa copia omitía revalidación de periodo/año, protección de ancestros y comprobación de jerarquía completa/respuesta HTTP. | Se conservaron las validaciones y metadatos de 3E, incluyendo las protecciones ante formularios obsoletos y doble publicación. |
| El doble HTTP antiguo sobrescribía título y descripción al recibir un PATCH de solo estado; algunas pruebas omitían esperar las nuevas lecturas de validación. | Se mantuvo el doble que aplica únicamente campos presentes y se conservaron las esperas necesarias para validar cambios de contexto y concurrencia simulada. |
| La combinación automática revertía el menú de varios roles y la jerarquía del rol principal, aunque no marcaba conflictos en esos archivos. | Se preservó `roles` en layout/sidebar, la unión del menú y la jerarquía estable de autenticación. Tutor solo conserva su menú; Docente + Tutor reúne ambos sin duplicados. |
| Las expectativas antiguas del Apoderado apuntaban a placeholders reemplazados por pantallas reales. | Se actualizaron a Matrícula y Pagos y pensiones, conservando los accesos nuevos desde Inicio y las rutas de los módulos. |
| La ruta `admin-matricula-nuevo` no declaraba roles y el guard permitía entrar a cualquier cuenta autenticada. | Se añadió la restricción a Director/Administrador y seis pruebas de navegación con el router real, incluyendo rechazos de Docente, Tutor, Estudiante y Apoderado. La API mantiene sus propios controles. |
| Cinco espacios al final de líneas en tres archivos entrantes impedían aprobar la revisión de diferencias. | Se limpiaron sin cambiar su comportamiento. |

También se conservaron los mocks de diálogos con tipos y la separación de pruebas de edición/eliminación de publicados que incorporaba administración. El informe histórico de auditoría mantiene su enlace a la verificación vigente.

## Verificación

| Comprobación | Resultado |
| --- | --- |
| Suite frontend completa | **814/814**, 67 archivos |
| Subconjunto de módulos afectados | **184/184**, incluido en la suite completa |
| Reauditoría del servicio backend real con Prisma simulado | **19/19**, suite separada |
| Build frontend y type-check | Aprobados |
| ESLint en 57 archivos nuevos/modificados | 0 errores y 0 advertencias |

Las seis pruebas nuevas de acceso usan el guard real del frontend, sin montar formularios ni enviar solicitudes a la API. Las pruebas de pagos/matrícula y publicación utilizan sus dobles locales. No se ejecutaron pagos, matrículas ni escrituras reales, migraciones, commit o push.

Los cambios de administración se conservan para revisión. Las garantías de concurrencia de PostgreSQL siguen sujetas a la prueba aislada pendiente documentada en [la verificación de 3E](incremento-3e-verificacion-actual.md); esta integración no la sustituye.

## Revisión manual sugerida

1. Revisar el menú con Docente, Tutor y ambos roles; verificar ausencia de opciones duplicadas y que se mantiene la selección estable del rol principal.
2. Entrar como Apoderado y comprobar los accesos a Matrícula y Pagos y pensiones; como Administrador, abrir Gestión de matrículas desde Inicio.
3. En un contexto de pruebas aislado, publicar una hoja y un padre válido, comprobar bloqueo por descendientes pendientes y la conservación de AC10 durante un periodo abierto.
4. Intentar abrir `/matriculas/gestion/nuevo` como Docente/Apoderado y comprobar la redirección a Sin permisos; Director/Administrador deben acceder.
