<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-title>Mobile Concert</ion-title><ion-buttons slot="end"><ion-button router-link="/profile">Profil</ion-button></ion-buttons></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <h1>Bonjour{{ name ? `, ${name}` : '' }} !</h1>
      <p>Découvre les concerts et retrouve tes billets ici.</p>
      <ion-card>
        <ion-card-header><ion-card-title>Concerts à venir</ion-card-title></ion-card-header>
        <ion-card-content>Le catalogue sera disponible dans le Sprint 2.</ion-card-content>
      </ion-card>
      <ion-button router-link="/profile">Compléter mon profil</ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const name = computed(() => authStore.profile?.displayName || authStore.user?.displayName || '')
</script>
