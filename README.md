# Frontend: Sistema Web de Gestión Integral para un colegio de educación secundaria

Aplicación web (SPA) del proyecto del curso 1INF37, equipo «La Generación Dorada». Se comunica con el backend únicamente por la API REST.

## Tecnologías

Vue 3 · TypeScript (modo estricto) · Vite · Pinia · Vue Router · Axios · Lucide (`@lucide/vue`) · Vitest · ESLint, Oxlint y Prettier.

## Requisitos

- Node.js 24 LTS (el proyecto acepta `^22.18.0` o `>=24.12.0`) y npm.
- Visual Studio Code con las extensiones Vue (Official), ESLint y Prettier. Desactivar Vetur si está instalado.

## Puesta en marcha

```sh
npm ci
cp .env.example .env   # ajustar VITE_API_URL a la URL del backend
npm run dev
```

`npm ci` instala las versiones exactas de `package-lock.json`. Para agregar una dependencia nueva se usa `npm install <paquete>` y se sube el `package-lock.json` actualizado.

El archivo `.env` no se sube al repositorio; solo se versiona `.env.example`.

## Variables de entorno

| Variable       | Uso                                            |
| -------------- | ---------------------------------------------- |
| `VITE_API_URL` | URL base de la API (instancia única de Axios). Por defecto `/api`: en desarrollo Vite la reenvía a `http://localhost:3000` y en producción la reenvía Apache. El backend debe publicar sus rutas bajo el prefijo `/api` |
| `VITE_HABILITAR_ESCRITURAS_PERIODOS` | Debe ser `false` por defecto. Solo usar `true` con una base aislada y autorizada para probar escrituras de gestión de períodos. |

`VITE_INSTITUCION_NOMBRE` (opcional) es el nombre de la institución que se muestra en las pantallas públicas, antes de iniciar sesión.

## Scripts

| Comando             | Qué hace                                         |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Servidor de desarrollo con recarga en caliente   |
| `npm run build`     | Verificación de tipos y compilación para producción |
| `npm run preview`   | Sirve localmente la compilación                  |
| `npm run test:unit` | Pruebas unitarias con Vitest                     |
| `npm run lint`      | Oxlint y ESLint (corrigen lo que pueden)         |
| `npm run format`    | Prettier sobre `src/`                            |

## Estructura

```
src/
├── modules/             un módulo funcional por carpeta (no por rol)
│   └── <modulo>/
│       ├── views/       pantallas, con sufijo View
│       ├── components/  componentes propios del módulo
│       ├── services/    llamadas HTTP del módulo
│       ├── stores/      store de Pinia del módulo
│       └── types/       tipos que coinciden con los DTO del backend
├── shared/              lo que usan dos o más módulos
│   ├── api/             instancia única de Axios
│   ├── components/      componentes Base* (layout, forms, data, feedback, overlays)
│   ├── composables/
│   ├── router/          tipos de `meta` de las rutas
│   ├── stores/
│   ├── styles/          variables CSS globales
│   └── utils/
├── router/              ensambla las rutas de los módulos
├── App.vue
└── main.ts
```

### Módulos

Los nueve módulos del diagrama de componentes, con la carpeta que le corresponde a cada uno:

| Módulo                       | Carpeta                        |
| ---------------------------- | ------------------------------ |
| Autenticación y Sesiones     | `src/modules/auth`             |
| Usuarios                     | `src/modules/usuarios`         |
| Estructura Escolar           | `src/modules/estructura-escolar` |
| Matrícula                    | `src/modules/matricula`        |
| Horarios                     | `src/modules/horarios`         |
| Asistencia                   | `src/modules/asistencia`       |
| Académico                    | `src/modules/academico`        |
| Financiero                   | `src/modules/financiero`       |
| Auditoría                    | `src/modules/auditoria`        |

Cada carpeta ya trae `views`, `components`, `services`, `stores` y `types`. Los archivos `.gitkeep` solo mantienen las carpetas vacías en Git: se pueden borrar al agregar el primer archivo.

## Cómo se conectan las capas

La cadena es **vista → acción del store del módulo → servicio HTTP → API**. Una vista nunca llama a la API directamente, y toda petición pasa por la instancia única de Axios. El frontend oculta menús y rutas según el rol, pero la seguridad real la aplica el backend.

## Roles y permisos

Las carpetas se organizan **por módulo funcional, no por rol**: no existen carpetas como `views/admin/` o `views/docente/`. Los roles se aplican así:

- **Rutas:** cada ruta declara en `meta.roles` los roles que pueden entrar, y un guard del router redirige a quien no corresponda.
- **Menú lateral:** se genera desde el router (`meta.menu`, `meta.icono`, `meta.roles`), de modo que cada módulo agrega sus rutas sin editar un archivo común.
- **Acciones dentro de una pantalla:** los botones u opciones que dependen del rol se ocultan con `usePermisos()`.
- **Pantallas distintas por rol:** si dos roles usan el mismo módulo pero ven pantallas diferentes, ambas van en `views/` del módulo con nombres distintos y cada una con su propia ruta y `meta.roles`.
- **Seguridad real:** la aplican los guards de rol del backend en cada endpoint. Ocultar algo en el frontend es solo comodidad.

El guard del router, el menú generado y `usePermisos()` se construyen en `src/shared/`; hasta entonces esta sección describe la convención a seguir.

## Convenciones

- Componentes `.vue` con `<script setup lang="ts">` y Composition API; el orden es `<script setup>`, `<template>`, `<style scoped>`.
- Componentes en PascalCase de dos o más palabras; los reutilizables llevan prefijo `Base`.
- Sin `any`. Colores, tipografías y espaciados como variables CSS globales, no como valores sueltos.
- Identificadores en español sin tildes ni ñ; comentarios y mensajes en español.
- Prettier: 2 espacios, comillas simples, punto y coma y máximo 100 caracteres por línea.

## Flujo de trabajo con Git

- `main` y `develop` están protegidas: no hay push directo.
- Las ramas de trabajo salen de `develop` con el formato `feature/<descripcion-en-kebab-case>`.
- Commits con el formato `<tipo>: <descripción en español>`, con los tipos `feat`, `fix`, `docs`, `test`, `refactor`, `style` y `chore`. Ejemplo: `feat: asignar docente a un bloque de horario`.
- Todo entra por Pull Request hacia `develop`, con al menos una revisión. La descripción indica la historia de usuario y cómo se probó.
- No se suben `.env`, claves ni credenciales.

## Antes de abrir un Pull Request

```sh
npm run lint
npm run build
npm run test:unit
```
