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
              <ion-spinner
                v-if="chargementTableaux[concert.id]"
                aria-label="Chargement des statistiques"
              />
              <section v-else-if="tableaux[concert.id]" class="dashboard">
                <p>Billets vendus : {{ tableaux[concert.id].billetsVendus }} / {{ concert.capacite }}</p>
                <p>Revenus : {{ formatAriary(tableaux[concert.id].revenus) }}</p>
                <p>Entrées : {{ tableaux[concert.id].entrees }}</p>
                <ul>
                  <li v-for="type in tableaux[concert.id].types" :key="type.id">
                    {{ type.nom }} : {{ type.vendus }} vendu(s) · {{ formatAriary(type.revenus) }}
                  </li>
                </ul>
              </section>
              <ion-text v-else-if="erreursTableaux[concert.id]" color="danger">
                <p role="alert">{{ erreursTableaux[concert.id] }}</p>
              </ion-text>
            </ion-card-content>
            <ion-button expand="block" fill="outline" :router-link="`/concert/${concert.id}/edit`">
              Modifier le concert
            </ion-button>
            <ion-button expand="block" fill="outline" :router-link="`/organizer/order/${concert.id}`">
              Voir les commandes
            </ion-button>
          </ion-card>
        </ion-list>
      </ion-card>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonPage, IonContent, IonCard, IonCardContent, IonCardHeader, IonText,
  IonButton, IonList, IonBadge, IonImg
} from '@ionic/vue'
import { computed, onMounted, reactive, watch } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { useConcerts } from '@/composables/useConcerts'
import { chargerTableauDeBordConcert, type TableauDeBordConcert } from '@/services/organizerDashboardService'
import { formatAriary } from '@/utils/format'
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

const tableaux = reactive<Record<string, TableauDeBordConcert>>({})
const chargementTableaux = reactive<Record<string, boolean>>({})
const erreursTableaux = reactive<Record<string, string>>({})

async function chargerTableaux() {
  await Promise.all(concerts.value.map(async (concert) => {
    chargementTableaux[concert.id] = true
    erreursTableaux[concert.id] = ''
    try {
      tableaux[concert.id] = await chargerTableauDeBordConcert(concert.id)
    } catch (cause) {
      erreursTableaux[concert.id] = cause instanceof Error
        ? cause.message
        : 'Statistiques indisponibles.'
    } finally {
      chargementTableaux[concert.id] = false
    }
  }))
}

watch(concerts, () => {
  void chargerTableaux()
})

const formatDate = (date: string) =>
  new Date(date).toLocaleString('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

onMounted(chargerConcerts)
</script>

<style scoped>
.dashboard {
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--ion-color-light-shade);
}
</style>
