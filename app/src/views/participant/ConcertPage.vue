<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/participant" />
        </ion-buttons>

        <ion-title>
          {{ event?.titre || 'Détail du concert' }}
        </ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">

      <!-- Chargement -->
      <ion-spinner v-if="loading" aria-label="Chargement du concert" />

      <!-- Erreur -->
      <ion-card v-else-if="error">
        <ion-card-content>
          {{ error }}

          <ion-button router-link="/participant">
            Retour au catalogue
          </ion-button>
        </ion-card-content>
      </ion-card>

      <!-- Informations du concert -->
      <template v-else-if="event">

        <img v-if="event.urlAffiche" class="poster" :src="event.urlAffiche" :alt="`Affiche de ${event.titre}`" />

        <h1>{{ event.titre }}</h1>

        <p>
          {{ event.genre }} ·
          {{ event.lieu.nom }}, {{ event.lieu.ville }}
        </p>

        <p>
          Ouverture des portes :
          {{ formatDate(new Date(event.ouverturePortes)) }}
          <br>
          Début :
          {{ formatDate(new Date(event.debut)) }}
        </p>

        <!-- Choix des billets -->
        <ion-card>
          <ion-card-header>
            <ion-card-title>
              Choisir des billets
            </ion-card-title>
          </ion-card-header>

          <ion-card-content>

            <!-- Choix de la zone -->
            <ion-item>
              <ion-label>Zone de placement</ion-label>

              <ion-select v-model="selectedZoneId" placeholder="Choisir une zone" interface="popover">
                <ion-select-option v-for="zone in availableZones" :key="zone.id" :value="zone.id">
                  {{ zone.nom }} -
                  {{ zoneStock(zone) }} place(s) disponible(s)
                </ion-select-option>
              </ion-select>
            </ion-item>

            <!-- Aucune zone disponible -->
            <p v-if="availableZones.length === 0">
              Aucune zone ne possède de billets disponibles actuellement.
            </p>

            <!-- Zone non sélectionnée -->
            <p v-else-if="!selectedZoneId">
              Sélectionne une zone pour voir les billets disponibles.
            </p>

            <!-- Aucun billet disponible dans la zone -->
            <p v-else-if="availableTicketTypes.length === 0">
              Aucun billet disponible dans cette zone.
            </p>

            <!-- Liste des billets -->
            <ion-list v-else>
              <ion-item v-for="type in availableTicketTypes" :key="type.id">
                <ion-label>
                  <h2>
                    {{ type.nom }} ·
                    {{ formatAriary(Number(type.prix)) }}
                  </h2>

                  <p>
                    {{ stock(type) }} place(s) restante(s)
                  </p>

                  <p>
                    Maximum {{ type.limiteParCommande }}
                    par commande
                  </p>
                </ion-label>

                <ion-select v-model="quantities[type.id]" aria-label="Quantité" interface="popover" placeholder="Qté">
                  <ion-select-option v-for="qty in Math.min(
                    type.limiteParCommande,
                    stock(type)
                  )" :key="qty" :value="qty">
                    {{ qty }}
                  </ion-select-option>
                </ion-select>
              </ion-item>
            </ion-list>

            <!-- Erreur de réservation -->
            <p v-if="errorMessage" role="alert" class="error">
              {{ errorMessage }}
            </p>

            <!-- Total -->
            <div v-if="selectedItems.length > 0" class="total">
              <strong>Total :</strong>
              <strong>{{ formatAriary(selectedTotal) }}</strong>
            </div>

            <!-- Réservation -->
            <ion-button expand="block" :disabled="submitting ||
              selectedItems.length === 0
              " @click="reserve">
              {{
                submitting
                  ? 'Réservation…'
                  : `Réserver · ${formatAriary(selectedTotal)}`
              }}
            </ion-button>

          </ion-card-content>
        </ion-card>
      </template>

    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'

import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar
} from '@ionic/vue'

import { useEventDetails } from '@/composables/useEvent'
import { formatAriary } from '@/utils/format'
const route = useRoute()

const eventId = String(route.params.eventId)

const {
  event,
  loading,
  submitting,
  error,
  errorMessage,

  selectedZoneId,
  quantities,

  availableZones,
  availableTicketTypes,

  selectedItems,
  selectedTotal,

  zoneStock,
  stock,

  loadEvent,
  reserve
} = useEventDetails(eventId)

// --------------------------------------------------
// FORMAT DATE
// --------------------------------------------------

const formatDate = (date: Date) =>
  date.toLocaleString('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

// --------------------------------------------------
// CHARGEMENT
// --------------------------------------------------

onMounted(loadEvent)
</script>

<style scoped>
.poster {
  display: block;
  width: 100%;
  max-height: 280px;
  object-fit: cover;
  border-radius: 12px;
}

.error {
  color: var(--ion-color-danger);
}

.total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 20px 0;
  font-size: 1.1rem;
}
</style>
