import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import './shared/styles/tokens.css';
import './shared/styles/base.css';

import { createPinia } from 'pinia';
import { createApp } from 'vue';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { configurarSesionHttp } from '@/shared/api/http';
import { configurarPermisos } from '@/shared/composables/usePermisos';

import App from './App.vue';
import router from './router';

const app = createApp(App);

const pinia = createPinia();
app.use(pinia);
app.use(router);

const authStore = useAuthStore();

configurarSesionHttp({
  obtenerToken: () => authStore.token,
  alSesionInvalida: () => authStore.limpiarSesion(),
});

configurarPermisos({
  obtenerRoles: () => authStore.roles,
});

await authStore.inicializar();

app.mount('#app');
