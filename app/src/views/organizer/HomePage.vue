<template>
  <ion-page>
    <ion-header><ion-toolbar color="tertiary"><ion-title>Espace organisateur</ion-title><ion-buttons
          slot="end"><ion-button router-link="/profile">Profil</ion-button></ion-buttons></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <h1>Bienvenue{{ name ? `, ${name}` : '' }}</h1>
      <p>Ton espace organisateur est prêt pour créer et gérer tes concerts.</p>
      <ion-button expand="block" router-link="/concert/concertInsert">Créer un concert</ion-button>
      <ion-card>
        <ion-card-header><ion-card-title>Mes concerts</ion-card-title></ion-card-header>
        <ion-card-content v-if="loading"><ion-spinner aria-label="Chargement des concerts" /></ion-card-content>
        <ion-card-content v-else-if="error">
          <ion-text color="danger">
            <p role="alert">{{ error }}</p>
          </ion-text>
          <ion-button fill="clear" @click="chargerConcerts">Réessayer</ion-button>
        </ion-card-content>
        <ion-card-content v-else-if="concerts.length === 0">Tu n’as pas encore créé de concert.</ion-card-content>
        <ion-list v-else>
          <ion-card v-for="concert in concerts" :key="concert.id">

            <!-- Affiche en haut -->
            <ion-img :src="concert.urlAffiche" :alt="`Affiche du concert ${concert.titre}`" class="affiche-concert" />

            <!-- Informations en bas -->
            <ion-card-header>
              <ion-card-title>{{ concert.titre }}</ion-card-title>
              <ion-card-subtitle>
                {{ concert.lieu.nom }} · {{ concert.lieu.ville }}
              </ion-card-subtitle>
            </ion-card-header>

            <ion-card-content>
              <p>{{ formatDate(concert.debut) }}</p>

              <ion-badge :color="couleurStatut(concert.statut)">
                {{ libelleStatut(concert.statut) }}
              </ion-badge>
            </ion-card-content>

          </ion-card>
        </ion-list>
      </ion-card>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonPage, IonContent, IonCard, IonCardContent, IonCardHeader, IonText,
  IonButton, IonList, IonItem, IonLabel, IonBadge, IonThumbnail, IonImg
} from '@ionic/vue'
import { computed, onMounted } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { useConcerts } from '@/composables/useConcerts'
import type { StatutEvenement } from '@/types'

function libelleStatut(statut: StatutEvenement): string {
  const libelles: Record<StatutEvenement, string> = {
    'publié': 'Publié',
    'annulé': 'Annulé',
    'terminé': 'Terminé'
  }

  return libelles[statut]
}
function couleurStatut(statut: StatutEvenement): string {
  const couleurs: Record<StatutEvenement, string> = {
    'publié': 'success',
    'annulé': 'danger',
    'terminé': 'medium'
  }

  return couleurs[statut]
}
const auth = useAuth()

const name = computed(() =>
  auth.profile.value?.nomAffiche ||
  auth.user.value?.displayName ||
  ''
)

const {
  concerts,
  loading,
  error,
  chargerConcerts
} = useConcerts()

const formatDate = (date: string) =>
  new Date(date).toLocaleString('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

onMounted(chargerConcerts)
</script>
