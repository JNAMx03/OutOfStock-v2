<!-- Ficha de una persona del equipo: permisos, rol, clave temporal y desactivar -->
<template>
  <SubPage :title="seller?.displayName ?? 'Vendedor'" back="/vendedores">
    <ion-spinner v-if="loading && !seller" aria-label="Cargando" />
    <p v-if="notFound">Ese vendedor no existe.</p>

    <template v-if="seller">
      <div class="panel person">
        <IconTile :name="seller.displayName" />
        <div>
          <h2>{{ seller.displayName }}</h2>
          <p>{{ seller.role === 'owner' ? 'Dueño: puede hacer y ver todo' : 'Vendedor' }}</p>
        </div>
      </div>
      <FormMessage v-if="!seller.active" kind="info" text="Está desactivado: no puede entrar al negocio. Su historial se conserva." />
      <PermissionToggles v-if="seller.role === 'seller'" :key="version" :model-value="seller.permissions" :disabled="loading || !seller.active"
                         @update:model-value="save({ permissions: $event })" />
      <p role="status" class="status">{{ loading ? 'Guardando…' : saved ? 'Guardado.' : '' }}</p>
    </template>

    <FormMessage :text="error" />

    <ion-button v-if="seller?.role === 'owner' && iAmFounder" expand="block" fill="outline" :disabled="loading" @click="changeRole('seller')">
      Volver a vendedor
    </ion-button>
    <template v-else-if="seller?.role === 'seller'">
      <div v-if="password" class="stack">
        <p>Clave temporal de {{ seller.displayName }}. <strong>Solo se muestra esta vez.</strong></p>
        <ShareSecret :value="password" :message="`Tu clave temporal de OutOfStock: ${password}\nAl entrar tendrás que cambiarla.`" />
      </div>
      <ion-button v-else-if="seller.active" expand="block" fill="outline" :disabled="loading" @click="confirmReset">
        <ion-icon slot="start" :icon="keyOutline" aria-hidden="true" />
        Olvidó su clave
      </ion-button>
      <ion-button v-if="seller.active" expand="block" fill="outline" :disabled="loading" @click="changeRole('owner')">
        <ion-icon slot="start" :icon="ribbonOutline" aria-hidden="true" />
        Convertir en dueño
      </ion-button>
      <ion-button v-if="seller.active" expand="block" fill="clear" color="danger" :disabled="loading" @click="confirmDisable">
        <ion-icon slot="start" :icon="personRemoveOutline" aria-hidden="true" />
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
import { IonButton, IonIcon, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { keyOutline, personRemoveOutline, ribbonOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import PermissionToggles from '@/components/PermissionToggles.vue';
import ShareSecret from '@/components/ShareSecret.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useSubmit } from '@/composables/useSubmit';
import { listTeam, resetSellerPassword, setMemberRole, updateSeller, type SellerInfo } from '@/services/sellers';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const id = String(useRoute().params.id);

const seller = ref<SellerInfo | null>(null);
const notFound = ref(false);
const iAmFounder = ref(false);
const saved = ref(false);
const password = ref('');
/** Cambia si falla un guardado, para que los interruptores vuelvan a lo que dice la base */
const version = ref(0);

async function fetchSeller() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  const team = await listTeam(businessId);
  seller.value = team.find((m) => m.id === id) ?? null;
  notFound.value = !seller.value;
  iAmFounder.value = team.some((m) => m.founder && m.userId === session.user?.id);
}
const load = () => submit(fetchSeller);

async function save(changes: Partial<Pick<SellerInfo, 'permissions' | 'active'>>) {
  saved.value = false;
  saved.value = await submit(async () => {
    await updateSeller(id, changes);
    if (seller.value) seller.value = { ...seller.value, ...changes };
  });
  if (!saved.value) version.value++;
}

async function confirmReset() {
  const accepted = await confirmAction('¿Ponerle una clave temporal?',
    'Su clave actual dejará de servir y tendrá que entrar de nuevo en su celular.', 'Sí, cambiarla');
  if (accepted) await submit(async () => { password.value = await resetSellerPassword(id); });
}

async function confirmDisable() {
  const accepted = await confirmAction(`¿Desactivar a ${seller.value?.displayName}?`,
    'Ya no podrá entrar al negocio. Su historial se conserva y puedes reactivarlo cuando quieras.', 'Desactivar');
  if (!accepted) return;
  password.value = '';
  await save({ active: false });
}

async function changeRole(role: SellerInfo['role']) {
  const name = seller.value?.displayName;
  const accepted = role === 'owner'
    ? await confirmAction(`¿Convertir a ${name} en dueño del negocio?`,
      'Podrá hacer todo: ver costos y ganancias, cambiar precios y manejar vendedores. Solo quien creó el negocio puede quitarle este rol.',
      'Convertir')
    : await confirmAction(`¿Volver a ${name} vendedor?`, 'Tendrá los mismos permisos que antes de ser dueño.', 'Cambiar');
  if (accepted) await submit(async () => { await setMemberRole(id, role); await fetchSeller(); });
}

onIonViewWillEnter(load);
</script>

<style scoped>
.person {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.status {
  min-height: 1.5em;
  margin: 0 0 8px;
  text-align: center;
}
</style>
