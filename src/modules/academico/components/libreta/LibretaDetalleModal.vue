<script setup lang="ts">
import { FileText } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { SeccionDetalleLibreta } from '../../types/LibretaNotas';
import { formatearFecha, porcentajePeso } from '../../utils/periodosEtiquetas';
import LibretaCelda from './LibretaCelda.vue';

interface Props {
  titulo: string;
  descripcion: string;
  secciones: SeccionDetalleLibreta[];
}

defineProps<Props>();
const abierto = defineModel<boolean>({ default: false });
</script>

<template>
  <BaseModal v-model="abierto" :titulo="titulo" tamano="amplio">
    <div class="detalle">
      <p class="detalle__descripcion">{{ descripcion }}</p>
      <slot name="filtros" />
      <p v-if="!secciones.length" class="detalle__vacio">
        No hay entregables publicados para mostrar.
      </p>
      <section v-for="seccion in secciones" :key="seccion.id" class="detalle__seccion">
        <header>
          <div>
            <h4>{{ seccion.titulo }}</h4>
            <p v-if="seccion.subtitulo">{{ seccion.subtitulo }}</p>
          </div>
          <span v-if="seccion.resultado" class="detalle__resultado">
            NOTA DE UNIDAD: <strong>{{ seccion.resultado }}</strong>
          </span>
        </header>
        <ul>
          <li v-for="hoja in seccion.hojas" :key="hoja.id">
            <FileText :size="16" aria-hidden="true" />
            <div class="detalle__hoja">
              <strong>{{ hoja.titulo }}</strong>
              <small>
                {{ hoja.unidad ?? 'Sin unidad' }} · Fecha límite:
                {{ formatearFecha(hoja.fechaLimite) }}
              </small>
            </div>
            <span class="detalle__peso">
              Peso:
              {{
                porcentajePeso(
                  hoja.pesoComponente,
                  seccion.hojas.map((item) => item.pesoComponente),
                )
              }}%
            </span>
            <span class="detalle__nota">
              <LibretaCelda :estado="hoja.estadoResultado" :resultado="hoja.resultado" />
              <template v-if="hoja.estadoResultado === 'VACIO'">—</template>
            </span>
          </li>
        </ul>
      </section>
    </div>
    <template #pie>
      <BaseBoton variante="cancelar" data-autofocus @click="abierto = false">Cerrar</BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.detalle {
  display: grid;
  gap: var(--espacio-lg);
}
.detalle__descripcion,
.detalle__vacio {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.detalle__seccion header {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: var(--espacio-sm);
}
.detalle__seccion h4 {
  margin: 0;
  color: var(--color-primario);
  font-size: var(--texto-secundario);
  font-weight: 700;
  text-transform: uppercase;
}
.detalle__seccion header p {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.detalle__resultado {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.detalle__resultado strong {
  color: var(--color-texto);
  font-size: 15px;
}
ul {
  display: grid;
  gap: var(--espacio-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm) var(--espacio-md);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #f8fafc;
}
.detalle__hoja {
  flex: 1 1 220px;
  min-width: 0;
}
.detalle__hoja strong {
  display: block;
  font-size: var(--texto-secundario);
}
.detalle__hoja small {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.detalle__peso {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.detalle__nota {
  min-width: 76px;
  padding: var(--espacio-xs) var(--espacio-sm);
  border: 1px solid var(--color-borde);
  border-radius: 6px;
  background: var(--color-superficie);
  text-align: center;
}
</style>
