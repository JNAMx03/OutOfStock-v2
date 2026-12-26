<!-- Gráfica de ganancia, una barra por día o por semana. Al tocar una barra se lee su cifra. -->
<template>
  <section class="panel">
    <h2>{{ title }}</h2>
    <p v-if="empty">Aquí verás cuánto ganas cada día.</p>
    <p v-else aria-live="polite">{{ bars[chosen]?.name }}: <strong>{{ describe(bars[chosen]?.profit) }}</strong></p>
    <div class="bars">
      <button v-for="(b, i) in bars" :key="b.label" type="button" :aria-pressed="i === chosen"
        :aria-label="`${b.name}: ${describe(b.profit)}`" @click="chosen = i">
        <span class="plot">
          <span class="bar" :class="{ loss: b.profit < 0 }" :style="place(b.profit)" />
          <span v-if="i === chosen && b.profit > 0" class="value" :style="{ bottom: `${topOf(b.profit)}%` }">{{ short(b.profit) }}</span>
          <span class="zero" :style="{ bottom: `${zero}%` }" />
        </span>
        <span class="day">{{ b.label }}</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatMoney } from '@/models/format';
import { startingBar, type ProfitBar } from '@/models/Profit';

const { bars } = defineProps<{ title: string; bars: ProfitBar[] }>();
const chosen = ref(startingBar(bars));

// El cero queda abajo, o más arriba si hubo pérdida
const low = computed(() => Math.min(0, ...bars.map((b) => b.profit)));
const span = computed(() => Math.max(0, ...bars.map((b) => b.profit)) - low.value || 1);
const zero = computed(() => (-low.value / span.value) * 100);
const topOf = (profit: number) => ((profit - low.value) / span.value) * 100;
const place = (profit: number) => ({ bottom: `${topOf(Math.min(0, profit))}%`, height: `${(Math.abs(profit) / span.value) * 100}%` });
const empty = computed(() => bars.every((b) => Math.round(b.profit) === 0));
/** 42500 → "42,5k": cabe encima de la barra */
const short = (amount: number) => (amount < 1000 ? String(Math.round(amount))
  : `${(amount / 1000).toLocaleString('es-CO', { maximumFractionDigits: amount < 100_000 ? 1 : 0 })}k`);

function describe(amount = 0): string {
  const profit = Math.round(amount);
  return profit < 0 ? `perdiste ${formatMoney(-profit)}` : `ganaste ${formatMoney(profit)}`;
}
</script>

<style scoped>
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
