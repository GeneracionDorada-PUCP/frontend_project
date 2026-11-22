import type { RouteRecordRaw } from 'vue-router';
import type { MetaRuta } from '@/shared/router/tipos';

/** Se monta una sola vez, bajo Administración, con el layout existente. */
export const rutaConfiguracionSecciones: RouteRecordRaw = {
  path: 'secciones',
  name: 'director-configuracion-secciones',
  component: () => import('./views/ConfiguracionSeccionesView.vue'),
  meta: {
    titulo: 'Configuración de secciones',
    roles: ['Director'],
    menu: true,
    menuPadre: 'director-administracion',
    menuActivo: 'director-administracion',
  } satisfies MetaRuta,
};

export const rutaConfiguracionCurricular: RouteRecordRaw = {
  path: 'configuracion-curricular',
  name: 'director-configuracion-curricular',
  component: () => import('./views/ConfiguracionCurricularView.vue'),
  meta: {
    titulo: 'Configuración curricular',
    roles: ['Director'],
    menu: false,
    menuPadre: 'director-administracion',
    menuActivo: 'director-administracion',
  } satisfies MetaRuta,
};
