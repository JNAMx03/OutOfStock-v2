<!-- Recordatorio de Inicio: clientes que llevan mucho sin pagar. Al tocarlo se ve quiénes son. -->
<template>
  <ion-item v-if="names.length" class="notice" router-link="/clientes?ver=deben" lines="none" detail>
    <ion-icon slot="start" :icon="alertCircleOutline" color="warning" aria-hidden="true" />
    <ion-label class="ion-text-wrap">
      <h2>{{ names.length === 1 ? `${names[0]} lleva` : `${names.length} clientes llevan` }} mucho sin pagar</h2>
      <p>{{ OVERDUE_DAYS }} días o más sin abonar</p>
    </ion-label>
  </ion-item>
</template>

<script setup lang="ts">
import { IonIcon, IonItem, IonLabel } from '@ionic/vue';
import { alertCircleOutline } from 'ionicons/icons';
import { OVERDUE_DAYS } from '@/models/Customer';

defineProps<{ names: string[] }>();
</script>

<style scoped>
.notice {
  --background: rgba(var(--ion-color-warning-rgb), 0.15);
  --border-radius: 8px;
}
</style>
