<!-- Resumen de hoy en Inicio. Al tocarlo se abre Ganancias. -->
<template>
  <ion-item v-if="profit !== 0 || received > 0" class="today" router-link="/ganancias" lines="none" detail>
    <ion-label class="ion-text-wrap">
      <h2>Hoy {{ profit < 0 ? 'perdiste' : 'ganaste' }} <strong>{{ money(Math.abs(profit)) }}</strong></h2>
      <p>Te pagaron {{ money(received) }}</p>
    </ion-label>
  </ion-item>
</template>

<script setup lang="ts">
import { IonItem, IonLabel } from '@ionic/vue';
import { formatMoney } from '@/models/format';

defineProps<{ profit: number; received: number }>();
const money = (amount: number) => formatMoney(Math.round(amount));
</script>

<style scoped>
.today {
  --background: rgba(var(--ion-color-success-rgb), 0.15);
  --border-radius: 8px;
  margin-bottom: 8px;
}
</style>
