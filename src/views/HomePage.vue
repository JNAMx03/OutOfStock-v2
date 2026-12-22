<!-- Página temporal de la Fase 0: confirma que el esqueleto funciona.
     Se reemplaza en la Fase 1 por el login y la pantalla principal. -->
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>OutOfStock</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <h1>OutOfStock v2</h1>
      <p>Esqueleto listo. Próximo paso: conectar Supabase (Fase 1).</p>

      <ion-list inset>
        <ion-item>
          <ion-icon :icon="cubeOutline" slot="start" />
          <ion-label>Inventario con presentaciones</ion-label>
        </ion-item>
        <ion-item>
          <ion-icon :icon="cartOutline" slot="start" />
          <ion-label>Venta rápida sin internet</ion-label>
        </ion-item>
        <ion-item>
          <ion-icon :icon="peopleOutline" slot="start" />
          <ion-label>Fiados y abonos</ion-label>
        </ion-item>
        <ion-item>
          <ion-icon :icon="cashOutline" slot="start" />
          <ion-label>Caja diaria y ganancias</ion-label>
        </ion-item>
      </ion-list>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import { cartOutline, cashOutline, cubeOutline, peopleOutline } from 'ionicons/icons';
</script>
