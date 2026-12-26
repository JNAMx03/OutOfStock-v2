<!-- El resto del equipo (vendedores y otros dueños) y los códigos sin usar -->
<template>
  <SubPage title="Vendedores" back="/mas">
    <ion-button expand="block" router-link="/vendedores/nuevo">
      <ion-icon slot="start" :icon="personAddOutline" aria-hidden="true" />
      Agregar vendedor
    </ion-button>

    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />

    <template v-if="loaded">
      <p v-if="!sellers.length">Todavía no tienes vendedores.</p>
      <ion-list v-else inset>
        <ion-item v-for="seller in sellers" :key="seller.id" :router-link="`/vendedores/${seller.id}`" detail>
          <IconTile slot="start" :name="seller.displayName" />
          <ion-label>
            <h2>{{ seller.displayName }}</h2>
            <p>{{ summary(seller) }}</p>
          </ion-label>
        </ion-item>
      </ion-list>

      <ion-list v-if="invitations.length" inset>
        <ion-list-header><ion-label>Códigos sin usar</ion-label></ion-list-header>
        <ion-item v-for="invitation in invitations" :key="invitation.id">
          <IconTile slot="start" :icon="keyOutline" />
          <ion-label>
            <h2 class="code">{{ invitation.code }}</h2>
            <p>Vence el {{ formatDate(invitation.expiresAt) }}</p>
          </ion-label>
          <ion-button slot="end" fill="clear" color="danger" :disabled="loading"
                      :aria-label="`Cancelar el código ${invitation.code}`" @click="cancel(invitation.id)">
            Cancelar
          </ion-button>
        </ion-item>
      </ion-list>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { keyOutline, personAddOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { VISIBLE_PERMISSIONS } from '@/models/Permission';
import {
  cancelInvitation, listInvitations, listTeam, type Invitation, type SellerInfo,
} from '@/services/sellers';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const sellers = ref<SellerInfo[]>([]);
const invitations = ref<Invitation[]>([]);
const loaded = ref(false);

function summary({ active, role, permissions }: SellerInfo): string {
  if (!active) return 'Desactivado';
  if (role === 'owner') return 'Dueño: puede todo';
  const count = VISIBLE_PERMISSIONS.filter((p) => permissions.includes(p)).length;
  return count === 1 ? '1 permiso' : `${count} permisos`;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('es', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

async function fetchAll() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  const [team, codes] = await Promise.all([listTeam(businessId), listInvitations(businessId)]);
  sellers.value = team.filter((m) => m.userId !== session.user?.id);
  invitations.value = codes;
  loaded.value = true;
}

const load = () => submit(fetchAll);

const cancel = (id: string) => submit(async () => {
  await cancelInvitation(id);
  await fetchAll();
});

// Ionic conserva la página: recargar cada vez que se vuelve a ella
onIonViewWillEnter(load);
</script>

<style scoped>
.code {
  font-family: ui-monospace, monospace;
}
</style>
