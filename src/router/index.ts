import { createRouter, createWebHistory } from 'vue-router';

import { rutasAuth } from '@/modules/auth/rutas';

import { rutasDev } from './rutasDev';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [...rutasAuth, ...(import.meta.env.DEV ? rutasDev : [])],
});

export default router;
