<script setup lang="ts">
import { computed } from 'vue';
import { CalendarDays, Clock, Coffee, DoorOpen } from '@lucide/vue';

import BaseDrawer from '@/modules/horarios/components/BaseDrawer.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { DIAS_SEMANA, type DiaSemana, type Franja } from '@/modules/horarios/types/Horario';
import { aMinutos, describirRango, duracionMinutos } from '@/modules/horarios/utils/grilla';

interface Props {
  curso: string;
  seccion: string;
  /** Aula de la clase y de dónde viene; sin ella solo se muestra la sección. */
  aula?: { nombre: string; origen: 'PROPIA' | 'AULA_BASE' } | null;
  dia: DiaSemana;
  /** Franjas de la clase completa, en orden. */
  franjas: Franja[];
}

/** Un bloque (hora pedagógica) de la clase, o el receso que hay entre dos bloques no seguidos. */
type Elemento =
  | { tipo: 'bloque'; franja: Franja }
  | { tipo: 'receso'; clave: string; horaInicio: string; horaFin: string; minutos: number };

const props = defineProps<Props>();

const abierto = defineModel<boolean>({ default: false });

/** El docente descartó el panel (Esc, X o clic en el fondo). */
const emit = defineEmits<{ cerrar: [] }>();

const etiquetaDia = computed(() => DIAS_SEMANA.find((d) => d.valor === props.dia)?.etiqueta ?? '');
const rango = computed(() => describirRango(props.franjas));
const duracion = computed(() => {
  const horas = props.franjas.length;
  return `${duracionMinutos(props.franjas)} minutos (${horas} ${horas === 1 ? 'hora' : 'horas'})`;
});

// Entre dos bloques cuyo horario no es seguido hay un receso; se muestra con su duración.
const elementos = computed<Elemento[]>(() =>
  props.franjas.flatMap((franja, indice): Elemento[] => {
    const anterior = props.franjas[indice - 1];
    const minutos = anterior ? aMinutos(franja.horaInicio) - aMinutos(anterior.horaFin) : 0;
    const receso: Elemento[] =
      anterior && minutos > 0
        ? [
            {
              tipo: 'receso',
              clave: `receso-${anterior.id}`,
              horaInicio: anterior.horaFin,
              horaFin: franja.horaInicio,
              minutos,
            },
          ]
        : [];
    return [...receso, { tipo: 'bloque', franja }];
  }),
);

function handleCerrar(): void {
  emit('cerrar');
}

/** El botón «Cerrar» del pie hace lo mismo que la X o Esc: cierra el panel y avisa. */
function handleCerrarDesdePie(): void {
  abierto.value = false;
  handleCerrar();
}
</script>

<template>
  <BaseDrawer
    v-model="abierto"
    :titulo="curso"
    :subtitulo="`${etiquetaDia} ${rango}`"
    :icono-subtitulo="CalendarDays"
    @cerrar="handleCerrar"
  >
    <section class="detalle__horario" aria-label="Horario de la clase">
      <Clock class="detalle__icono" aria-hidden="true" />
      <div class="detalle__horario-datos">
        <strong>{{ rango }}</strong>
        <span>Duración: {{ duracion }}</span>
      </div>
      <span class="detalle__dia">{{ etiquetaDia }}</span>
    </section>

    <section class="detalle__seccion" aria-label="Sección y aula">
      <DoorOpen class="detalle__icono" aria-hidden="true" />
      <div class="detalle__seccion-datos">
        <span class="detalle__etiqueta">Sección y aula</span>
        <strong>{{ seccion }}</strong>
        <template v-if="aula">
          <strong>{{ aula.nombre }}</strong>
          <span class="detalle__origen">
            {{
              aula.origen === 'PROPIA' ? 'Espacio propio de la clase' : 'Aula base de la sección'
            }}
          </span>
        </template>
      </div>
    </section>

    <section class="detalle__bloques" aria-label="Bloques de la clase">
      <h3 class="detalle__subtitulo">Bloques de la clase</h3>
      <ol class="detalle__lista">
        <template
          v-for="elemento in elementos"
          :key="elemento.tipo === 'bloque' ? elemento.franja.id : elemento.clave"
        >
          <li v-if="elemento.tipo === 'bloque'" class="detalle__bloque">
            <span class="detalle__hora">Hora {{ elemento.franja.orden }}</span>
            <span class="detalle__rango">
              {{ elemento.franja.horaInicio }} – {{ elemento.franja.horaFin }}
            </span>
          </li>
          <li v-else class="detalle__receso">
            <Coffee class="detalle__icono-receso" aria-hidden="true" />
            Receso {{ elemento.horaInicio }} – {{ elemento.horaFin }} ({{ elemento.minutos }}
            minutos)
          </li>
        </template>
      </ol>
    </section>

    <template #pie>
      <BaseBoton bloque variante="cancelar" @click="handleCerrarDesdePie">Cerrar</BaseBoton>
    </template>
  </BaseDrawer>
</template>

<style scoped>
.detalle__horario,
.detalle__seccion {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-lg);
  border-radius: var(--radio);
}

.detalle__horario {
  background-color: var(--color-primario-suave);
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, transparent);
}

.detalle__seccion {
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
}

.detalle__icono {
  flex-shrink: 0;
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-primario);
}

.detalle__horario-datos,
.detalle__seccion-datos {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--espacio-xs);
  min-width: 0;
}

.detalle__horario-datos strong,
.detalle__seccion-datos strong {
  font-size: var(--texto-subtitulo);
  color: var(--color-texto);
}

.detalle__horario-datos span,
.detalle__etiqueta {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.detalle__dia {
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-primario);
  background-color: var(--color-superficie);
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, transparent);
  border-radius: var(--radio);
}

.detalle__bloques {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.detalle__subtitulo {
  margin: 0;
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.detalle__lista {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  padding: 0;
  margin: 0;
  list-style: none;
}

.detalle__bloque {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espacio-md);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-left: 3px solid var(--color-primario);
  border-radius: var(--radio);
}

.detalle__hora {
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-primario);
}

.detalle__rango {
  font-size: var(--texto-normal);
  font-weight: 500;
  color: var(--color-texto);
}

.detalle__receso {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xs) 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.detalle__icono-receso {
  width: 14px;
  height: 14px;
}
</style>
