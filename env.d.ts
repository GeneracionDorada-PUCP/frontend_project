/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_INSTITUCION_NOMBRE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
