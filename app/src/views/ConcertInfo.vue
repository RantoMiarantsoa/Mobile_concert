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
          <ion-item lines="none">
            <ion-label position="stacked">Affiche du concert</ion-label>
            <ion-button
              type="button"
              fill="outline"
              :disabled="traitementImage"
              @click="selectionnerDepuisGalerie"
            >
              {{ traitementImage ? 'Compression…' : 'Choisir depuis la galerie' }}
            </ion-button>
          </ion-item>
          <p v-if="fichierAffiche" role="status">
            Affiche prête : {{ (fichierAffiche.size / 1024).toFixed(1) }} Ko / 300 Ko
          </p>

          <img v-if="apercu || urlAffiche" :src="apercu || urlAffiche" alt="Aperçu de l'affiche" class="apercu-affiche" />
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

        <ion-button
          type="submit"
          expand="block"
          :disabled="navigationEnCours || chargementInitial || traitementImage"
        >
          {{ chargementInitial ? 'Chargement...' : traitementImage ? 'Compression…' : navigationEnCours ? 'Ouverture...' : 'Suivant' }}
        </ion-button>
       
      </form>
    </ion-content>
  </ion-page>
</template>
<script setup lang="ts">

import { ref, onBeforeUnmount, onMounted } from 'vue'
import {
  IonPage,
  IonContent,
  IonButton,
  IonItem,
  IonInput,
  IonTextarea,
  IonLabel
} from '@ionic/vue'

import { useRoute, useRouter } from 'vue-router'
import { useConcertCreation } from '@/composables/useConcertCreation'
import { useConcertEdition } from '@/composables/useConcertEdition'
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'

const router = useRouter()
const route = useRoute()

const {
  titre,
  genre,
  description,
  nomLieu,
  ville,
  ouverturePortes,
  debut,
  fichierAffiche,
  urlAffiche,
} = useConcertCreation()
const { chargementInitial, erreur, initialiserFormulaire } = useConcertEdition()

const apercu = ref('')
const navigationEnCours = ref(false)
const traitementImage = ref(false)

const TAILLE_MAX_AFFICHE = 300 * 1024

async function compresserAffiche(source: Blob): Promise<File> {
  const formatsAutorises = ['image/jpeg', 'image/png', 'image/webp']
  if (!formatsAutorises.includes(source.type)) {
    throw new Error('Formats acceptés : JPG, PNG et WEBP.')
  }
  if (source.size > 5 * 1024 * 1024) {
    throw new Error('L’image originale ne doit pas dépasser 5 Mo.')
  }

  const url = URL.createObjectURL(source)
  try {
    const image = new Image()
    image.src = url
    await image.decode()

    const canvas = document.createElement('canvas')
    const contexte = canvas.getContext('2d')
    if (!contexte) throw new Error('La compression de l’affiche est indisponible.')

    let grandCote = Math.min(1920, Math.max(image.width, image.height))
    while (true) {
      const echelle = grandCote / Math.max(image.width, image.height)
      canvas.width = Math.max(1, Math.round(image.width * echelle))
      canvas.height = Math.max(1, Math.round(image.height * echelle))
      contexte.fillStyle = '#ffffff'
      contexte.fillRect(0, 0, canvas.width, canvas.height)
      contexte.drawImage(image, 0, 0, canvas.width, canvas.height)

      const imageCompressee = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => blob
            ? resolve(blob)
            : reject(new Error('La compression de l’affiche a échoué.')),
          'image/jpeg',
          0.8,
        )
      })
      if (imageCompressee.size < TAILLE_MAX_AFFICHE) {
        return new File([imageCompressee], 'affiche.jpg', { type: 'image/jpeg' })
      }

      if (grandCote <= 320) break
      grandCote = Math.max(320, Math.floor(grandCote * 0.8))
    }

    throw new Error('Impossible de compresser cette image sous 300 Ko.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

onMounted(() => {
  const requestedEventId = typeof route.query.eventId === 'string'
    ? route.query.eventId
    : ''
  void initialiserFormulaire(requestedEventId, route.query.new === '1')
})

async function selectionnerDepuisGalerie() {
  if (traitementImage.value) return
  erreur.value = ''
  traitementImage.value = true
  try {
    const photo = await Camera.getPhoto({
      source: CameraSource.Photos,
      resultType: CameraResultType.Uri,
      quality: 100,
      correctOrientation: true,
    })
    if (!photo.webPath) throw new Error('La galerie n’a pas fourni l’image sélectionnée.')

    const reponse = await fetch(photo.webPath)
    if (!reponse.ok) throw new Error('Impossible de lire l’image sélectionnée.')
    const blob = await reponse.blob()
    const formats: Record<string, string> = {
      jpeg: 'image/jpeg',
      jpg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    }
    const image = blob.type
      ? blob
      : new Blob([blob], { type: formats[photo.format.toLowerCase()] ?? '' })
    const fichier = await compresserAffiche(image)

    if (apercu.value) URL.revokeObjectURL(apercu.value)
    fichierAffiche.value = fichier
    apercu.value = URL.createObjectURL(fichier)
  } catch (cause) {
    if (cause instanceof Error && cause.message.toLowerCase().includes('cancel')) return
    erreur.value = cause instanceof Error
      ? cause.message
      : 'Impossible de sélectionner l’affiche.'
  } finally {
    traitementImage.value = false
  }
}

async function suivant() {
  erreur.value = ''

  try {
    navigationEnCours.value = true
    await router.push({
      path: '/concert/zones',
      query: route.query.eventId ? { eventId: route.query.eventId } : {},
    })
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