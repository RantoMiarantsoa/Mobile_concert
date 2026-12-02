<template>
  <ion-page>
    <ion-header><ion-toolbar color="success"><ion-title>Espace contrôleur</ion-title><ion-buttons slot="end"><ion-button router-link="/profile">Profil</ion-button></ion-buttons></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <h1>Bonjour{{ name ? `, ${name}` : '' }}</h1>
      <p>Tu pourras choisir ton concert assigné et scanner les billets dans le Sprint 3.</p>
      <ion-card><ion-card-header><ion-card-title>Concert assigné</ion-card-title></ion-card-header><ion-card-content>La liste des concerts sera chargée après la mise en place des rôles d’équipe.</ion-card-content></ion-card>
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
