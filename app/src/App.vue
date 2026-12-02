<template>
  <ion-app>
    <ion-progress-bar v-if="chargement" type="indeterminate" />
    <LoginView
      v-else-if="!utilisateur && pageAuth === 'connexion'"
      @inscription="pageAuth = 'inscription'"
    />
    <SignView
      v-else-if="pageAuth === 'inscription'"
      @annuler="pageAuth = 'connexion'"
      @inscrit="inscriptionTerminee"
    />
    <ConcertInfo
      v-else-if="pageCourante === 'creation'"
      @annuler="pageCourante = 'accueil'"
      @cree="concertCree"
    />
    <template v-else>
      <ion-header>
        <ion-toolbar color="primary">
          <ion-title>Mobile Concert</ion-title>
          <ion-buttons slot="end">
            <ion-button fill="clear" color="light" @click="ouvrirCreation">
              Créer un concert
            </ion-button>
            <ion-button fill="clear" color="light" @click="quitter">
              Se déconnecter
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>
      <ion-content class="ion-padding">
        <h1>Bienvenue{{ nomUtilisateur ? `, ${nomUtilisateur}` : '' }}</h1>
        <p>Vous êtes connecté.</p>
        <p v-if="confirmation" role="status">{{ confirmation }}</p>
        <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>
      </ion-content>
    </template>
  </ion-app>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { FirebaseError } from 'firebase/app'
import type { User } from 'firebase/auth'
import {
  IonApp,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonProgressBar,
  IonTitle,
  IonToolbar,
} from '@ionic/vue'
import LoginView from '@/views/Login.vue'
import SignView from '@/views/Sign.vue'
import ConcertInfo from '@/views/ConcertInfo.vue'
import { chargerNomAffiche, deconnecter, suivreAuthentification } from '@/services/api'

const utilisateur = ref<User | null>(null)
const chargement = ref(true)
const erreur = ref('')
const confirmation = ref('')
const nomUtilisateur = ref('')
const pageCourante = ref<'accueil' | 'creation'>('accueil')
const pageAuth = ref<'connexion' | 'inscription'>('connexion')
let arreterSuivi: (() => void) | undefined

onMounted(() => {
  arreterSuivi = suivreAuthentification((utilisateurConnecte) => {
    utilisateur.value = utilisateurConnecte
    chargement.value = false
    erreur.value = ''
    if (!utilisateurConnecte) {
      nomUtilisateur.value = ''
      pageCourante.value = 'accueil'
      pageAuth.value = 'connexion'
      return
    }

    nomUtilisateur.value =
      utilisateurConnecte.displayName || utilisateurConnecte.email || ''
    void chargerNomAffiche(utilisateurConnecte.uid)
      .then((nomAffiche) => {
        if (utilisateur.value?.uid === utilisateurConnecte.uid && nomAffiche) {
          nomUtilisateur.value = nomAffiche
        }
      })
      .catch((cause: unknown) => {
        if (utilisateur.value?.uid !== utilisateurConnecte.uid) return
        erreur.value =
          cause instanceof FirebaseError
            ? 'Impossible de charger votre nom depuis le profil.'
            : 'Une erreur est survenue pendant le chargement du profil.'
      })
  })
})

onUnmounted(() => arreterSuivi?.())

function ouvrirCreation() {
  confirmation.value = ''
  pageCourante.value = 'creation'
}

function concertCree(identifiant: string) {
  pageCourante.value = 'accueil'
  confirmation.value = `Concert créé avec l’identifiant ${identifiant}.`
}

function inscriptionTerminee(nomAffiche: string) {
  nomUtilisateur.value = nomAffiche
  pageAuth.value = 'connexion'
}

async function quitter() {
  erreur.value = ''

  try {
    await deconnecter()
  } catch (cause: unknown) {
    erreur.value =
      cause instanceof FirebaseError
        ? 'La déconnexion a échoué. Réessayez.'
        : 'Une erreur inattendue est survenue pendant la déconnexion.'
  }
}
</script>

<style scoped>
.erreur {
  color: var(--ion-color-danger);
}
</style>
