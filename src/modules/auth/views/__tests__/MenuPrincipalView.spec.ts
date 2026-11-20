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
    expect(titulos).toEqual(['Mis cursos', 'Evaluaciones/Notas', 'Asistencia', 'Administración','Pagos']);
  });

  it('muestra las tarjetas correspondientes al rol Administrador', () => {
    configurarSesion('Administrador');
    const wrapper = montar();

    const titulos = wrapper.findAll('.tarjeta-dashboard__titulo').map((t) => t.text());
    expect(titulos).toEqual(['Matrícula', 'Horarios', 'Cobros adicionales', 'Personal Administrativo']);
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

  it('como Administrador, la tarjeta Personal Administrativo lleva a su pantalla', async () => {
    const rol = 'Administrador';
    const ruta = 'admin-personal-administrativo';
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
    expect(titulos).toEqual(['Mis cursos', 'Evaluaciones/Notas', 'Libreta de mi sección', 'Asistencia', 'Horarios']);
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
    expect(titulos).toEqual([
      'Evaluaciones/Notas',
      'Asistencia',
      'Horario',
      'Matrícula',
      'Pagos y pensiones',
    ]);
  });

  it('lleva Mis cursos del Director a su sección', async () => {
    configurarSesion('Director');
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();

    const primeraTarjeta = wrapper.find('.tarjeta-dashboard');
    await primeraTarjeta.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: 'director-mis-cursos' });
    expect(wrapper.text()).not.toContain('se encuentra en construcción');
  });

  it.each([
    ['Evaluaciones/Notas', 'director-evaluaciones-notas'],
    ['Asistencia', 'director-asistencia'],
  ])('lleva %s del Director a su sección', async (titulo, ruta) => {
    configurarSesion('Director');
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();
    const tarjeta = wrapper
      .findAll('.tarjeta-dashboard')
      .find((item) => item.find('.tarjeta-dashboard__titulo').text() === titulo);

    expect(tarjeta).toBeDefined();
    await tarjeta!.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: ruta });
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

  it.each([
    ['Mis cursos', 'docente-rendimiento'],
    ['Evaluaciones/Notas', 'docente-entregables'],
    ['Libreta de mi sección', 'docente-libreta'],
  ])('lleva %s del Tutor a su secciÃ³n', async (titulo, ruta) => {
    configurarSesion('Tutor');
    const pushSpy = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    const wrapper = montar();
    const tarjeta = wrapper
      .findAll('.tarjeta-dashboard')
      .find((item) => item.find('.tarjeta-dashboard__titulo').text() === titulo);

    expect(tarjeta).toBeDefined();
    await tarjeta!.trigger('click');

    expect(pushSpy).toHaveBeenCalledWith({ name: ruta });
    expect(wrapper.text()).not.toContain('se encuentra en construcciÃ³n');
  });

  it('muestra aviso informativo si el rol no tiene tarjetas configuradas', () => {
    configurarSesion('Invitado');
    const wrapper = montar();

    expect(wrapper.text()).toContain('No hay accesos directos configurados para el rol «Invitado»');
  });
});
