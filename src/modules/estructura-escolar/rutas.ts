import type { RouteRecordRaw } from 'vue-router';
import type { MetaRuta } from '@/shared/router/tipos';

/** Configuración de los espacios (aulas y salas): solo el Director, bajo Configuración. */
export const rutaConfiguracionEspacios: RouteRecordRaw = {
  path: 'espacios',
  name: 'director-configuracion-espacios',
  component: () => import('./views/ConfiguracionEspaciosView.vue'),
  meta: {
    titulo: 'Configuración de espacios',
    roles: ['Director'],
    menu: true,
    menuPadre: 'director-administracion',
    menuActivo: 'director-administracion',
  } satisfies MetaRuta,
};

/** Se monta una sola vez, bajo Configuración, con el layout existente. */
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
