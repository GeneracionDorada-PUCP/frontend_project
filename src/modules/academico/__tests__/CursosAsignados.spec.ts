import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import CursosAsignadosView from '../views/CursosAsignadosView.vue';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const desmontar: Array<() => void> = [];
beforeEach(() => {
  vi.restoreAllMocks();
  api = instalarApiEntregablesPrueba();
});
afterEach(() => desmontar.splice(0).forEach((fn) => fn()));

async function abrir() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: CursosAsignadosView },
      {
        path: '/curso/:asignacionCursoId',
        name: 'docente-registro-entregables',
        component: { template: '<div />' },
      },
    ],
  });
  await router.push('/');
  const wrapper = mount(CursosAsignadosView, { global: { plugins: [router] } });
  desmontar.push(() => wrapper.unmount());
  await flushPromises();
  return { wrapper, router };
}

describe('Cursos asignados desde la sesión del docente', () => {
  it('muestra las asignaciones reales y navega usando asignacionId', async () => {
    const { wrapper, router } = await abrir();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(3);
    expect(wrapper.findAll('.tarjeta')[0]!.text()).toContain('28 estudiantes');
    await wrapper.findAll('.tarjeta button')[1]!.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-b');
    await wrapper.get('input').setValue('curso inexistente');
    expect(wrapper.findAll('.tarjeta')).toHaveLength(0);
  });

  it('no usa aforo como matrícula ni rellena datos opcionales ausentes', async () => {
    delete api.asignaciones[0]!.estudiantesMatriculados;
    delete api.asignaciones[0]!.areaCurricular;
    const { wrapper } = await abrir();
    expect(wrapper.findAll('.tarjeta')[0]!.text()).not.toContain('estudiantes');
    expect(wrapper.findAll('.tarjeta')[0]!.text()).not.toContain('40');
    expect(wrapper.findAll('.tarjeta')[0]!.text()).toContain('Año escolar 2026');
  });

  it('muestra la restricción del servidor y permite reintentar sin cursos simulados', async () => {
    api.get.mockRejectedValueOnce(
      new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'El usuario no tiene rol Docente' },
      }),
    );
    const { wrapper } = await abrir();
    expect(wrapper.get('[role="alert"]').text()).toContain('El usuario no tiene rol Docente');
    expect(wrapper.findAll('.tarjeta')).toHaveLength(0);
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(3);
  });

  it('muestra el estado vacío sin asignaciones de demostración', async () => {
    api.asignaciones.splice(0);
    const { wrapper } = await abrir();
    expect(wrapper.text()).toContain('No tienes cursos asignados.');
    expect(wrapper.findAll('.tarjeta')).toHaveLength(0);
  });

  it('filtra cursos por grado y permite restablecer con limpiar filtros', async () => {
    const { wrapper } = await abrir();
    const selects = wrapper.findAllComponents(BaseSelect);
    const selectGrado = selects.find((s) => s.props('etiqueta') === 'Grado')!;
    expect(selectGrado.exists()).toBe(true);

    // Los cursos de la prueba son de 3.º Secundaria
    await selectGrado.setValue('3');
    await flushPromises();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(3);

    // Grado 1 no tiene cursos en la prueba
    await selectGrado.setValue('1');
    await flushPromises();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(0);
    expect(wrapper.text()).toContain('No se encontraron cursos con ese criterio.');

    // Limpiar filtros restaura todos los cursos
    const botonLimpiar = wrapper.findAll('button').find((b) => b.text().includes('Limpiar filtros'))!;
    await botonLimpiar.trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(3);
  });

  it('filtra cursos por año lectivo listando todos los años de la bd', async () => {
    const { wrapper } = await abrir();
    const selects = wrapper.findAllComponents(BaseSelect);
    const selectAnio = selects.find((s) => s.props('etiqueta') === 'Año lectivo')!;
    expect(selectAnio.exists()).toBe(true);
    expect(selectAnio.props('opciones')).toEqual(
      expect.arrayContaining([
        { valor: '', etiqueta: 'Todos los años' },
        { valor: 'anio-prueba', etiqueta: '2026' },
        { valor: 'anio-2025', etiqueta: '2025' },
      ]),
    );

    // Los cursos de prueba son del año 'anio-prueba' (2026)
    await selectAnio.setValue('anio-prueba');
    await flushPromises();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(3);

    // Año 2025 no tiene cursos en la prueba
    await selectAnio.setValue('anio-2025');
    await flushPromises();
    expect(wrapper.findAll('.tarjeta')).toHaveLength(0);
    expect(wrapper.text()).toContain('No se encontraron cursos con ese criterio.');
  });
});
