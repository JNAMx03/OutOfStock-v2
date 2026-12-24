<!-- Quién compra: se escribe el nombre y se escoge de la lista, o se deja como cliente nuevo -->
<template>
  <div v-if="picked" class="picked">
    <span>
      <strong>{{ picked.name }}</strong>
      <span v-if="picked.balance > 0" class="debt">Ya debe {{ formatMoney(picked.balance) }}</span>
    </span>
    <ion-button fill="clear" size="small" :disabled="disabled" @click="pick(null)">Cambiar</ion-button>
  </div>
  <div v-else>
    <ion-input v-model="name" fill="outline" label="Nombre del cliente" label-placement="stacked"
      placeholder="Carlos casa 12" autocapitalize="words" autocomplete="off" :maxlength="80" :disabled="disabled"
      :helper-text="name.trim() && !matches.length ? 'Cliente nuevo: se guarda con esta venta.' : undefined" />
    <ion-list v-if="matches.length && !disabled" aria-label="Clientes que coinciden">
      <ion-item v-for="c in matches" :key="c.id" button :detail="false" @click="pick(c)">
        <ion-label>{{ c.name }}</ion-label>
        <span v-if="c.balance > 0" slot="end" class="debt">Debe {{ formatMoney(c.balance) }}</span>
      </ion-item>
    </ion-list>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IonButton, IonInput, IonItem, IonLabel, IonList } from '@ionic/vue';
import { suggestCustomers, type CustomerAccount } from '@/models/Customer';
import { formatMoney } from '@/models/format';

const props = defineProps<{ customers: CustomerAccount[]; disabled?: boolean }>();
const picked = defineModel<CustomerAccount | null>('picked', { required: true });
const name = defineModel<string>('name', { required: true });

const matches = computed(() => suggestCustomers(props.customers, name.value));

function pick(customer: CustomerAccount | null) {
  picked.value = customer;
  name.value = '';
}
</script>

<style scoped>
.picked {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.debt {
  color: var(--ion-color-danger);
}

.picked .debt {
  display: block;
}
</style>
