<script setup lang="ts">
import { BookOpen, Calendar, FileText, Layers } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { SeccionDetalleLibreta, UnidadLibreta } from '../../types/LibretaNotas';
import { formatearFecha, porcentajePeso } from '../../utils/periodosEtiquetas';
import LibretaCelda from './LibretaCelda.vue';
import LibretaUnidadAcordion from './LibretaUnidadAcordion.vue';

interface Props {
  titulo: string;
  descripcion: string;
  secciones?: SeccionDetalleLibreta[];
  unidades?: UnidadLibreta[];
  periodoEtiqueta?: string;
}

withDefaults(defineProps<Props>(), {
  secciones: () => [],
  unidades: () => [],
  periodoEtiqueta: undefined,
});

const abierto = defineModel<boolean>({ default: false });
</script>

<template>
  <BaseModal v-model="abierto" :titulo="titulo" tamano="amplio">
    <div class="detalle">
      <div class="detalle__cabecera-info">
        <p class="detalle__descripcion">{{ descripcion }}</p>
        <span v-if="periodoEtiqueta" class="detalle__periodo-badge">
          <Calendar :size="14" aria-hidden="true" />
          {{ periodoEtiqueta }}
        </span>
      </div>

      <slot name="filtros" />

      <!-- Caso 1: Unidades completas con árbol jerárquico (Desglose por curso) -->
      <div v-if="unidades.length > 0" class="detalle__unidades-lista">
        <LibretaUnidadAcordion
          v-for="unidad in unidades"
          :key="unidad.id ?? 'sin-unidad'"
          :unidad="unidad"
        />
      </div>

      <!-- Caso 2: Secciones con hojas (Desglose por competencia o personalizado) -->
      <template v-else-if="secciones.length > 0">
        <section v-for="seccion in secciones" :key="seccion.id" class="detalle__seccion">
          <header class="detalle__seccion-header">
            <div class="detalle__seccion-titulos">
              <div class="detalle__seccion-tag">
                <BookOpen :size="15" aria-hidden="true" />
                <h4>{{ seccion.titulo }}</h4>
              </div>
              <p v-if="seccion.subtitulo" class="detalle__seccion-sub">{{ seccion.subtitulo }}</p>
            </div>
            <div v-if="seccion.resultado" class="detalle__seccion-calif">
              <span class="detalle__calif-label">CALIFICACIÓN</span>
              <strong class="detalle__calif-valor">{{ seccion.resultado }}</strong>
            </div>
          </header>

          <ul class="detalle__hojas-lista">
            <li v-for="hoja in seccion.hojas" :key="hoja.id" class="detalle__hoja-card">
              <div class="detalle__hoja-icono">
                <FileText :size="18" aria-hidden="true" />
              </div>

              <div class="detalle__hoja-cuerpo">
                <div class="detalle__hoja-header">
                  <strong class="detalle__hoja-titulo">{{ hoja.titulo }}</strong>
                  <span v-if="hoja.unidad" class="detalle__hoja-unidad-badge">
                    <Layers :size="12" aria-hidden="true" />
                    {{ hoja.unidad }}
                  </span>
                </div>

                <p v-if="hoja.descripcion" class="detalle__hoja-desc">
                  {{ hoja.descripcion }}
                </p>

                <div class="detalle__hoja-chips">
                  <span class="detalle__chip">
                    Peso: {{ hoja.pesoComponente }}
                  </span>
                  <span class="detalle__chip-sep">·</span>
                  <span class="detalle__chip">
                    Aporte:
                    <strong>
                      {{
                        porcentajePeso(
                          hoja.pesoComponente,
                          seccion.hojas.map((item) => item.pesoComponente),
                        )
                      }}%
                    </strong>
                  </span>
                  <span class="detalle__chip-sep">·</span>
                  <span class="detalle__chip">
                    Fecha límite:
                    {{ hoja.fechaLimite ? formatearFecha(hoja.fechaLimite) : 'Sin fecha límite' }}
                  </span>
                </div>
              </div>

              <div class="detalle__hoja-nota">
                <LibretaCelda :estado="hoja.estadoResultado" :resultado="hoja.resultado" />
                <template v-if="hoja.estadoResultado === 'VACIO'">—</template>
              </div>
            </li>
          </ul>
        </section>
      </template>

      <!-- Estado vacío cuando no hay ni unidades ni secciones -->
      <div v-else class="detalle__vacio-box">
        <FileText :size="32" class="detalle__vacio-icono" aria-hidden="true" />
        <p class="detalle__vacio-texto">No hay entregables evaluables para mostrar.</p>
      </div>
    </div>

    <template #pie>
      <BaseBoton variante="cancelar" data-autofocus @click="abierto = false">Cerrar</BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.detalle {
  display: grid;
  gap: var(--espacio-md);
}

.detalle__cabecera-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
}

.detalle__descripcion {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.detalle__periodo-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  border-radius: 9999px;
  font-size: var(--texto-pequeno);
  font-weight: 600;
}

.detalle__unidades-lista {
  display: grid;
  gap: var(--espacio-md);
}

.detalle__seccion {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  overflow: hidden;
}

.detalle__seccion-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) var(--espacio-md);
  background: #f8fafc;
  border-bottom: 1px solid var(--color-borde);
}

.detalle__seccion-titulos {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detalle__seccion-tag {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-primario);
}

.detalle__seccion-tag h4 {
  margin: 0;
  font-size: var(--texto-secundario);
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-primario);
}

.detalle__seccion-sub {
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__seccion-calif {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
}

.detalle__calif-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--color-texto-secundario);
}

.detalle__calif-valor {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-texto);
}

.detalle__hojas-lista {
  display: grid;
  gap: var(--espacio-xs);
  margin: 0;
  padding: var(--espacio-sm);
  list-style: none;
}

.detalle__hoja-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-sm) var(--espacio-md);
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: 8px;
  background: #ffffff;
  transition: all 0.15s ease;
}

.detalle__hoja-card:hover {
  border-color: #cbd5e1;
  background: #f8fafc;
}

.detalle__hoja-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #f1f5f9;
  color: var(--color-primario);
  flex-shrink: 0;
}

.detalle__hoja-cuerpo {
  flex: 1 1 240px;
  min-width: 0;
}

.detalle__hoja-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detalle__hoja-titulo {
  font-size: var(--texto-secundario);
  color: var(--color-texto);
}

.detalle__hoja-unidad-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  background: #f1f5f9;
  color: #475569;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.detalle__hoja-desc {
  margin: 3px 0 0 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__hoja-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 4px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__chip-sep {
  color: #94a3b8;
}

.detalle__hoja-nota {
  min-width: 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  border: 1px solid var(--color-borde);
  border-radius: 6px;
  background: #f8fafc;
}

.detalle__vacio-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xl);
  text-align: center;
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio);
  background: #f8fafc;
}

.detalle__vacio-icono {
  color: #94a3b8;
  margin-bottom: var(--espacio-sm);
}

.detalle__vacio-texto {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
</style>
