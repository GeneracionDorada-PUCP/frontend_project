import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import router from '@/router';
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

  function montar() {
    return mount(MenuPrincipalView, {
      global: {
        plugins: [router],
      },
    });
  }

  it('muestra el saludo y el rol del usuario', () => {
    configurarSesion('Director');
    const wrapper = montar();

    expect(wrapper.find('h1').text()).toBe('Bienvenido, Juan Carlos Pérez Rodríguez');
    expect(wrapper.text()).toContain('Rol: Director');
  });

  it('muestra las tarjetas de acceso rápido para el rol Director', () => {
    configurarSesion('Director');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual([
      'Mis cursos',
      'Evaluaciones/Notas',
      'Asistencia',
      'Personal Administrativo',
      'Administración',
    ]);
  });

  it('muestra las tarjetas correspondientes al rol Administrador', () => {
    configurarSesion('Administrador');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual([
      'Matrícula',
      'Horarios',
      'Pagos',
      'Gestión Académica',
      'Personal Administrativo',
    ]);
  });

  it('muestra las tarjetas correspondientes al rol Docente', () => {
    configurarSesion('Docente');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Mis cursos', 'Evaluaciones/Notas', 'Horarios']);
  });

  it('navega a entregables al hacer clic en Evaluaciones/Notas como Docente', async () => {
    configurarSesion('Docente');
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();

    const tarjetaEvaluaciones = wrapper
      .findAll('.tarjeta-dashboard')
      .find(
        (tarjeta) => tarjeta.find('.tarjeta-dashboard__titulo').text() === 'Evaluaciones/Notas',
      );
    expect(tarjetaEvaluaciones).toBeDefined();
    await tarjetaEvaluaciones!.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: 'docente-entregables' });
  });

  it.each([
    ['Director', 'director-personal-administrativo'],
    ['Administrador', 'admin-personal-administrativo'],
  ])('como %s, la tarjeta Personal Administrativo lleva a su pantalla', async (rol, ruta) => {
    configurarSesion(rol);
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();

    const tarjeta = wrapper
      .findAll('.tarjeta-dashboard')
      .find((t) => t.find('.tarjeta-dashboard__titulo').text() === 'Personal Administrativo');
    expect(tarjeta).toBeDefined();
    await tarjeta!.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: ruta });
  });

  it('muestra las tarjetas correspondientes al rol Tutor', () => {
    configurarSesion('Tutor');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Mis cursos', 'Evaluaciones/Notas', 'Asistencia', 'Horarios']);
  });

  it('como Tutor, la tarjeta Asistencia lleva a la asistencia diaria', async () => {
    configurarSesion('Tutor');
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();

    const tarjeta = wrapper
      .findAll('.tarjeta-dashboard')
      .find((t) => t.find('.tarjeta-dashboard__titulo').text() === 'Asistencia');
    expect(tarjeta).toBeDefined();
    await tarjeta!.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: 'tutor-asistencia' });
    expect(wrapper.text()).not.toContain('se encuentra en construcción');
  });

  it('muestra las tarjetas correspondientes al rol Estudiante', () => {
    configurarSesion('Estudiante');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Evaluaciones/Notas', 'Horarios']);
  });

  it('muestra las tarjetas correspondientes al rol Apoderado', () => {
    configurarSesion('Apoderado');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Evaluaciones/Notas', 'Matrícula', 'Pagos y pensiones']);
  });

  it('muestra aviso de módulo en construcción al hacer clic en una tarjeta', async () => {
    configurarSesion('Director');
    const wrapper = montar();

    const primeraTarjeta = wrapper.find('.tarjeta-dashboard');
    await primeraTarjeta.trigger('click');

    expect(wrapper.text()).toContain('El módulo «Mis cursos» se encuentra en construcción');
  });

  it('navega a la configuración académica al hacer clic en Administración', async () => {
    configurarSesion('Director');
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();

    const tarjetas = wrapper.findAll('.tarjeta-dashboard');
    const tarjetaAdministracion = tarjetas.find(
      (tarjeta) => tarjeta.find('.tarjeta-dashboard__titulo').text() === 'Administración',
    );
    expect(tarjetaAdministracion).toBeDefined();
    await tarjetaAdministracion!.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: 'director-administracion' });
    expect(wrapper.text()).not.toContain('se encuentra en construcción');
  });

  it('muestra aviso informativo si el rol no tiene tarjetas configuradas', () => {
    configurarSesion('Invitado');
    const wrapper = montar();

    expect(wrapper.text()).toContain('No hay accesos directos configurados para el rol «Invitado»');
  });
});
