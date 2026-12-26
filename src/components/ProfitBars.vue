<!-- Gráfica de ganancia por día. Al tocar una barra se lee su cifra; empieza en hoy. -->
<template>
  <section>
    <h2>Ganancia de los últimos {{ days.length }} días</h2>
    <p v-if="empty">Aquí verás cuánto ganas cada día.</p>
    <p v-else aria-live="polite">{{ name(chosen, 'long') }}: <strong>{{ describe(days[chosen]) }}</strong></p>
    <div class="bars">
      <button v-for="(d, i) in days" :key="d.day.getTime()" type="button" :aria-pressed="i === chosen"
        :aria-label="`${name(i, 'long')}: ${describe(d)}`" @click="chosen = i">
        <span class="plot">
          <span class="bar" :class="{ loss: d.profit < 0 }" :style="place(d.profit)" />
          <span v-if="i === chosen && d.profit > 0" class="value" :style="{ bottom: `${topOf(d.profit)}%` }">{{ short(d.profit) }}</span>
          <span class="zero" :style="{ bottom: `${zero}%` }" />
        </span>
        <span class="day">{{ name(i, 'short') }}</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatMoney } from '@/models/format';
import type { DayProfit } from '@/models/Profit';

const { days } = defineProps<{ days: DayProfit[] }>();
const chosen = ref(days.length - 1);

// El cero queda abajo, o más arriba si hubo días con pérdida
const low = computed(() => Math.min(0, ...days.map((d) => d.profit)));
const span = computed(() => Math.max(0, ...days.map((d) => d.profit)) - low.value || 1);
const zero = computed(() => (-low.value / span.value) * 100);
const place = (profit: number) => ({
  bottom: `${((Math.min(0, profit) - low.value) / span.value) * 100}%`,
  height: `${(Math.abs(profit) / span.value) * 100}%`,
});

const topOf = (profit: number) => ((profit - low.value) / span.value) * 100;
const empty = computed(() => days.every((d) => Math.round(d.profit) === 0));
/** 42500 → "42,5k": cabe encima de la barra */
const short = (amount: number) => (amount < 1000 ? String(Math.round(amount))
  : `${(amount / 1000).toLocaleString('es-CO', { maximumFractionDigits: amount < 100_000 ? 1 : 0 })}k`);

function name(i: number, size: 'long' | 'short'): string {
  if (i === days.length - 1) return 'Hoy';
  const text = days[i]?.day.toLocaleDateString('es', size === 'long' ? { weekday: 'long', day: 'numeric' } : { weekday: 'short' }) ?? '';
  return text.charAt(0).toUpperCase() + text.slice(1).replace('.', '');
}

function describe(d?: DayProfit): string {
  const profit = Math.round(d?.profit ?? 0);
  return profit < 0 ? `perdiste ${formatMoney(-profit)}` : `ganaste ${formatMoney(profit)}`;
}
</script>

<style scoped>
section {
  padding: 14px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
  background: var(--ion-item-background);
}

h2,
p {
  margin: 0;
}

h2 {
  font-size: 1rem;
  font-weight: 600;
}

p {
  margin-top: 2px;
  color: var(--app-muted);
}

p strong {
  color: var(--ion-text-color, #000);
}

.bars {
  display: flex;
  margin-top: 12px;
}

button {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--app-muted);
  font: inherit;
  font-size: 0.75rem;
}

.plot {
  position: relative;
  display: block;
  height: 110px;
  margin-top: 20px;
}

.bar {
  position: absolute;
  left: 50%;
  width: min(24px, 60%);
  border-radius: 4px 4px 0 0;
  background: var(--ion-color-primary);
  opacity: 0.45;
  transform: translateX(-50%);
}

.value {
  position: absolute;
  right: 0;
  left: 0;
  padding-bottom: 2px;
  color: var(--ion-text-color, #000);
}

.loss {
  border-radius: 0 0 4px 4px;
  background: var(--ion-color-danger);
}

.zero {
  position: absolute;
  right: 0;
  left: 0;
  border-top: 1px solid var(--app-line);
}

.day {
  display: block;
  padding-top: 6px;
}

[aria-pressed='true'] .bar {
  opacity: 1;
}

[aria-pressed='true'] .day {
  color: var(--ion-text-color, #000);
  font-weight: 700;
}
</style>
