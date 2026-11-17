/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  // oxlint-disable-next-line typescript/no-explicit-any -- forma estándar de declarar el tipo de un archivo .vue.
  const component: DefineComponent<{}, {}, any>; // eslint-disable-line @typescript-eslint/no-empty-object-type
  export default component;
}

declare module 'html2pdf.js';
declare module 'html2pdf.js/dist/html2pdf.bundle.min.js';

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  /** `true` activa el aviso de sesión por vencer; con cualquier otro valor no se muestra. */
  readonly VITE_SESION_AVANZADA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

