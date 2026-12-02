<template>
  <ion-page>
    <ion-content class="ion-padding">
      <main class="inscription">
        <h1>Créer un compte</h1>
        <p>Inscrivez-vous pour utiliser Mobile Concert.</p>

        <form @submit.prevent="soumettre">
          <ion-item>
            <ion-input
              v-model="nomAffiche"
              label="Nom complet"
              label-placement="stacked"
              autocomplete="name"
              required
            />
          </ion-item>

          <ion-item>
            <ion-input
              v-model="telephone"
              type="tel"
              label="Téléphone"
              label-placement="stacked"
              autocomplete="tel"
              required
            />
          </ion-item>

          <ion-item>
            <ion-input
              v-model="adresseCourriel"
              type="email"
              label="Adresse e-mail"
              label-placement="stacked"
              autocomplete="email"
              required
            />
          </ion-item>

          <ion-item>
            <ion-input
              v-model="motDePasse"
              :type="motDePasseVisible ? 'text' : 'password'"
              label="Mot de passe"
              label-placement="stacked"
              autocomplete="new-password"
              :minlength="6"
              required
            />
            <button
              class="bouton-visibilite"
              type="button"
              slot="end"
              :aria-label="motDePasseVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
              :aria-pressed="motDePasseVisible"
              @click="motDePasseVisible = !motDePasseVisible"
            >
              <svg
                v-if="motDePasseVisible"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                <path d="m4 4 16 16" />
              </svg>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </ion-item>

          <ion-item>
            <ion-select
              v-model="roleDemande"
              label="Je souhaite utiliser l’application comme"
              label-placement="stacked"
              interface="popover"
            >
              <ion-select-option value="participant">
                Participant
              </ion-select-option>
              <ion-select-option value="organisateur">
                Organisateur
              </ion-select-option>
            </ion-select>
          </ion-item>

          <p class="aide">
            Le rôle choisi est enregistré dans votre profil. Les droits
            organisateur doivent être activés côté administration.
          </p>

          <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>

          <ion-button expand="block" type="submit" :disabled="enCours">
            <ion-spinner v-if="enCours" name="crescent" />
            <span v-else>Créer mon compte</span>
          </ion-button>
        </form>

        <ion-button expand="block" fill="clear" @click="emit('annuler')">
          J’ai déjà un compte
        </ion-button>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { FirebaseError } from 'firebase/app'
import {
  IonButton,
  IonContent,
  IonInput,
  IonItem,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonSpinner,
} from '@ionic/vue'
import type { RoleDemande } from '@/types'
import { inscrire } from '@/services/api'

const emit = defineEmits<{
  annuler: []
  inscrit: [nomAffiche: string]
}>()

const nomAffiche = ref('')
const telephone = ref('')
const adresseCourriel = ref('')
const motDePasse = ref('')
const motDePasseVisible = ref(false)
const roleDemande = ref<RoleDemande>('participant')
const erreur = ref('')
const enCours = ref(false)

const messagesErreur: Record<string, string> = {
  'auth/email-already-in-use': 'Cette adresse e-mail possède déjà un compte.',
  'auth/invalid-email': 'Veuillez saisir une adresse e-mail valide.',
  'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
  'auth/network-request-failed':
    'Connexion au réseau impossible. Vérifiez votre connexion.',
  'auth/too-many-requests': 'Trop de tentatives. Réessayez plus tard.',
  'permission-denied':
    'Le profil n’a pas pu être enregistré. Vérifiez les règles Firestore.',
}

async function soumettre() {
  erreur.value = ''

  if (
    !nomAffiche.value.trim() ||
    !telephone.value.trim() ||
    !adresseCourriel.value.trim() ||
    !motDePasse.value
  ) {
    erreur.value = 'Veuillez remplir tous les champs.'
    return
  }

  if (motDePasse.value.length < 6) {
    erreur.value = 'Le mot de passe doit contenir au moins 6 caractères.'
    return
  }

  enCours.value = true

  try {
    await inscrire(
      adresseCourriel.value,
      motDePasse.value,
      nomAffiche.value,
      telephone.value,
      roleDemande.value,
    )
    emit('inscrit', nomAffiche.value.trim())
  } catch (cause: unknown) {
    erreur.value =
      cause instanceof FirebaseError
        ? messagesErreur[cause.code] ?? 'La création du compte a échoué.'
        : cause instanceof Error
          ? cause.message
          : 'Une erreur inattendue est survenue pendant l’inscription.'
  } finally {
    enCours.value = false
  }
}
</script>

<style scoped>
.inscription {
  width: min(100%, 28rem);
  margin: 5vh auto 0;
}

form {
  display: grid;
  gap: 1rem;
  margin-top: 2rem;
}

.aide {
  color: var(--ion-color-medium);
  font-size: 0.9rem;
}

.erreur {
  color: var(--ion-color-danger);
}

.bouton-visibilite {
  display: grid;
  place-items: center;
  padding: 0.5rem;
  border: 0;
  background: transparent;
  color: var(--ion-color-medium);
  cursor: pointer;
}

.bouton-visibilite svg {
  width: 1.25rem;
  height: 1.25rem;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}
</style>
