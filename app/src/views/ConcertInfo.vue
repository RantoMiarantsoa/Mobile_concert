<template>
  <ion-page>
   <ion-content class="ion-padding">
      <form class="formulaire" @submit.prevent="suivant">
        <section>
          <h2>Informations du concert</h2>
          <ion-item>
            <ion-input
              v-model="titre"
              label="Titre"
              label-placement="stacked"
              required
            />
          </ion-item>
          <ion-item>
            <ion-input
              v-model="genre"
              label="Genre musical"
              label-placement="stacked"
              required
            />
          </ion-item>
          <ion-item>
            <ion-textarea
              v-model="description"
              label="Description"
              label-placement="stacked"
              :auto-grow="true"
            />
          </ion-item>
          <ion-item>
            <ion-input
              v-model="nomLieu"
              label="Nom du lieu"
              label-placement="stacked"
              required
            />
          </ion-item>
          <ion-item>
            <ion-input
              v-model="ville"
              label="Ville"
              label-placement="stacked"
              required
            />
          </ion-item>
          <label class="champ-date">
            <span>Ouverture des portes</span>
            <input v-model="ouverturePortes" type="datetime-local" required />
          </label>
          <label class="champ-date">
            <span>Début du concert</span>
            <input v-model="debut" type="datetime-local" required />
          </label>
        </section>
        <ion-button @click="suivant">
  Suivant
</ion-button>
</form>
        </ion-content>
  </ion-page>
</template>
<script setup lang="ts">
import { IonPage,IonContent,IonButton,IonItem,IonInput } from '@ionic/vue'
import { useRouter } from 'vue-router'
import { useConcertCreation } from '@/composables/useConcertCreation'

const router = useRouter()
const {
  titre,
  genre,
  description,
  nomLieu,
  ville,
  ouverturePortes,
  debut,
} = useConcertCreation()

function suivant() {
  router.push('/concert/zones')
}
</script>