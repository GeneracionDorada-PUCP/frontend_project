/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-empty-object-type
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

declare module 'html2pdf.js';

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  /** `true` activa el aviso de sesión por vencer; con cualquier otro valor no se muestra. */
  readonly VITE_SESION_AVANZADA?: string;
  readonly VITE_INSTITUCION_NOMBRE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

