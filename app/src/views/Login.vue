<template>
  <ion-page>
    <ion-content class="ion-padding">
      <main class="login">
        <h1>Connexion</h1>
        <p>Connectez-vous à votre compte Mobile Concert.</p>

        <form @submit.prevent="soumettre">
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
              autocomplete="current-password"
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

          <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>

          <ion-button
            expand="block"
            type="submit"
            :disabled="enCours"
          >
            <ion-spinner v-if="enCours" name="crescent" />
            <span v-else>Se connecter</span>
          </ion-button>
        </form>
        <ion-button expand="block" fill="clear" @click="emit('inscription')">
          Créer un compte
        </ion-button>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import {
  IonButton,
  IonContent,
  IonInput,
  IonItem,
  IonPage,
  IonSpinner,
} from '@ionic/vue'
import { connecter } from '@/services/api'

const adresseCourriel = ref('')
const motDePasse = ref('')
const motDePasseVisible = ref(false)
const erreur = ref('')
const enCours = ref(false)
const emit = defineEmits<{
  inscription: []
}>()

async function soumettre() {
  erreur.value = ''

  if (!adresseCourriel.value.trim() || !motDePasse.value) {
    erreur.value = 'Saisissez votre adresse e-mail et votre mot de passe.'
    return
  }

  enCours.value = true

  try {
    await connecter(adresseCourriel.value.trim(), motDePasse.value)
  } catch (cause) {
    const code = (cause as { code?: string }).code
    erreur.value =
      code === 'auth/network-request-failed'
        ? 'Réseau indisponible. Vérifiez votre connexion.'
        : code === 'auth/too-many-requests'
          ? 'Trop de tentatives. Réessayez plus tard.'
          : 'Adresse e-mail ou mot de passe incorrect.'
  } finally {
    enCours.value = false
  }
}
</script>
<style scoped>
.login {
  width: min(100%, 28rem);
  margin: 10vh auto 0;
}

form {
  display: grid;
  gap: 1rem;
  margin-top: 2rem;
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
