import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Auditoría explícita del repositorio vecino. No forma parte de la suite normal del frontend. */
export default defineConfig({
  test: {
    root: fileURLToPath(new URL('./', import.meta.url)),
    environment: 'node',
    include: ['src/modules/academico/__tests__/*.audit.ts'],
  },
});
