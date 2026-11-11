// Ejecutar únicamente con vitest.config.backend-audit.ts; no acopla la suite frontend al otro repo.
// Auditoría del servicio REAL del repositorio vecino, con Prisma en memoria. No carga .env.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

type Registro = Record<string, unknown>;
interface Servicio {
  update(id: string, datos: Registro, cuenta: string, roles: string[]): Promise<Registro>;
  create(datos: Registro, cuenta: string, roles: string[]): Promise<Registro>;
  remove(id: string, cuenta: string, roles: string[]): Promise<Registro>;
  reponderar(datos: Registro, cuenta: string, roles: string[]): Promise<Registro>;
  getResumenPonderacion: ReturnType<typeof vi.fn>;
}
const backend = resolve(process.cwd(), '../backend_project');
const requireBackend = createRequire(resolve(backend, 'package.json'));
const estados = { BORRADOR: 'BORRADOR', HABILITADO: 'HABILITADO', CERRADO: 'CERRADO' };
const fuente = readFileSync(
  resolve(backend, 'src/modules/academico/entregables/aplicacion/entregables.service.ts'),
  'utf8',
);
const codigo = ts.transpileModule(fuente, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    experimentalDecorators: true,
  },
}).outputText;
const exportsServicio: Record<string, unknown> = {};
const mapear = (r: Registro) => ({
  ...r,
  asignacionCursoId: r.asignacion_curso_id,
  periodoAcademicoId: r.periodo_academico_id,
  entregablePadreId: r.entregable_padre_id,
  competenciaId: r.competencia_id,
});
new Function('require', 'exports', codigo)((id: string) => {
  if (id === '@nestjs/common' || id === '@prisma/client') {
    return requireBackend(id);
  }
  if (id === './transaccion-entregables.js') {
    const resultado: Record<string, unknown> = {};
    const helper = ts.transpileModule(
      readFileSync(
        resolve(backend, 'src/modules/academico/entregables/aplicacion/transaccion-entregables.ts'),
        'utf8',
      ),
      {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      },
    ).outputText;
    new Function('require', 'exports', helper)(requireBackend, resultado);
    return resultado;
  }
  if (id.endsWith('/entregable.entity.js')) {
    return { EntregableEntity: { fromPrisma: mapear } };
  }
  if (id.endsWith('/resumen-ponderacion.entity.js')) {
    return { ResumenPonderacionEntity: class {} };
  }
  if (id.endsWith('/entregable.types.js')) {
    return { estado_entregable: estados };
  }
  if (id.endsWith('/roles.constants.js')) {
    return { Rol: { DIRECTOR: 'Director', ADMINISTRADOR: 'Administrador', DOCENTE: 'Docente' } };
  }
  throw new Error(`Importación de auditoría no permitida: ${id}`);
}, exportsServicio);
const ClaseServicio = exportsServicio.EntregablesService as new (prisma: unknown) => Servicio;

function escenario(estado = 'BORRADOR') {
  const registros: Registro[] = [
    {
      id: 'nodo',
      titulo: 'Actividad',
      descripcion: 'Consigna',
      estado,
      asignacion_curso_id: 'curso',
      periodo_academico_id: 'periodo',
      entregable_padre_id: null,
      competencia_id: null,
      peso_componente: 7,
      fecha_eliminacion: null,
    },
  ];
  const periodo = {
    id: 'periodo',
    estado: 'ABIERTO',
    anio_escolar_id: 'anio',
    anio_escolar: { activo: 'ACTIVO' },
  };
  let colaBloqueo = Promise.resolve();
  // Las consultas se declaran aparte para que la transacción pueda reutilizarlas sin que el
  // objeto se refiera a sí mismo al tiparlo.
  const consultas = {
    cuenta_usuario: {
      findUnique: vi.fn<() => Promise<Registro>>(async () => ({
        persona: { docente: { id: 'docente' } },
      })),
    },
    asignacion_curso: {
      findFirst: vi.fn<() => Promise<Registro>>(async () => ({ id: 'curso' })),
      findUnique: vi.fn<() => Promise<Registro>>(async () => ({
        id: 'curso',
        horario: { seccion_grado_anio: { anio_escolar_id: 'anio' } },
      })),
    },
    periodo_academico: { findUnique: vi.fn<() => Promise<Registro>>(async () => periodo) },
    competencia: { findFirst: vi.fn<() => Promise<Registro>>(async () => ({ id: 'competencia' })) },
    evidencia: { count: vi.fn<() => Promise<number>>(async () => 0) },
    entregable: {
      findFirst: vi.fn<(args: { where: Registro }) => Promise<Registro | null>>(
        async ({ where }) => {
          const r = registros.find(
            (e) =>
              e.id === where.id &&
              (e.fecha_eliminacion === null || e.fecha_eliminacion === undefined),
          );
          return r ? { ...r } : null;
        },
      ),
      findUnique: vi.fn<(args: { where: Registro }) => Promise<Registro | null>>(
        async ({ where }) => registros.find((e) => e.id === where.id) ?? null,
      ),
      findMany: vi.fn<(args: { where: Registro }) => Promise<Registro[]>>(async ({ where }) =>
        registros.filter((r) =>
          Object.entries(where).every(([campo, valor]) => {
            if (valor && typeof valor === 'object' && 'in' in valor) {
              return (valor.in as unknown[]).includes(r[campo]);
            }
            return r[campo] === valor;
          }),
        ),
      ),
      count: vi.fn<(args: { where: Registro }) => Promise<number>>(
        async ({ where }) =>
          registros.filter(
            (e) =>
              e.entregable_padre_id === where.entregable_padre_id &&
              (e.fecha_eliminacion === null || e.fecha_eliminacion === undefined),
          ).length,
      ),
      update: vi.fn<(args: { where: Registro; data: Registro }) => Promise<Registro>>(
        async ({ where, data }) => {
          const r = registros.find((e) => e.id === where.id)!;
          Object.assign(r, data);
          if (data.entregable) {
            r.entregable_padre_id =
              (data.entregable as { connect?: { id: string } }).connect?.id ?? null;
          }
          return { ...r };
        },
      ),
      create: vi.fn<(args: { data: Registro }) => Promise<Registro>>(async ({ data }) => {
        const r = { id: `nuevo-${registros.length}`, fecha_eliminacion: null, ...data };
        registros.push(r);
        return r;
      }),
    },
  };
  const prisma = {
    ...consultas,
    $transaction: vi.fn<(operacion: (tx: unknown) => Promise<unknown>) => Promise<unknown>>(
      async (operacion) => {
        let liberar: (() => void) | undefined;
        const tx = {
          ...consultas,
          $executeRaw: async (entrada: TemplateStringsArray | { strings: string[] }) => {
            const sql = Array.isArray(entrada)
              ? entrada.join('?')
              : (entrada as { strings: string[] }).strings.join('?');
            if (sql.includes('pg_advisory_xact_lock')) {
              const anterior = colaBloqueo;
              colaBloqueo = new Promise<void>((r) => {
                liberar = r;
              });
              await anterior;
            }
            return 1;
          },
        };
        try {
          return await operacion(tx);
        } finally {
          liberar?.();
        }
      },
    ),
  };
  const servicio = new ClaseServicio(prisma);
  servicio.getResumenPonderacion = vi.fn<() => Promise<Registro>>(async () => ({}));
  const publicar = (datos: Registro = {}) =>
    servicio.update('nodo', { estado: 'HABILITADO', ...datos }, 'cuenta', ['Docente']);
  const crearHijo = (padre = 'nodo') =>
    servicio.create(
      {
        titulo: 'Hijo',
        descripcion: 'Consigna',
        pesoComponente: 7,
        asignacionCursoId: 'curso',
        periodoAcademicoId: 'periodo',
        entregablePadreId: padre,
      },
      'cuenta',
      ['Docente'],
    );
  return { servicio, prisma, registros, periodo, publicar, crearHijo };
}

describe('Backend actualizado: garantías verificadas en el servicio real', () => {
  it('publica una hoja y solo envía el estado a persistencia', async () => {
    const e = escenario();
    await e.publicar();
    expect(e.prisma.entregable.update.mock.calls[0]![0].data).toEqual({ estado: 'HABILITADO' });
    expect(e.prisma.evidencia.count).not.toHaveBeenCalled();
  });
  it.each(['CERRADO', 'POR_ABRIR'])('rechaza publicar con año %s', async (estado) => {
    const e = escenario();
    e.periodo.anio_escolar.activo = estado;
    await expect(e.publicar()).rejects.toThrow(/año escolar/);
    expect(e.prisma.entregable.update).not.toHaveBeenCalled();
  });
  it('rechaza publicar con periodo cerrado', async () => {
    const e = escenario();
    e.periodo.estado = 'CERRADO';
    await expect(e.publicar()).rejects.toThrow(/periodo académico/);
  });
  it('rechaza POST HABILITADO', async () => {
    const e = escenario();
    await expect(
      e.servicio.create({ estado: 'HABILITADO' }, 'cuenta', ['Docente']),
    ).rejects.toThrow(/BORRADOR/);
  });
  it('rechaza crear hijo directamente bajo publicado', async () => {
    await expect(escenario('HABILITADO').crearHijo()).rejects.toThrow(/publicado/);
  });
  it('rechaza publicar y cambiar padre en la misma petición', async () => {
    await expect(escenario().publicar({ entregablePadreId: null })).rejects.toThrow(/estructura/);
  });
  it.each(['HABILITADO', 'CERRADO'])('bloquea edición y eliminación de %s', async (estado) => {
    const e = escenario(estado);
    await expect(
      e.servicio.update('nodo', { titulo: 'Cambio' }, 'cuenta', ['Docente']),
    ).rejects.toThrow(/publicado o cerrado/);
    await expect(e.servicio.remove('nodo', 'cuenta', ['Docente'])).rejects.toThrow(
      /publicado o cerrado/,
    );
  });
  it('AC10 modifica únicamente pesos publicados sin exigir suma 100', async () => {
    const e = escenario('HABILITADO');
    await e.servicio.reponderar(
      {
        asignacionCursoId: 'curso',
        periodoAcademicoId: 'periodo',
        items: [{ id: 'nodo', pesoComponente: 13 }],
      },
      'cuenta',
      ['Docente'],
    );
    expect(e.prisma.entregable.update.mock.calls[0]![0].data).toEqual({ peso_componente: 13 });
  });
});

// Reauditoría: ahora todas las afirmaciones exigen el comportamiento corregido.
describe('Regresiones de los bloqueos de 3E detectados en 00c4212', () => {
  it('B1: publica padre con todos los descendientes HABILITADOS', async () => {
    const e = escenario();
    e.registros.push({
      ...e.registros[0],
      id: 'hijo',
      entregable_padre_id: 'nodo',
      estado: 'HABILITADO',
    });
    await e.publicar();
    expect(e.registros[0]!.estado).toBe('HABILITADO');
    expect(e.registros[1]!.estado).toBe('HABILITADO');
    expect(e.prisma.entregable.update).toHaveBeenCalledOnce();
  });
  it('B2: rechaza publicar HABILITADO nuevamente', async () => {
    const e = escenario('HABILITADO');
    await expect(e.publicar()).rejects.toThrow(/transición/);
    expect(e.prisma.entregable.update).not.toHaveBeenCalled();
  });
  it('B3: rechaza mezclar publicación con cambios pedagógicos y competencia', async () => {
    const e = escenario();
    await expect(
      e.publicar({
        titulo: 'Cambio simultáneo',
        descripcion: 'Otra consigna',
        competenciaId: 'competencia',
      }),
    ).rejects.toThrow(/solo admite el estado/);
    expect(e.prisma.entregable.update).not.toHaveBeenCalled();
  });
  it.each(['editar', 'eliminar', 'agregar'] as const)(
    'B4: rechaza %s bajo ancestro publicado',
    async (operacion) => {
      const e = escenario();
      e.registros[0]!.entregable_padre_id = 'ancestro';
      e.registros.push({
        ...e.registros[0],
        id: 'ancestro',
        entregable_padre_id: null,
        estado: 'HABILITADO',
      });
      const accion =
        operacion === 'editar'
          ? e.servicio.update('nodo', { titulo: 'Cambio' }, 'cuenta', ['Docente'])
          : operacion === 'eliminar'
            ? e.servicio.remove('nodo', 'cuenta', ['Docente'])
            : e.crearHijo();
      await expect(accion).rejects.toThrow(/ancestro publicado o cerrado/);
      expect(
        operacion === 'agregar' ? e.prisma.entregable.create : e.prisma.entregable.update,
      ).not.toHaveBeenCalled();
    },
  );
  it('B5: coordinación simulada impide padre publicado con nuevo hijo BORRADOR', async () => {
    const e = escenario();
    const resultados = await Promise.allSettled([e.publicar(), e.crearHijo()]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      e.registros[0]!.estado === 'HABILITADO' &&
        e.registros.some((r) => r.entregable_padre_id === 'nodo' && r.estado === 'BORRADOR'),
    ).toBe(false);
    expect(e.prisma.$transaction).toHaveBeenCalledTimes(2);
  });
  it('B6: AC10 rechaza reponderar con periodo cerrado', async () => {
    const e = escenario('HABILITADO');
    e.periodo.estado = 'CERRADO';
    await expect(
      e.servicio.reponderar(
        {
          asignacionCursoId: 'curso',
          periodoAcademicoId: 'periodo',
          items: [{ id: 'nodo', pesoComponente: 13 }],
        },
        'cuenta',
        ['Docente'],
      ),
    ).rejects.toThrow(/periodo académico/);
    expect(e.prisma.entregable.update).not.toHaveBeenCalled();
  });
  it('B7: rechaza datos pedagógicos incompletos que ya estaban guardados', async () => {
    const e = escenario();
    e.registros[0]!.descripcion = '';
    await expect(e.publicar()).rejects.toThrow(/descripción/);
    expect(e.registros[0]!.estado).toBe('BORRADOR');
  });
});
