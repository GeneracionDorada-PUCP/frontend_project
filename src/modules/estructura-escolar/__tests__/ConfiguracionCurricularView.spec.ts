import { createPinia, setActivePinia } from 'pinia';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ConfiguracionCurricularView from '@/modules/estructura-escolar/views/ConfiguracionCurricularView.vue';
import { areaCurricularService } from '@/modules/estructura-escolar/services/areaCurricularService';
import type { AreaCurricular } from '@/modules/estructura-escolar/types/AreaCurricular';

vi.mock('@/modules/estructura-escolar/services/areaCurricularService');
vi.mock('@/modules/estructura-escolar/services/competenciasService', () => ({
  competenciasService: {
    listar: vi.fn<() => Promise<any[]>>().mockResolvedValue([]),
    crear: vi.fn<() => Promise<any>>(),
    actualizar: vi.fn<() => Promise<any>>(),
    eliminar: vi.fn<() => Promise<any>>(),
  },
}));

const mockAreas: AreaCurricular[] = [
  {
    id: 'uuid-1',
    nombre: 'Matemática',
    descripcion: 'Pensamiento matemático',
    vigencia: true,
    competencias: [],
  },
  {
    id: 'uuid-2',
    nombre: 'Comunicación',
    descripcion: 'Competencias comunicativas',
    vigencia: true,
    competencias: [],
  },
];

async function montarVista() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/director/administracion/configuracion-curricular',
        name: 'director-configuracion-curricular',
        component: ConfiguracionCurricularView,
      },
      {
        path: '/director/administracion',
        name: 'director-administracion',
        component: { template: '<div>Administracion</div>' },
      },
    ],
  });

  await router.push({ name: 'director-configuracion-curricular' });
  await router.isReady();

  const wrapper = mount(ConfiguracionCurricularView, {
    global: {
      plugins: [router],
    },
  });

  return { wrapper, router };
}

describe('ConfiguracionCurricularView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(areaCurricularService.listar).mockResolvedValue([...mockAreas]);
  });

  it('al montar carga la lista de áreas curriculares', async () => {
    const { wrapper } = await montarVista();
    await flushPromises();

    expect(areaCurricularService.listar).toHaveBeenCalled();
    expect(wrapper.text()).toContain('Configuración curricular');
    expect(wrapper.text()).toContain('Matemática');
    expect(wrapper.text()).toContain('Comunicación');
    expect(wrapper.text()).toContain('borrado lógico');
  });

  it('permite registrar una nueva área curricular y muestra mensaje de éxito', async () => {
    const { wrapper } = await montarVista();
    await flushPromises();

    const nuevaArea: AreaCurricular = {
      id: 'uuid-3',
      nombre: 'Arte y Cultura',
      descripcion: 'Expresión artística',
      vigencia: true,
    };

    vi.mocked(areaCurricularService.crear).mockResolvedValue(nuevaArea);
    vi.mocked(areaCurricularService.listar).mockResolvedValue([...mockAreas, nuevaArea]);

    const inputNombre = wrapper.find('input[type="text"]');
    const textarea = wrapper.find('textarea');

    await inputNombre.setValue('Arte y Cultura');
    await textarea.setValue('Expresión artística');

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(areaCurricularService.crear).toHaveBeenCalledWith({
      nombre: 'Arte y Cultura',
      descripcion: 'Expresión artística',
      vigencia: true,
    });
    expect(wrapper.text()).toContain('Se registró exitosamente el área curricular');
    expect(wrapper.text()).toContain('Cambios guardados');
  });

  it('permite editar un área curricular existente y actualizarla', async () => {
    const { wrapper } = await montarVista();
    await flushPromises();

    // Clic en Editar en la primera fila
    const botonEditar = wrapper.findAll('.tabla__enlace').find((b) => b.text() === 'Editar');
    await botonEditar?.trigger('click');

    expect(wrapper.text()).toContain('Editar área curricular');
    expect(wrapper.find<HTMLInputElement>('input[type="text"]').element.value).toBe(
      'Matemática',
    );

    const areaActualizada: AreaCurricular = {
      ...mockAreas[0]!,
      nombre: 'Matemática y Lógica',
    };
    vi.mocked(areaCurricularService.actualizar).mockResolvedValue(areaActualizada);
    vi.mocked(areaCurricularService.listar).mockResolvedValue([areaActualizada, mockAreas[1]!]);

    await wrapper.find('input[type="text"]').setValue('Matemática y Lógica');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(areaCurricularService.actualizar).toHaveBeenCalledWith('uuid-1', {
      nombre: 'Matemática y Lógica',
      descripcion: 'Pensamiento matemático',
      vigencia: true,
    });
    expect(wrapper.text()).toContain('Se actualizó correctamente el área curricular');
  });

  it('permite eliminar un área curricular mediante borrado lógico (PATCH vigencia false)', async () => {
    const { wrapper } = await montarVista();
    await flushPromises();

    vi.mocked(areaCurricularService.eliminar).mockResolvedValue({
      ...mockAreas[0]!,
      vigencia: false,
    });
    vi.mocked(areaCurricularService.listar).mockResolvedValue([
      { ...mockAreas[0]!, vigencia: false },
      mockAreas[1]!,
    ]);

    // Clic en Eliminar
    const botonEliminar = wrapper
      .findAll('.tabla__enlace--peligro')
      .find((b) => b.text().includes('Eliminar'));
    await botonEliminar?.trigger('click');

    // Confirmar eliminación
    const botonConfirmar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Sí, eliminar'));
    await botonConfirmar?.trigger('click');
    await flushPromises();

    expect(areaCurricularService.eliminar).toHaveBeenCalledWith('uuid-1');
    expect(wrapper.text()).toContain('Se eliminó el área curricular "Matemática"');
    expect(wrapper.text()).toContain('trazabilidad');
  });

  it('el botón Salir redirige a la vista de administración', async () => {
    const { wrapper, router } = await montarVista();
    await flushPromises();

    const botonSalir = wrapper.findAll('button').find((b) => b.text().includes('Salir'));
    await botonSalir?.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('director-administracion');
  });
});
