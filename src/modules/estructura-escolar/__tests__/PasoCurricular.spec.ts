import { createPinia, setActivePinia } from 'pinia';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PasoCurricular from '@/modules/estructura-escolar/components/PasoCurricular.vue';
import { areaCurricularService } from '@/modules/estructura-escolar/services/areaCurricularService';
import { competenciasService } from '@/modules/estructura-escolar/services/competenciasService';
import { componenteCurricularService } from '@/modules/estructura-escolar/services/componenteCurricularService';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AreaCurricular } from '@/modules/estructura-escolar/types/AreaCurricular';

vi.mock('@/modules/estructura-escolar/services/areaCurricularService');
vi.mock('@/modules/estructura-escolar/services/competenciasService');
vi.mock('@/modules/estructura-escolar/services/componenteCurricularService');
vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');

const mockAreas: AreaCurricular[] = [
  {
    id: 'area-1',
    nombre: 'Matemática',
    descripcion: 'Desarrollo de pensamiento lógico',
    vigencia: true,
    competencias: [
      {
        id: 'comp-1',
        areaCurricularId: 'area-1',
        nombre: 'Resuelve problemas de cantidad',
        descripcion: 'Aritmética y razonamiento',
        ciclo: 'VI',
      },
    ],
  },
  {
    id: 'area-2',
    nombre: 'Comunicación',
    descripcion: 'Expresión oral y escrita',
    vigencia: true,
    competencias: [],
  },
];

describe('PasoCurricular.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();

    vi.mocked(areaCurricularService.listar).mockResolvedValue(mockAreas);
    vi.mocked(competenciasService.listar).mockResolvedValue([]);
    vi.mocked(componenteCurricularService.listar).mockResolvedValue([]);
    vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([]);
  });

  function montar(props: { anioEscolarId?: string; anio?: number; soloLectura?: boolean } = {}) {
    return mount(PasoCurricular, {
      props: {
        anioEscolarId: props.anioEscolarId ?? 'anio-uuid-2027',
        anio: props.anio ?? 2027,
        soloLectura: props.soloLectura ?? false,
      },
    });
  }

  it('renderiza el título del paso 3 y la lista de áreas con sus competencias', async () => {
    const wrapper = montar();
    await flushPromises();

    expect(wrapper.text()).toContain('Paso 3: Configuración curricular');
    expect(wrapper.text()).toContain('Matemática');
    expect(wrapper.text()).toContain('Comunicación');
    expect(wrapper.text()).toContain('1 competencia');
  });

  it('permite alternar entre pestañas de áreas MINEDU y cursos institucionales', async () => {
    const wrapper = montar();
    await flushPromises();

    const botonesPestana = wrapper.findAll('.tab-btn');
    expect(botonesPestana).toHaveLength(2);
    expect(botonesPestana[0]!.text()).toContain('Áreas y competencias MINEDU');
    expect(botonesPestana[1]!.text()).toContain('Cursos institucionales');

    // Cambiar a cursos institucionales
    await botonesPestana[1]!.trigger('click');
    expect(wrapper.find('.tab-btn.activo').text()).toContain('Cursos institucionales');
  });

  it('regla de negocio: cuando soloLectura es true muestra alerta histórica y bloquea edición', async () => {
    const wrapper = montar({ soloLectura: true, anio: 2026 });
    await flushPromises();

    // Muestra alerta histórica
    expect(wrapper.text()).toContain('Vista histórica del año 2026');
    expect(wrapper.text()).toContain('No se pueden realizar modificaciones porque las actas de este año escolar ya se encuentran cerradas');

    // No debe mostrar el formulario de registro de área curricular
    expect(wrapper.find('form').exists()).toBe(false);

    // No debe mostrar botones de editar ni eliminar para áreas
    const botonesPeligro = wrapper.findAll('.tabla__enlace--peligro');
    expect(botonesPeligro).toHaveLength(0);
  });

  it('cuando soloLectura es false muestra el formulario para registrar área', async () => {
    const wrapper = montar({ soloLectura: false, anio: 2027 });
    await flushPromises();

    expect(wrapper.find('form').exists()).toBe(true);
    expect(wrapper.text()).toContain('Registro de área curricular');
  });

  it('al hacer clic en nueva competencia abre el modal de competencia', async () => {
    const wrapper = montar({ soloLectura: false, anio: 2027 });
    await flushPromises();

    // Expandir el área 1
    const botonExpandir = wrapper.findAll('.tabla__enlace--secundario')[0];
    await botonExpandir?.trigger('click');

    const botonNuevaComp = wrapper.findAll('button').find((b) => b.text().includes('Nueva competencia'));
    expect(botonNuevaComp).toBeDefined();
    await botonNuevaComp?.trigger('click');
    await flushPromises();

    // Como BaseModal usa Teleport a body, se busca en document.body
    expect(document.body.textContent).toContain('Nueva competencia');
    expect(document.body.textContent).toContain('Matemática');
  });

  it('emite anterior al pulsar el botón de paso anterior', async () => {
    const wrapper = montar();
    await flushPromises();

    const botonAnterior = wrapper.findAll('button').find((b) => b.text().includes('Paso anterior'));
    await botonAnterior?.trigger('click');

    expect(wrapper.emitted('anterior')).toHaveLength(1);
  });

  it('emite siguiente al pulsar el botón de continuar a paso 4', async () => {
    const wrapper = montar();
    await flushPromises();

    const botonSiguiente = wrapper.findAll('button').find((b) => b.text().includes('Continuar a Paso 4'));
    await botonSiguiente?.trigger('click');

    expect(wrapper.emitted('siguiente')).toHaveLength(1);
  });
});
