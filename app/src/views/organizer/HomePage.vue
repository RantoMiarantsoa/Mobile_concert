<template>
  <ion-page>
    <ion-header><ion-toolbar color="tertiary"><ion-title>Espace organisateur</ion-title><ion-buttons slot="end"><ion-button router-link="/profile">Profil</ion-button></ion-buttons></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <h1>Bienvenue{{ name ? `, ${name}` : '' }}</h1>
      <p>Ton espace organisateur est prêt pour créer et gérer tes concerts.</p>
      <ion-button expand="block" router-link="/concert/concertInsert">Créer un concert</ion-button>
      <ion-card><ion-card-header><ion-card-title>Mes événements</ion-card-title></ion-card-header><ion-card-content>Aucun événement chargé pour le moment.</ion-card-content></ion-card>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/vue'
import { useAuth } from '@/composables/useAuth'
const auth = useAuth()
const name = computed(() => auth.profile.value?.nomAffiche || auth.user.value?.displayName || '')
</script>
