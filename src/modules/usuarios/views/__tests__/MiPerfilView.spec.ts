import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AppHeader from '@/shared/components/layout/AppHeader.vue';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import { perfilService, type PerfilUsuario } from '../../services/perfilService';
import MiPerfilView from '../MiPerfilView.vue';

const PERFIL_BASE: PerfilUsuario = {
  id: '11111111-1111-4111-8111-111111111111',
  personaId: '22222222-2222-4222-8222-222222222222',
  nombres: 'Carlos Alberto',
  apellidoPaterno: 'Ramírez',
  apellidoMaterno: 'Quispe',
  dni: '71234567',
  fechaNacimiento: '1988-05-14',
  genero: 'Masculino',
  correoAcceso: 'carlos.ramirez@colegio.edu.pe',
  roles: ['Docente', 'Tutor'],
  telefono: '987654321',
  correo: 'carlos.personal@correo.com',
  direccion: 'Av. Los Próceres 450, Surco',
};

describe('MiPerfilView (TR-H14 y TR-H17)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('muestra el estado de carga mientras obtiene los datos del perfil', () => {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockReturnValue(new Promise(() => {}));

    const wrapper = mount(MiPerfilView);

    expect(wrapper.text()).toContain('Cargando datos de su perfil...');
    expect(wrapper.find('.base-loader--normal').exists()).toBe(true);
  });

  it('muestra los datos de identidad, correo de acceso y roles en modo solo lectura (TR-H14)', async () => {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockResolvedValue({ ...PERFIL_BASE });

    const wrapper = mount(MiPerfilView);
    await flushPromises();

    expect(wrapper.get('[data-testid="perfil-nombres"]').text()).toBe('Carlos Alberto');
    expect(wrapper.get('[data-testid="perfil-apellidos"]').text()).toBe('Ramírez Quispe');
    expect(wrapper.get('[data-testid="perfil-dni"]').text()).toBe('71234567');
    expect(wrapper.get('[data-testid="perfil-fecha-nacimiento"]').text()).toBe('14/05/1988');
    expect(wrapper.get('[data-testid="perfil-genero"]').text()).toBe('Masculino');
    expect(wrapper.get('[data-testid="perfil-correo-acceso"]').text()).toBe(
      'carlos.ramirez@colegio.edu.pe',
    );
    expect(wrapper.get('[data-testid="perfil-roles"]').text()).toContain('Docente');
    expect(wrapper.get('[data-testid="perfil-roles"]').text()).toContain('Tutor');

    // En modo lectura inicial no hay inputs en la vista
    expect(wrapper.findAll('input')).toHaveLength(0);
    expect(wrapper.get('[data-testid="perfil-telefono"]').text()).toBe('987654321');
    expect(wrapper.get('[data-testid="perfil-correo-contacto"]').text()).toBe(
      'carlos.personal@correo.com',
    );
    expect(wrapper.get('[data-testid="perfil-direccion"]').text()).toBe(
      'Av. Los Próceres 450, Surco',
    );
  });

  it('habilita el formulario solo para los 3 campos de contacto al hacer clic en editar (TR-H17)', async () => {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockResolvedValue({ ...PERFIL_BASE });

    const wrapper = mount(MiPerfilView);
    await flushPromises();

    await wrapper.get('[data-testid="btn-editar-contacto"]').trigger('click');

    const inputs = wrapper.findAll('input');
    expect(inputs).toHaveLength(3);
    expect((wrapper.get('#input-telefono').element as HTMLInputElement).value).toBe('987654321');
    expect((wrapper.get('#input-correo-contacto').element as HTMLInputElement).value).toBe(
      'carlos.personal@correo.com',
    );
    expect((wrapper.get('#input-direccion').element as HTMLInputElement).value).toBe(
      'Av. Los Próceres 450, Surco',
    );

    // Los datos de identidad permanecen como texto de solo lectura
    expect(wrapper.get('[data-testid="perfil-nombres"]').text()).toBe('Carlos Alberto');
    expect(wrapper.get('[data-testid="perfil-dni"]').text()).toBe('71234567');
  });

  it('valida los datos de contacto en el cliente y muestra el motivo si son inválidos sin llamar al servicio', async () => {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockResolvedValue({ ...PERFIL_BASE });
    const spyActualizar = vi.spyOn(perfilService, 'actualizarMiPerfil');

    const wrapper = mount(MiPerfilView);
    await flushPromises();

    await wrapper.get('[data-testid="btn-editar-contacto"]').trigger('click');
    await wrapper.get('#input-telefono').setValue('abc');
    await wrapper.get('#input-correo-contacto').setValue('correo-sin-arroba');

    await wrapper.get('[data-testid="form-editar-contacto"]').trigger('submit.prevent');
    await flushPromises();

    expect(spyActualizar).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('El teléfono debe contener entre 7 y 20 caracteres válidos');
    expect(wrapper.text()).toContain('El correo electrónico de contacto no tiene un formato válido');
  });

  it('guarda los cambios llamando a actualizarMiPerfil, muestra toast de éxito y actualiza la vista en modo lectura', async () => {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockResolvedValue({ ...PERFIL_BASE });
    const spyActualizar = vi.spyOn(perfilService, 'actualizarMiPerfil').mockResolvedValue({
      ...PERFIL_BASE,
      telefono: '999111222',
      correo: 'carlos.nuevo@correo.com',
      direccion: 'Calle Las Begonias 890, San Isidro',
    });

    const notificaciones = useNotificacionesStore();
    const wrapper = mount(MiPerfilView);
    await flushPromises();

    await wrapper.get('[data-testid="btn-editar-contacto"]').trigger('click');
    await wrapper.get('#input-telefono').setValue('999111222');
    await wrapper.get('#input-correo-contacto').setValue('carlos.nuevo@correo.com');
    await wrapper.get('#input-direccion').setValue('Calle Las Begonias 890, San Isidro');

    await wrapper.get('[data-testid="form-editar-contacto"]').trigger('submit.prevent');
    await flushPromises();

    expect(spyActualizar).toHaveBeenCalledWith({
      telefono: '999111222',
      correo: 'carlos.nuevo@correo.com',
      direccion: 'Calle Las Begonias 890, San Isidro',
    });

    // Vuelve al modo lectura con los nuevos valores
    expect(wrapper.find('[data-testid="form-editar-contacto"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="perfil-telefono"]').text()).toBe('999111222');
    expect(wrapper.get('[data-testid="perfil-correo-contacto"]').text()).toBe(
      'carlos.nuevo@correo.com',
    );
    expect(wrapper.get('[data-testid="perfil-direccion"]').text()).toBe(
      'Calle Las Begonias 890, San Isidro',
    );
    expect(
      notificaciones.cola.some(
        (n) => n.tipo === 'exito' && n.mensaje.includes('Datos de contacto actualizados'),
      ),
    ).toBe(true);
  });

  it('redirige a la ruta mi-perfil al hacer clic en el bloque del usuario en AppHeader', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/inicio', name: 'inicio', component: { template: '<div />' } },
        { path: '/mi-perfil', name: 'mi-perfil', component: { template: '<div />' } },
      ],
    });
    await router.push('/inicio');

    const header = mount(AppHeader, {
      props: {
        usuarioNombre: 'Carlos Ramírez',
        usuarioRol: 'Docente',
      },
      global: {
        plugins: [router],
      },
    });

    await header.get('.app-header__usuario').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('mi-perfil');
  });
});

describe('MiPerfilView: tarjeta «Seguridad» (TR-H16)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  async function montarConRouter() {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockResolvedValue({ ...PERFIL_BASE });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/mi-perfil', name: 'mi-perfil', component: { template: '<div />' } },
        {
          path: '/mi-perfil/cambiar-contrasena',
          name: 'cambiar-contrasena',
          component: { template: '<div />' },
        },
      ],
    });
    await router.push('/mi-perfil');
    const wrapper = mount(MiPerfilView, { global: { plugins: [router] } });
    await flushPromises();
    return { wrapper, router };
  }

  it('muestra la tarjeta con su título, su descripción y el botón «Cambiar contraseña»', async () => {
    const { wrapper } = await montarConRouter();

    const tarjeta = wrapper.get('[aria-labelledby="titulo-seguridad"]');
    expect(tarjeta.get('h2').text()).toBe('Seguridad');
    expect(tarjeta.text()).toContain(
      'Proteja su cuenta cambiando su contraseña de acceso cuando lo necesite.',
    );
    expect(wrapper.get('[data-testid="btn-cambiar-contrasena"]').text()).toBe('Cambiar contraseña');
  });

  it('el botón lleva a la página «Cambiar contraseña»', async () => {
    const { wrapper, router } = await montarConRouter();

    await wrapper.get('[data-testid="btn-cambiar-contrasena"]').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('cambiar-contrasena');
  });

  it('no muestra la tarjeta mientras carga el perfil', () => {
    vi.spyOn(perfilService, 'obtenerMiPerfil').mockReturnValue(new Promise(() => {}));

    const wrapper = mount(MiPerfilView);

    expect(wrapper.find('[data-testid="btn-cambiar-contrasena"]').exists()).toBe(false);
  });
});
