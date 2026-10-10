import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';

import router from '@/router';
import AppSidebar from '@/shared/components/layout/AppSidebar.vue';

function obtenerTextosSidebar(rol: string | null): string[] {
  const pinia = createPinia();
  setActivePinia(pinia);

  const wrapper = mount(AppSidebar, {
    props: {
      nombreInstitucion: 'Colegio San Martín',
      rol,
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
    const titulos = obtenerTextosSidebar('Director');

    expect(titulos).toEqual([
      'Inicio',
      'Estructura académica',
      'Configuración de evaluación',
      'Aprobación de horarios',
      'Consolidados y reportes',
      'Promoción y actas',
      'Estudiantes y apoderados',
      'Matrícula',
      'Pagos y pensiones',
      'Credenciales de apoderado',
      'Retiros y bajas',
    ]);
  });

  it('muestra las rutas correspondientes al rol Administrador', () => {
    const titulos = obtenerTextosSidebar('Administrador');

    expect(titulos).toEqual([
      'Inicio',
      'Estudiantes y apoderados',
      'Matrícula',
      'Pagos y pensiones',
      'Credenciales de apoderado',
      'Retiros y bajas',
    ]);
  });

  it('muestra las rutas correspondientes al rol Docente', () => {
    const titulos = obtenerTextosSidebar('Docente');

    expect(titulos).toEqual([
      'Inicio',
      'Rendimiento de estudiantes',
      'Entregables y evidencias',
      'Libreta de notas',
      'Mi horario',
      'Excepciones de asistencia',
    ]);
  });

  it('muestra las rutas correspondientes al rol Tutor', () => {
    const titulos = obtenerTextosSidebar('Tutor');

    expect(titulos).toEqual([
      'Inicio',
      'Registro de asistencia',
      'Reportes de asistencia',
      'Libreta de notas',
      'Mi horario',
      'Justificaciones',
    ]);
  });

  it('muestra las rutas correspondientes al rol Estudiante', () => {
    const titulos = obtenerTextosSidebar('Estudiante');

    expect(titulos).toEqual(['Inicio', 'Mi libreta', 'Mi horario', 'Mi asistencia']);
  });

  it('muestra las rutas correspondientes al rol Apoderado', () => {
    const titulos = obtenerTextosSidebar('Apoderado');

    expect(titulos).toEqual([
      'Inicio',
      'Libreta de mi representado',
      'Horario de mi representado',
      'Asistencia de mi representado',
      'Estado de pagos',
      'Verificar datos',
    ]);
  });
});
