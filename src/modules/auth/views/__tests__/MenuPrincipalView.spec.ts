import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import MenuPrincipalView from '../MenuPrincipalView.vue';

describe('MenuPrincipalView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  function configurarSesion(rol: string, nombre = 'Juan Carlos', apellido = 'Pérez') {
    const authStore = useAuthStore();
    authStore.usuario = {
      id: 'uuid-1',
      nombres: nombre,
      apellidoPaterno: apellido,
      apellidoMaterno: 'Rodríguez',
      correo: 'usuario@colegio.edu.pe',
      roles: [rol],
    };
    authStore.token = 'token-prueba';
    return authStore;
  }

  it('muestra el saludo y el rol del usuario', () => {
    configurarSesion('Director');
    const wrapper = mount(MenuPrincipalView);

    expect(wrapper.find('h1').text()).toBe('Bienvenido, Juan Carlos Pérez Rodríguez');
    expect(wrapper.text()).toContain('Rol: Director');
  });

  it('muestra las tarjetas de acceso rápido para el rol Director', () => {
    configurarSesion('Director');
    const wrapper = mount(MenuPrincipalView);

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual([
      'Mis cursos',
      'Evaluaciones/Notas',
      'Asistencia',
      'Usuarios y permisos',
      'Administración',
    ]);
  });

  it('muestra las tarjetas correspondientes al rol Administrador', () => {
    configurarSesion('Administrador');
    const wrapper = mount(MenuPrincipalView);

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual([
      'Matrícula',
      'Horarios',
      'Pagos',
      'Gestión Académica',
      'Usuarios y permisos',
    ]);
  });

  it('muestra las tarjetas correspondientes al rol Docente', () => {
    configurarSesion('Docente');
    const wrapper = mount(MenuPrincipalView);

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Mis cursos', 'Evaluaciones/Notas', 'Horarios']);
  });

  it('muestra las tarjetas correspondientes al rol Tutor', () => {
    configurarSesion('Tutor');
    const wrapper = mount(MenuPrincipalView);

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Mis cursos', 'Evaluaciones/Notas', 'Asistencia', 'Horarios']);
  });

  it('muestra las tarjetas correspondientes al rol Estudiante', () => {
    configurarSesion('Estudiante');
    const wrapper = mount(MenuPrincipalView);

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Evaluaciones/Notas', 'Horarios']);
  });

  it('muestra las tarjetas correspondientes al rol Apoderado', () => {
    configurarSesion('Apoderado');
    const wrapper = mount(MenuPrincipalView);

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Evaluaciones/Notas', 'Matrícula', 'Pagos y pensiones']);
  });

  it('muestra aviso de módulo en construcción al hacer clic en una tarjeta', async () => {
    configurarSesion('Director');
    const wrapper = mount(MenuPrincipalView);

    const primeraTarjeta = wrapper.find('.tarjeta-dashboard');
    await primeraTarjeta.trigger('click');

    expect(wrapper.text()).toContain('El módulo «Mis cursos» se encuentra en construcción');
  });

  it('muestra aviso informativo si el rol no tiene tarjetas configuradas', () => {
    configurarSesion('Invitado');
    const wrapper = mount(MenuPrincipalView);

    expect(wrapper.text()).toContain('No hay accesos directos configurados para el rol «Invitado»');
  });
});
