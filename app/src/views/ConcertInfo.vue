<template>
  <ion-page>
    <ion-content class="ion-padding">
      <form class="formulaire" @submit.prevent="suivant">
        <section>
          <h2>Informations du concert</h2>
          <ion-item>
            <ion-input v-model="titre" label="Titre" label-placement="stacked" required />
          </ion-item>
          <ion-item>
            <ion-input v-model="genre" label="Genre musical" label-placement="stacked" required />
          </ion-item>
          <ion-item>
            <ion-textarea v-model="description" label="Description" label-placement="stacked" :auto-grow="true" />
          </ion-item>
          <ion-item>
            <ion-input v-model="nomLieu" label="Nom du lieu" label-placement="stacked" required />
          </ion-item>
          <ion-item>
            <ion-input v-model="ville" label="Ville" label-placement="stacked" required />
          </ion-item>
          <ion-item>
            <ion-label position="stacked">Affiche du concert</ion-label>
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="selectionnerImage" />
          </ion-item>

          <img v-if="apercu" :src="apercu" alt="Aperçu de l'affiche" class="apercu-affiche" />
          <label class="champ-date">
            <span>Ouverture des portes</span>
            <input v-model="ouverturePortes" type="datetime-local" required />
          </label>
          <label class="champ-date">
            <span>Début du concert</span>
            <input v-model="debut" type="datetime-local" required />
          </label>
        </section>
        <p v-if="erreur" class="erreur">
          {{ erreur }}
        </p>

        <ion-button type="submit" expand="block" :disabled="navigationEnCours">
          {{ navigationEnCours ? 'Ouverture...' : 'Suivant' }}
        </ion-button>
       
      </form>
    </ion-content>
  </ion-page>
</template>
<script setup lang="ts">

import { ref, onBeforeUnmount } from 'vue'
import {
  IonPage,
  IonContent,
  IonButton,
  IonItem,
  IonInput,
  IonTextarea,
  IonLabel
} from '@ionic/vue'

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
  fichierAffiche
} = useConcertCreation()

const apercu = ref('')
const erreur = ref('')
const navigationEnCours = ref(false)

// Sélectionner une image
function selectionnerImage(event: Event) {
  const input = event.target as HTMLInputElement
  const fichier = input.files?.[0]

  if (!fichier) {
    fichierAffiche.value = null
    return
  }

  // Vérifier le format
  const formatsAutorises = ['image/jpeg', 'image/png', 'image/webp']

  if (!formatsAutorises.includes(fichier.type)) {
    erreur.value = 'Formats acceptés : JPG, PNG et WEBP.'
    fichierAffiche.value = null
    input.value = ''
    return
  }

  // Vérifier la taille : 5 Mo maximum
  if (fichier.size > 5 * 1024 * 1024) {
    erreur.value = 'L’image ne doit pas dépasser 5 Mo.'
    fichierAffiche.value = null
    input.value = ''
    return
  }

  erreur.value = ''

  // Libérer l'ancien aperçu
  if (apercu.value) {
    URL.revokeObjectURL(apercu.value)
  }

  fichierAffiche.value = fichier
  apercu.value = URL.createObjectURL(fichier)
}

async function suivant() {
  erreur.value = ''

  try {
    navigationEnCours.value = true
    await router.push('/concert/zones')
  } catch (e) {
    erreur.value = e instanceof Error
      ? e.message
      : 'Une erreur est survenue.'
  } finally {
    navigationEnCours.value = false
  }
}
onBeforeUnmount(() => {
  if (apercu.value) {
    URL.revokeObjectURL(apercu.value)
  }
})
</script>