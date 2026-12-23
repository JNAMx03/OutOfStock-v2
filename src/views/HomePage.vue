<!-- Inicio provisional: muestra el negocio y los permisos.
     El resumen diario llega en la Fase 5. -->
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>{{ session.member?.businessName || 'OutOfStock' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="session.signOut()">Salir</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content v-if="session.member" class="ion-padding">
      <h1>Hola, {{ session.member.displayName }}</h1>
      <p>{{ session.member.role === 'owner' ? 'Eres el dueño: puedes hacer todo.' : 'Esto es lo que puedes hacer:' }}</p>

      <ion-list v-if="session.member.role === 'seller'" inset>
        <ion-item v-for="label in allowed" :key="label">
          <ion-icon slot="start" :icon="checkmarkOutline" aria-hidden="true" />
          <ion-label>{{ label }}</ion-label>
        </ion-item>
        <ion-item v-if="!allowed.length">
          <ion-label>Todavía no tienes permisos. Habla con el dueño.</ion-label>
        </ion-item>
      </ion-list>

      <ion-list v-else inset>
        <ion-item router-link="/vendedores" detail>
          <ion-icon slot="start" :icon="peopleOutline" aria-hidden="true" />
          <ion-label>Vendedores</ion-label>
        </ion-item>
      </ion-list>

      <p>El inventario llega en la próxima fase.</p>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonPage, IonTitle, IonToolbar,
} from '@ionic/vue';
import { checkmarkOutline, peopleOutline } from 'ionicons/icons';
import { PERMISSIONS, type Permission } from '@/models/Permission';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const allowed = computed(() =>
  (Object.keys(PERMISSIONS) as Permission[]).filter(session.can).map((p) => PERMISSIONS[p]),
);
</script>
