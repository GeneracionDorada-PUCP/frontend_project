import { createRouter, createWebHistory } from 'vue-router';

import { rutasDev } from './rutasDev';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: import.meta.env.DEV ? rutasDev : [],
});

export default router;
