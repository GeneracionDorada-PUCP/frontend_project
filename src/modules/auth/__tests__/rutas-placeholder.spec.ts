import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';

import router from '@/router';
import AppSidebar from '@/shared/components/layout/AppSidebar.vue';
import VistaEnConstruccion from '@/shared/views/VistaEnConstruccion.vue';

import { rutasPlaceholder } from '../rutas-placeholder';

function obtenerTextosSidebar(...roles: string[]): string[] {
  const pinia = createPinia();
  setActivePinia(pinia);

  const wrapper = mount(AppSidebar, {
    props: {
      nombreInstitucion: 'Colegio San Martín',
      roles,
    },
    global: {
      plugins: [pinia, router],
    },
  });

  return wrapper.findAll('.app-sidebar__enlace').map((enlace) => enlace.text());
}

describe('Sidebar y rutas placeholder por rol', () => {
  it('muestra Inicio exactamente una sola vez para cualquier rol', () => {
    const titulos = obtenerTextosSidebar('Director');
    const inicios = titulos.filter((t) => t === 'Inicio');
    expect(inicios).toHaveLength(1);
  });

  it('muestra las rutas correspondientes al rol Director', () => {
    const pinia = createPinia();
    setActivePinia(pinia);

    const wrapper = mount(AppSidebar, {
      props: {
        nombreInstitucion: 'Colegio San Martín',
        roles: ['Director'],
      },
      global: {
        plugins: [pinia, router],
      },
    });

    const titulos = wrapper.findAll('.app-sidebar__enlace').map((enlace) => enlace.text());
    const subenlaces = wrapper.findAll('.app-sidebar__subenlace').map((sub) => sub.text());

    expect(titulos).toEqual([
      'Inicio',
      'Mis cursos',
      'Académico',
      'Asistencia',
      'Pagos',
      'Administración',
      'Mi Perfil',
    ]);
    expect(subenlaces).toEqual(
      expect.arrayContaining(['Evaluaciones/Notas', 'Situación y promoción']),
    );
  });

  it('muestra las rutas correspondientes al rol Administrador', () => {
    const titulos = obtenerTextosSidebar('Administrador');

    expect(titulos).toEqual([
      'Inicio',
      'Matrícula',
      'Horarios',
      'Cobros adicionales',
      'Libreta de notas',
      'Personal Administrativo',
      'Mi Perfil',
    ]);
  });

  it('muestra las rutas correspondientes al rol Docente', () => {
    const titulos = obtenerTextosSidebar('Docente');

    expect(titulos).toEqual([
      'Inicio',
      'Mis cursos',
      'Evaluaciones/Notas',
      'Mi horario',
      'Mi Perfil',
    ]);
  });

  it('muestra las rutas correspondientes al rol Tutor', () => {
    const titulos = obtenerTextosSidebar('Tutor');

    expect(titulos).toEqual([
      'Inicio',
      'Mis cursos',
      'Asistencia de mi tutoría',
      'Evaluaciones/Notas',
      'Libreta de mi sección',
      'Justificaciones',
      'Mi Perfil',
    ]);
  });

  it('muestra solo a Docente el horario; el Tutor no lo ve', () => {
    expect(obtenerTextosSidebar('Docente')).toContain('Mi horario');
    expect(obtenerTextosSidebar('Tutor')).not.toContain('Mi horario');
  });

  it('una cuenta con roles Docente y Tutor ve las opciones de ambos sin repetir ninguna', () => {
    const titulos = obtenerTextosSidebar('Docente', 'Tutor');

    expect(new Set(titulos).size).toBe(titulos.length);
    expect(titulos).toEqual(
      expect.arrayContaining([
        'Inicio',
        'Mis cursos',
        'Evaluaciones/Notas',
        'Mi horario',
        'Asistencia de mi tutoría',
        'Libreta de mi sección',
        'Justificaciones',
        'Mi Perfil',
      ]),
    );
    expect(titulos).toHaveLength(8);
  });

  it('el orden de los roles no cambia el menú', () => {
    expect(obtenerTextosSidebar('Tutor', 'Docente')).toEqual(
      obtenerTextosSidebar('Docente', 'Tutor'),
    );
  });

  it('muestra las rutas correspondientes al rol Estudiante', () => {
    const titulos = obtenerTextosSidebar('Estudiante');

    expect(titulos).toEqual([
      'Inicio',
      'Mi libreta',
      'Mi horario',
      'Mi asistencia',
      'Mi Perfil',
    ]);
  });

  it('muestra las rutas correspondientes al rol Apoderado', () => {
    const titulos = obtenerTextosSidebar('Apoderado');

    expect(titulos).toEqual([
      'Inicio',
      'Libreta de mi representado',
      'Horario de mi representado',
      'Asistencia de mi representado',
      'Matrícula',
      'Pagos y pensiones',
      'Mi Perfil',
    ]);
  });
});

describe('Rutas placeholder', () => {
  it('solo contienen vistas en construcción; las pantallas reales viven en su módulo', async () => {
    const componentes = await Promise.all(
      rutasPlaceholder.map(async (ruta) => {
        const cargar = ruta.component as () => Promise<{ default: unknown }>;
        return (await cargar()).default;
      }),
    );

    expect(componentes.every((componente) => componente === VistaEnConstruccion)).toBe(true);
  });

  it.each([
    ['admin-personal-administrativo', '/admin/personal-administrativo'],
    ['docente-entregables', '/docente/entregables'],
  ])('la ruta %s sigue en el mismo path (%s)', (nombre, path) => {
    expect(router.resolve({ name: nombre }).path).toBe(path);
    expect(rutasPlaceholder.some((ruta) => ruta.name === nombre)).toBe(false);
  });

  it('ya no existen los nombres antiguos de Personal Administrativo', () => {
    expect(router.hasRoute('director-usuarios-permisos')).toBe(false);
    expect(router.hasRoute('admin-usuarios-permisos')).toBe(false);
  });
});
