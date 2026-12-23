<!-- Ficha de un vendedor: permisos, clave temporal y desactivar -->
<template>
  <SubPage :title="seller?.displayName ?? 'Vendedor'" back="/vendedores">
    <ion-spinner v-if="loading && !seller" aria-label="Cargando" />
    <p v-if="notFound">Ese vendedor no existe.</p>

    <template v-if="seller">
      <FormMessage v-if="!seller.active" kind="info" text="Está desactivado: no puede entrar al negocio. Su historial se conserva." />
      <PermissionToggles :key="version" :model-value="seller.permissions" :disabled="loading || !seller.active"
        @update:model-value="save({ permissions: $event })" />
      <p role="status" class="status">{{ loading ? 'Guardando…' : saved ? 'Guardado.' : '' }}</p>
    </template>

    <FormMessage :text="error" />

    <template v-if="seller">
      <div v-if="password" class="stack">
        <p>Clave temporal de {{ seller.displayName }}. <strong>Solo se muestra esta vez.</strong></p>
        <ShareSecret :value="password" :message="`Tu clave temporal de OutOfStock: ${password}\nAl entrar tendrás que cambiarla.`" />
      </div>
      <ion-button v-else-if="seller.active" expand="block" fill="outline" :disabled="loading" @click="confirmReset">
        Olvidó su clave
      </ion-button>
      <ion-button v-if="seller.active" expand="block" fill="clear" color="danger" :disabled="loading" @click="confirmDisable">
        Desactivar
      </ion-button>
      <ion-button v-else expand="block" :disabled="loading" @click="save({ active: true })">Reactivar</ion-button>
    </template>
    <ion-button v-else-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { alertController, IonButton, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import PermissionToggles from '@/components/PermissionToggles.vue';
import ShareSecret from '@/components/ShareSecret.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { getSeller, resetSellerPassword, updateSeller, type SellerInfo } from '@/services/sellers';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const id = String(useRoute().params.id);

const seller = ref<SellerInfo | null>(null);
const notFound = ref(false);
const saved = ref(false);
const password = ref('');
/** Cambia si falla un guardado, para que los interruptores vuelvan a lo que dice la base */
const version = ref(0);

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  seller.value = await getSeller(businessId, id);
  notFound.value = !seller.value;
});

async function save(changes: Partial<Pick<SellerInfo, 'permissions' | 'active'>>) {
  saved.value = false;
  saved.value = await submit(async () => { seller.value = await updateSeller(id, changes); });
  if (!saved.value) version.value++;
}

async function confirm(header: string, message: string, action: string, handler: () => unknown) {
  const alert = await alertController.create({
    header,
    message,
    buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: action, handler: () => { void handler(); } }],
  });
  await alert.present();
}

const confirmReset = () => confirm(
  '¿Ponerle una clave temporal?',
  'Su clave actual dejará de servir y tendrá que entrar de nuevo en su celular.',
  'Sí, cambiarla',
  () => submit(async () => { password.value = await resetSellerPassword(id); }),
);

const confirmDisable = () => confirm(
  `¿Desactivar a ${seller.value?.displayName}?`,
  'Ya no podrá entrar al negocio. Su historial se conserva y puedes reactivarlo cuando quieras.',
  'Desactivar',
  () => { password.value = ''; return save({ active: false }); },
);

onIonViewWillEnter(load);
</script>

<style scoped>
.status {
  min-height: 1.5em;
  margin: 0 0 8px;
  text-align: center;
}
</style>
